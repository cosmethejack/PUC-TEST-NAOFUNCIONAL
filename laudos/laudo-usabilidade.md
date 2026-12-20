# Laudo Técnico — Testes de Usabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Matéria:** Testes Não Funcionais
- **Professor:** Messias Barbosa Bittencourt
- **Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen
- **Data da Execução:** 20/12/2026
- **Método:** Automação Playwright (`@usabilidade`) + Heurísticas de Nielsen
- **Evidência JSON:** `testes-playwright/resultados/usabilidade-ticketlab.json`

---

## 2. Sumário Executivo
**Veredito: APROVADO.** Jornada concluída em **`1185 ms`** com **`5` cliques** e **`5` campos preenchidos**.

---

## 3. Verificação Automatizada das Heurísticas (Playwright)
| Verificação | Heurística de Nielsen | Resultado | Evidência |
|---|---|---|---|
| Indicador de progresso (*stepper*) visível | H1 — Visibilidade do estado | **PASSOU** (`true`) | `usabilidade-2-dados-comprador.png` |
| Confirmação exibe código do ingresso (`TKT-`) | H1 — Visibilidade do estado | **PASSOU** (`true`) | `usabilidade-5-confirmacao.png` |
| Validação inline por campo (`blur`) | H5/H9 — Prevenção e recuperação | **PASSOU** (`true`) | `usabilidade-2-dados-comprador.png` |
| Busca ou filtro na vitrine de eventos | H7 — Flexibilidade e eficiência | **PASSOU** (`true`) | `usabilidade-1-vitrine.png` |
| Evitou `alert()` nativo bloqueante | H9 — Reconhecer/recuperar erros | **PASSOU** (`true`) | `usabilidade-4-pagamento.png` |

---

## 4. Correlação com Heurísticas de Nielsen & Escala de Gravidade
*Escala de Gravidade de Nielsen: 0 = Não é problema | 1 = Cosmético | 2 = Menor | 3 = Maior | 4 = Catastrófico*

| Tarefa | Problema Identificado | Heurística Violada | Gravidade (0–4) | Impacto na Experiência |
|---|---|---|---|---|
| T1–T5 — Jornada completa | Nenhuma violação crítica detectada nas heurísticas automatizadas | — | **0** | Fluxo fluido com stepper, busca e validação inline |

---

## 5. Evidências Visuais Capturadas
![Vitrine de Eventos (Etapa 1)](../testes-playwright/resultados/usabilidade-1-vitrine.png)

![Dados do Comprador (Etapa 2)](../testes-playwright/resultados/usabilidade-2-dados-comprador.png)

![Confirmação da Compra (Etapa 5)](../testes-playwright/resultados/usabilidade-5-confirmacao.png)

---

## 6. Recomendações (Obrigatório para Gravidade >= 3)
1. Implementar **stepper** visual indicando as 5 etapas (`Evento → Dados → OTP → Pagamento → Confirmação`) em `api/static/index.html`.
2. Adicionar campo de **busca/filtro** na vitrine (`#lista-eventos`) para reduzir tempo de localização de eventos.

---

## Comparativo Antes × Depois (Baseline × Pós-Correção)
| Momento | Data | Correção Aplicada | Resultado Observado |
|---|---|---|---|
| **Antes (Baseline)** | 20/12/2026 | — | REPROVADO (2 falha(s) de heurística) |
| **Depois (Pós-Correção)** | 20/12/2026 | Inclusão de *stepper* (`H1`) e busca na vitrine (`H7`) em `index.html` | APROVADO |
