#!/usr/bin/env bash
# rodar-sast.sh — SAST com Bandit sobre o código-fonte da API (sem precisar dela no ar).
# Execute a partir desta pasta: ./rodar-sast.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
API_DIR="../api"
VENV_DIR=".venv"

GREEN='\033[0;32m'
NC='\033[0m'
info() { echo -e "${GREEN}[INFO]${NC} $*"; }

if [ ! -d "$VENV_DIR" ]; then
  info "Criando ambiente virtual Python e instalando o Bandit..."
  python3 -m venv "$VENV_DIR"
  "$VENV_DIR/bin/pip" install --quiet bandit
fi

info "Analisando api/main.py (versão vulnerável usada pela API no ar)..."
"$VENV_DIR/bin/bandit" "$API_DIR/main.py" -f txt | tee resultados/bandit-main.txt || true

echo
info "Analisando api/main_corrigido.py (versão com as correções aplicadas)..."
"$VENV_DIR/bin/bandit" "$API_DIR/main_corrigido.py" -f txt | tee resultados/bandit-main_corrigido.txt || true

echo
info "Resultados salvos em sast-sca/resultados/"
