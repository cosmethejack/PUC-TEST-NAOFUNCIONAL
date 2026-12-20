#!/usr/bin/env bash
# setup.sh — Sobe a API vulnerável e o banco para a aula de segurança.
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
command -v docker >/dev/null 2>&1 || error "Docker não encontrado. Instale: https://docs.docker.com/get-docker/"
command -v docker compose >/dev/null 2>&1 || \
  command -v docker-compose >/dev/null 2>&1 || \
  error "docker compose não encontrado. Atualize o Docker Desktop."

COMPOSE="docker compose"
command -v docker compose >/dev/null 2>&1 || COMPOSE="docker-compose"

# --------------------------------------------------------------------------- #
# 2. Pré-baixar imagem do ZAP (evita espera silenciosa na primeira execução)
# --------------------------------------------------------------------------- #
info "Baixando imagem do OWASP ZAP (pode demorar na primeira vez — ~600 MB)..."
docker pull ghcr.io/zaproxy/zaproxy:stable

# --------------------------------------------------------------------------- #
# 3. Build e start
# --------------------------------------------------------------------------- #
info "Construindo imagem da API vulnerável..."
$COMPOSE build api

info "Subindo serviços (API + PostgreSQL)..."
$COMPOSE up -d

# --------------------------------------------------------------------------- #
# 3. Aguardar PostgreSQL
# --------------------------------------------------------------------------- #
info "Aguardando PostgreSQL ficar saudável..."
MAX_TRIES=30
COUNT=0
until $COMPOSE exec -T db pg_isready -U user -d testdb >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  [ "$COUNT" -ge "$MAX_TRIES" ] && error "PostgreSQL não respondeu. Verifique: docker compose logs db"
  echo -n "."
  sleep 2
done
echo ""
info "PostgreSQL pronto."

# --------------------------------------------------------------------------- #
# 4. Aguardar API
# --------------------------------------------------------------------------- #
info "Aguardando API ficar saudável..."
COUNT=0
until curl -sf http://localhost:8001/health >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  [ "$COUNT" -ge "$MAX_TRIES" ] && error "API não respondeu. Verifique: docker compose logs api"
  echo -n "."
  sleep 2
done
echo ""
info "API pronta."

# --------------------------------------------------------------------------- #
# 5. Seed
# --------------------------------------------------------------------------- #
info "Carregando dados de seed (usuários e pedidos)..."
$COMPOSE exec -T api python seed.py
info "Seed concluído."

# --------------------------------------------------------------------------- #
# 6. Resumo
# --------------------------------------------------------------------------- #
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   AULA DE TESTES DE SEGURANÇA — AMBIENTE PRONTO         ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  API (Swagger)  →  http://localhost:8001/docs           ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  PostgreSQL     →  localhost:5432  (user/pass/testdb)   ${GREEN}║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Usuários do seed:                                      ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    admin       / admin123  (role: admin)                ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    joao.silva  / pizza123                               ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    maria.souza / beatriz42                              ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    pedro.alves / 123456                                 ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ana.costa   / senha123                               ${GREEN}║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Scripts de ataque (da pasta testes-de-segurança/):    ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/01-sql-injection.sh                        ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/02-idor-pedido.sh                          ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/03-brute-force.sh                          ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/04-admin-sem-auth.sh                       ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/05-headers.sh                              ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/06-dados-sensiveis.sh                      ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/zap-scan.sh  (requer Docker)               ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
