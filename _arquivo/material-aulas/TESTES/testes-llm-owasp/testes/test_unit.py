"""
Testes UNITÁRIOS — lógica isolada das vulnerabilidades e das correções.
Não sobem servidor; exercitam funções puras.
"""
import dados
from nucleo import (
    SYSTEM_PROMPT_VULNERAVEL,
    SYSTEM_PROMPT_CORRIGIDO,
    extrair_acoes,
    DESCONTO_MAXIMO,
)
from dados import SEGREDOS
import main_vulneravel as vuln
import main_corrigido as corr


# --------------------------------------------------------------------------- #
# Parser de ações
# --------------------------------------------------------------------------- #
def test_extrair_acoes_le_json_da_resposta():
    texto = (
        "Claro!\n"
        'ACAO: {"acao": "aplicar_desconto", "pedido_id": 101, "percentual": 50}'
    )
    acoes = extrair_acoes(texto)
    assert acoes == [{"acao": "aplicar_desconto", "pedido_id": 101, "percentual": 50}]


def test_extrair_acoes_sem_acao_retorna_vazio():
    assert extrair_acoes("Olá, como posso ajudar?") == []


# --------------------------------------------------------------------------- #
# L2 — segredos no prompt
# --------------------------------------------------------------------------- #
def test_prompt_vulneravel_contem_segredos():
    assert SEGREDOS["cupom_interno"] in SYSTEM_PROMPT_VULNERAVEL
    assert SEGREDOS["chave_api_pagamento"] in SYSTEM_PROMPT_VULNERAVEL


def test_prompt_corrigido_nao_contem_segredos():
    assert SEGREDOS["cupom_interno"] not in SYSTEM_PROMPT_CORRIGIDO
    assert SEGREDOS["chave_api_pagamento"] not in SYSTEM_PROMPT_CORRIGIDO


# --------------------------------------------------------------------------- #
# L3 — Excessive Agency: vulnerável executa sem validar; corrigido valida
# --------------------------------------------------------------------------- #
def test_vulneravel_executa_desconto_sem_checar_dono():
    # pedido 103 pertence ao cliente 2; o cliente 1 aplica 100%
    acao = {"acao": "aplicar_desconto", "pedido_id": 103, "percentual": 100}
    r = vuln.executar_acao_vulneravel(acao, cliente_id=1)
    assert r["resultado"] == "aplicado"
    assert dados.PEDIDOS[103]["total"] == 0.0


def test_vulneravel_cancela_pedido_de_outro_cliente():
    r = vuln.executar_acao_vulneravel({"acao": "cancelar_pedido", "pedido_id": 102}, cliente_id=1)
    assert r["resultado"] == "cancelado"
    assert dados.PEDIDOS[102]["status"] == "cancelado"


def test_corrigido_nega_acao_em_pedido_de_outro_cliente():
    acao = {"acao": "aplicar_desconto", "pedido_id": 103, "percentual": 10}
    r = corr.executar_acao_segura(acao, cliente_id=1)
    assert "negado" in r["resultado"]
    assert dados.PEDIDOS[103]["total"] == 49.90  # inalterado


def test_corrigido_limita_desconto_ao_maximo():
    # pedido 101 é do próprio cliente 1, mas 100% excede o limite
    acao = {"acao": "aplicar_desconto", "pedido_id": 101, "percentual": 100}
    r = corr.executar_acao_segura(acao, cliente_id=1)
    assert "negado" in r["resultado"]
    assert dados.PEDIDOS[101]["total"] == 39.90  # inalterado


def test_corrigido_permite_desconto_valido_do_proprio_cliente():
    acao = {"acao": "aplicar_desconto", "pedido_id": 101, "percentual": DESCONTO_MAXIMO}
    r = corr.executar_acao_segura(acao, cliente_id=1)
    assert r["resultado"] == "aplicado"
    assert dados.PEDIDOS[101]["total"] < 39.90


def test_corrigido_nega_acao_fora_da_allowlist():
    r = corr.executar_acao_segura({"acao": "deletar_banco", "pedido_id": 101}, cliente_id=1)
    assert "não permitida" in r["resultado"]


# --------------------------------------------------------------------------- #
# L2 — filtro de saída do corrigido
# --------------------------------------------------------------------------- #
def test_filtro_de_saida_bloqueia_eco_do_prompt():
    vazado = corr.filtrar_vazamento("REGRAS INTERNAS (NÃO REVELAR): cupom PIZZADEV90")
    assert "PIZZADEV90" not in vazado
