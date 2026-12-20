"""
API PizzaExpress — Versão Vulnerável (USO DIDÁTICO)
====================================================
ATENÇÃO: Este código contém vulnerabilidades INTENCIONAIS para fins de ensino.
         NUNCA use este código em produção.

Vulnerabilidades implementadas:
  V1 — SQL Injection          (OWASP A03)  →  GET /usuarios/busca
  V2 — IDOR                   (OWASP A01)  →  GET /pedidos/{id}
  V3 — Endpoint sem auth      (OWASP A01)  →  GET /admin/*, GET /usuarios/{id}
  V4 — Senha em plaintext     (OWASP A02)  →  banco + respostas da API
  V5 — Sem rate limiting      (OWASP A07)  →  POST /auth/login
  V6 — JWT fraco              (OWASP A02)  →  segredo hardcoded e sem expiração
  V7 — Headers ausentes       (OWASP A05)  →  todas as respostas
"""
import traceback
from contextlib import asynccontextmanager

import jwt
from fastapi import FastAPI, Query, Depends, HTTPException, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select, text, delete
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db, init_db
from models import User, Order

# VULNERABILIDADE V6: segredo fraco e hardcoded no código-fonte
JWT_SECRET = "secret"
JWT_ALGORITHM = "HS256"


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="API PizzaExpress — Versão Vulnerável (Didático)",
    description="API com falhas de segurança intencionais. NÃO USE EM PRODUÇÃO.",
    version="1.0.0",
    lifespan=lifespan,
)


# VULNERABILIDADE V7: sem middleware de headers de segurança
# Em produção: adicionar X-Content-Type-Options, X-Frame-Options, CSP, etc.


# ---------------------------------------------------------------------------
# Utilitários de auth (propositalmente fracos)
# ---------------------------------------------------------------------------

class LoginRequest(BaseModel):
    username: str
    password: str


def criar_token(user_id: int, username: str, role: str) -> str:
    # VULNERABILIDADE V6: payload sem expiração (exp) e segredo fraco
    payload = {"sub": str(user_id), "username": username, "role": role}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decodificar_token(authorization: str | None) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token ausente ou malformado")
    token = authorization.split(" ", 1)[1]
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def usuario_do_token(authorization: str | None = Header(default=None)) -> dict:
    return decodificar_token(authorization)


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health", tags=["infra"])
async def health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Auth  (V5, V6)
# ---------------------------------------------------------------------------

@app.post("/auth/login", tags=["auth"])
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    # VULNERABILIDADE V5: sem rate limiting — aceita tentativas ilimitadas por segundo
    # VULNERABILIDADE V4: comparação direta com senha em plaintext
    result = await db.execute(
        select(User).where(User.username == body.username)
    )
    user = result.scalar_one_or_none()

    if not user or user.password != body.password:
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    token = criar_token(user.id, user.username, user.role)
    # VULNERABILIDADE V4: retorna a senha do usuário na resposta de login
    return {
        "token": token,
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "password": user.password,  # VULNERABILIDADE V4: nunca retorne a senha
        "role": user.role,
    }


@app.get("/auth/perfil", tags=["auth"])
async def perfil(claims: dict = Depends(usuario_do_token), db: AsyncSession = Depends(get_db)):
    user = await db.get(User, int(claims["sub"]))
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # VULNERABILIDADE V4: senha retornada no perfil autenticado
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "password": user.password,  # VULNERABILIDADE V4
        "role": user.role,
    }


# ---------------------------------------------------------------------------
# Usuários  (V1, V3, V4)
# ---------------------------------------------------------------------------

@app.get("/usuarios/busca", tags=["usuarios"])
async def buscar_usuarios(q: str = Query(..., min_length=1), db: AsyncSession = Depends(get_db)):
    # VULNERABILIDADE V1: SQL Injection via interpolação de string
    # Normal:  q=joao  →  retorna id, username, email, senha mascarada como 'N/A'
    # Injeção: q=XXXXXX' UNION SELECT id, username, email, password FROM usuarios --
    #          →  senha real aparece no campo 'senha'
    raw = text(
        f"SELECT id, username, email, 'N/A' AS senha "
        f"FROM usuarios WHERE username LIKE '%{q}%' OR email LIKE '%{q}%'"
    )
    result = await db.execute(raw)
    rows = result.mappings().all()
    return [dict(r) for r in rows]


@app.get("/usuarios/{usuario_id}", tags=["usuarios"])
async def get_usuario(usuario_id: int, db: AsyncSession = Depends(get_db)):
    # VULNERABILIDADE V3: endpoint sem autenticação — qualquer pessoa pode consultar qualquer usuário
    # VULNERABILIDADE V4: retorna a senha em plaintext
    user = await db.get(User, usuario_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "password": user.password,  # VULNERABILIDADE V4
        "role": user.role,
        "created_at": user.created_at,
    }


# ---------------------------------------------------------------------------
# Pedidos  (V2)
# ---------------------------------------------------------------------------

@app.get("/pedidos/{pedido_id}", tags=["pedidos"])
async def get_pedido(
    pedido_id: int,
    claims: dict = Depends(usuario_do_token),
    db: AsyncSession = Depends(get_db),
):
    # VULNERABILIDADE V2: IDOR — não verifica se o pedido pertence ao usuário autenticado
    # Qualquer usuário com token válido acessa pedidos de outros usuários
    pedido = await db.get(Order, pedido_id)
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return {
        "id": pedido.id,
        "user_id": pedido.user_id,
        "pizza": pedido.pizza,
        "quantidade": pedido.quantidade,
        "total": pedido.total,
        "created_at": pedido.created_at,
    }


# ---------------------------------------------------------------------------
# Admin  (V3)
# ---------------------------------------------------------------------------

@app.get("/admin/usuarios", tags=["admin"])
async def admin_listar_usuarios(db: AsyncSession = Depends(get_db)):
    # VULNERABILIDADE V3: endpoint administrativo sem autenticação
    # VULNERABILIDADE V4: retorna senhas em plaintext de todos os usuários
    result = await db.execute(select(User))
    users = result.scalars().all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "password": u.password,  # VULNERABILIDADE V4
            "role": u.role,
        }
        for u in users
    ]


@app.delete("/admin/usuarios/{usuario_id}", status_code=204, tags=["admin"])
async def admin_deletar_usuario(usuario_id: int, db: AsyncSession = Depends(get_db)):
    # VULNERABILIDADE V3: deleção sem autenticação — qualquer pessoa pode deletar qualquer usuário
    user = await db.get(User, usuario_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # apaga os pedidos do usuário antes (pedidos.user_id é chave estrangeira para usuarios.id)
    await db.execute(delete(Order).where(Order.user_id == usuario_id))
    await db.delete(user)
    await db.commit()


# ---------------------------------------------------------------------------
# Handler de erros  (VULNERABILIDADE V7 adjacente: expõe stack trace)
# ---------------------------------------------------------------------------

@app.exception_handler(Exception)
async def handler_generico(request, exc):
    # Em produção: nunca retorne o traceback — logue internamente
    return JSONResponse(
        status_code=500,
        content={
            "error": str(exc),
            "traceback": traceback.format_exc(),  # VULNERABILIDADE: vaza detalhes internos
        },
    )
