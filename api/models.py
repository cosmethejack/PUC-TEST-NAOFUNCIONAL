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
