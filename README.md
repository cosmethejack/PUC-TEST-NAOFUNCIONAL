# TicketLab HML — Laboratório Integrado de Testes Não Funcionais

**Matéria:** Testes Não Funcionais · **Professor:** Messias Barbosa Bittencourt  
**Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen

Projeto de automação de testes não funcionais sobre a plataforma **TicketLab** (venda de ingressos com FastAPI, PostgreSQL, Grafana, Prometheus, InfluxDB, cAdvisor, k6 e Playwright).

---

## Pré-requisitos (Softwares Necessários)

Para executar toda a suíte localmente no Windows:

- **Docker Desktop** (iniciado automaticamente pelo `infra/setup.ps1`, caso esteja fechado)
- **PowerShell 5.1+** (para executar `infra/setup.ps1` e `run-tests.ps1`)
- **k6** (ex.: `v2.4.0+` no `PATH`, para os testes de desempenho e confiabilidade)
- **Node.js + npm** (para instalar e rodar o Playwright e `@axe-core/playwright`)
- **Python 3** (utilizado pelo script `confiabilidade/analisar.py` para cálculo de MTTR e disponibilidade)

---

## Estrutura do Projeto

- `api/` — API FastAPI + Frontend (`static/index.html`) com suporte a `RESILIENCE_MODE`, `/health` (superficial), `/health/deep` (profundo) e `/api/recomendacoes` (degradação graciosa).
- `infra/` — `docker-compose.yml`, `setup.ps1`, `teardown.ps1`, `prometheus.yml` e provisioning do Grafana.
- `k6/` — Testes de Desempenho calibrados para execução rápida (~5 min no total): `load-test.js`, `stress-test.js`, `spike-test.js`, `soak-test.js`, `volume-1000-compras.js`.
- `confiabilidade/` — Teste de queda do PostgreSQL (`demo-falha-banco.ps1`, `k6/falha-banco.js`, `analisar.py`).
- `testes-playwright/` — Testes automatizados de Fluxo E2E (`@fluxo`), Usabilidade/Heurísticas (`@usabilidade`), Acessibilidade WCAG 2.2 (`@acessibilidade`) e Segurança OWASP Top 10 (`@seguranca`).
- `laudos/` — Modelos e laudos técnicos gerados (Desempenho, Confiabilidade, Usabilidade, Acessibilidade e Segurança).
- `run-tests.ps1` — Orquestrador unificado por **TAGs** (execução isolada ou regressão completa).

---

## Como Funciona o Fluxo de Execução (Passo a Passo)

1. **Subida Automática do Ambiente (`infra/setup.ps1`):**
   - Ao rodar `.\run-tests.ps1` (ou `.\infra\setup.ps1` diretamente), o script verifica se o **Docker Desktop** está aberto; se não estiver, inicia-o automaticamente.
   - Faz o build da API e sobe os **6 contêineres**: `ingressos-api`, `ingressos-db` (PostgreSQL 15), `ingressos-influxdb`, `ingressos-prometheus`, `ingressos-grafana` e `ingressos-cadvisor`.
   - Aguarda o banco e a API responderem e executa `seed.py` para popular os eventos e **100.000 ingressos históricos**.
2. **Execução dos Testes por TAG (`run-tests.ps1`):**
   - Os testes de **Desempenho (`k6`)** enviam métricas em tempo real para o **InfluxDB** (`http://localhost:8087/k6`), exibidas no dashboard do **Grafana**.
   - Os testes de **Confiabilidade** derrubam o `ingressos-db` por 15s sob carga do `k6` e calculam disponibilidade, `503` vs `500` e **MTTR** via `confiabilidade/analisar.py`.
   - Os testes **Playwright** (`@fluxo`, `@usabilidade`, `@acessibilidade`, `@seguranca`) validam a interface e API no navegador Chromium, salvando JSONs e prints em `testes-playwright/resultados/`.
3. **Consolidação dos Laudos (`laudos/`):**
   - Cada frente gera evidências para preenchimento dos laudos técnicos em `laudos/`.

---

## URLs do Ambiente

- **Site HML (Vendas):** http://localhost:8010
- **Swagger API:** http://localhost:8010/docs
- **Health Profundo:** http://localhost:8010/health/deep
- **Grafana (Dashboard Performance & Infra):** http://localhost:3010/d/ingressos-perf-v1 (`admin` / `admin`)
- **Prometheus:** http://localhost:9091
- **cAdvisor (CPU/Memória Docker):** http://localhost:8082
- **InfluxDB (API de métricas k6 — sem UI web):** http://localhost:8087

---

## Executando Testes por TAG

Listar todas as TAGs disponíveis:

```powershell
.\run-tests.ps1 -ListTags
```

Rodar uma frente específica:

```powershell
.\run-tests.ps1 -Tag desempenho
.\run-tests.ps1 -Tag confiabilidade
.\run-tests.ps1 -Tag usabilidade
.\run-tests.ps1 -Tag acessibilidade
.\run-tests.ps1 -Tag seguranca
.\run-tests.ps1 -Tag seguranca-audit
```

Rodar a **regressão completa**:

```powershell
.\run-tests.ps1 -Tag regressao
```

### Tabela de TAGs

| TAG | Escopo | Duração / Ferramenta |
|---|---|---|
| `load` | Carga nominal (25 VUs) | `~50s` — k6 |
| `stress` | Estresse progressivo (até 250 VUs) | `~1m20s` — k6 |
| `spike` | Pico súbito (300 VUs) | `~55s` — k6 |
| `soak` | Duração prolongada (25 VUs) | `~1m00s` — k6 |
| `volume` | 1.000 compras completas (75 VUs) | `~55s` — k6 |
| `desempenho` | Todos os 5 testes k6 acima | `~5m00s` — k6 |
| `confiabilidade` | Queda do PostgreSQL (15s) + cálculo de MTTR | `~2m30s` — k6 + Docker + Python |
| `fluxo` | Jornada E2E de compra e login (`@fluxo`) | Playwright |
| `usabilidade` | Métricas de esforço e heurísticas de Nielsen (`@usabilidade`) | Playwright |
| `acessibilidade` | Varredura WCAG 2.2 A/AA e navegação por teclado (`@acessibilidade`) | Playwright + axe-core |
| `seguranca` | SQLi, XSS, bypass de OTP, rate limiting, headers e IDOR (`@seguranca`) | Playwright (OWASP Top 10:2025) |
| `seguranca-audit` | Varredura DAST (OWASP ZAP), SAST (Bandit) e SCA (`pip-audit`) | Docker ZAP + Python |
| `regressao` | Toda a suíte (desempenho + confiabilidade + Playwright) | Todos |

---

## Evidências e Laudos

- **Desempenho:** `laudos/laudo-desempenho.md` (e prints do Grafana em `laudos/evidencias/`).
- **Confiabilidade:** `confiabilidade/resultados/resumo.md` (disponibilidade, `500` vs `503`, MTTR).
- **Usabilidade, Acessibilidade e Segurança:** `testes-playwright/resultados/` (`*.json` e capturas `*.png` por etapa).
- **Modelos de Laudo:** `laudos/modelo-laudo-*.md`.

> **Simular falha sem resiliência:** defina `RESILIENCE_MODE=false` no `.env` (ou no `docker-compose.yml`) e suba novamente para comparar respostas `500` vs `503`.

## Instalação Inicial do Playwright (primeira vez)

```powershell
cd testes-playwright
npm ci
npx playwright install chromium
```

## Parar o Ambiente

```powershell
.\infra\teardown.ps1
```

---

## Guia Rápido para Montagem da Apresentação (20–25 min)

| Ordem | Pilar Não Funcional | TAG / Script | Tempo Estimado | Evidências e Laudos |
|---|---|---|---|---|
| 1 | **Desempenho** (`load`, `stress`, `spike`, `soak`, `volume`) | `.\run-tests.ps1 -Tag desempenho` | `~5m00s` | Grafana (`:3010`) + `laudos/laudo-desempenho.md` |
| 2 | **Confiabilidade** (Queda PostgreSQL + MTTR) | `.\run-tests.ps1 -Tag confiabilidade` | `~2m30s` | `confiabilidade/resultados/resumo.md` + `laudos/modelo-laudo-confiabilidade.md` |
| 3 | **Usabilidade** (Heurísticas de Nielsen + esforço) | `.\run-tests.ps1 -Tag usabilidade` | `~15s` | `testes-playwright/resultados/usabilidade-*` + `laudos/modelo-laudo-usabilidade.md` |
| 4 | **Acessibilidade** (WCAG 2.2 A/AA + teclado) | `.\run-tests.ps1 -Tag acessibilidade` | `~15s` | `testes-playwright/resultados/acessibilidade-*` + `laudos/modelo-laudo-acessibilidade.md` |
| 5 | **Segurança** (OWASP Top 10:2025 + CVSS) | `.\run-tests.ps1 -Tag seguranca` *(+ `seguranca-audit`)* | `~15s` *(+ ~1m ZAP)* | `testes-playwright/resultados/seguranca-ticketlab.json` + `laudos/evidencias/seguranca/` + `laudos/modelo-laudo-seguranca.md` |

