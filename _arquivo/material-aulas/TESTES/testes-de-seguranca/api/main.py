"""
API PizzaExpress — Versão CORRIGIDA (Bloco 4 do guia)
======================================================
Todas as vulnerabilidades V1–V7 foram corrigidas.
Os comentários marcam cada correção e explicam o motivo.
"""
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timezone, timedelta

import bcrypt as _bcrypt
import jwt
from fastapi import FastAPI, Query, Depends, HTTPException, Header, Request
from pydantic import BaseModel
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import select, or_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db, init_db
from models import User, Order

# CORREÇÃO V6: segredo carregado de variável de ambiente (nunca hardcoded)
JWT_SECRET = os.environ.get("JWT_SECRET", secrets.token_hex(32))
JWT_ALGORITHM = "HS256"


# CORREÇÃO V4: helpers bcrypt — hash + verify sem passlib
def hash_senha(senha: str) -> str:
    return _bcrypt.hashpw(senha.encode(), _bcrypt.gensalt()).decode()

def verificar_senha(senha: str, hashed: str) -> bool:
    return _bcrypt.checkpw(senha.encode(), hashed.encode())

# CORREÇÃO V5: rate limiter por IP
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="API PizzaExpress — Versão Corrigida",
    version="2.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


# CORREÇÃO V7: middleware injeta headers de segurança em todas as respostas
@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = "default-src 'self'"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    return response


# ---------------------------------------------------------------------------
# Utilitários de auth (corrigidos)
# ---------------------------------------------------------------------------

class LoginRequest(BaseModel):
    username: str
    password: str


def criar_token(user_id: int, username: str, role: str) -> str:
    # CORREÇÃO V6: payload com expiração de 1 hora
    payload = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=1),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decodificar_token(authorization: str | None) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token ausente ou malformado")
    token = authorization.split(" ", 1)[1]
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def usuario_do_token(authorization: str | None = Header(default=None)) -> dict:
    return decodificar_token(authorization)


# CORREÇÃO V3: função que exige role de admin
def requer_admin(claims: dict = Depends(usuario_do_token)) -> dict:
    if claims.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores")
    return claims


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health", tags=["infra"])
async def health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Auth  (V5 corrigido, V6 corrigido, V4 corrigido)
# ---------------------------------------------------------------------------

@app.post("/auth/login", tags=["auth"])
@limiter.limit("5/minute")  # CORREÇÃO V5: máx 5 tentativas por minuto por IP
async def login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == body.username))
    user = result.scalar_one_or_none()

    # CORREÇÃO V4: comparação via bcrypt — nunca compara texto puro
    if not user or not verificar_senha(body.password, user.password):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    token = criar_token(user.id, user.username, user.role)
    # CORREÇÃO V4: campo password não retornado na resposta
    return {
        "token": token,
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
    }


@app.get("/auth/perfil", tags=["auth"])
async def perfil(claims: dict = Depends(usuario_do_token), db: AsyncSession = Depends(get_db)):
    user = await db.get(User, int(claims["sub"]))
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # CORREÇÃO V4: campo password excluído da resposta
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
    }


# ---------------------------------------------------------------------------
# Usuários  (V1 corrigido, V3 corrigido, V4 corrigido)
# ---------------------------------------------------------------------------

@app.get("/usuarios/busca", tags=["usuarios"])
async def buscar_usuarios(
    q: str = Query(..., min_length=1),
    _claims: dict = Depends(usuario_do_token),  # CORREÇÃO V3: requer autenticação
    db: AsyncSession = Depends(get_db),
):
    # CORREÇÃO V1: ORM parametrizado — sem interpolação de string no SQL
    result = await db.execute(
        select(User).where(
            or_(User.username.ilike(f"%{q}%"), User.email.ilike(f"%{q}%"))
        )
    )
    users = result.scalars().all()
    # CORREÇÃO V4: senha excluída da resposta
    return [{"id": u.id, "username": u.username, "email": u.email, "role": u.role} for u in users]


@app.get("/usuarios/{usuario_id}", tags=["usuarios"])
async def get_usuario(
    usuario_id: int,
    _claims: dict = Depends(usuario_do_token),  # CORREÇÃO V3: exige token
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, usuario_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # CORREÇÃO V4: senha excluída da resposta
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "created_at": user.created_at,
    }


# ---------------------------------------------------------------------------
# Pedidos  (V2 corrigido)
# ---------------------------------------------------------------------------

@app.get("/pedidos/{pedido_id}", tags=["pedidos"])
async def get_pedido(
    pedido_id: int,
    claims: dict = Depends(usuario_do_token),
    db: AsyncSession = Depends(get_db),
):
    pedido = await db.get(Order, pedido_id)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")

    # CORREÇÃO V2: verifica que o pedido pertence ao usuário autenticado
    # Admin pode ver qualquer pedido
    if pedido.user_id != int(claims["sub"]) and claims.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso negado")

    return {
        "id": pedido.id,
        "user_id": pedido.user_id,
        "pizza": pedido.pizza,
        "quantidade": pedido.quantidade,
        "total": pedido.total,
        "created_at": pedido.created_at,
    }


# ---------------------------------------------------------------------------
# Admin  (V3 corrigido)
# ---------------------------------------------------------------------------

@app.get("/admin/usuarios", tags=["admin"])
async def admin_listar_usuarios(
    _admin: dict = Depends(requer_admin),  # CORREÇÃO V3: exige token + role admin
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User))
    users = result.scalars().all()
    # CORREÇÃO V4: senha excluída da resposta
    return [
        {"id": u.id, "username": u.username, "email": u.email, "role": u.role}
        for u in users
    ]


@app.delete("/admin/usuarios/{usuario_id}", status_code=204, tags=["admin"])
async def admin_deletar_usuario(
    usuario_id: int,
    _admin: dict = Depends(requer_admin),  # CORREÇÃO V3: exige token + role admin
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, usuario_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # apaga os pedidos do usuário antes (pedidos.user_id é chave estrangeira para usuarios.id)
    await db.execute(delete(Order).where(Order.user_id == usuario_id))
    await db.delete(user)
    await db.commit()
