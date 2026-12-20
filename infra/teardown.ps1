Set-Location $PSScriptRoot
docker compose --env-file ../.env down -v
Write-Host "[INFO] Ambiente e volumes removidos com sucesso." -ForegroundColor Green
