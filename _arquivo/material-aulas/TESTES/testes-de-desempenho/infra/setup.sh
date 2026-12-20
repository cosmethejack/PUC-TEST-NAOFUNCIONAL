#!/usr/bin/env bash
# setup.sh — Sobe toda a infraestrutura e prepara o banco para a aula prática.
# Execute a partir da pasta infra/:  ./setup.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()    { echo -e "${GREEN}[INFO]${NC} $*"; }
warning() { echo -e "${YELLOW}[WARN]${NC} $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

# --------------------------------------------------------------------------- #
# 1. Pré-requisitos
# --------------------------------------------------------------------------- #
command -v docker  >/dev/null 2>&1 || error "Docker não encontrado. Instale: https://docs.docker.com/get-docker/"
command -v docker compose >/dev/null 2>&1 || \
  command -v docker-compose >/dev/null 2>&1 || \
  error "docker compose não encontrado. Atualize o Docker Desktop."
command -v k6 >/dev/null 2>&1 || error "k6 não encontrado. Instale: https://grafana.com/docs/k6/latest/set-up/install-k6/"

COMPOSE="docker compose"
command -v docker compose >/dev/null 2>&1 || COMPOSE="docker-compose"

# --------------------------------------------------------------------------- #
# 2. Build e start dos serviços
# --------------------------------------------------------------------------- #
info "Construindo imagem da API..."
$COMPOSE build api

info "Subindo serviços (DB, InfluxDB, Prometheus, Grafana, cAdvisor)..."
$COMPOSE up -d

# --------------------------------------------------------------------------- #
# 3. Aguardar PostgreSQL ficar pronto
# --------------------------------------------------------------------------- #
info "Aguardando PostgreSQL ficar saudável..."
MAX_TRIES=30
COUNT=0
until $COMPOSE exec -T db pg_isready -U user -d testdb >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  if [ "$COUNT" -ge "$MAX_TRIES" ]; then
    error "PostgreSQL não respondeu após ${MAX_TRIES} tentativas. Verifique os logs: docker compose logs db"
  fi
  echo -n "."
  sleep 2
done
echo ""
info "PostgreSQL pronto."

# --------------------------------------------------------------------------- #
# 4. Aguardar API ficar pronta
# --------------------------------------------------------------------------- #
info "Aguardando API ficar saudável..."
COUNT=0
until curl -sf http://localhost:8000/health >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  if [ "$COUNT" -ge "$MAX_TRIES" ]; then
    error "API não respondeu após ${MAX_TRIES} tentativas. Verifique: docker compose logs api"
  fi
  echo -n "."
  sleep 2
done
echo ""
info "API pronta."

# --------------------------------------------------------------------------- #
# 5. Seed do banco de dados
# --------------------------------------------------------------------------- #
info "Executando seed (100.000 usuários)..."
$COMPOSE exec -T api python seed.py
info "Seed concluído."

# --------------------------------------------------------------------------- #
# 6. Resumo dos endpoints
# --------------------------------------------------------------------------- #
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║        INFRAESTRUTURA PRONTA PARA A AULA             ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  API (Swagger)   →  http://localhost:8000/docs       ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  Grafana         →  http://localhost:3001  (admin)   ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  Prometheus      →  http://localhost:9090             ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  cAdvisor        →  http://localhost:8081             ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  InfluxDB        →  http://localhost:8086             ${GREEN}║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Para rodar os testes k6 (da pasta k6/):             ${GREEN}║${NC}"
echo -e "${GREEN}║${NC} k6 run --out influxdb=http://localhost:8086/k6 load-test.js    ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}                                         ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
