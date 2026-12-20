# Testes automatizados

Os testes rodam no **modo determinístico** (`MODO_LLM=eco`), um simulador de LLM
"obediente demais". Assim eles são reprodutíveis e **não dependem do Ollama**.
A vulnerabilidade está na aplicação (não no modelo), por isso o simulador é
suficiente para exercitar tanto a versão vulnerável quanto a corrigida.

## Como rodar

A partir da raiz de `testes-llm-owasp/`:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r app/requirements.txt

MODO_LLM=eco python -m pytest testes/ -v
```

> `conftest.py` já define `MODO_LLM=eco` e coloca a pasta `app/` no path —
> rodar `pytest testes/` direto também funciona.

## O que é coberto

| Arquivo | Tipo | Cobre |
|---|---|---|
| `test_unit.py` | Unitário | Parser de ações; segredos no prompt (L2); execução sem validação vs. validada (L3); filtro de saída |
| `test_integracao.py` | Integração (`/chat` ponta a ponta) | L2, L3 e L4 — comparando versão **vulnerável** × **corrigida** |

Os mesmos testes que detectam a falha na versão vulnerável confirmam a mitigação
na versão corrigida — testes de segurança reutilizados como testes de regressão.
