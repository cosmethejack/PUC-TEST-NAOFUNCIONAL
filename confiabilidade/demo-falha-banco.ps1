param(
    [string]$BaseUrl = "http://localhost:8010",
    [int]$QuedaSegundos = 15,
    [int]$AquecimentoSegundos = 35
)

$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {

$OutDir = Join-Path $PSScriptRoot "resultados"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# 1. Pré-requisitos
try {
    $resp = Invoke-WebRequest -Uri "$BaseUrl/health" -UseBasicParsing -TimeoutSec 3
    if ($resp.StatusCode -ne 200) { throw "Health retornou $($resp.StatusCode)" }
} catch {
    Write-Error "API fora do ar em $BaseUrl. Suba o ambiente antes com: .\infra\setup.ps1"
    exit 1
}

docker inspect ingressos-db 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Error "Contêiner 'ingressos-db' não encontrado. Suba o ambiente antes com: .\infra\setup.ps1"
    exit 1
}

$k6Json = Join-Path $OutDir "k6-bruto.json"
$k6Log = Join-Path $OutDir "k6-resumo.txt"
$k6Err = Join-Path $OutDir "k6-stderr.txt"
$scriptK6 = Join-Path $PSScriptRoot "k6\falha-banco.js"

# Verifica se InfluxDB está acessível na porta 8087
$k6Args = @("run", "--quiet", "--out", "`"json=$k6Json`"", "-e", "BASE_URL=$BaseUrl")
try {
    $ping = Invoke-WebRequest -Uri "http://localhost:8087/ping" -UseBasicParsing -TimeoutSec 2
    if ($ping.StatusCode -eq 204 -or $ping.StatusCode -eq 200) {
        $k6Args += @("--out", "influxdb=http://localhost:8087/k6")
    }
} catch {
    # segue sem influxdb
}
$k6Args += "`"$scriptK6`""

Write-Host "-> Iniciando carga nominal de confiabilidade (15 VUs, ~2m30s)..." -ForegroundColor Cyan
$k6Proc = Start-Process -FilePath "k6" -ArgumentList $k6Args -RedirectStandardOutput $k6Log -RedirectStandardError $k6Err -PassThru -NoNewWindow

try {
    Start-Sleep -Seconds $AquecimentoSegundos

    $inicioUnix = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $inicioUnix | Out-File -FilePath (Join-Path $OutDir "inicio-falha.txt") -Encoding ascii -NoNewline
    Write-Host "-> $(Get-Date -Format 'HH:mm:ss') FALHA: derrubando PostgreSQL (docker stop ingressos-db)" -ForegroundColor Red
    docker stop ingressos-db | Out-Null

    Start-Sleep -Seconds $QuedaSegundos

    $fimUnix = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $fimUnix | Out-File -FilePath (Join-Path $OutDir "fim-falha.txt") -Encoding ascii -NoNewline
    Write-Host "-> $(Get-Date -Format 'HH:mm:ss') REPARO: religando PostgreSQL (docker start ingressos-db)" -ForegroundColor Green
    docker start ingressos-db | Out-Null

    Write-Host "-> Aguardando k6 finalizar a janela de recuperação..." -ForegroundColor Yellow
    $k6Proc.WaitForExit()
} finally {
    # Garante que o banco nunca fique desligado em caso de interrupção
    docker start ingressos-db 2>$null | Out-Null
    if ($k6Proc -and -not $k6Proc.HasExited) {
        Stop-Process -Id $k6Proc.Id -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "-> Teste concluído. Analisando resultados..." -ForegroundColor Cyan
python (Join-Path $PSScriptRoot "analisar.py") $OutDir
} finally {
    Pop-Location
}
