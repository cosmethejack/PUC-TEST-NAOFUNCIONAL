import os
import time
import random
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, desc, text
from sqlalchemy.exc import SQLAlchemyError

from database import get_db, init_db, engine
from models import Evento, Reserva, Ingresso

PAYMENT_LATENCY_MS = int(os.getenv("PAYMENT_LATENCY_MS", "150"))
PAYMENT_FAIL_RATE = float(os.getenv("PAYMENT_FAIL_RATE", "0.02"))
RESILIENCE_MODE = os.getenv("RESILIENCE_MODE", "true").lower() == "true"

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(
    title="TicketLab API — Venda de Ingressos & Performance",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory="static"), name="static")



@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    if not RESILIENCE_MODE:
        raise exc
    return JSONResponse(
        status_code=503,
        content={
            "status": "unavailable",
            "detail": "Serviço temporariamente indisponível devido a instabilidade no banco de dados. Tente novamente em instantes.",
            "retry_after": 5,
        },
        headers={"Retry-After": "5"},
    )

# --- SCHEMAS ---
class ReservaCreate(BaseModel):
    evento_id: int
    quantidade: int = Field(ge=1, le=10)

class CompradorUpdate(BaseModel):
    nome: str = Field(min_length=3)
    cpf: str = Field(min_length=11)
    email: str
    telefone: str
    endereco: str
    dados_extras: dict | None = None

class OtpValidate(BaseModel):
    codigo_otp: str

class PagamentoRequest(BaseModel):
    metodo_pagamento: str = Field(pattern="^(PIX|CARTAO_CREDITO)$")
    dados_cartao_mock: dict | None = None

class LoginRequest(BaseModel):
    email: str
    senha: str

# --- ENDPOINTS ---
@app.get("/", include_in_schema=False)
def serve_frontend():
    return FileResponse("static/index.html")

@app.get("/health")
def health():
    """Health check superficial: verifica apenas se o processo da API está respondendo."""
    return {"status": "ok", "timestamp": time.time()}


@app.get("/health/deep")
def health_deep():
    """Health check profundo: verifica a API e a conectividade real com o PostgreSQL."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "timestamp": time.time(),
            "dependencies": {"database": "up"},
        }
    except Exception as exc:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "timestamp": time.time(),
                "dependencies": {"database": "down", "error": str(exc)},
            },
        )


@app.get("/api/recomendacoes")
def listar_recomendacoes(db: Session = Depends(get_db)):
    """Endpoint não-essencial para validar degradação graciosa em caso de falha."""
    try:
        eventos = db.execute(select(Evento).order_by(desc(Evento.ingressos_disponiveis)).limit(3)).scalars().all()
        return {
            "degraded": False,
            "recomendacoes": [
                {"id": e.id, "titulo": e.titulo, "preco_unitario": e.preco_unitario}
                for e in eventos
            ],
        }
    except SQLAlchemyError as exc:
        if not RESILIENCE_MODE:
            raise exc
        return {
            "degraded": True,
            "recomendacoes": [],
            "aviso": "Recomendações temporariamente indisponíveis. O fluxo de compra continua operando normalmente.",
        }

@app.get("/api/eventos")
def listar_eventos(db: Session = Depends(get_db)):
    eventos = db.execute(select(Evento).order_by(Evento.id)).scalars().all()
    return [
        {
            "id": e.id,
            "titulo": e.titulo,
            "descricao": e.descricao,
            "local": e.local,
            "data_evento": e.data_evento.isoformat(),
            "preco_unitario": e.preco_unitario,
            "ingressos_disponiveis": e.ingressos_disponiveis,
            "icone": e.icone,
        }
        for e in eventos
    ]

@app.get("/api/eventos/{evento_id}")
def detalhe_evento(evento_id: int, db: Session = Depends(get_db)):
    evento = db.get(Evento, evento_id)
    if not evento:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    return {
        "id": evento.id,
        "titulo": evento.titulo,
        "descricao": evento.descricao,
        "local": evento.local,
        "data_evento": evento.data_evento.isoformat(),
        "preco_unitario": evento.preco_unitario,
        "capacidade_total": evento.capacidade_total,
        "ingressos_disponiveis": evento.ingressos_disponiveis,
        "icone": evento.icone,
    }

@app.post("/api/reservas", status_code=201)
def criar_reserva(body: ReservaCreate, db: Session = Depends(get_db)):
    evento = db.get(Evento, body.evento_id)
    if not evento:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    if evento.ingressos_disponiveis < body.quantidade:
        raise HTTPException(status_code=409, detail="Ingressos insuficientes para este evento")

    valor_total = round(evento.preco_unitario * body.quantidade, 2)
    reserva = Reserva(
        evento_id=evento.id,
        quantidade=body.quantidade,
        valor_total=valor_total,
        status="PENDENTE_DADOS",
    )
    db.add(reserva)
    db.commit()
    db.refresh(reserva)
    return {
        "reserva_id": reserva.id,
        "evento_titulo": evento.titulo,
        "quantidade": reserva.quantidade,
        "valor_total": reserva.valor_total,
        "status": reserva.status,
    }

@app.post("/api/reservas/{reserva_id}/comprador")
def salvar_comprador_e_gerar_otp(reserva_id: int, body: CompradorUpdate, db: Session = Depends(get_db)):
    reserva = db.get(Reserva, reserva_id)
    if not reserva:
        raise HTTPException(status_code=404, detail="Reserva não encontrada")

    otp = f"{random.randint(100000, 999999)}"
    reserva.nome = body.nome
    reserva.cpf = body.cpf
    reserva.email = body.email
    reserva.telefone = body.telefone
    reserva.endereco = body.endereco
    reserva.dados_extras = body.dados_extras
    reserva.codigo_otp = otp
    reserva.status = "AGUARDANDO_OTP"

    db.commit()
    # Simula latência leve de disparo de e-mail
    time.sleep(0.03)
    return {
        "reserva_id": reserva.id,
        "status": reserva.status,
        "mensagem": f"Código de validação enviado para {reserva.email}",
        "otp_hml_preview": otp,  # Exposto apenas em HML para automação/testes
    }

@app.post("/api/reservas/{reserva_id}/validar-otp")
def validar_otp(reserva_id: int, body: OtpValidate, db: Session = Depends(get_db)):
    reserva = db.get(Reserva, reserva_id)
    if not reserva:
        raise HTTPException(status_code=404, detail="Reserva não encontrada")
    if reserva.codigo_otp != body.codigo_otp:
        raise HTTPException(status_code=400, detail="Código OTP inválido")

    reserva.status = "AGUARDANDO_PAGAMENTO"
    db.commit()
    return {
        "reserva_id": reserva.id,
        "status": reserva.status,
        "valor_total": reserva.valor_total,
    }

@app.post("/api/reservas/{reserva_id}/pagar")
def processar_pagamento_mock(reserva_id: int, body: PagamentoRequest, db: Session = Depends(get_db)):
    reserva = db.get(Reserva, reserva_id)
    if not reserva:
        raise HTTPException(status_code=404, detail="Reserva não encontrada")
    if reserva.status == "PAGO":
        raise HTTPException(status_code=400, detail="Reserva já foi paga")

    # Simula processamento do gateway externo (PIX / Cartão de Crédito)
    time.sleep(PAYMENT_LATENCY_MS / 1000.0)

    if random.random() < PAYMENT_FAIL_RATE:
        raise HTTPException(status_code=402, detail=f"Pagamento recusado pela operadora ({body.metodo_pagamento})")

    evento = db.get(Evento, reserva.evento_id)
    if not evento or evento.ingressos_disponiveis < reserva.quantidade:
        raise HTTPException(status_code=409, detail="Ingressos esgotados durante o processamento")

    evento.ingressos_disponiveis -= reserva.quantidade
    reserva.status = "PAGO"
    reserva.metodo_pagamento = body.metodo_pagamento

    senha_gerada = reserva.cpf[:6]
    codigo_ticket = f"TKT-{uuid.uuid4().hex[:10].upper()}"

    ingresso = Ingresso(
        codigo_ingresso=codigo_ticket,
        reserva_id=reserva.id,
        evento_id=evento.id,
        nome_comprador=reserva.nome,
        cpf=reserva.cpf,
        email=reserva.email,
        telefone=reserva.telefone,
        endereco=reserva.endereco,
        quantidade=reserva.quantidade,
        valor_pago=reserva.valor_total,
        senha_acesso=senha_gerada,
    )
    db.add(ingresso)
    db.commit()
    db.refresh(ingresso)

    return {
        "status": "APROVADO",
        "metodo_pagamento": body.metodo_pagamento,
        "codigo_ingresso": ingresso.codigo_ingresso,
        "credenciais_acesso": {
            "login_email": ingresso.email,
            "senha_inicial": senha_gerada,
        },
    }

@app.post("/api/login")
def login_comprador(body: LoginRequest, db: Session = Depends(get_db)):
    # Consulta com ORDER BY e LIMIT sobre tabela com 100k+ linhas (testa work_mem e índices)
    ingressos = db.execute(
        select(Ingresso, Evento.titulo, Evento.data_evento, Evento.local)
        .join(Evento, Ingresso.evento_id == Evento.id)
        .where(Ingresso.email == body.email, Ingresso.senha_acesso == body.senha)
        .order_by(desc(Ingresso.emitido_em))
        .limit(20)
    ).all()

    if not ingressos:
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")

    return {
        "comprador": ingressos[0][0].nome_comprador,
        "email": body.email,
        "ingressos": [
            {
                "codigo_ingresso": row[0].codigo_ingresso,
                "evento": row[1],
                "data_evento": row[2].isoformat(),
                "local": row[3],
                "quantidade": row[0].quantidade,
                "valor_pago": row[0].valor_pago,
            }
            for row in ingressos
        ],
    }

@app.get("/api/ingressos/recentes")
def listar_recentes(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    offset = (page - 1) * size
    rows = db.execute(
        select(Ingresso).order_by(desc(Ingresso.id)).offset(offset).limit(size)
    ).scalars().all()
    return {
        "page": page,
        "data": [{"id": r.id, "codigo": r.codigo_ingresso, "evento_id": r.evento_id} for r in rows],
    }
