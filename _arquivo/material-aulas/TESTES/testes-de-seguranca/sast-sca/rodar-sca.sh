#!/usr/bin/env bash
# rodar-sca.sh — SCA com pip-audit sobre as dependências da API.
# Execute a partir desta pasta: ./rodar-sca.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
API_DIR="../api"
VENV_DIR=".venv"

GREEN='\033[0;32m'
NC='\033[0m'
info() { echo -e "${GREEN}[INFO]${NC} $*"; }

if [ ! -d "$VENV_DIR" ]; then
  info "Criando ambiente virtual Python e instalando o pip-audit..."
  python3 -m venv "$VENV_DIR"
  "$VENV_DIR/bin/pip" install --quiet pip-audit
elif ! "$VENV_DIR/bin/pip" show pip-audit >/dev/null 2>&1; then
  "$VENV_DIR/bin/pip" install --quiet pip-audit
fi

info "Auditando api/requirements.txt contra o banco de vulnerabilidades conhecidas (PyPI Advisory / OSV)..."
"$VENV_DIR/bin/pip-audit" -r "$API_DIR/requirements.txt" | tee resultados/pip-audit.txt || true

echo
info "Resultado salvo em sast-sca/resultados/pip-audit.txt"
info "Repare: PyJWT e Starlette aparecem mesmo sem estar fixados diretamente como versão vulnerável só por nome --"
info "o pip-audit resolve a árvore de dependências transitivas, não só o que está escrito no requirements.txt."
