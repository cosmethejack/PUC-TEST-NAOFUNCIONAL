$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

# Verifica se o Docker está rodando (checagem instantânea do pipe antes de chamar docker info)
$ErrorActionPreference = "Continue"
$pipeOk = Test-Path "\\.\pipe\dockerDesktopLinuxEngine"
if ($pipeOk) {
    cmd /c "docker ps -q >nul 2>&1"
    $dockerReady = ($LASTEXITCODE -eq 0)
} else {
    $dockerReady = $false
}

if (-not $dockerReady) {
    $running = Get-Process "Docker Desktop" -ErrorAction SilentlyContinue
    if ($running) {
        Write-Host "[WARN] Docker Engine indisponível. Reiniciando Docker Desktop..." -ForegroundColor Yellow
        Get-Process "*Docker*" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 3
    } else {
        Write-Host "[WARN] Docker Desktop fechado. Iniciando..." -ForegroundColor Yellow
    }
    Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    Write-Host "[INFO] Aguardando Docker Engine" -NoNewline -ForegroundColor Yellow
    $tentativas = 0
    do {
        Start-Sleep -Seconds 2
        Write-Host "." -NoNewline -ForegroundColor Yellow
        $tentativas++
        if (Test-Path "\\.\pipe\dockerDesktopLinuxEngine") {
            cmd /c "docker ps -q >nul 2>&1"
            if ($LASTEXITCODE -eq 0) { break }
        }
    } while ($tentativas -lt 45)
    Write-Host ""
    if ($tentativas -ge 45) {
        Write-Host "[ERRO] Docker Engine não respondeu em 90s. Verifique o Docker Desktop / WSL2." -ForegroundColor Red
        exit 1
    }
    Write-Host "[INFO] Docker Desktop pronto!" -ForegroundColor Green
}
$ErrorActionPreference = "Stop"

$imgExists = docker images -q ingressos-perf-lab-api
if (-not $imgExists) {
    Write-Host "[INFO] Construindo imagem da API..." -ForegroundColor Green
    docker compose --env-file ../.env build api
}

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
    }
    catch {
        $ok = $false
    }
} until ($ok)

# Garante que os arquivos locais mais recentes estejam ativos mesmo se o docker build falhar por rede/TLS
try {
    $deep = Invoke-WebRequest -Uri "http://localhost:8010/health/deep" -UseBasicParsing -TimeoutSec 2
} catch {
    Write-Host "[INFO] Sincronizando api/main.py e api/static/index.html no contêiner..." -ForegroundColor Yellow
    docker cp ../api/main.py ingressos-api:/app/main.py
    docker cp ../api/static/index.html ingressos-api:/app/static/index.html
    docker compose --env-file ../.env restart api
    do {
        Start-Sleep -Seconds 2
        try {
            $resp2 = Invoke-WebRequest -Uri "http://localhost:8010/health/deep" -UseBasicParsing -TimeoutSec 2
            $ok2 = ($resp2.StatusCode -eq 200)
        } catch {
            $ok2 = $false
        }
    } until ($ok2)
}

Write-Host "[INFO] Populando banco de dados (Eventos + 100.000 ingressos historicos)..." -ForegroundColor Green
docker compose --env-file ../.env exec -T api python seed.py

Write-Host "[INFO] Validando InfluxDB e Grafana..." -ForegroundColor Yellow
for ($i = 0; $i -lt 15; $i++) {
    try {
        $p1 = (Invoke-WebRequest -Uri "http://localhost:8087/ping" -UseBasicParsing -TimeoutSec 2).StatusCode
        $p2 = (Invoke-WebRequest -Uri "http://localhost:3010/api/health" -UseBasicParsing -TimeoutSec 2).StatusCode
        if ($p1 -eq 204 -and $p2 -eq 200) { break }
    } catch {}
    Start-Sleep -Seconds 2
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " AMBIENTE PRONTO!" -ForegroundColor Cyan
Write-Host " Site HML (Ingressos) -> http://localhost:8010" -ForegroundColor White
Write-Host " Swagger API          -> http://localhost:8010/docs" -ForegroundColor White
Write-Host " Grafana (Dashboard)  -> http://localhost:3010/d/ingressos-perf-v1 (admin/admin)" -ForegroundColor White
Write-Host " Prometheus           -> http://localhost:9091" -ForegroundColor White
Write-Host " cAdvisor             -> http://localhost:8082/containers/" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan