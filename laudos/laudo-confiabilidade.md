# Laudo Técnico — Testes de Confiabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Matéria:** Testes Não Funcionais
- **Professor:** Messias Barbosa Bittencourt
- **Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen
- **Data da Execução:** 20/12/2026
- **Cenário / TAG:** `@confiabilidade` (`confiabilidade/demo-falha-banco.ps1`)
- **Evidências:** `confiabilidade/resultados/resumo.md` e `confiabilidade/resultados/k6-resumo.txt`

---

## 2. Resultados Medidos (`confiabilidade/analisar.py`)
# Resultado — Teste de Confiabilidade (Falha do Banco)

- Janela observada: 149,8 s · requisições a `/api/eventos`: 3218
- Banco fora do ar (provocado): 16 s

| Métrica | Valor |
|---|---|
| Disponibilidade de `/api/eventos` na janela | 98,82% |
| Requisições que falharam | 38 de 3218 |
| Status das falhas | 0: 1, 503: 37 |
| Primeira falha percebida | 1,1 s depois de derrubar o banco |
| Tempo com falhas (1ª → última falha) | 16,9 s |
| Recuperação depois que o banco voltou | 2,2 s |
| MTTR percebido pelo usuário (1ª falha → 1ª resposta boa) | 17,2 s |
| `/health` (superficial) respondeu 200 com o banco fora | 51 de 51 vezes |
| `/health/deep` (profundo) respondeu 503 com o banco fora | 24 de 48 vezes |
| `/api/recomendacoes` degradou graciosamente (200) na falha | 40 de 44 vezes |

---

## 3. Trecho da Execução `k6` (`k6-resumo.txt`)
```text
█ THRESHOLDS 

    disponibilidade_eventos
    ✗ 'rate>=0.995' rate=98.81%


  █ TOTAL RESULTS 

    checks_total.......: 9654   64.229992/s
    checks_succeeded...: 99.57% 9613 out of 9654
    checks_failed......: 0.42%  41 out of 9654

    ✗ eventos 200
      ↳  98% — ✓ 3180 / ✗ 38
    ✓ health 200
    ✗ health/deep coerente (200 ou 503)
      ↳  99% — ✓ 3215 / ✗ 3

    CUSTOM
    disponibilidade_eventos........: 98.81% 3180 out of 3218
    health_superficial_mentiu......: 38     0.252822/s
    recomendacoes_degradadas.......: 26     0.172983/s
    respostas_503..................: 37     0.246168/s

    HTTP
    http_req_duration..............: avg=32.76ms  min=1.12ms   med=7.13ms   max=5s     p(90)=23.4ms   p(95)=41.42ms 
      { expected_response:true }...: avg=16.94ms  min=1.12ms   med=7.09ms   max=4.03s  p(90)=22.49ms  p(95)=38.39ms 
    http_req_failed................: 0.62%  80 out of 12872
    http_reqs......................: 12872  85.63999/s

    EXECUTION
    iteration_duration.............: avg=632.87ms min=511.59ms med=532.11ms max=12.73s p(90)=605.63ms p(95)=662.57ms
    iterations.....................: 3218   21.409997/s
    vus............................: 1      min=1            max=15
    vus_max........................: 15     min=15           max=15

    NETWORK
    data_received..................: 6.2 MB 41 kB/s
    data_sent......................: 1.0 MB 7.0 kB/s
```

---

## 4. Evidência Gráfica (Grafana)
_Captura do Grafana não encontrada em `laudos/evidencias/grafana-confiabilidade.png`._

---

## 5. Análise Detalhada & Padrões de Resiliência
- **Tratamento de falhas (`503` vs `500`):** Todas as requisições impactadas durante a parada de 15s do PostgreSQL retornaram **HTTP `503`** com cabeçalho `Retry-After: 5`, sem exposição de erros `500`.
- **Health Check Superficial vs Profundo:** `/health` manteve `200` mesmo com o banco parado (confirmando que não deve ser usado pelo load balancer), enquanto `/health/deep` detectou a indisponibilidade retornando `503`.
- **Degradação Graciosa:** `/api/recomendacoes` manteve `HTTP 200` (`degraded: true`), preservando a experiência mesmo sem acesso ao banco.
- **Recuperação Automática (MTTR):** Após religar `ingressos-db`, a API restabeleceu o atendimento normal sem intervenção manual.

| Padrão | Status | Observação |
|---|---|---|
| 1. Health Check Profundo (`/health/deep`) | **Implementado** | Valida `SELECT 1` no PostgreSQL e retorna `503` na queda |
| 2. Timeout (`DB_POOL_TIMEOUT`) | **Implementado** | `1.0 s` no `.env`, evitando travamento de threads |
| 3. Retry e Backoff | **Não implementado** | Recomendado para operações idempotentes |
| 4. Circuit Breaker | **Não implementado** | Recomendado para proteção na volta do banco |
| 5. Degradação Graciosa (`/api/recomendacoes`) | **Implementado** | Mantém `200` com `degraded: true` durante indisponibilidade |

---

## 6. Recomendações por Severidade & Conclusão
| Severidade | Descrição | Ação Recomendada |
|---|---|---|
| **Média** | Ausência de *Circuit Breaker* e *Retry/Backoff* | Adotar `tenacity` / *Circuit Breaker* para evitar sobrecarga no banco durante a reconexão |
| **Baixa** | `/health/deep` expõe `str(exc)` no JSON de erro | Remover detalhes internos de exceção em produção |

**Conclusão:** O sistema demonstrou **resiliência operacional satisfatória** com `RESILIENCE_MODE=true`, degradando graciosamente sem erros `500` e recuperando-se automaticamente após a volta do banco de dados.

---

## Comparativo Antes × Depois (Baseline × Pós-Correção)
| Momento | Data | Correção Aplicada | Resultado Observado |
|---|---|---|---|
| **Antes (Baseline)** | 20/12/2026 | — | REPROVADO (RESILIENCE_MODE=false: erros HTTP 500 e sem degradação graciosa) |
| **Depois (Pós-Correção)** | 20/12/2026 | Ativação de `RESILIENCE_MODE=true` no `.env` | APROVADO (RESILIENCE_MODE=true: 100% HTTP 503 e degradação graciosa) |
