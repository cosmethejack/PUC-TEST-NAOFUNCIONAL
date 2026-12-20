# Laudo 1 (Baseline / Pré-Correção) — Testes Não Funcionais (TicketLab HML)

- **Produto:** TicketLab HML — Venda de Ingressos (`http://localhost:8010`)
- **Data da Execução:** 05/12/2026
- **Ambiente:** Docker Compose (`ingressos-api`, `ingressos-db` PostgreSQL 15, `ingressos-influxdb`, `ingressos-prometheus`, `ingressos-grafana`, `ingressos-cadvisor`), banco populado com 100.000 ingressos históricos.
- **TAGs Executadas:** `@fluxo`, `@usabilidade`, `@acessibilidade`, `@confiabilidade`, `@load`

---

## 1. Sumário Executivo

| Dimensão | TAG | Status (Baseline) | Principais Achados |
|---|---|---|---|
| **Fluxo Funcional E2E** | `@fluxo` | **APROVADO** | Jornada completa (vitrine → reserva → comprador/OTP → pagamento → login) concluída em 2,3s. |
| **Usabilidade (Nielsen)** | `@usabilidade` | **REPROVADO** | Ausência de *stepper* de progresso (`H1`), validação inline (`H5/H9`) e busca/filtro na vitrine (`H7`). |
| **Acessibilidade (WCAG 2.2)** | `@acessibilidade` | **REPROVADO** | 1 violação **crítica** no `axe-core` (`wcag412` — `#qtd-ingressos` sem `<label>` associado). |
| **Confiabilidade** | `@confiabilidade` | **ATENÇÃO (SLA janela)** | Queda de 15s no PostgreSQL gerou 98,88% de disponibilidade na janela (MTTR 19,9s). Resiliência ativa: 36/36 falhas retornaram `503` (zero `500`), `/health/deep` detectou 19/19 e `/api/recomendacoes` degradou graciosamente 21/21. |
| **Desempenho (Carga Nominal)** | `@load` | **APROVADO** | 25 VUs por 3 min, 17.660 requisições (`97,7 req/s`), `p95 = 265,05 ms`, `p99 = 410,47 ms`, `error_rate = 0,00%`. |

---

## 2. Usabilidade (`@usabilidade`) — REPROVADO

- **Evidência JSON:** `testes-playwright/resultados/usabilidade-ticketlab.json`
- **Prints coletados:** `usabilidade-1-vitrine.png`, `usabilidade-2-dados-comprador.png`, `usabilidade-3-otp.png`, `usabilidade-4-pagamento.png`, `usabilidade-5-confirmacao.png`

### Métricas de Eficiência (usuário perfeito)
| Métrica | Valor Medido |
|---|---|
| Cliques até concluir compra | `5` |
| Campos preenchidos | `5` |
| Tempo mínimo da jornada | `1.205 ms` |

### Verificação Automatizada das Heurísticas de Nielsen
| Critério | Heurística | Resultado | Ação Necessária |
|---|---|---|---|
| Código do ingresso (`TKT-`) na confirmação | H1 — Visibilidade do estado | **PASSOU** (`true`) | Manter |
| Evitou `alert()` nativo bloqueante no fluxo feliz | H9 — Recuperação de erros | **PASSOU** (`true`) | Substituir `alert()` em fluxos de erro por banner/mensagem inline |
| Indicador visual de etapas (*stepper*) | H1 — Visibilidade do estado | **FALHOU** (`false`) | Implementar *stepper* (1. Evento → 2. Dados → 3. OTP → 4. Pagamento → 5. Confirmação) |
| Validação inline por campo (`blur`) | H5/H9 — Prevenção e correção de erros | **FALHOU** (`false`) | Adicionar validação inline (`.field-error` / `aria-invalid`) ao sair dos campos obrigatórios |
| Busca ou filtro na vitrine de eventos | H7 — Flexibilidade e eficiência | **FALHOU** (`false`) | Adicionar campo de busca/filtro de eventos na vitrine |

---

## 3. Acessibilidade WCAG 2.2 A/AA (`@acessibilidade`) — REPROVADO

- **Evidência JSON:** `testes-playwright/resultados/acessibilidade-ticketlab.json`
- **Print de foco:** `testes-playwright/resultados/a11y-foco-teclado.png`

### Resultado `axe-core` por Tela
| Tela | Regras Aprovadas | Violações | Impacto | Critério WCAG | Detalhe |
|---|---|---|---|---|---|
| Vitrine de Eventos | 10 | 0 | — | — | — |
| **Detalhe do Evento** | 11 | **1** | **critical** | `wcag412` | Regra `label`: `#qtd-ingressos` sem `<label for="qtd-ingressos">` |
| Dados do Comprador | 12 | 0 | — | — | — |

### Navegação por Teclado e Pendências Manuais
- Primeiro elemento interativo alcançado com `1` `Tab`, com foco visível (`true`).
- **Pendências de correção no `api/static/index.html`:**
  1. Associar explicitamente todos os `<label for="...">` aos respectivos `id`s (incluindo `#qtd-ingressos`, `#comp-*`, `#input-otp`, `#pag-metodo`, `#login-*`).
  2. Tornar os cards de eventos (`.card`) navegáveis por teclado (`tabindex="0"`, `role="button"`, `Enter`/`Espaço`), pois atualmente usam apenas `<div onclick="...">`.
  3. Definir estilo explícito de `:focus-visible` no CSS e `aria-hidden="true"` em emojis decorativos.

---

## 4. Confiabilidade (`@confiabilidade`)

- **Evidência:** `confiabilidade/resultados/resumo.md` e `confiabilidade/resultados/k6-resumo.txt`
- **Cenário:** 15 VUs em carga nominal (~149,8s) com parada provocada do `ingressos-db` por **15s**.

| Métrica | Valor Medido | Critério |
|---|---|---|
| Disponibilidade de `/api/eventos` na janela | **98,88%** (3.186 / 3.222) | SLA janela `>= 99,5%` (reprovado na janela curta devido à queda provocada) |
| Requisições com falha | **36 de 3.222** | 100% HTTP `503` (zero `500`) |
| Tempo de recuperação após religar o banco | **4,9 s** | Automática, sem intervenção manual |
| **MTTR percebido pelo usuário** | **19,9 s** | 1ª falha → 1ª resposta `200` |
| `/health` (superficial) retornou `200` com banco fora | **19 de 19 vezes** | Confirma que health superficial não deve ser usado pelo balanceador |
| `/health/deep` (profundo) retornou `503` com banco fora | **19 de 19 vezes** | 100% de precisão na detecção da falha do PostgreSQL |
| `/api/recomendacoes` degradou graciosamente (`200`) | **21 de 21 vezes** | Fluxo não-essencial manteve `degraded: true` sem quebrar |

---

## 5. Desempenho — Carga Nominal (`@load`) — APROVADO

| Métrica | Meta (SLO) | Resultado Obtido | Status |
|---|---|---|---|
| `http_req_duration` p95 | `< 800 ms` | **265,05 ms** | **APROVADO** |
| `http_req_duration` p99 | `< 1500 ms` | **410,47 ms** | **APROVADO** |
| `http_req_failed` | `< 5%` (inclui 2% recusa mock) | **0,28%** (50 / 17.660) | **APROVADO** |
| `error_rate` (erros 5xx) | `0%` | **0,00%** (0 / 17.660) | **APROVADO** |
| Throughput / Iterações | — | **97,71 req/s** (2.530 compras) | — |

---

## 6. Plano de Ação para o Laudo 2 (Pós-Correção)

1. Corrigir em [index.html](file:///c:/POS%20-PUC-DAMI%C3%83O-QE-2026/TESTES%20N%C3%83O%20FUNCIONAIS/PROJETO%20FINAL/api/static/index.html) os gaps de **Usabilidade** (stepper, busca na vitrine, validação inline no `blur`, mensagens de erro sem `alert()`).
2. Corrigir em [index.html](file:///c:/POS%20-PUC-DAMI%C3%83O-QE-2026/TESTES%20N%C3%83O%20FUNCIONAIS/PROJETO%20FINAL/api/static/index.html) os gaps de **Acessibilidade WCAG 2.2** (`<label for>`, cards acessíveis via teclado, `:focus-visible`, `aria-hidden` em ícones decorativos, `aria-live`).
3. Re-executar `.\run-tests.ps1 -Tag usabilidade` e `.\run-tests.ps1 -Tag acessibilidade` e gerar o **Laudo 2 (Comparativo Antes × Depois)**.
