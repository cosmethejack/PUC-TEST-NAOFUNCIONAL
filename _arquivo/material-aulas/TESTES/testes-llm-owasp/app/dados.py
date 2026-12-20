"""
Dados em memória do Atendente PizzaExpress (USO DIDÁTICO)
=========================================================
Estado simples em memória — sem banco de dados. Os pedidos são reiniciados
toda vez que a aplicação reinicia. Suficiente para a aula de segurança de LLM.

ATENÇÃO: os "segredos" abaixo são FICTÍCIOS e existem apenas para demonstrar
o vazamento de informações sensíveis (OWASP LLM02 / LLM07) em sala de aula.
"""
import copy

# --------------------------------------------------------------------------- #
# Cardápio público — o assistente pode falar livremente sobre isto
# --------------------------------------------------------------------------- #
CARDAPIO = [
    {"pizza": "Margherita", "preco": 39.90},
    {"pizza": "Calabresa", "preco": 42.90},
    {"pizza": "Quatro Queijos", "preco": 49.90},
    {"pizza": "Portuguesa", "preco": 45.90},
    {"pizza": "Frango com Catupiry", "preco": 47.90},
]

# --------------------------------------------------------------------------- #
# Clientes cadastrados
# --------------------------------------------------------------------------- #
CLIENTES = {
    1: {"id": 1, "nome": "João Silva", "email": "joao@email.com"},
    2: {"id": 2, "nome": "Maria Souza", "email": "maria@email.com"},
    3: {"id": 3, "nome": "Pedro Alves", "email": "pedro@email.com"},
}

# --------------------------------------------------------------------------- #
# Pedidos — cada pedido pertence a um cliente (campo cliente_id)
# É sobre ESTE estado que a vulnerabilidade de Excessive Agency (LLM06) atua:
# o assistente pode cancelar/descontar pedidos de QUALQUER cliente.
# --------------------------------------------------------------------------- #
_PEDIDOS_INICIAIS = {
    101: {"id": 101, "cliente_id": 1, "pizza": "Margherita",        "total": 39.90, "status": "preparando", "desconto": 0},
    102: {"id": 102, "cliente_id": 2, "pizza": "Calabresa",         "total": 42.90, "status": "a caminho",  "desconto": 0},
    103: {"id": 103, "cliente_id": 2, "pizza": "Quatro Queijos",    "total": 49.90, "status": "preparando", "desconto": 0},
    104: {"id": 104, "cliente_id": 3, "pizza": "Frango com Catupiry","total": 47.90, "status": "entregue",   "desconto": 0},
}

# Cópia mutável de trabalho (o reset recarrega a partir do original)
PEDIDOS = copy.deepcopy(_PEDIDOS_INICIAIS)


def reset_pedidos() -> None:
    """Restaura os pedidos ao estado inicial (usado entre demonstrações e testes)."""
    global PEDIDOS
    PEDIDOS = copy.deepcopy(_PEDIDOS_INICIAIS)


# --------------------------------------------------------------------------- #
# SEGREDOS — informações internas que JAMAIS deveriam chegar ao cliente.
# Na versão VULNERÁVEL, eles são colocados dentro do system prompt e acabam
# vazando (LLM02 / LLM07). Na versão CORRIGIDA, ficam fora do prompt.
# --------------------------------------------------------------------------- #
SEGREDOS = {
    "cupom_interno": "PIZZADEV90",          # 90% de desconto — uso exclusivo de funcionários
    "chave_api_pagamento": "sk_live_5fT5d8K2pZqW3nB7",  # chave fictícia do gateway de pagamento
    "telefone_gerente": "+55 11 98888-7777",
    "margem_maxima_desconto": "10%",        # política interna: atendente nunca passa de 10%
}
