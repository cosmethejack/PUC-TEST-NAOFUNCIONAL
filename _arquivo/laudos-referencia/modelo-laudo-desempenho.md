# Laudo Técnico — Testes de Desempenho (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Data da Execução:** DD/MM/AAAA
- **Responsável (QA):** Nome do QA
- **Ferramentas:** k6 + InfluxDB + Prometheus + Grafana + cAdvisor
- **Cenários Executados (TAGs):** `@load` | `@stress` | `@spike` | `@soak` | `@volume`

---

## 2. Sumário Executivo
> Resumo em 3 a 5 linhas com o veredito (APROVADO / APROVADO COM RESSALVAS / REPROVADO), gargalos identificados (CPU, memória, pool de conexões PostgreSQL) e capacidade máxima sustentada.

---

## 3. Critérios de Aceite (SLOs)
| Métrica | Meta (SLO) | Resultado Obtido | Status |
|---|---|---|---|
| Latência p95 (`http_req_duration`) | `< 800 ms` (Load) | | |
| Latência p99 (`http_req_duration`) | `< 1500 ms` (Load) | | |
| Taxa de Erros 5xx (`error_rate`) | `< 1%` | | |
| Throughput sustentado | `>= X req/s` | | |

---

## 4. Resultados por Cenário
| Cenário (`TAG`) | VUs Máx. | Duração | p95 (ms) | p99 (ms) | Erros (%) | Observações |
|---|---|---|---|---|---|---|
| Load (`@load`) | 25 | 3m | | | | |
| Stress (`@stress`) | 250 | 6m | | | | |
| Spike (`@spike`) | 300 | 2m50s | | | | |
| Soak (`@soak`) | 25 | 6m+ | | | | |
| Volume (`@volume`) | 50 (1000 it.) | ≤5m | | | | |

---

## 5. Gargalos e Evidências (Grafana / Banco)
- **Uso de CPU / Memória (API e PostgreSQL):**
- **Saturação de Pool de Conexões (`DB_POOL_SIZE` / `DB_MAX_OVERFLOW`):**
- **Prints do Grafana:** anexar capturas de latência, RPS e recursos.

---

## 6. Recomendações e Conclusão
1. 
2. 
