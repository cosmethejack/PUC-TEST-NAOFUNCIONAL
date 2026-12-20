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
