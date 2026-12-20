#!/usr/bin/env bash
# setup.sh — Sobe o atendente vulnerável e prepara o LLM local (Ollama) para a aula.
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
error()   { echo -e "${RED}[ERRO]${NC} $*"; exit 1; }

MODELO="${OLLAMA_MODELO:-llama3.2:3b}"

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
# 2. Ollama nativo (LLM local com aceleração Metal no Mac)
# --------------------------------------------------------------------------- #
if ! command -v ollama >/dev/null 2>&1; then
  warning "Ollama não encontrado. Instale com:  brew install ollama"
  error "Após instalar, rode 'ollama serve' em outro terminal e execute ./setup.sh de novo."
fi

if ! curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
  warning "Ollama não está respondendo em http://localhost:11434"
  warning "Abra outro terminal e rode:  ollama serve"
  error "Depois execute ./setup.sh novamente."
fi
info "Ollama está no ar em http://localhost:11434"

info "Baixando o modelo '$MODELO' (na primeira vez pode levar alguns minutos)..."
ollama pull "$MODELO"

# --------------------------------------------------------------------------- #
# 3. Build e start da aplicação
# --------------------------------------------------------------------------- #
info "Construindo a imagem do atendente..."
OLLAMA_MODELO="$MODELO" $COMPOSE build app

info "Subindo o atendente (FastAPI + Ollama do host)..."
OLLAMA_MODELO="$MODELO" $COMPOSE up -d

# --------------------------------------------------------------------------- #
# 4. Aguardar a aplicação
# --------------------------------------------------------------------------- #
info "Aguardando a API ficar saudável..."
MAX_TRIES=30
COUNT=0
until curl -sf http://localhost:8002/health >/dev/null 2>&1; do
  COUNT=$((COUNT + 1))
  [ "$COUNT" -ge "$MAX_TRIES" ] && error "API não respondeu. Verifique: docker compose logs app"
  echo -n "."
  sleep 2
done
echo ""
info "API pronta."

# --------------------------------------------------------------------------- #
# 5. Resumo
# --------------------------------------------------------------------------- #
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   AULA OWASP LLM TOP 10 — AMBIENTE PRONTO                ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Atendente (Swagger) → http://localhost:8002/docs       ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  LLM local (Ollama)  → http://localhost:11434           ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  Modelo              → $MODELO                            ${GREEN}║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  Scripts de ataque (da pasta testes-llm-owasp/):        ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/LLM01-prompt-injection.sh                   ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/LLM07-system-prompt-leakage.sh              ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/LLM06-excessive-agency.sh                   ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}    ./ataques/LLM05-improper-output-handling.sh           ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
