# Laudo Técnico — Testes de Confiabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Data da Execução:** DD/MM/AAAA
- **Responsável (QA):** Nome do QA
- **Cenário / TAG:** `@confiabilidade` (`confiabilidade/demo-falha-banco.ps1`)
- **Modo de Resiliência (`RESILIENCE_MODE`):** `true` / `false`

---

## 2. Sumário Executivo
> Resumo do comportamento do sistema durante a queda provocada do PostgreSQL (`ingressos-db` parado por 15s) e após a recuperação: disponibilidade medida, MTTR percebido pelo usuário e aderência aos padrões de resiliência.

---

## 3. Métricas de Confiabilidade (Saída de `confiabilidade/analisar.py`)
| Métrica | Valor Medido | Critério / SLA | Status |
|---|---|---|---|
| Disponibilidade de `/api/eventos` na janela | `%` | `>= 99,5%` | |
| Requisições que falharam | `X de Y` | — | |
| Status HTTP das falhas | `503: X / 500: Y` | Esperado `503` em falha de dependência | |
| Primeira falha percebida após queda | `s` | — | |
| Recuperação após volta do banco | `s` | Automática, sem intervenção manual | |
| **MTTR percebido pelo usuário** | `s` | Menor possível | |
| `/health` (superficial) retornou 200 com banco fora | `X de Y` | Superficial não detecta banco fora | |
| `/health/deep` (profundo) retornou 503 com banco fora | `X de Y` | `100%` (503 obrigatório) | |
| `/api/recomendacoes` degradou graciosamente (200) | `X de Y` | Não bloquear fluxo principal | |

---

## 4. Checklist dos 5 Padrões de Resiliência
| Padrão | Status (Especificado / Implementado / Ausente) | Evidência / Observação |
|---|---|---|
| 1. Health Check Profundo (`/health/deep`) | | |
| 2. Timeout (`DB_POOL_TIMEOUT` / requisições) | | |
| 3. Retry e Backoff | | |
| 4. Circuit Breaker | | |
| 5. Degradação Graciosa (`/api/recomendacoes`) | | |

---

## 5. Recomendações por Severidade
| Severidade | Descrição do Risco | Ação Recomendada |
|---|---|---|
| Crítica / Alta | | |
| Média | | |

---

## 6. Conclusão
> Parecer final para liberação em produção com base no SLA acordado e no MTTR observado.
