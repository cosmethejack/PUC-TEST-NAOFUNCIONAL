#!/usr/bin/env bash
# Demo de Confiabilidade: carga normal + o banco cai por 15 s + volta.
# Pré-requisito: ambiente do Encontro 2 no ar (testes-de-desempenho/infra/setup.sh).
# Uso:  ./demo-falha-banco.sh            (queda de 15 s, padrão)
#       QUEDA=30 ./demo-falha-banco.sh   (queda de 30 s)
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
QUEDA="${QUEDA:-15}"
OUT="$DIR/resultados"
mkdir -p "$OUT"

curl -sf http://localhost:8000/health >/dev/null || { echo "API fora do ar. Rode antes: testes-de-desempenho/infra/setup.sh"; exit 1; }
docker inspect db-demo >/dev/null 2>&1 || { echo "Contêiner db-demo não encontrado."; exit 1; }

echo "→ Iniciando carga normal (15 usuários, ~2,5 min)..."
k6 run --quiet --out json="$OUT/k6-bruto.json" \
  $( curl -sf http://localhost:8086/ping >/dev/null 2>&1 && echo "--out influxdb=http://localhost:8086/k6" ) \
  "$DIR/k6/falha-banco.js" > "$OUT/k6-resumo.txt" 2>&1 &
K6=$!
# Se algo der errado no meio (ex.: docker falhar), não deixa o k6 rodando sozinho e religa o banco
trap 'kill $K6 2>/dev/null; docker start db-demo >/dev/null 2>&1 || true' ERR INT

sleep 45
echo "→ $(date +%H:%M:%S)  FALHA: derrubando o banco (docker stop db-demo)"
date +%s > "$OUT/inicio-falha.txt"
docker stop db-demo >/dev/null
sleep "$QUEDA"
echo "→ $(date +%H:%M:%S)  REPARO: ligando o banco de novo (docker start db-demo)"
date +%s > "$OUT/fim-falha.txt"
docker start db-demo >/dev/null

wait $K6 || true
echo "→ Teste concluído. Analisando..."
python3 "$DIR/analisar.py" "$OUT"
