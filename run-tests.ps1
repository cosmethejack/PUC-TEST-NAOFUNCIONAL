param(
    [ValidateSet(
        "load", "stress", "spike", "soak", "volume",
        "desempenho", "confiabilidade",
        "fluxo", "usabilidade", "acessibilidade", "seguranca", "seguranca-audit",
        "regressao"
    )]
    [string]$Tag = "regressao",
    [string]$BaseUrl = "http://localhost:8010",
    [switch]$ListTags,
    [switch]$SemPausa,
    [switch]$ResetBaseline,
    [switch]$SemBrowser
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
. (Join-Path $PSScriptRoot "infra\auto-fix.ps1")

if ($ListTags) {
    Write-Host "TAGs disponiveis no TicketLab (Testes Nao Funcionais):" -ForegroundColor Cyan
    Write-Host "  load            -> k6 Load Test (carga nominal)"
    Write-Host "  stress          -> k6 Stress Test (ate 250 VUs)"
    Write-Host "  spike           -> k6 Spike Test (pico subito 300 VUs)"
    Write-Host "  soak            -> k6 Soak Test (duracao prolongada)"
    Write-Host "  volume          -> k6 Volume Test (1000 compras)"
    Write-Host "  desempenho      -> Todos os testes de desempenho (load, stress, spike, soak, volume)"
    Write-Host "  confiabilidade  -> Teste de caos/queda do PostgreSQL + analise MTTR"
    Write-Host "  fluxo           -> Playwright E2E (@fluxo)"
    Write-Host "  usabilidade     -> Playwright metricas & Heuristicas de Nielsen (@usabilidade)"
    Write-Host "  acessibilidade  -> Playwright axe-core WCAG 2.2 A/AA (@acessibilidade)"
    Write-Host "  seguranca       -> Playwright testes OWASP Top 10:2025 (@seguranca)"
    Write-Host "  seguranca-audit -> Auditoria DAST/SAST/SCA (OWASP ZAP + Bandit + pip-audit)"
    Write-Host "  regressao       -> Suite completa (desempenho + confiabilidade + fluxo + usabilidade + acessibilidade + seguranca)"
    exit 0
}

function Ensure-AmbienteUp {
    $dockerOk = Test-Path "\\.\pipe\dockerDesktopLinuxEngine"

    if ($dockerOk) {
        try {
            $resp = Invoke-WebRequest -Uri "$BaseUrl/health/deep" -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -eq 200) {
                return
            }
        } catch {}
    }

    Write-Host "-> Ambiente TicketLab offline. Subindo automaticamente via infra\setup.ps1..." -ForegroundColor Yellow
    Push-Location $PSScriptRoot
    try {
        & (Join-Path $PSScriptRoot "infra\setup.ps1")
    } finally {
        Pop-Location
    }
}

function Test-InfluxDb {
    try {
        $ping = Invoke-WebRequest -Uri "http://localhost:8087/ping" -UseBasicParsing -TimeoutSec 2
        return ($ping.StatusCode -eq 204 -or $ping.StatusCode -eq 200)
    } catch {
        return $false
    }
}

if ($ResetBaseline) {
    Reset-BaselineAll $PSScriptRoot $BaseUrl
    exit 0
}

Ensure-AmbienteUp
Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host " URLs ATIVAS DO LABORATORIO:" -ForegroundColor Cyan
Write-Host "   Site HML (Vendas)  -> $BaseUrl" -ForegroundColor White
Write-Host "   Swagger API        -> $BaseUrl/docs" -ForegroundColor White
Write-Host "   Grafana Dashboard  -> http://localhost:3010/d/ingressos-perf-v1" -ForegroundColor White
Write-Host "   Prometheus         -> http://localhost:9091" -ForegroundColor White
Write-Host "   cAdvisor           -> http://localhost:8082/containers/" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan
$useInflux = Test-InfluxDb
$falhas = @()

function Invoke-K6Script([string]$NomeTag, [string]$Arquivo) {
    $descricoes = @{
        "load"   = "Carga nominal (25 VUs por 50s): valida latencia p95 < 800ms, p99 < 1500ms e 0% de erros 5xx."
        "stress" = "Estresse progressivo (rampa ate 250 VUs em 1m20s): pressiona CPU e pool de conexoes para achar o gargalo."
        "spike"  = "Pico subito (salto de 10 para 300 VUs em 5s): simula abertura de lote de ingressos."
        "soak"   = "Duracao sustentada (25 VUs por 1m): verifica estabilidade continua e ausencia de memory leak."
        "volume" = "Volume transacional (75 VUs executando 1.000 compras completas): testa gravacao e consulta em escala."
    }
    Write-Host "`n==========================================" -ForegroundColor Cyan
    Write-Host " Executando k6 [@$NomeTag] -> $Arquivo" -ForegroundColor Cyan
    if ($descricoes.ContainsKey($NomeTag)) {
        Write-Host " O que faz: $($descricoes[$NomeTag])" -ForegroundColor Gray
    }
    Write-Host "==========================================" -ForegroundColor Cyan
    $args = @("run", "-e", "BASE_URL=$BaseUrl", "--tag", "tag=$NomeTag")
    if ($useInflux) {
        $args += @("--out", "influxdb=http://localhost:8087/k6")
    }
    $args += (Join-Path $PSScriptRoot "k6\$Arquivo")
    $evidDir = Join-Path $PSScriptRoot "laudos\evidencias"
    New-Item -ItemType Directory -Force -Path $evidDir | Out-Null
    $k6Log = Join-Path $evidDir "k6-$NomeTag.txt"
    $ErrorActionPreference = "Continue"
    & k6 @args 2>&1 | ForEach-Object { if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.ToString() } else { $_ } } | Tee-Object -FilePath $k6Log
    $k6Exit = $LASTEXITCODE
    $ErrorActionPreference = "Stop"
    Add-Content -Path $k6Log -Value "`nK6_EXIT_CODE=$k6Exit"
    if ($k6Exit -ne 0) {
        $script:falhas += "@$NomeTag ($Arquivo)"
    }
}

function Invoke-PlaywrightTag([string]$NomeTag) {
    $descricoesPw = @{
        "fluxo"          = "Fluxo E2E: percorre vitrine -> reserva -> comprador -> OTP -> pagamento PIX -> login pos-compra."
        "usabilidade"    = "Usabilidade (Nielsen): mede cliques, campos, tempo e valida stepper (H1), validacao inline (H5/H9) e busca (H7)."
        "acessibilidade" = "Acessibilidade (WCAG 2.2 A/AA): varredura axe-core em 3 telas + navegacao por teclado (Tab e foco visivel)."
        "seguranca"      = "Seguranca (OWASP Top 10:2025): testa SQLi, XSS, Bypass de OTP, Rate Limiting, Security Headers e IDOR."
    }
    Write-Host "`n==========================================" -ForegroundColor Cyan
    Write-Host " Executando Playwright [@$NomeTag]" -ForegroundColor Cyan
    if ($descricoesPw.ContainsKey($NomeTag)) {
        Write-Host " O que faz: $($descricoesPw[$NomeTag])" -ForegroundColor Gray
    }
    Write-Host "==========================================" -ForegroundColor Cyan
    $pwDir = Join-Path $PSScriptRoot "testes-playwright"
    Push-Location $pwDir
    try {
        if (-not (Test-Path "node_modules")) {
            Write-Host "-> Instalando dependencias do Playwright (npm ci)..." -ForegroundColor Yellow
            npm ci
        }
        if ($NomeTag -in @("seguranca", "regressao")) {
            $secJson = Join-Path $pwDir "resultados\seguranca-ticketlab.json"
            if (Test-Path $secJson) { Remove-Item $secJson -Force }
        }
        $env:BASE_URL = $BaseUrl
        npx playwright test --grep "@$NomeTag"
        if ($LASTEXITCODE -ne 0) {
            $script:falhas += "@$NomeTag (Playwright)"
        }
    } finally {
        Pop-Location
    }
}

function Invoke-Confiabilidade {
    Write-Host "`n==========================================" -ForegroundColor Cyan
    Write-Host " Executando Confiabilidade [@confiabilidade]" -ForegroundColor Cyan
    Write-Host " O que faz: aplica 15 VUs, derruba o PostgreSQL por 15s, mede 503 vs 500, /health/deep, degradacao graciosa e MTTR." -ForegroundColor Gray
    Write-Host "==========================================" -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "confiabilidade\demo-falha-banco.ps1") -BaseUrl $BaseUrl
    if ($LASTEXITCODE -ne 0) {
        $script:falhas += "@confiabilidade"
    }
}

function Update-LaudosPorTag([string]$AlvoTag) {
    Write-Host "`n-> Atualizando laudo (.md) e PDF para [$AlvoTag] em laudos\..." -ForegroundColor Cyan
    $atualizarScript = Join-Path $PSScriptRoot "laudos\atualizar-laudos.mjs"
    $pdfScript = Join-Path $PSScriptRoot "laudos\gerar-pdfs.mjs"
    $pwModules = Join-Path $PSScriptRoot "testes-playwright\node_modules\playwright"
    if (Test-Path $atualizarScript) {
        & node $atualizarScript $AlvoTag
    }
    if ((Test-Path $pdfScript) -and (Test-Path $pwModules)) {
        & node $pdfScript $AlvoTag
    }
}

function Confirm-ProximaEtapa([string]$Mensagem) {
    if ($SemPausa) { return $true }
    $resp = Read-Host "`n$Mensagem [S/N]"
    return ($resp -match "^[sS]")
}

$script:browserCmd = $null
$script:browserArgsBase = $null
function Open-UrlPainel([string]$Url, [string]$Titulo, [int]$AguardarSegundos = 3) {
    if ($SemBrowser) { return }
    Write-Host "-> Abrindo painel [$Titulo]: $Url" -ForegroundColor Magenta
    if (-not $script:browserCmd) {
        try {
            Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop
            $sec = [System.Windows.Forms.Screen]::AllScreens | Where-Object { -not $_.Primary } | Select-Object -First 1
            $profileDir = Join-Path $env:TEMP "ticketlab-browser-v2"
            $edge = Get-Command msedge.exe -ErrorAction SilentlyContinue
            $chrome = Get-Command chrome.exe -ErrorAction SilentlyContinue
            if ($sec -and ($edge -or $chrome)) {
                $script:browserCmd = if ($edge) { "msedge.exe" } else { "chrome.exe" }
                $script:browserArgsBase = "--user-data-dir=`"$profileDir`" --window-position=$($sec.Bounds.X),$($sec.Bounds.Y) --no-first-run"
                Start-Process $script:browserCmd -ArgumentList "$script:browserArgsBase --new-window `"$Url`""
                if ($AguardarSegundos -gt 0) { Start-Sleep -Seconds $AguardarSegundos }
                return
            }
        } catch {}
    } elseif ($script:browserCmd) {
        Start-Process $script:browserCmd -ArgumentList "$script:browserArgsBase `"$Url`""
        if ($AguardarSegundos -gt 0) { Start-Sleep -Seconds $AguardarSegundos }
        return
    }
    Start-Process $Url
    if ($AguardarSegundos -gt 0) {
        Start-Sleep -Seconds $AguardarSegundos
    }
}

function Invoke-CicloDesempenho {
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\grafana-desempenho-depois.png") -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-desempenho.json") -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\k6-volume.txt") -Force -ErrorAction SilentlyContinue
    Open-UrlPainel $BaseUrl "Site de Vendas (TicketLab HML)" 2
    Open-UrlPainel "http://localhost:3010/d/ingressos-perf-v1?refresh=5s&from=now-5m&to=now" "Grafana Dashboard (Metricas k6 ao vivo)" 4
    Invoke-K6Script "load" "load-test.js"
    Invoke-K6Script "soak" "soak-test.js"
    Open-UrlPainel "http://localhost:8082/containers/" "cAdvisor (CPU/Memoria Docker)" 3
    Open-UrlPainel "http://localhost:9091/graph?g0.expr=rate(container_cpu_usage_seconds_total%7Bname%3D~%22ingressos-(api%7Cdb)%22%7D%5B1m%5D)&g0.tab=0" "Prometheus (CPU API e Banco)" 3
    Invoke-K6Script "spike" "spike-test.js"
    Invoke-K6Script "stress" "stress-test.js"
    $capGrafana = Join-Path $PSScriptRoot "laudos\capturar-grafana.mjs"
    if (Test-Path $capGrafana) { & node $capGrafana "grafana-desempenho-antes.png" }
    Update-LaudosPorTag "desempenho"

    if ($script:falhas -match "@stress" -and (Confirm-ProximaEtapa "Falha detectada no @stress. Deseja aplicar a correcao (API_CPUS=2.00, DB_CPUS=2.00) e re-executar?")) {
        Apply-FixDesempenho $PSScriptRoot $BaseUrl
        $script:falhas = @($script:falhas | Where-Object { $_ -notmatch "@stress" })
        Invoke-K6Script "stress" "stress-test.js"
        Invoke-K6Script "volume" "volume-1000-compras.js"
        if (Test-Path $capGrafana) { & node $capGrafana "grafana-desempenho-depois.png" }
        Update-LaudosPorTag "desempenho"
    } else {
        Invoke-K6Script "volume" "volume-1000-compras.js"
        Update-LaudosPorTag "desempenho"
    }
}

function Invoke-CicloConfiabilidade {
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-confiabilidade.json") -Force -ErrorAction SilentlyContinue
    Open-UrlPainel "$BaseUrl/health/deep" "Health Check Profundo (API + PostgreSQL)" 2
    Invoke-Confiabilidade
    Update-LaudosPorTag "confiabilidade"

    $resumoConf = Join-Path $PSScriptRoot "confiabilidade\resultados\resumo.md"
    $confFalhou = (Test-Path $resumoConf) -and ((Get-Content $resumoConf -Raw) -match "500:\s*[1-9]")
    if ($confFalhou -and (Confirm-ProximaEtapa "Falha de resiliencia detectada (HTTP 500). Deseja ativar RESILIENCE_MODE=true e re-executar?")) {
        Apply-FixConfiabilidade $PSScriptRoot $BaseUrl
        $script:falhas = @($script:falhas | Where-Object { $_ -ne "@confiabilidade" })
        Invoke-Confiabilidade
        Update-LaudosPorTag "confiabilidade"
    }
}

function Invoke-CicloUsabilidade {
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-usabilidade.json") -Force -ErrorAction SilentlyContinue
    Open-UrlPainel $BaseUrl "Site de Vendas (Usabilidade)" 2
    Invoke-PlaywrightTag "usabilidade"
    Update-LaudosPorTag "usabilidade"

    if (($script:falhas -match "@usabilidade") -and (Confirm-ProximaEtapa "Falhas de Usabilidade detectadas. Deseja aplicar as correcoes no index.html e re-executar?")) {
        Apply-FixUxA11y $PSScriptRoot
        $script:falhas = @($script:falhas | Where-Object { $_ -notmatch "@usabilidade" })
        Open-UrlPainel $BaseUrl "Site de Vendas (Pos-Correcao: Stepper + Busca)" 2
        Invoke-PlaywrightTag "usabilidade"
        Update-LaudosPorTag "usabilidade"
    }
}

function Invoke-CicloAcessibilidade {
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-acessibilidade.json") -Force -ErrorAction SilentlyContinue
    Open-UrlPainel $BaseUrl "Site de Vendas (Acessibilidade WCAG 2.2)" 2
    Invoke-PlaywrightTag "acessibilidade"
    Update-LaudosPorTag "acessibilidade"

    if (($script:falhas -match "@acessibilidade") -and (Confirm-ProximaEtapa "Falhas de Acessibilidade detectadas. Deseja aplicar as correcoes no index.html e re-executar?")) {
        Apply-FixUxA11y $PSScriptRoot
        $script:falhas = @($script:falhas | Where-Object { $_ -notmatch "@acessibilidade" })
        Open-UrlPainel $BaseUrl "Site de Vendas (Pos-Correcao WCAG 2.2)" 2
        Invoke-PlaywrightTag "acessibilidade"
        Update-LaudosPorTag "acessibilidade"
    }
}

function Invoke-CicloSeguranca {
    Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-seguranca.json") -Force -ErrorAction SilentlyContinue
    Open-UrlPainel "$BaseUrl/docs" "Swagger API (Endpoints sob teste OWASP)" 3
    Invoke-PlaywrightTag "seguranca"
    Update-LaudosPorTag "seguranca"

    if (($script:falhas -match "@seguranca") -and (Confirm-ProximaEtapa "Vulnerabilidades detectadas (@seguranca). Deseja aplicar as correcoes no api/main.py e re-executar?")) {
        Apply-FixSeguranca $PSScriptRoot $BaseUrl
        $script:falhas = @($script:falhas | Where-Object { $_ -ne "@seguranca" })
        Invoke-PlaywrightTag "seguranca"
        Update-LaudosPorTag "seguranca"
    }
}

switch ($Tag) {
    "load"           { Invoke-K6Script "load" "load-test.js"; Update-LaudosPorTag "desempenho" }
    "stress"         { Invoke-K6Script "stress" "stress-test.js"; Update-LaudosPorTag "desempenho" }
    "spike"          { Invoke-K6Script "spike" "spike-test.js"; Update-LaudosPorTag "desempenho" }
    "soak"           { Invoke-K6Script "soak" "soak-test.js"; Update-LaudosPorTag "desempenho" }
    "volume"         { Invoke-K6Script "volume" "volume-1000-compras.js"; Update-LaudosPorTag "desempenho" }
    "desempenho"     { Invoke-CicloDesempenho }
    "confiabilidade" { Invoke-CicloConfiabilidade }
    "fluxo"          { Invoke-PlaywrightTag "fluxo" }
    "usabilidade"    { Invoke-CicloUsabilidade }
    "acessibilidade" { Invoke-CicloAcessibilidade }
    "seguranca"      { Invoke-CicloSeguranca }
    "seguranca-audit" {
        Write-Host "`n==========================================" -ForegroundColor Cyan
        Write-Host " Executando Auditoria de Seguranca [ZAP/Bandit/pip-audit]" -ForegroundColor Cyan
        Write-Host "==========================================" -ForegroundColor Cyan
        & (Join-Path $PSScriptRoot "seguranca\auditoria-seguranca.ps1") -BaseUrl $BaseUrl
        if ($LASTEXITCODE -ne 0) {
            $script:falhas += "@seguranca-audit"
        }
    }
    "regressao"      {
        # --- ETAPA 1: DESEMPENHO ---
        Invoke-CicloDesempenho

        if (-not (Confirm-ProximaEtapa "Etapa 1 (Desempenho) concluida e laudo gerado. Deseja prosseguir para a Etapa 2 (Confiabilidade)?")) {
            Write-Host "Execucao pausada pelo usuario apos Etapa 1." -ForegroundColor Yellow
            break
        }

        # --- ETAPA 2: CONFIABILIDADE ---
        Invoke-CicloConfiabilidade

        if (-not (Confirm-ProximaEtapa "Etapa 2 (Confiabilidade) concluida e laudo gerado. Deseja prosseguir para a Etapa 3 (Fluxo, Usabilidade e Acessibilidade)?")) {
            Write-Host "Execucao pausada pelo usuario apos Etapa 2." -ForegroundColor Yellow
            break
        }

        # --- ETAPA 3: FLUXO, USABILIDADE E ACESSIBILIDADE ---
        Invoke-PlaywrightTag "fluxo"
        Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-usabilidade.json") -Force -ErrorAction SilentlyContinue
        Remove-Item (Join-Path $PSScriptRoot "laudos\evidencias\baseline-acessibilidade.json") -Force -ErrorAction SilentlyContinue
        Invoke-PlaywrightTag "usabilidade"
        Update-LaudosPorTag "usabilidade"
        Invoke-PlaywrightTag "acessibilidade"
        Update-LaudosPorTag "acessibilidade"

        if (($script:falhas -match "@(usabilidade|acessibilidade)") -and (Confirm-ProximaEtapa "Falhas de Usabilidade/Acessibilidade detectadas. Deseja aplicar as correcoes no index.html e re-executar?")) {
            Apply-FixUxA11y $PSScriptRoot
            $script:falhas = @($script:falhas | Where-Object { $_ -notmatch "@(usabilidade|acessibilidade)" })
            Invoke-PlaywrightTag "usabilidade"
            Update-LaudosPorTag "usabilidade"
            Invoke-PlaywrightTag "acessibilidade"
            Update-LaudosPorTag "acessibilidade"
        }

        if (-not (Confirm-ProximaEtapa "Etapa 3 (Usabilidade e Acessibilidade) concluida e laudos gerados. Deseja prosseguir para a Etapa 4 (Seguranca)?")) {
            Write-Host "Execucao pausada pelo usuario apos Etapa 3." -ForegroundColor Yellow
            break
        }

        # --- ETAPA 4: SEGURANCA ---
        Invoke-CicloSeguranca

        if (Confirm-ProximaEtapa "Todos os testes concluidos! Deseja restaurar o ambiente para o Baseline (proxima apresentacao)?") {
            Reset-BaselineAll $PSScriptRoot $BaseUrl
        }
    }
}

Write-Host "`n==========================================" -ForegroundColor Cyan
if ($falhas.Count -eq 0) {
    Write-Host " EXECUCAO CONCLUIDA: TAG @$Tag sem falhas!" -ForegroundColor Green
    exit 0
} else {
    Write-Host " EXECUCAO CONCLUIDA COM FALHAS/THRESHOLDS:" -ForegroundColor Yellow
    $falhas | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}
