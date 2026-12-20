#!/usr/bin/env bash
# teardown.sh — Para e remove o contêiner do atendente.
# (Não desliga o Ollama: ele roda nativo no host — encerre com Ctrl+C no terminal do 'ollama serve'.)
# Execute a partir da pasta infra/:  ./teardown.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

GREEN='\033[0;32m'
NC='\033[0m'

info() { echo -e "${GREEN}[INFO]${NC} $*"; }

COMPOSE="docker compose"
command -v docker compose >/dev/null 2>&1 || COMPOSE="docker-compose"

info "Parando e removendo o contêiner do atendente..."
$COMPOSE down -v 2>/dev/null || true

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║        Atendente removido com sucesso        ║${NC}"
echo -e "${GREEN}║  O Ollama continua rodando no host (Ctrl+C).  ║${NC}"
echo -e "${GREEN}║  Para subir novamente: ./setup.sh             ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════╝${NC}"
