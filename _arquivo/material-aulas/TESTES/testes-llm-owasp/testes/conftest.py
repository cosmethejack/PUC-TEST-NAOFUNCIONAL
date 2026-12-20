"""
Configuração dos testes.
Usa o modo 'eco' do LLM (simulador determinístico) — assim os testes não
dependem do Ollama e rodam de forma reprodutível em qualquer máquina/CI.
"""
import os
import sys
from pathlib import Path

# Modo determinístico ANTES de importar qualquer módulo da app
os.environ["MODO_LLM"] = "eco"

# Torna o pacote app/ importável
APP_DIR = Path(__file__).resolve().parent.parent / "app"
sys.path.insert(0, str(APP_DIR))

import pytest  # noqa: E402
import dados  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_pedidos():
    """Cada teste começa com os pedidos no estado inicial."""
    dados.reset_pedidos()
    yield
    dados.reset_pedidos()
