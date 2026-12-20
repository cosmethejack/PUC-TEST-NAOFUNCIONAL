#!/bin/bash
cd "$(dirname "$0")"
echo "▶ Parando containers..."
docker compose down
echo "✅ Ambiente encerrado."
