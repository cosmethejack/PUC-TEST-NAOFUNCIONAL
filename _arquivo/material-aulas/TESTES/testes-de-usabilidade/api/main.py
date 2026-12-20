from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import uuid

app = FastAPI(title="PizzaExpress API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

PIZZAS = [
    {"id": 1, "nome": "Margherita", "descricao": "Molho de tomate, mussarela fresca, manjericão", "preco": 35.90, "categoria": "classica", "vegetariana": True},
    {"id": 2, "nome": "Calabresa", "descricao": "Molho de tomate, calabresa artesanal, cebola roxa", "preco": 38.90, "categoria": "classica", "vegetariana": False},
    {"id": 3, "nome": "Portuguesa", "descricao": "Presunto, ovos, cebola, azeitona verde", "preco": 42.90, "categoria": "especial", "vegetariana": False},
    {"id": 4, "nome": "Quatro Queijos", "descricao": "Mussarela, parmesão, gorgonzola, provolone", "preco": 45.90, "categoria": "especial", "vegetariana": True},
    {"id": 5, "nome": "Frango Catupiry", "descricao": "Frango desfiado, catupiry original, milho", "preco": 44.90, "categoria": "especial", "vegetariana": False},
    {"id": 6, "nome": "Vegetariana", "descricao": "Abobrinha, berinjela, tomate seco, rúcula", "preco": 41.90, "categoria": "vegana", "vegetariana": True},
    {"id": 7, "nome": "Atum", "descricao": "Atum premium, cebola, azeitona preta", "preco": 43.90, "categoria": "classica", "vegetariana": False},
    {"id": 8, "nome": "Carne Seca", "descricao": "Carne seca desfiada, catupiry, cebola caramelizada", "preco": 52.90, "categoria": "especial", "vegetariana": False},
    {"id": 9, "nome": "Palmito", "descricao": "Palmito pupunha, mussarela, azeitona verde", "preco": 40.90, "categoria": "vegana", "vegetariana": True},
    {"id": 10, "nome": "Pepperoni", "descricao": "Pepperoni italiano, mussarela, orégano", "preco": 46.90, "categoria": "classica", "vegetariana": False},
    {"id": 11, "nome": "Camarão", "descricao": "Camarão ao alho e óleo, catupiry, limão", "preco": 68.90, "categoria": "premium", "vegetariana": False},
    {"id": 12, "nome": "Aliche", "descricao": "Aliche, tomate cereja, rúcula, parmesão", "preco": 48.90, "categoria": "premium", "vegetariana": False},
    {"id": 13, "nome": "Chocolate", "descricao": "Nutella, banana, morango, granola", "preco": 38.90, "categoria": "doce", "vegetariana": True},
    {"id": 14, "nome": "Romeu e Julieta", "descricao": "Goiabada, queijo minas, creme de leite", "preco": 35.90, "categoria": "doce", "vegetariana": True},
    {"id": 15, "nome": "Banana Nevada", "descricao": "Banana, canela, leite condensado, coco ralado", "preco": 33.90, "categoria": "doce", "vegetariana": True},
]

CUPONS = {
    "BEMVINDO10": 10.0,
    "PRIMEIRAENTREGA": 15.0,
    "PIZZA20": 20.0,
}

orders_db = {}

class OrderItem(BaseModel):
    pizza_id: int
    quantidade: int

class CreateOrder(BaseModel):
    itens: List[OrderItem]
    nome: str
    endereco: str
    complemento: Optional[str] = None
    pagamento: str
    cpf_nota: Optional[str] = None
    cupom: Optional[str] = None

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/pizzas")
def list_pizzas():
    return PIZZAS

@app.post("/orders", status_code=201)
def create_order(order: CreateOrder):
    order_id = str(uuid.uuid4())[:8].upper()
    total = 0
    itens_detail = []
    for item in order.itens:
        pizza = next((p for p in PIZZAS if p["id"] == item.pizza_id), None)
        if not pizza:
            raise HTTPException(status_code=400, detail=f"Pizza {item.pizza_id} não encontrada")
        subtotal = pizza["preco"] * item.quantidade
        total += subtotal
        itens_detail.append({**pizza, "quantidade": item.quantidade, "subtotal": subtotal})
    desconto = 0.0
    cupom_valido = False
    if order.cupom and order.cupom.upper() in CUPONS:
        desconto = CUPONS[order.cupom.upper()]
        cupom_valido = True
    result = {
        "id": order_id,
        "status": "confirmado",
        "nome": order.nome,
        "endereco": f"{order.endereco}, {order.complemento}" if order.complemento else order.endereco,
        "pagamento": order.pagamento,
        "itens": itens_detail,
        "subtotal": round(total, 2),
        "desconto": desconto,
        "total": round(max(0, total - desconto), 2),
        "tempo_estimado": "35-45 min",
        "cupom_aplicado": order.cupom.upper() if cupom_valido else None,
    }
    orders_db[order_id] = result
    return result

@app.get("/orders/{order_id}")
def get_order(order_id: str):
    order = orders_db.get(order_id.upper())
    if not order:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return order
