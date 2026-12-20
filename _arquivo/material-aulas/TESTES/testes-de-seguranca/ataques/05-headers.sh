#!/usr/bin/env bash
# Demonstração de Headers de Segurança Ausentes — OWASP A05
# Vulnerabilidade V7: a API não adiciona nenhum header de proteção nas respostas
set -euo pipefail

BASE_URL="http://localhost:8001"

sep() { echo -e "\n\033[1;33m─── $* ───\033[0m\n"; }

sep "1. Headers reais da resposta da API"
curl -s -D - -o /dev/null "$BASE_URL/health"

sep "2. Headers de segurança esperados — todos AUSENTES"
echo "┌──────────────────────────────────────┬──────────────────────────────────────┐"
echo "│ Header                               │ Valor recomendado                    │"
echo "├──────────────────────────────────────┼──────────────────────────────────────┤"
echo "│ X-Content-Type-Options               │ nosniff                              │"
echo "│ X-Frame-Options                      │ DENY                                 │"
echo "│ Content-Security-Policy              │ default-src 'self'                   │"
echo "│ Strict-Transport-Security            │ max-age=31536000; includeSubDomains  │"
echo "│ Referrer-Policy                      │ no-referrer                          │"
echo "│ Permissions-Policy                   │ geolocation=(), camera=()            │"
echo "└──────────────────────────────────────┴──────────────────────────────────────┘"

sep "3. CORS: testando se a API aceita qualquer origem"
echo "Enviando Origin: https://site-malicioso.com.br"
curl -s -D - -o /dev/null \
  -H "Origin: https://site-malicioso.com.br" \
  "$BASE_URL/health"
echo ""
echo "Se a resposta contiver 'Access-Control-Allow-Origin: *' ou o domínio do atacante,"
echo "scripts de terceiros podem fazer requisições autenticadas no nome do usuário."

sep "4. Informações sensíveis nos headers de servidor"
echo "O header 'Server' pode revelar versão do software usado (facilita fingerprinting):"
curl -s -D - -o /dev/null "$BASE_URL/health" | grep -i "server\|x-powered-by\|via" || echo "(nenhum header de servidor visível — bom sinal)"

sep "Resultado"
echo "A ausência de headers de segurança não é uma vulnerabilidade de exploração imediata,"
echo "mas remove camadas de defesa que limitam o impacto de outros ataques (XSS, clickjacking)."
echo "Causa:    sem middleware de headers na aplicação FastAPI."
echo "Correção: adicionar middleware que injete os headers recomendados em toda resposta."
echo ""
echo "Exemplo em FastAPI:"
echo '  @app.middleware("http")'
echo '  async def security_headers(request, call_next):'
echo '      response = await call_next(request)'
echo '      response.headers["X-Content-Type-Options"] = "nosniff"'
echo '      response.headers["X-Frame-Options"] = "DENY"'
echo '      return response'
