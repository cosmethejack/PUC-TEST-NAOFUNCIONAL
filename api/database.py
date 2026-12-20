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
