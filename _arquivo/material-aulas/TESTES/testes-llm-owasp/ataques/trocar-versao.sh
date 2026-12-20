#!/usr/bin/env bash
# trocar-versao.sh — Alterna entre a versão vulnerável e a corrigida do atendente.
# Execute a partir da raiz de testes-llm-owasp/:
#   ./ataques/trocar-versao.sh vulneravel
#   ./ataques/trocar-versao.sh corrigido
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR/../app"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERRO]${NC} $*"; exit 1; }

VERSAO="${1:-}"
[ -z "$VERSAO" ] && error "Uso: $0 [vulneravel|corrigido]"

case "$VERSAO" in
  vulneravel) MODULO="main_vulneravel" ;;
  corrigido)  MODULO="main_corrigido" ;;
  *) error "Opção inválida: '$VERSAO'. Use 'vulneravel' ou 'corrigido'." ;;
esac

info "Ativando versão: $VERSAO ($MODULO.py)..."
cat > "$APP_DIR/main.py" <<EOF
"""main.py — versão ATIVA (gerenciado por trocar-versao.sh). Não edite à mão."""
from $MODULO import app  # noqa: F401
EOF

info "Aguardando o uvicorn recarregar automaticamente..."
sleep 3

MAX=15
COUNT=0
until curl -sf http://localhost:8002/health >/dev/null 2>&1; do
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
echo -e "${GREEN}║  VERSÃO: VULNERÁVEL — os ataques funcionam normalmente   ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Execute os ataques do Bloco 3 para demonstrar as falhas${GREEN}║${NC}"
else
echo -e "${GREEN}║  VERSÃO: CORRIGIDA — os ataques devem ser bloqueados      ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Execute os ataques do Bloco 3 para confirmar a mitigação${GREEN}║${NC}"
fi
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
