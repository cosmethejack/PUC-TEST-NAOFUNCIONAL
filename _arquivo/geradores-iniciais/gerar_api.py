import os

os.makedirs("api/static", exist_ok=True)

def write_file(path, content):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content.lstrip("\n"))
    print(f"[OK] Criado: {path}")

# 1. api/requirements.txt
write_file("api/requirements.txt", """
fastapi==0.115.0
uvicorn[standard]==0.30.6
sqlalchemy==2.0.35
psycopg2-binary==2.9.9
pydantic==2.9.2
""")

# 2. api/Dockerfile
write_file("api/Dockerfile", """
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
""")

# 3. api/database.py
write_file("api/database.py", """
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:pass@db:5432/ingressosdb")
POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "25"))
MAX_OVERFLOW = int(os.getenv("DB_MAX_OVERFLOW", "15"))
POOL_TIMEOUT = float(os.getenv("DB_POOL_TIMEOUT", "1.0"))

engine = create_engine(
    DATABASE_URL,
    pool_size=POOL_SIZE,
    max_overflow=MAX_OVERFLOW,
    pool_timeout=POOL_TIMEOUT,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

class Base(DeclarativeBase):
    pass

def init_db():
    from models import Evento, Reserva, Ingresso  # noqa: F401
    Base.metadata.create_all(bind=engine)

def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
""")

# 4. api/models.py
write_file("api/models.py", """
from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, ForeignKey, JSON, text
from sqlalchemy.orm import Mapped, mapped_column
from database import Base

class Evento(Base):
    __tablename__ = "eventos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    titulo: Mapped[str] = mapped_column(String(150), nullable=False)
    descricao: Mapped[str] = mapped_column(String(400), nullable=False)
    local: Mapped[str] = mapped_column(String(150), nullable=False)
    data_evento: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    preco_unitario: Mapped[float] = mapped_column(Float, nullable=False)
    capacidade_total: Mapped[int] = mapped_column(Integer, nullable=False)
    ingressos_disponiveis: Mapped[int] = mapped_column(Integer, nullable=False)
    icone: Mapped[str] = mapped_column(String(20), default="🎫")

class Reserva(Base):
    __tablename__ = "reservas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    evento_id: Mapped[int] = mapped_column(ForeignKey("eventos.id"), nullable=False, index=True)
    quantidade: Mapped[int] = mapped_column(Integer, nullable=False)
    valor_total: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="PENDENTE_DADOS", index=True)
    
    # Dados do comprador
    nome: Mapped[str | None] = mapped_column(String(150), nullable=True)
    cpf: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    email: Mapped[str | None] = mapped_column(String(150), nullable=True, index=True)
    telefone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    endereco: Mapped[str | None] = mapped_column(String(250), nullable=True)
    
    # Validação OTP e Pagamento
    codigo_otp: Mapped[str | None] = mapped_column(String(6), nullable=True)
    metodo_pagamento: Mapped[str | None] = mapped_column(String(30), nullable=True)
    dados_extras: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=text("NOW()"), nullable=False)

class Ingresso(Base):
    __tablename__ = "ingressos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    codigo_ingresso: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    reserva_id: Mapped[int | None] = mapped_column(ForeignKey("reservas.id"), nullable=True)
    evento_id: Mapped[int] = mapped_column(ForeignKey("eventos.id"), nullable=False, index=True)
    nome_comprador: Mapped[str] = mapped_column(String(150), nullable=False)
    cpf: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    telefone: Mapped[str] = mapped_column(String(30), nullable=False)
    endereco: Mapped[str] = mapped_column(String(250), nullable=False)
    quantidade: Mapped[int] = mapped_column(Integer, nullable=False)
    valor_pago: Mapped[float] = mapped_column(Float, nullable=False)
    senha_acesso: Mapped[str] = mapped_column(String(50), nullable=False)
    emitido_em: Mapped[datetime] = mapped_column(DateTime, server_default=text("NOW()"), nullable=False)
""")

# 5. api/seed.py
write_file("api/seed.py", """
import os
import psycopg2
from psycopg2.extras import execute_values
from datetime import datetime, timedelta, timezone
from database import init_db

def seed():
    init_db()
    dsn = os.getenv("DATABASE_URL", "postgresql://user:pass@db:5432/ingressosdb")
    conn = psycopg2.connect(dsn)
    try:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE ingressos, reservas, eventos RESTART IDENTITY CASCADE")
            now = datetime.now(timezone.utc).replace(tzinfo=None)

            eventos = [
                ("Rock in Cloud Festival 2026", "O maior festival de tecnologia e música ao vivo.", "Arena Parque Olímpico - RJ", now + timedelta(days=30), 350.00, 50000, 50000, "🎸"),
                ("DevSummit & AI Experience", "Palestras imersivas sobre arquitetura distribuída e IA.", "Transamérica Expo - SP", now + timedelta(days=45), 220.00, 30000, 30000, "🚀"),
                ("Symphony Night — Trilhas de Cinema", "Orquestra sinfônica executando clássicos do cinema.", "Teatro Municipal - SP", now + timedelta(days=15), 180.00, 20000, 20000, "🎻"),
                ("CyberSec & FinTech Live", "Hackathon ao vivo e painéis de segurança ofensiva.", "Centro de Convenções - BH", now + timedelta(days=60), 150.00, 40000, 40000, "🔐"),
            ]
            execute_values(
                cur,
                "INSERT INTO eventos (titulo, descricao, local, data_evento, preco_unitario, capacidade_total, ingressos_disponiveis, icone) VALUES %s",
                eventos
            )

            print("[seed] Inserindo 100.000 ingressos históricos para volume realista de banco...")
            batch_size = 10000
            for start in range(1, 100001, batch_size):
                batch = [
                    (
                        f"TKT-HIST-{i:07d}",
                        None,
                        (i % 4) + 1,
                        f"Comprador Historico {i}",
                        f"{i:011d}",
                        f"cliente{i}@exemplo.com.br",
                        f"(11) 9{(i % 89999999) + 10000000}",
                        f"Av. Paulista, {i % 2000} - Sao Paulo/SP",
                        (i % 3) + 1,
                        250.0,
                        "123456",
                        now - timedelta(minutes=i % 10000)
                    )
                    for i in range(start, start + batch_size)
                ]
                execute_values(
                    cur,
                    \"\"\"INSERT INTO ingressos (
                        codigo_ingresso, reserva_id, evento_id, nome_comprador, cpf, email,
                        telefone, endereco, quantidade, valor_pago, senha_acesso, emitido_em
                    ) VALUES %s\"\"\",
                    batch
                )

            cur.execute("SELECT COUNT(*) FROM ingressos")
            total = cur.fetchone()[0]
            print(f"[seed] Concluido com sucesso! Total de ingressos no banco: {total}")
        conn.commit()
    finally:
        conn.close()

if __name__ == "__main__":
    seed()
""")

# 6. api/main.py
write_file("api/main.py", """
import os
import time
import random
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, desc

from database import get_db, init_db
from models import Evento, Reserva, Ingresso

PAYMENT_LATENCY_MS = int(os.getenv("PAYMENT_LATENCY_MS", "150"))
PAYMENT_FAIL_RATE = float(os.getenv("PAYMENT_FAIL_RATE", "0.02"))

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
    return {"status": "ok", "timestamp": time.time()}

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
""")

# 7. api/static/index.html (Site HML Interativo)
write_file("api/static/index.html", """
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TicketLab HML — Venda de Ingressos</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
    .container { max-width: 960px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 16px; margin-bottom: 24px; }
    .badge { background: #2563eb; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: bold; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 20px; cursor: pointer; transition: 0.2s; }
    .card:hover { border-color: #38bdf8; transform: translateY(-2px); }
    .icon { font-size: 40px; margin-bottom: 10px; }
    .panel { background: #1e293b; border: 1px solid #38bdf8; border-radius: 12px; padding: 24px; margin-top: 24px; display: none; }
    input, select, button { width: 100%; padding: 10px; margin-top: 8px; margin-bottom: 14px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #fff; box-sizing: border-box; }
    button { background: #2563eb; border: none; font-weight: bold; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    button.secondary { background: #334155; width: auto; padding: 8px 16px; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .alert { background: #065f46; border: 1px solid #10b981; padding: 12px; border-radius: 8px; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1 style="margin:0;">🎟️ TicketLab <span class="badge">AMBIENTE HML</span></h1>
        <small style="color:#94a3b8;">Plataforma de Venda de Ingressos — Laboratório de Performance</small>
      </div>
      <button class="secondary" onclick="abrirLogin()">Área do Cliente (Login)</button>
    </header>

    <h2>1. Selecione um Evento</h2>
    <div id="lista-eventos" class="grid">Carregando eventos...</div>

    <!-- DETALHES DO EVENTO E QUANTIDADE -->
    <div id="step-detalhe" class="panel">
      <h2 id="det-titulo"></h2>
      <p id="det-desc" style="color:#cbd5e1;"></p>
      <p><strong>📍 Local:</strong> <span id="det-local"></span> | <strong>📅 Data/Hora:</strong> <span id="det-data"></span></p>
      <p><strong>💰 Preço Unitário:</strong> R$ <span id="det-preco"></span> | <strong>🎫 Disponíveis:</strong> <span id="det-disp"></span></p>
      <label>Quantidade de Ingressos:</label>
      <input type="number" id="qtd-ingressos" value="1" min="1" max="10" />
      <button onclick="iniciarReserva()">Comprar Ingressos</button>
    </div>

    <!-- DADOS DO COMPRADOR -->
    <div id="step-comprador" class="panel">
      <h2>2. Dados do Comprador</h2>
      <div class="row">
        <div><label>Nome Completo</label><input id="comp-nome" placeholder="Ex: Maria Silva" /></div>
        <div><label>CPF (somente números)</label><input id="comp-cpf" placeholder="12345678901" /></div>
      </div>
      <div class="row">
        <div><label>E-mail</label><input id="comp-email" type="email" placeholder="maria@email.com" /></div>
        <div><label>Telefone</label><input id="comp-tel" placeholder="(11) 99999-8888" /></div>
      </div>
      <label>Endereço Completo</label>
      <input id="comp-end" placeholder="Rua das Flores, 123 - Centro" />
      <button onclick="enviarComprador()">Avançar e Enviar Código por E-mail</button>
    </div>

    <!-- VALIDAÇÃO OTP -->
    <div id="step-otp" class="panel">
      <h2>3. Validação de Segurança (OTP)</h2>
      <div id="otp-preview" class="alert"></div>
      <label>Informe o código de 6 dígitos recebido no e-mail:</label>
      <input id="input-otp" maxlength="6" placeholder="000000" />
      <button onclick="validarOtp()">Validar Código</button>
    </div>

    <!-- MOCK DE PAGAMENTO -->
    <div id="step-pagamento" class="panel">
      <h2>4. Pagamento (Gateway Mock)</h2>
      <p>Valor Total a Pagar: <strong>R$ <span id="pag-valor"></span></strong></p>
      <label>Forma de Pagamento:</label>
      <select id="pag-metodo">
        <option value="PIX">PIX Instantâneo (Aprovação Imediata)</option>
        <option value="CARTAO_CREDITO">Cartão de Crédito (Mock Adquirente)</option>
      </select>
      <button onclick="processarPagamento()">Finalizar Compra</button>
    </div>

    <!-- COMPROVANTE E CREDENCIAIS -->
    <div id="step-sucesso" class="panel">
      <h2>✅ Compra Confirmada!</h2>
      <div id="resumo-sucesso" class="alert"></div>
      <button onclick="abrirLogin()">Acessar Meus Ingressos Agora</button>
    </div>

    <!-- ÁREA DE LOGIN PÓS-COMPRA -->
    <div id="step-login" class="panel">
      <h2>🔐 Área do Cliente — Meus Ingressos</h2>
      <div class="row">
        <div><label>E-mail cadastrado</label><input id="login-email" /></div>
        <div><label>Senha (6 primeiros dígitos do CPF)</label><input id="login-senha" type="password" /></div>
      </div>
      <button onclick="fazerLogin()">Entrar e Consultar Ingressos</button>
      <div id="meus-ingressos-lista" style="margin-top:16px;"></div>
    </div>
  </div>

  <script>
    let eventoAtual = null;
    let reservaId = null;

    function esconderPaineis() {
      document.querySelectorAll('.panel').forEach(p => p.style.display = 'none');
    }

    async function carregarEventos() {
      const res = await fetch('/api/eventos');
      const eventos = await res.json();
      const container = document.getElementById('lista-eventos');
      container.innerHTML = eventos.map(ev => `
        <div class="card" onclick="selecionarEvento(${ev.id})">
          <div class="icon">${ev.icone}</div>
          <h3 style="margin:0 0 8px 0;">${ev.titulo}</h3>
          <p style="color:#94a3b8; font-size:14px;">📅 ${new Date(ev.data_evento).toLocaleString('pt-BR')}</p>
          <p style="color:#38bdf8; font-weight:bold;">R$ ${ev.preco_unitario.toFixed(2)}</p>
        </div>
      `).join('');
    }

    async function selecionarEvento(id) {
      const res = await fetch(`/api/eventos/${id}`);
      eventoAtual = await res.json();
      esconderPaineis();
      document.getElementById('det-titulo').innerText = `${eventoAtual.icone} ${eventoAtual.titulo}`;
      document.getElementById('det-desc').innerText = eventoAtual.descricao;
      document.getElementById('det-local').innerText = eventoAtual.local;
      document.getElementById('det-data').innerText = new Date(eventoAtual.data_evento).toLocaleString('pt-BR');
      document.getElementById('det-preco').innerText = eventoAtual.preco_unitario.toFixed(2);
      document.getElementById('det-disp').innerText = eventoAtual.ingressos_disponiveis;
      document.getElementById('step-detalhe').style.display = 'block';
    }

    async function iniciarReserva() {
      const qtd = parseInt(document.getElementById('qtd-ingressos').value);
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ evento_id: eventoAtual.id, quantidade: qtd })
      });
      if (!res.ok) return alert('Erro ao iniciar reserva');
      const data = await res.json();
      reservaId = data.reserva_id;
      esconderPaineis();
      document.getElementById('step-comprador').style.display = 'block';
    }

    async function enviarComprador() {
      const payload = {
        nome: document.getElementById('comp-nome').value,
        cpf: document.getElementById('comp-cpf').value,
        email: document.getElementById('comp-email').value,
        telefone: document.getElementById('comp-tel').value,
        endereco: document.getElementById('comp-end').value
      };
      const res = await fetch(`/api/reservas/${reservaId}/comprador`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload)
      });
      if (!res.ok) return alert('Preencha todos os campos corretamente.');
      const data = await res.json();
      esconderPaineis();
      document.getElementById('otp-preview').innerText = `[SIMULAÇÃO E-MAIL HML] Seu código OTP é: ${data.otp_hml_preview}`;
      document.getElementById('input-otp').value = data.otp_hml_preview;
      document.getElementById('step-otp').style.display = 'block';
    }

    async function validarOtp() {
      const codigo = document.getElementById('input-otp').value;
      const res = await fetch(`/api/reservas/${reservaId}/validar-otp`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ codigo_otp: codigo })
      });
      if (!res.ok) return alert('Código OTP inválido!');
      const data = await res.json();
      esconderPaineis();
      document.getElementById('pag-valor').innerText = data.valor_total.toFixed(2);
      document.getElementById('step-pagamento').style.display = 'block';
    }

    async function processarPagamento() {
      const metodo = document.getElementById('pag-metodo').value;
      const res = await fetch(`/api/reservas/${reservaId}/pagar`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ metodo_pagamento: metodo })
      });
      const data = await res.json();
      if (!res.ok) return alert(`Falha no pagamento: ${data.detail}`);
      esconderPaineis();
      document.getElementById('resumo-sucesso').innerHTML = `
        <strong>Código do Ingresso:</strong> ${data.codigo_ingresso}<br/>
        <strong>Login gerado:</strong> ${data.credenciais_acesso.login_email}<br/>
        <strong>Senha inicial:</strong> ${data.credenciais_acesso.senha_inicial}
      `;
      document.getElementById('login-email').value = data.credenciais_acesso.login_email;
      document.getElementById('login-senha').value = data.credenciais_acesso.senha_inicial;
      document.getElementById('step-sucesso').style.display = 'block';
      carregarEventos();
    }

    function abrirLogin() {
      esconderPaineis();
      document.getElementById('step-login').style.display = 'block';
    }

    async function fazerLogin() {
      const email = document.getElementById('login-email').value;
      const senha = document.getElementById('login-senha').value;
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ email, senha })
      });
      const data = await res.json();
      if (!res.ok) return alert(data.detail);
      document.getElementById('meus-ingressos-lista').innerHTML = `
        <h3>Olá, ${data.comprador}! Seus ingressos:</h3>
        ${data.ingressos.map(i => `
          <div class="alert">
            <strong>${i.evento}</strong> (${i.codigo_ingresso})<br/>
            Qtd: ${i.quantidade} | Pago: R$ ${i.valor_pago.toFixed(2)} | Local: ${i.local}
          </div>
        `).join('')}
      `;
    }

    carregarEventos();
  </script>
</body>
</html>
""")

print("\n[SUCESSO] Backend FastAPI, Seed 100k e Site HML criados!")