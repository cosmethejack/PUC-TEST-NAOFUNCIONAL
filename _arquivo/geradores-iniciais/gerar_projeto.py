import os
import json

# 1. Criação da árvore de diretórios
dirs = [
    "infra/grafana/provisioning/datasources",
    "infra/grafana/provisioning/dashboards",
    "api/static",
    "k6"
]
for d in dirs:
    os.makedirs(d, exist_ok=True)

def write_file(path, content):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content.lstrip("\n"))
    print(f"[OK] Criado: {path}")

# 2. Arquivo .env (Painel de controle de conexões, CPU, RAM e Mock)
write_file(".env", """
# --- PORTAS ISOLADAS (Evita conflito com outros projetos) ---
API_PORT=8010
GRAFANA_PORT=3010
INFLUXDB_PORT=8087
PROMETHEUS_PORT=9091
CADVISOR_PORT=8082

# --- CAPACIDADE DO BANCO DE DADOS (PostgreSQL) ---
# Padrão ajustado para 100 conexões (altere para 20, 100 ou 200 conforme seu teste)
DB_MAX_CONNECTIONS=100
DB_SHARED_BUFFERS=256MB
DB_WORK_MEM=8MB
DB_CPUS=1.00
DB_MEMORY=1024M

# --- CAPACIDADE DA API (FastAPI - 2 workers) ---
# Regra de equilíbrio: (DB_POOL_SIZE + DB_MAX_OVERFLOW) * 2 workers < DB_MAX_CONNECTIONS
DB_POOL_SIZE=25
DB_MAX_OVERFLOW=15
DB_POOL_TIMEOUT=1.0
API_CPUS=1.00
API_MEMORY=512M

# --- CONFIGURAÇÃO DO MOCK DE PAGAMENTO & OTP ---
PAYMENT_LATENCY_MS=150
PAYMENT_FAIL_RATE=0.02
""")

# 3. infra/docker-compose.yml
write_file("infra/docker-compose.yml", """
name: ingressos-perf-lab

services:
  api:
    build: ../api
    container_name: ingressos-api
    ports:
      - "${API_PORT:-8010}:8000"
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgresql://user:pass@db:5432/ingressosdb
      DB_POOL_SIZE: ${DB_POOL_SIZE:-25}
      DB_MAX_OVERFLOW: ${DB_MAX_OVERFLOW:-15}
      DB_POOL_TIMEOUT: ${DB_POOL_TIMEOUT:-1.0}
      PAYMENT_LATENCY_MS: ${PAYMENT_LATENCY_MS:-150}
      PAYMENT_FAIL_RATE: ${PAYMENT_FAIL_RATE:-0.02}
    deploy:
      resources:
        limits:
          cpus: '${API_CPUS:-1.00}'
          memory: ${API_MEMORY:-512M}
    networks:
      - ingressos-net

  db:
    image: postgres:15-alpine
    container_name: ingressos-db
    environment:
      POSTGRES_DB: ingressosdb
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    command: >
      postgres
        -c max_connections=${DB_MAX_CONNECTIONS:-100}
        -c shared_buffers=${DB_SHARED_BUFFERS:-256MB}
        -c work_mem=${DB_WORK_MEM:-8MB}
        -c log_min_duration_statement=100
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d ingressosdb"]
      interval: 5s
      timeout: 5s
      retries: 10
    deploy:
      resources:
        limits:
          cpus: '${DB_CPUS:-1.00}'
          memory: ${DB_MEMORY:-1024M}
    networks:
      - ingressos-net

  influxdb:
    image: influxdb:1.8
    container_name: ingressos-influxdb
    ports:
      - "${INFLUXDB_PORT:-8087}:8086"
    environment:
      INFLUXDB_DB: k6
      INFLUXDB_HTTP_AUTH_ENABLED: "false"
    networks:
      - ingressos-net

  prometheus:
    image: prom/prometheus:latest
    container_name: ingressos-prometheus
    ports:
      - "${PROMETHEUS_PORT:-9091}:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.retention.time=2h'
    networks:
      - ingressos-net

  grafana:
    image: grafana/grafana:latest
    container_name: ingressos-grafana
    ports:
      - "${GRAFANA_PORT:-3010}:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
      GF_USERS_ALLOW_SIGN_UP: "false"
      GF_AUTH_ANONYMOUS_ENABLED: "true"
      GF_AUTH_ANONYMOUS_ORG_ROLE: Viewer
    volumes:
      - ./grafana/provisioning:/etc/grafana/provisioning:ro
    depends_on:
      - prometheus
      - influxdb
    networks:
      - ingressos-net

  cadvisor:
    image: gcr.io/cadvisor/cadvisor:latest
    container_name: ingressos-cadvisor
    privileged: true
    ports:
      - "${CADVISOR_PORT:-8082}:8080"
    volumes:
      - /:/rootfs:ro
      - /var/run:/var/run:ro
      - /sys:/sys:ro
      - /var/lib/docker/:/var/lib/docker:ro
    networks:
      - ingressos-net

networks:
  ingressos-net:
    driver: bridge
""")

# 4. infra/prometheus.yml
write_file("infra/prometheus.yml", """
global:
  scrape_interval: 5s
  evaluation_interval: 5s

scrape_configs:
  - job_name: 'cadvisor'
    static_configs:
      - targets: ['cadvisor:8080']
""")

# 5. Grafana Datasources & Dashboards Provisioning
write_file("infra/grafana/provisioning/datasources/datasources.yml", """
apiVersion: 1

datasources:
  - name: InfluxDB-k6
    type: influxdb
    access: proxy
    url: http://influxdb:8086
    database: k6
    isDefault: true
    editable: true

  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    editable: true
""")

write_file("infra/grafana/provisioning/dashboards/dashboards.yml", """
apiVersion: 1

providers:
  - name: 'Ingressos Performance'
    orgId: 1
    folder: 'Testes de Desempenho'
    type: file
    disableDeletion: false
    editable: true
    options:
      path: /etc/grafana/provisioning/dashboards
""")

dashboard = {
  "title": "Venda de Ingressos — Performance & Infraestrutura",
  "uid": "ingressos-perf-v1",
  "timezone": "browser",
  "refresh": "5s",
  "time": {"from": "now-15m", "to": "now"},
  "panels": [
    {
      "id": 1, "title": "Usuários Virtuais Ativos (VUs)", "type": "timeseries",
      "datasource": {"type": "influxdb", "uid": "InfluxDB-k6"},
      "gridPos": {"h": 8, "w": 8, "x": 0, "y": 0},
      "targets": [{"measurement": "vus", "select": [[{"type": "field", "params": ["value"]}, {"type": "last", "params": []}]], "groupBy": [{"type": "time", "params": ["$__interval"]}, {"type": "tag", "params": ["test_type"]}], "alias": "VUs ($tag_test_type)"}]
    },
    {
      "id": 2, "title": "Vazão — Requisições por Segundo (RPS)", "type": "timeseries",
      "datasource": {"type": "influxdb", "uid": "InfluxDB-k6"},
      "gridPos": {"h": 8, "w": 8, "x": 8, "y": 0},
      "targets": [{"measurement": "http_reqs", "select": [[{"type": "field", "params": ["value"]}, {"type": "count", "params": []}, {"type": "math", "params": [" / $__interval_ms * 1000"]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}, {"type": "tag", "params": ["test_type"]}], "alias": "RPS ($tag_test_type)"}]
    },
    {
      "id": 3, "title": "Taxa de Erros HTTP (%)", "type": "timeseries",
      "datasource": {"type": "influxdb", "uid": "InfluxDB-k6"},
      "gridPos": {"h": 8, "w": 8, "x": 16, "y": 0},
      "targets": [{"measurement": "http_req_failed", "select": [[{"type": "field", "params": ["value"]}, {"type": "mean", "params": []}, {"type": "math", "params": [" * 100"]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}, {"type": "tag", "params": ["test_type"]}], "alias": "Erro % ($tag_test_type)"}]
    },
    {
      "id": 4, "title": "Latência Global — p(50), p(95) e p(99) (ms)", "type": "timeseries",
      "datasource": {"type": "influxdb", "uid": "InfluxDB-k6"},
      "gridPos": {"h": 8, "w": 12, "x": 0, "y": 8},
      "targets": [
        {"measurement": "http_req_duration", "select": [[{"type": "field", "params": ["value"]}, {"type": "percentile", "params": [50]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}], "alias": "p(50)"},
        {"measurement": "http_req_duration", "select": [[{"type": "field", "params": ["value"]}, {"type": "percentile", "params": [95]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}], "alias": "p(95)"},
        {"measurement": "http_req_duration", "select": [[{"type": "field", "params": ["value"]}, {"type": "percentile", "params": [99]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}], "alias": "p(99)"}
      ]
    },
    {
      "id": 5, "title": "Latência p(95) por Etapa do Funil (ms)", "type": "timeseries",
      "datasource": {"type": "influxdb", "uid": "InfluxDB-k6"},
      "gridPos": {"h": 8, "w": 12, "x": 12, "y": 8},
      "targets": [{"measurement": "response_time_by_endpoint", "select": [[{"type": "field", "params": ["value"]}, {"type": "percentile", "params": [95]}]], "groupBy": [{"type": "time", "params": ["$__interval"]}, {"type": "tag", "params": ["endpoint"]}], "alias": "$tag_endpoint"}]
    },
    {
      "id": 6, "title": "CPU dos Contêineres (Cores)", "type": "timeseries",
      "datasource": {"type": "prometheus", "uid": "Prometheus"},
      "gridPos": {"h": 8, "w": 12, "x": 0, "y": 16},
      "targets": [{"expr": "rate(container_cpu_usage_seconds_total{name=~\"ingressos-api|ingressos-db\"}[30s])", "legendFormat": "{{name}}"}]
    },
    {
      "id": 7, "title": "Memória RAM dos Contêineres (MB)", "type": "timeseries",
      "datasource": {"type": "prometheus", "uid": "Prometheus"},
      "gridPos": {"h": 8, "w": 12, "x": 12, "y": 16},
      "targets": [{"expr": "container_memory_usage_bytes{name=~\"ingressos-api|ingressos-db\"} / 1024 / 1024", "legendFormat": "{{name}}"}]
    }
  ]
}
write_file("infra/grafana/provisioning/dashboards/ingressos-perf-dashboard.json", json.dumps(dashboard, indent=2))

# 6. Scripts PowerShell para Windows (setup.ps1 e teardown.ps1)
write_file("infra/setup.ps1", """
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "[INFO] Construindo imagem da API..." -ForegroundColor Green
docker compose --env-file ../.env build api

Write-Host "[INFO] Subindo conteineres..." -ForegroundColor Green
docker compose --env-file ../.env up -d

Write-Host "[INFO] Aguardando PostgreSQL..." -ForegroundColor Yellow
do {
    Start-Sleep -Seconds 2
    docker compose --env-file ../.env exec -T db pg_isready -U user -d ingressosdb 2>$null | Out-Null
} until ($LASTEXITCODE -eq 0)

Write-Host "[INFO] Aguardando API..." -ForegroundColor Yellow
do {
    Start-Sleep -Seconds 2
    try {
        $resp = Invoke-WebRequest -Uri "http://localhost:8010/health" -UseBasicParsing -TimeoutSec 2
        $ok = ($resp.StatusCode -eq 200)
    } catch {
        $ok = $false
    }
} until ($ok)

Write-Host "[INFO] Populando banco de dados (Eventos + 100.000 ingressos historicos)..." -ForegroundColor Green
docker compose --env-file ../.env exec -T api python seed.py

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " AMBIENTE PRONTO!" -ForegroundColor Cyan
Write-Host " Site HML (Ingressos) -> http://localhost:8010" -ForegroundColor White
Write-Host " Swagger API          -> http://localhost:8010/docs" -ForegroundColor White
Write-Host " Grafana              -> http://localhost:3010 (admin/admin)" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan
""")

write_file("infra/teardown.ps1", """
Set-Location $PSScriptRoot
docker compose --env-file ../.env down -v
Write-Host "[INFO] Ambiente e volumes removidos com sucesso." -ForegroundColor Green
""")

print("\n[SUCESSO] Infraestrutura criada! Aguardando scripts da API e k6.")