# Laudo Técnico — Testes de Usabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Versão Avaliada:** HML (`api/static/index.html`)
- **Data da Execução:** DD/MM/AAAA
- **Método:** Think-Aloud + Questionário SUS + Automação Playwright (`@usabilidade`)

---

## 2. Sumário Executivo (3–5 linhas)
- **SUS Score Médio Obtido:** `XX,X` (Classificação: `< 51` Ruim | `51–67` OK | `68–84` Bom | `>= 85` Excelente)
- **Métricas Automatizadas (`resultados/usabilidade-ticketlab.json`):** Cliques: `X` | Campos: `X` | Tempo mínimo: `X ms`
- **Principais Achados:**

---

## 3. Verificação Automatizada das Heurísticas (Playwright)
| Verificação | Heurística de Nielsen | Resultado (`true`/`false`) | Evidência (Print) |
|---|---|---|---|
| Indicador de progresso (stepper) visível | H1 — Visibilidade do estado | | `usabilidade-2-dados-comprador.png` |
| Confirmação exibe código do ingresso (`TKT-`) | H1 — Visibilidade do estado | | `usabilidade-5-confirmacao.png` |
| Validação inline por campo (`blur`) | H5/H9 — Prevenção e recuperação de erros | | `usabilidade-2-dados-comprador.png` |
| Busca ou filtro na vitrine de eventos | H7 — Flexibilidade e eficiência | | `usabilidade-1-vitrine.png` |
| Evitou `alert()` nativo bloqueante | H9 — Ajudar a reconhecer/recuperar erros | | |

---

## 4. Problemas Encontrados (Think-Aloud + Inspeção Heurística)
*Escala de Gravidade de Nielsen: 0 = Não é problema | 1 = Cosmético | 2 = Menor | 3 = Maior | 4 = Catastrófico*

| Tarefa | Descrição do Problema | Heurística Violada | Gravidade (0–4) | Evidência / Citação do Participante |
|---|---|---|---|---|
| T1 — Selecionar evento | | | | |
| T2 — Preencher comprador | | | | |
| T3 — Validar OTP | | | | |
| T4 — Pagamento | | | | |
| T5 — Confirmação / Login | | | | |

---

## 5. Recomendações (Obrigatório para Gravidade >= 3)
1. 
2. 

---

## 6. Conclusão
> Síntese comparando os dados quantitativos (SUS, tempo, cliques) com os achados qualitativos do Think-Aloud.
