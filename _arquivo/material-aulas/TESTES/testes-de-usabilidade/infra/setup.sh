#!/bin/bash
set -e

echo "=== PizzaExpress - Testes de Usabilidade ==="
echo ""

# Check dependencies
for cmd in docker node npm; do
  if ! command -v $cmd &> /dev/null; then
    echo "ERRO: $cmd não encontrado. Instale antes de continuar."
    exit 1
  fi
done

cd "$(dirname "$0")"

echo "▶ Subindo containers..."
docker compose up --build -d

echo "▶ Aguardando API..."
until curl -sf http://localhost:8000/health > /dev/null; do sleep 2; done

echo ""
echo "✅ Ambiente pronto!"
echo ""
echo "  Versão COM problemas de UX:  http://localhost:3000"
echo "  Versão COM boas práticas:    http://localhost:3001"
echo "  API (Swagger):               http://localhost:8000/docs"
echo ""
echo "Para parar: docker compose down"
