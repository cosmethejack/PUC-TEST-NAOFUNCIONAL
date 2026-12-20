from contextlib import asynccontextmanager
import time

from fastapi import FastAPI, Query, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import select

from database import get_db, init_db
from models import User


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="API Demo — Testes de Desempenho",
    version="1.0.0",
    lifespan=lifespan,
)


class UserCreate(BaseModel):
    name: str
    email: str


@app.get("/health")
def health():
    return {"status": "ok", "timestamp": time.time()}


@app.get("/users")
def list_users(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    offset = (page - 1) * size
    users = db.execute(
        select(User).offset(offset).limit(size).order_by(User.id)
    ).scalars().all()
    # simula processamento real: serialização, regras de negócio, logging
    time.sleep(0.025)
    return {
        "page": page,
        "size": size,
        "data": [{"id": u.id, "name": u.name, "email": u.email} for u in users],
    }


@app.post("/users", status_code=201)
def create_user(body: UserCreate, db: Session = Depends(get_db)):
    user = User(name=body.name, email=body.email)
    db.add(user)
    db.commit()
    db.refresh(user)
    # simula processamento real: eventos, notificações, cache invalidation
    time.sleep(0.025)
    return {"id": user.id, "name": user.name, "email": user.email}
