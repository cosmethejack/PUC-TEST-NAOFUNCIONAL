param(
    [string]$BaseUrl = "http://localhost:8010"
)

$ErrorActionPreference = "Continue"
$rootDir = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $rootDir "laudos\evidencias\seguranca"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

Write-Host "`n==========================================" -ForegroundColor Cyan
Write-Host " Auditoria de Segurança (DAST + SAST + SCA)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. DAST — OWASP ZAP (via Docker, usando a spec OpenAPI da API)
Write-Host "`n[1/3] DAST: OWASP ZAP (zap-api-scan.py -> /openapi.json)..." -ForegroundColor Yellow
$netName = "ingressos-perf-lab_ingressos-net"
$zapMount = "${outDir}:/zap/wrk:rw"
docker run --rm --network $netName -v $zapMount ghcr.io/zaproxy/zaproxy:stable `
    zap-api-scan.py -t http://ingressos-api:8000/openapi.json -f openapi `
    -r relatorio-zap.html -J relatorio-zap.json -I
if ($LASTEXITCODE -eq 0 -or $LASTEXITCODE -eq 2) {
    Write-Host "[OK] Relatório ZAP salvo em: $outDir\relatorio-zap.html" -ForegroundColor Green
} else {
    Write-Host "[WARN] OWASP ZAP retornou código $LASTEXITCODE (verifique Docker/rede $netName)." -ForegroundColor Yellow
}

# 2. SAST — Bandit (análise estática em api/)
Write-Host "`n[2/3] SAST: Bandit em api/..." -ForegroundColor Yellow
$banditOut = Join-Path $outDir "bandit-api.json"
$banditCmd = Get-Command bandit -ErrorAction SilentlyContinue
if ($banditCmd) {
    bandit -r (Join-Path $rootDir "api") -f json -o $banditOut
    Write-Host "[OK] Bandit salvo em: $banditOut" -ForegroundColor Green
} else {
    Write-Host "[INFO] Bandit não instalado no PATH. Para instalar: pip install bandit" -ForegroundColor Gray
}

# 3. SCA — pip-audit (dependências em api/requirements.txt)
Write-Host "`n[3/3] SCA: pip-audit em api/requirements.txt..." -ForegroundColor Yellow
$pipAuditOut = Join-Path $outDir "pip-audit.json"
$pipAuditCmd = Get-Command pip-audit -ErrorAction SilentlyContinue
if ($pipAuditCmd) {
    pip-audit -r (Join-Path $rootDir "api\requirements.txt") -f json -o $pipAuditOut
    Write-Host "[OK] pip-audit salvo em: $pipAuditOut" -ForegroundColor Green
} else {
    Write-Host "[INFO] pip-audit não instalado no PATH. Para instalar: pip install pip-audit" -ForegroundColor Gray
}

Write-Host "`nEvidências de auditoria em: $outDir" -ForegroundColor Cyan
exit 0
