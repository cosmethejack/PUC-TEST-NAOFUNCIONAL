# TicketLab HML — Laboratório Integrado de Testes Não Funcionais

**Matéria:** Testes Não Funcionais · **Professor:** Messias Barbosa Bittencourt  
**Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen

Projeto de automação de testes não funcionais sobre a plataforma **TicketLab** (venda de ingressos com FastAPI, PostgreSQL, Grafana, Prometheus, InfluxDB, cAdvisor, k6 e Playwright).

---

## Pré-requisitos (Softwares Necessários)

Para executar toda a suíte localmente no Windows:

- **Docker Desktop** (iniciado/reiniciado automaticamente pelo `infra/setup.ps1`)
- **PowerShell 5.1+** (para executar `infra/setup.ps1` e `run-tests.ps1`)
- **k6** (ex.: `v2.4.0+` no `PATH`, para os testes de desempenho e confiabilidade)
- **Node.js + npm** (para Playwright, `@axe-core/playwright`, geração de `.md` e `.pdf`)
- **Python 3** (utilizado pelo script `confiabilidade/analisar.py` para cálculo de MTTR e disponibilidade)

---

## Estrutura do Projeto

- `api/` — API FastAPI + Frontend (`static/index.html`) com suporte a `RESILIENCE_MODE`, `/health`, `/health/deep` e `/api/recomendacoes` (degradação graciosa).
- `infra/` — `docker-compose.yml`, `setup.ps1`, `teardown.ps1`, `auto-fix.ps1` (correções e `-ResetBaseline`), `prometheus.yml` e provisioning do Grafana.
- `k6/` — Testes de Desempenho (~5 min no total): `load-test.js`, `stress-test.js`, `spike-test.js`, `soak-test.js`, `volume-1000-compras.js`.
- `confiabilidade/` — Teste de queda do PostgreSQL (`demo-falha-banco.ps1`, `k6/falha-banco.js`, `analisar.py`).
- `seguranca/` — Auditoria complementar DAST/SAST/SCA (`auditoria-seguranca.ps1`: OWASP ZAP, Bandit e `pip-audit`).
- `testes-playwright/` — Testes automatizados de Fluxo E2E (`@fluxo`), Usabilidade/Heurísticas (`@usabilidade`), Acessibilidade WCAG 2.2 (`@acessibilidade`) e Segurança OWASP Top 10:2025 (`@seguranca`).
- `laudos/` — Laudos técnicos gerados automaticamente em `.md` e `.pdf` (com comparativo **Antes × Depois** e prints embutidos), além de `atualizar-laudos.mjs`, `capturar-grafana.mjs` e `gerar-pdfs.mjs`.
- `_arquivo/` — Material histórico das aulas, geradores iniciais e modelos em branco de referência.
- `run-tests.ps1` — Orquestrador unificado por **TAGs** (execução isolada ou regressão interativa com ciclo *Baseline → Correção → Reteste → Laudo*).

---

## Como Funciona o Fluxo de Execução (Passo a Passo)

1. **Subida Automática do Ambiente (`infra/setup.ps1`):**
   - Ao rodar `.\run-tests.ps1`, o script verifica o Docker Engine; se estiver fechado ou pausado, inicia/reinicia o **Docker Desktop** automaticamente.
   - Sobe os **6 contêineres**: `ingressos-api`, `ingressos-db` (PostgreSQL 15), `ingressos-influxdb`, `ingressos-prometheus`, `ingressos-grafana` e `ingressos-cadvisor`, e executa `seed.py` (populando **100.000 ingressos históricos**).
   - Abre automaticamente os painéis visuais no navegador (no Monitor 2, quando disponível) para acompanhamento ao vivo.
2. **Ciclo Antes × Depois (em cada frente ou na regressão):**
   - Executa no estado **Baseline** (onde falhas propositais são detectadas).
   - Sugere e aplica a correção via `infra/auto-fix.ps1` (mediante confirmação `[S/N]`), re-executa o teste e comprova a aprovação.
3. **Geração Automática de Laudos (`laudos/`):**
   - `atualizar-laudos.mjs` e `gerar-pdfs.mjs` geram automaticamente os arquivos `laudo-*.md` e `laudo-*.pdf` apenas da frente executada, incluindo prints e a tabela **Comparativo Antes × Depois**.

---

## URLs do Ambiente

- **Site HML (Vendas):** http://localhost:8010
- **Swagger API:** http://localhost:8010/docs
- **Health Profundo:** http://localhost:8010/health/deep
- **Grafana (Dashboard Performance & Infra):** http://localhost:3010/d/ingressos-perf-v1 (`admin` / `admin`)
- **Prometheus:** http://localhost:9091
- **cAdvisor (CPU/Memória Docker):** http://localhost:8082/containers/
- **InfluxDB (API de métricas k6 — sem UI web):** http://localhost:8087

---

## Executando Testes por TAG

Listar todas as TAGs disponíveis:

```powershell
.\run-tests.ps1 -ListTags
```

Rodar uma frente específica (com ciclo automático *Antes × Depois*):

```powershell
.\run-tests.ps1 -Tag desempenho
.\run-tests.ps1 -Tag confiabilidade
.\run-tests.ps1 -Tag usabilidade
.\run-tests.ps1 -Tag acessibilidade
.\run-tests.ps1 -Tag seguranca
.\run-tests.ps1 -Tag seguranca-audit
```

Rodar a **regressão completa** (4 etapas interativas) ou restaurar o Baseline:

```powershell
.\run-tests.ps1                  # regressão interativa (padrão)
.\run-tests.ps1 -SemPausa        # regressão sem pausas entre etapas
.\run-tests.ps1 -SemBrowser      # executa sem abrir abas no navegador
.\run-tests.ps1 -ResetBaseline   # restaura o ambiente para o estado inicial (Baseline)
```

### Tabela de TAGs

| TAG | Escopo | Duração / Ferramenta |
|---|---|---|
| `load` | Carga nominal (25 VUs) | `~50s` — k6 |
| `stress` | Estresse progressivo (até 250 VUs) | `~1m20s` — k6 |
| `spike` | Pico súbito (300 VUs) | `~55s` — k6 |
| `soak` | Duração prolongada (25 VUs) | `~1m00s` — k6 |
| `volume` | 1.000 compras completas (75 VUs) | `~35s–55s` — k6 |
| `desempenho` | Todos os 5 testes k6 acima + ciclo Antes × Depois | `~5m` — k6 |
| `confiabilidade` | Queda do PostgreSQL (15s) + MTTR + ciclo Antes × Depois | `~2m40s` — k6 + Docker + Python |
| `fluxo` | Jornada E2E de compra e login (`@fluxo`) | Playwright |
| `usabilidade` | Métricas de esforço e heurísticas de Nielsen (`@usabilidade`) | Playwright |
| `acessibilidade` | Varredura WCAG 2.2 A/AA e navegação por teclado (`@acessibilidade`) | Playwright + axe-core |
| `seguranca` | SQLi, XSS, bypass de OTP, rate limiting, headers e IDOR (`@seguranca`) | Playwright (OWASP Top 10:2025) |
| `seguranca-audit` | Varredura DAST (OWASP ZAP), SAST (Bandit) e SCA (`pip-audit`) | Docker ZAP + Python |
| `regressao` | Toda a suíte (4 etapas interativas + laudos em `.md` e `.pdf`) | Todos |

---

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

## Guia Rápido para Apresentação (Ordem Real do `run-tests.ps1`)

| Etapa | Pilar Não Funcional | TAG / Script | Evidências e Laudos Gerados |
|---|---|---|---|
| **1** | **Desempenho** (`load`, `soak`, `spike`, `stress`, `volume`) | `.\run-tests.ps1 -Tag desempenho` | Grafana (`:3010`) + `laudos/laudo-desempenho.{md,pdf}` |
| **2** | **Confiabilidade** (Queda PostgreSQL + MTTR) | `.\run-tests.ps1 -Tag confiabilidade` | `confiabilidade/resultados/resumo.md` + `laudos/laudo-confiabilidade.{md,pdf}` |
| **3** | **Fluxo E2E, Usabilidade e Acessibilidade** | `-Tag fluxo`, `-Tag usabilidade`, `-Tag acessibilidade` | `testes-playwright/resultados/*` + `laudos/laudo-{usabilidade,acessibilidade}.{md,pdf}` |
| **4** | **Segurança** (OWASP Top 10:2025 + CVSS) | `.\run-tests.ps1 -Tag seguranca` *(+ `seguranca-audit`)* | `testes-playwright/resultados/seguranca-ticketlab.json` + `laudos/laudo-seguranca.{md,pdf}` |
