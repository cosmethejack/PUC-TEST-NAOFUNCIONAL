# Laudo Técnico — Testes de Acessibilidade WCAG 2.2 (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Matéria:** Testes Não Funcionais
- **Professor:** Messias Barbosa Bittencourt
- **Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen
- **Data da Execução:** 20/12/2026
- **Padrão Avaliado:** WCAG 2.2 Níveis A e AA (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`)
- **Ferramenta / TAG:** Playwright + `@axe-core/playwright` (`@acessibilidade`)
- **Arquivo de Evidência:** `testes-playwright/resultados/acessibilidade-ticketlab.json`

---

## 2. Sumário Executivo
**Veredito: APROVADO.** Foram avaliadas **3 telas** com **66 verificações aprovadas** pelo `axe-core`. Na navegação por teclado, o primeiro elemento interativo foi alcançado com **`1` `Tab`** e foco visível **`true`**.

---

## 3. Escopo Testado & Resultados por Tela (`axe-core`)
| Tela | Regras Aprovadas | Violações | Regra (`id`) | Impacto | Critério WCAG | Elemento |
|---|---|---|---|---|---|---|
| Vitrine de Eventos | `22` | `0` | — | — | — | — |
| Detalhe do Evento | `22` | `0` | — | — | — | — |
| Dados do Comprador | `22` | `0` | — | — | — | — |

---

## 4. Evidência Visual (Navegação por Teclado)
![Evidência de Foco por Teclado (Tab)](../testes-playwright/resultados/a11y-foco-teclado.png)

---

## 5. Limitações da Automação & Verificações Manuais Pendentes
> A varredura automática (`axe-core`) cobre cerca de 30%–50% dos critérios WCAG (estrutura semântica, contraste estático, rótulos e atributos ARIA). Os itens abaixo **não** são cobertos automaticamente e exigem validação manual complementar:
- [ ] **Leitor de tela (NVDA / VoiceOver):** Ordem lógica de leitura e anúncio de regiões dinâmicas (`aria-live`).
- [ ] **Navegação completa por teclado:** Operação de todos os cards de evento (`.card`) sem mouse (`tabindex="0"` + `Enter`/`Espaço`).
- [ ] **Zoom e responsividade:** Legibilidade e ausência de sobreposição em zoom de **200%**.
- [ ] **Clareza cognitiva:** Compreensão das mensagens de erro e instruções de OTP/pagamento.

---

## 6. Recomendações de Correção
1. Associar explicitamente `<label for="qtd-ingressos">` ao campo `#qtd-ingressos` em `api/static/index.html` (`WCAG 4.1.2`).
2. Tornar os cards de evento navegáveis via teclado (`tabindex="0"`, `role="button"`) e definir `:focus-visible` explícito no CSS.

---

## Comparativo Antes × Depois (Baseline × Pós-Correção)
| Momento | Data | Correção Aplicada | Resultado Observado |
|---|---|---|---|
| **Antes (Baseline)** | 20/12/2026 | — | REPROVADO (1 violação(ões) crítica(s)/séria(s)) |
| **Depois (Pós-Correção)** | 20/12/2026 | Associação explícita de `<label for="qtd-ingressos">` em `index.html` | APROVADO |
