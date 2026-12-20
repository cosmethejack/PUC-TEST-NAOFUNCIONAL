function Wait-ApiDeep([string]$BaseUrl = "http://localhost:8010") {
    for ($i = 0; $i -lt 20; $i++) {
        try {
            $r = Invoke-WebRequest -Uri "$BaseUrl/health/deep" -UseBasicParsing -TimeoutSec 2
            if ($r.StatusCode -eq 200) { return }
        } catch {}
        Start-Sleep -Seconds 1
    }
}

function Set-EnvVar([string]$RootDir, [string]$Key, [string]$Value) {
    $envPath = Join-Path $RootDir ".env"
    $content = Get-Content $envPath -Raw -Encoding UTF8
    if ($content -match "(?m)^$Key=.*$") {
        $content = $content -replace "(?m)^$Key=.*$", "$Key=$Value"
    } else {
        $content = $content.TrimEnd() + "`r`n$Key=$Value`r`n"
    }
    Set-Content -Path $envPath -Value $content -Encoding UTF8 -NoNewline
}

function Apply-FixDesempenho([string]$RootDir, [string]$BaseUrl) {
    Write-Host "-> Aplicando correção de Desempenho (API_CPUS=2.00, DB_CPUS=2.00)..." -ForegroundColor Green
    Set-EnvVar $RootDir "API_CPUS" "2.00"
    Set-EnvVar $RootDir "DB_CPUS" "2.00"
    docker compose -f (Join-Path $RootDir "infra\docker-compose.yml") --env-file (Join-Path $RootDir ".env") up -d
    Wait-ApiDeep $BaseUrl
}

function Apply-FixConfiabilidade([string]$RootDir, [string]$BaseUrl) {
    Write-Host "-> Aplicando correção de Confiabilidade (RESILIENCE_MODE=true)..." -ForegroundColor Green
    Set-EnvVar $RootDir "RESILIENCE_MODE" "true"
    docker compose -f (Join-Path $RootDir "infra\docker-compose.yml") --env-file (Join-Path $RootDir ".env") up -d
    Wait-ApiDeep $BaseUrl
}

function Apply-FixUxA11y([string]$RootDir) {
    Write-Host "-> Aplicando correções de Usabilidade e Acessibilidade em api/static/index.html..." -ForegroundColor Green
    $htmlPath = Join-Path $RootDir "api\static\index.html"
    $html = Get-Content $htmlPath -Raw -Encoding UTF8

    if ($html -notmatch 'class="stepper"') {
        $stepper = '    <div class="stepper" role="progressbar" aria-label="Progresso da compra" style="display:flex;gap:8px;margin-bottom:14px;font-size:13px;color:#94a3b8;"><span>1. Evento</span><span>-></span><span>2. Dados</span><span>-></span><span>3. OTP</span><span>-></span><span>4. Pagamento</span><span>-></span><span>5. Confirmacao</span></div>'
        $html = $html -replace '(\s*<h2>1\. Selecione um Evento</h2>)', "`r`n$stepper`r`n`$1"
    }
    if ($html -notmatch 'id="busca-eventos"') {
        $busca = '      <input type="search" id="busca-eventos" placeholder="Buscar evento..." oninput="document.querySelectorAll(''#lista-eventos .card'').forEach(c => c.style.display = c.innerText.toLowerCase().includes(this.value.toLowerCase()) ? '''' : ''none'')" style="margin-bottom:12px;" />'
        $html = $html -replace '(<div id="vitrine-section">\s*)', "`$1$busca`r`n"
    }
    $html = $html -replace '<label>Quantidade de Ingressos:</label>', '<label for="qtd-ingressos">Quantidade de Ingressos:</label>'

    Set-Content -Path $htmlPath -Value $html -Encoding UTF8 -NoNewline
    docker cp $htmlPath ingressos-api:/app/static/index.html
}

function Apply-FixSeguranca([string]$RootDir, [string]$BaseUrl) {
    Write-Host "-> Aplicando correções de Segurança em api/main.py (Rate Limit, Headers, IDOR)..." -ForegroundColor Green
    $mainPath = Join-Path $RootDir "api\main.py"
    $py = Get-Content $mainPath -Raw -Encoding UTF8

    if ($py -notmatch 'add_security_headers') {
        $mw = @'
app.mount("/static", StaticFiles(directory="static"), name="static")

_login_attempts: dict[str, list[float]] = {}

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = "default-src 'self' 'unsafe-inline'"
    return response
'@
        $py = $py.Replace('app.mount("/static", StaticFiles(directory="static"), name="static")', $mw)
    }

    if ($py -notmatch 'PENDENTE_DADOS') {
        # Fallback if marker changed
    } elseif ($py -notmatch 'Reserva já associada a outro comprador') {
        $py = $py -replace '(def salvar_comprador_e_gerar_otp[\s\S]*?if not reserva:\r?\n\s*raise HTTPException\(status_code=404, detail="Reserva não encontrada"\))', "`$1`r`n    if reserva.status != `"PENDENTE_DADOS`":`r`n        raise HTTPException(status_code=403, detail=`"Reserva já associada a outro comprador`")"
    }

    if ($py -notmatch '_login_attempts\.get') {
        $py = $py -replace '(def login_comprador\(body: LoginRequest, db: Session = Depends\(get_db\)\):)', "`$1`r`n    agora = time.time()`r`n    tentativas = [t for t in _login_attempts.get(body.email, []) if agora - t < 60]`r`n    if len(tentativas) >= 3:`r`n        raise HTTPException(status_code=429, detail=`"Muitas tentativas de login. Tente novamente em 1 minuto.`")"
        $py = $py -replace '(if not ingressos:\r?\n\s*)(raise HTTPException\(status_code=401)', "`$1tentativas.append(agora)`r`n        _login_attempts[body.email] = tentativas`r`n        `$2"
    }

    Set-Content -Path $mainPath -Value $py -Encoding UTF8 -NoNewline
    docker cp $mainPath ingressos-api:/app/main.py
    docker compose -f (Join-Path $RootDir "infra\docker-compose.yml") --env-file (Join-Path $RootDir ".env") restart api
    Wait-ApiDeep $BaseUrl
}

function Reset-BaselineAll([string]$RootDir, [string]$BaseUrl) {
    Write-Host "`n-> Restaurando ambiente para o estado Baseline (para próxima apresentação)..." -ForegroundColor Yellow
    Set-EnvVar $RootDir "API_CPUS" "0.50"
    Set-EnvVar $RootDir "DB_CPUS" "1.00"
    Set-EnvVar $RootDir "RESILIENCE_MODE" "false"

    $htmlPath = Join-Path $RootDir "api\static\index.html"
    $html = Get-Content $htmlPath -Raw -Encoding UTF8
    $html = $html -replace '(?m)^\s*<div class="stepper"[\s\S]*?</div>\r?\n?', ''
    $html = $html -replace '(?s)\s*<input type="search" id="busca-eventos".*?style="margin-bottom:12px;"\s*/>\r?\n?', "`r`n"
    $html = $html -replace '<label for="qtd-ingressos">Quantidade de Ingressos:</label>', '<label>Quantidade de Ingressos:</label>'
    Set-Content -Path $htmlPath -Value $html -Encoding UTF8 -NoNewline

    $mainPath = Join-Path $RootDir "api\main.py"
    $py = Get-Content $mainPath -Raw -Encoding UTF8
    $py = $py -replace '(?s)_login_attempts: dict\[str, list\[float\]\] = \{\}\r?\n\r?\n@app\.middleware\("http"\)\r?\nasync def add_security_headers[\s\S]*?return response\r?\n', ''
    $py = $py -replace '(?m)^\s*if reserva\.status != "PENDENTE_DADOS":\r?\n\s*raise HTTPException\(status_code=403, detail="Reserva já associada a outro comprador"\)\r?\n', ''
    $py = $py -replace '(?m)^\s*agora = time\.time\(\)\r?\n\s*tentativas = \[t for t in _login_attempts\.get\(body\.email, \[\]\) if agora - t < 60\]\r?\n\s*if len\(tentativas\) >= 3:\r?\n\s*raise HTTPException\(status_code=429, detail="Muitas tentativas de login\. Tente novamente em 1 minuto\."\)\r?\n', ''
    $py = $py -replace '(?m)^\s*tentativas\.append\(agora\)\r?\n\s*_login_attempts\[body\.email\] = tentativas\r?\n', ''
    Set-Content -Path $mainPath -Value $py -Encoding UTF8 -NoNewline

    docker cp $htmlPath ingressos-api:/app/static/index.html
    docker cp $mainPath ingressos-api:/app/main.py
    docker compose -f (Join-Path $RootDir "infra\docker-compose.yml") --env-file (Join-Path $RootDir ".env") up -d
    Wait-ApiDeep $BaseUrl
    Write-Host "[OK] Baseline restaurado!" -ForegroundColor Green
}
