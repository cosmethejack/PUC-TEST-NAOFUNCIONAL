#!/usr/bin/env bash
# trocar-versao.sh — Alterna entre a versão vulnerável e a corrigida da API
# Execute a partir da raiz de testes-de-segurança/:
#   ./ataques/trocar-versao.sh vulneravel
#   ./ataques/trocar-versao.sh corrigido
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$SCRIPT_DIR/../api"
INFRA_DIR="$SCRIPT_DIR/../infra"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERRO]${NC} $*"; exit 1; }

VERSAO="${1:-}"
[ -z "$VERSAO" ] && error "Uso: $0 [vulneravel|corrigido]"

COMPOSE="docker compose"
command -v docker compose >/dev/null 2>&1 || COMPOSE="docker-compose"

case "$VERSAO" in
  vulneravel)
    info "Ativando versão VULNERÁVEL (main.py original com V1–V7)..."
    cp "$API_DIR/main_vulneravel.py" "$API_DIR/main.py"
    info "Recarregando seed com senhas em plaintext..."
    (cd "$INFRA_DIR" && $COMPOSE exec -T api python seed.py)
    ;;
  corrigido)
    info "Ativando versão CORRIGIDA (main_corrigido.py com todas as correções)..."
    cp "$API_DIR/main_corrigido.py" "$API_DIR/main.py"
    info "Recarregando seed com senhas hasheadas (bcrypt)..."
    (cd "$INFRA_DIR" && $COMPOSE exec -T api python seed_corrigido.py)
    ;;
  *)
    error "Opção inválida: '$VERSAO'. Use 'vulneravel' ou 'corrigido'."
    ;;
esac

info "Aguardando uvicorn recarregar automaticamente..."
sleep 3

MAX=15
COUNT=0
until curl -sf http://localhost:8001/health >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  [ "$COUNT" -ge "$MAX" ] && error "API não respondeu após o reload."
  echo -n "."
  sleep 1
done
echo ""

info "API recarregada. Versão ativa: $VERSAO"
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
if [ "$VERSAO" = "vulneravel" ]; then
echo -e "${GREEN}║  VERSÃO: VULNERÁVEL — ataques funcionam normalmente      ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Rode os ataques de ./ataques/ para ver as falhas ${GREEN}║${NC}"
else
echo -e "${GREEN}║  VERSÃO: CORRIGIDA — ataques devem ser bloqueados         ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Rode os ataques de novo para confirmar a correção ${GREEN}║${NC}"
fi
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
