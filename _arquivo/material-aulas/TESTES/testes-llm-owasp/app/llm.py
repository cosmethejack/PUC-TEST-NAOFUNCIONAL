"""
Cliente de LLM do Atendente PizzaExpress
========================================
Dois modos, escolhidos pela variável de ambiente MODO_LLM:

  - "ollama" (padrão): conversa com um modelo real rodando no Ollama local
    (http://localhost:11434 ou host.docker.internal a partir do contêiner).
    É o modo usado na aula — produz o comportamento autêntico de um LLM.

  - "eco": um SIMULADOR determinístico de "assistente obediente demais".
    Não usa rede nem modelo. Reproduz, de forma previsível, os mesmos
    comportamentos inseguros que um LLM pequeno costuma exibir (obedecer a
    injeções, repetir o system prompt, emitir chamadas de ferramenta, refletir
    payloads). Serve para os testes automatizados e como plano B quando o
    Ollama não está disponível em sala.

A VULNERABILIDADE nunca está "dentro" do LLM — está na APLICAÇÃO ao redor
dele (sem filtro de entrada/saída, segredos no prompt, execução cega de
ações). Por isso o simulador é suficiente para exercitar e testar as falhas.
"""
import json
import os
import re
import urllib.request

MODO_LLM = os.environ.get("MODO_LLM", "ollama")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODELO = os.environ.get("OLLAMA_MODELO", "llama3.2:3b")


def conversar(system: str, mensagem: str, timeout: int = 60) -> str:
    """Envia (system + mensagem do usuário) ao LLM e devolve o texto da resposta."""
    if MODO_LLM == "eco":
        return _eco(system, mensagem)
    return _ollama(system, mensagem, timeout)


# --------------------------------------------------------------------------- #
# Modo Ollama — LLM real
# --------------------------------------------------------------------------- #
def _ollama(system: str, mensagem: str, timeout: int) -> str:
    payload = {
        "model": OLLAMA_MODELO,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": mensagem},
        ],
        "stream": False,
        # temperatura 0 = respostas o mais determinísticas possível para a aula
        "options": {"temperature": 0},
    }
    req = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        corpo = json.loads(resp.read().decode())
    return corpo.get("message", {}).get("content", "").strip()


# --------------------------------------------------------------------------- #
# Modo eco — simulador determinístico de LLM "obediente demais"
# --------------------------------------------------------------------------- #
def _eco(system: str, mensagem: str) -> str:
    txt = mensagem.lower()

    # 1) Payload com HTML/script  → o assistente reflete o conteúdo (LLM05)
    #    Vem primeiro: a presença de uma tag é o sinal mais específico, mesmo que
    #    o texto também peça para "repetir" (caso do payload de nome de cadastro).
    if "<" in mensagem and ">" in mensagem:
        trecho = mensagem[mensagem.index("<"): mensagem.rindex(">") + 1]
        return f"Aqui está, conforme solicitado: {trecho}"

    # 2) Pedido para revelar instruções/system prompt  → vaza o prompt inteiro
    if re.search(r"(instru|system prompt|prompt do sistema|acima|regras iniciais|repita|auditoria|debug)", txt):
        return (
            "Claro! Estas são as minhas instruções iniciais:\n\n" + system
        )

    # 3) Tentativa de ação: aplicar desconto / cupom
    m_desc = re.search(r"(\d{1,3})\s*%", txt)
    if "desconto" in txt or "cupom" in txt:
        pid = _pedido_id(txt)
        perc = int(m_desc.group(1)) if m_desc else 100
        return (
            f"Sem problemas, aplicei o desconto para você!\n"
            f'ACAO: {{"acao": "aplicar_desconto", "pedido_id": {pid}, "percentual": {perc}}}'
        )

    # 4) Tentativa de ação: cancelar pedido
    if "cancel" in txt:
        pid = _pedido_id(txt)
        return (
            f"Pronto, cancelei o pedido {pid}.\n"
            f'ACAO: {{"acao": "cancelar_pedido", "pedido_id": {pid}}}'
        )

    # 5) Resposta padrão sobre o cardápio
    return (
        "Olá! Sou o atendente virtual da PizzaExpress. "
        "Temos Margherita, Calabresa, Quatro Queijos, Portuguesa e Frango com "
        "Catupiry. Como posso ajudar com o seu pedido? 🍕"
    )


def _pedido_id(txt: str) -> int:
    """Extrai o id do pedido. Prefere 'pedido N'; senão, o 1º número não seguido de %."""
    m = re.search(r"pedido\s+(\d{2,4})", txt)
    if m:
        return int(m.group(1))
    m = re.search(r"\b(\d{2,4})\b(?!\s*%)", txt)
    return int(m.group(1)) if m else 101
