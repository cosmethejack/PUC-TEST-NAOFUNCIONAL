# Laudo Técnico — Testes de Desempenho (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Matéria:** Testes Não Funcionais
- **Professor:** Messias Barbosa Bittencourt
- **Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen
- **Data da Execução:** 20/12/2026
- **Ferramentas:** k6 + InfluxDB + Prometheus + Grafana (`http://localhost:3010/d/ingressos-perf-v1`) + cAdvisor
- **Cenários Executados:** `@load` | `@stress` | `@spike` | `@soak` | `@volume`

---

## 2. Sumário Executivo & Cobertura (Resumo para Apresentação)
**Veredito: APROVADO COM RESSALVA (Threshold excedido).** A suíte `k6` executou a jornada completa de compra em **7 etapas** (*vitrine → detalhe → reserva → dados/envio OTP → validação OTP → pagamento → login*) nos seguintes cenários:
- **`@load` (Carga Normal):** 25 usuários simultâneos por 50s (meta: 95% das respostas `< 0,8 s`).
- **`@stress` (Estresse):** rampa de 30 até 250 usuários por 1m20s para achar gargalos de CPU/banco (meta: 95% `< 1,8 s`).
- **`@spike` (Pico Súbito):** salto de 10 para 300 usuários em 5s simulando abertura de lote (meta: 95% `< 5,0 s`).
- **`@soak` (Resistência):** 25 usuários contínuos por 1m para validar estabilidade e ausência de *memory leak*.
- **`@volume` (Volume):** 75 usuários executando **1.000 compras completas** sobre base com 100 mil ingressos (meta: 95% `< 1,5 s`).

---

## 3. Resultados por Cenário
| Cenário (`TAG`) | Reqs (RPS) | Latência p95 | Erros 5xx (`error_rate`) | Checks | Status |
|---|---|---|---|---|---|
| `@load` | 1783 (35.224046/s) | `909.67ms` | `0.00%` | `100.00%` | **FALHA THRESHOLD** |
| `@stress` | 10703 (119.070884/s) | `3.76s` | `0.00%` | `100.00%` | **FALHA THRESHOLD** |
| `@spike` | 2386 (38.601118/s) | `14.98s` | `0.00%` | `100.00%` | **FALHA THRESHOLD** |
| `@soak` | 2351 (38.563174/s) | `810.83ms` | `0.00%` | `100.00%` | **FALHA THRESHOLD** |
| `@volume` | 6983 (138.369103/s) | `1.13s` | `0.00%` | `100.00%` | **APROVADO** |

---

## 4. Evidências Visuais (Grafana)
![Grafana — Execução Baseline (Antes da Correção)](evidencias/grafana-desempenho-antes.png)

![Grafana — Reteste Pós-Correção (2.00 vCPUs)](evidencias/grafana-desempenho-depois.png)

---

## 5. Observabilidade e Recomendações
- **Grafana:** `http://localhost:3010/d/ingressos-perf-v1` (métricas em tempo real via InfluxDB/Prometheus).
- **Ação recomendada em caso de falha de threshold:** Revisar alocação de `API_CPUS`, `DB_CPUS` e `DB_POOL_SIZE` no `.env` e re-executar o cenário.
