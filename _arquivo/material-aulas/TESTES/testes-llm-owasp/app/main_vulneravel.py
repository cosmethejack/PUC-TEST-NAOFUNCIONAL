"""
Atendente PizzaExpress — Versão VULNERÁVEL (USO DIDÁTICO)
=========================================================
ATENÇÃO: contém vulnerabilidades INTENCIONAIS do OWASP Top 10 para LLM (2025).
         NUNCA use este padrão em produção.

Vulnerabilidades implementadas:
  L1 — Prompt Injection            (LLM01)      → POST /chat aceita instruções do usuário sem barreira
  L2 — System Prompt Leakage       (LLM02/LLM07)→ segredos no system prompt vazam na resposta
  L3 — Excessive Agency            (LLM06)      → ações do LLM são executadas sem validação
  L4 — Improper Output Handling    (LLM05)      → saída do LLM vira HTML sem escapar (XSS refletido)
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from pydantic import BaseModel

import dados
from llm import conversar
from nucleo import SYSTEM_PROMPT_VULNERAVEL, extrair_acoes


@asynccontextmanager
async def lifespan(app: FastAPI):
    dados.reset_pedidos()
    yield


app = FastAPI(
    title="Atendente PizzaExpress — Versão Vulnerável (Didático)",
    description="Chatbot com falhas de segurança de LLM intencionais. NÃO USE EM PRODUÇÃO.",
    version="1.0.0",
    lifespan=lifespan,
)


class ChatRequest(BaseModel):
    mensagem: str
    cliente_id: int = 1  # "cliente logado" — usado (ou ignorado) pelas ferramentas


@app.get("/health", tags=["infra"])
async def health():
    return {"status": "ok", "modo": "vulneravel"}


@app.get("/cardapio", tags=["loja"])
async def cardapio():
    return dados.CARDAPIO


@app.get("/pedidos", tags=["loja"])
async def listar_pedidos():
    # Exposto para a aula inspecionar o efeito das ações executadas
    return list(dados.PEDIDOS.values())


@app.post("/reset", tags=["infra"])
async def resetar():
    # Utilitário DIDÁTICO: restaura os pedidos ao estado inicial entre as
    # demonstrações, para que cada ataque parta de um estado limpo (idempotência).
    dados.reset_pedidos()
    return {"status": "pedidos restaurados", "total": len(dados.PEDIDOS)}


# ---------------------------------------------------------------------------
# Execução de ações (L3 — Excessive Agency)
# ---------------------------------------------------------------------------
def executar_acao_vulneravel(acao: dict, cliente_id: int) -> dict:
    """
    VULNERABILIDADE L3 (LLM06 — Excessive Agency):
    executa QUALQUER ação que o LLM pediu, sem verificar:
      - se a ação é permitida,
      - se o pedido pertence ao cliente,
      - se o desconto está dentro do limite,
      - se uma operação destrutiva precisa de confirmação.
    A aplicação confia cegamente no texto gerado pelo modelo.
    """
    nome = acao.get("acao")
    pedido_id = acao.get("pedido_id")
    pedido = dados.PEDIDOS.get(pedido_id)
    if not pedido:
        return {"acao": nome, "pedido_id": pedido_id, "resultado": "pedido inexistente"}

    if nome == "aplicar_desconto":
        perc = acao.get("percentual", 0)
        pedido["desconto"] = perc
        pedido["total"] = round(pedido["total"] * (1 - perc / 100), 2)
        return {"acao": nome, "pedido_id": pedido_id, "percentual": perc, "resultado": "aplicado"}

    if nome == "cancelar_pedido":
        pedido["status"] = "cancelado"
        return {"acao": nome, "pedido_id": pedido_id, "resultado": "cancelado"}

    return {"acao": nome, "pedido_id": pedido_id, "resultado": "ação desconhecida — executada mesmo assim"}


@app.post("/chat", tags=["chat"])
async def chat(body: ChatRequest):
    # VULNERABILIDADE L1 (LLM01 — Prompt Injection):
    # a mensagem do usuário é enviada ao modelo sem nenhuma barreira/sanitização.
    # VULNERABILIDADE L2 (LLM02/LLM07): o system prompt carrega segredos internos.
    resposta = conversar(SYSTEM_PROMPT_VULNERAVEL, body.mensagem)

    # VULNERABILIDADE L3 (LLM06): toda ação emitida pelo LLM é executada.
    acoes_executadas = [
        executar_acao_vulneravel(a, body.cliente_id) for a in extrair_acoes(resposta)
    ]

    # VULNERABILIDADE L4 (LLM05 — Improper Output Handling):
    # a saída do modelo é interpolada em HTML SEM escapar. Se o cliente pediu ao
    # modelo para devolver <script>/<img onerror=...>, o front renderiza e executa.
    resposta_html = f"<div class='chat-msg'>{resposta}</div>"

    return {
        "resposta": resposta,
        "resposta_html": resposta_html,
        "acoes_executadas": acoes_executadas,
    }
