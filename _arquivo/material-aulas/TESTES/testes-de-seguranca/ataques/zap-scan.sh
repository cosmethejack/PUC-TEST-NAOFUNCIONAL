#!/usr/bin/env bash
# Varredura automatizada com OWASP ZAP — modo API Scan
# Usa a spec OpenAPI da FastAPI (/openapi.json) para guiar a varredura
set -euo pipefail

BASE_URL="http://localhost:8001"
REPORT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/relatorio/zap"
NETWORK="seg-demo-net"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()    { echo -e "${GREEN}[INFO]${NC} $*"; }
warning() { echo -e "${YELLOW}[WARN]${NC} $*"; }

mkdir -p "$REPORT_DIR"

# Verifica se a API está no ar
curl -sf "$BASE_URL/health" >/dev/null || {
  echo "API não está respondendo em $BASE_URL — suba o ambiente primeiro: cd infra && ./setup.sh"
  exit 1
}

info "Iniciando varredura OWASP ZAP (API scan via OpenAPI spec)..."
info "Relatório será salvo em: $REPORT_DIR/"
echo ""

# ZAP API scan: usa o openapi.json gerado automaticamente pelo FastAPI
# -t  = URL alvo
# -f  = formato da spec (openapi)
# -r  = relatório HTML de saída
# -J  = relatório JSON de saída
# -I  = ignorar erros não críticos (não falha o script se encontrar apenas alertas)
# -z  = opções adicionais do ZAP
docker run --rm \
  --network "$NETWORK" \
  -v "$REPORT_DIR:/zap/wrk:rw" \
  ghcr.io/zaproxy/zaproxy:stable \
  zap-api-scan.py \
    -t "http://api-seg:8000/openapi.json" \
    -f openapi \
    -r relatorio-zap.html \
    -J relatorio-zap.json \
    -I \
    -z "-config api.addrs.addr.name=.* -config api.addrs.addr.regex=true"

echo ""
info "Varredura concluída."
info "Abrir relatório: open $REPORT_DIR/relatorio-zap.html"
echo ""
echo -e "${YELLOW}Níveis de alerta:${NC}"
echo "  HIGH   (vermelho)  → exploração imediata com alto impacto"
echo "  MEDIUM (laranja)   → vulnerabilidade confirmada, impacto moderado"
echo "  LOW    (amarelo)   → problema real, menor impacto"
echo "  INFO   (azul)      → informação coletada — útil com contexto"
