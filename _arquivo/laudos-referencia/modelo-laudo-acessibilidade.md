# Laudo Técnico — Testes de Acessibilidade WCAG 2.2 (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Data da Execução:** DD/MM/AAAA
- **Padrão Avaliado:** WCAG 2.2 Níveis A e AA
- **Ferramenta / TAG:** Playwright + `@axe-core/playwright` (`@acessibilidade`)
- **Arquivo de Evidência:** `testes-playwright/resultados/acessibilidade-ticketlab.json`

---

## 2. Sumário Executivo
- **Total de Regras Violadas:** `X`
- **Violações Críticas ou Sérias:** `X`
- **Navegação por Teclado (`Tab`/`Enter`):** Chegou ao elemento interativo? `Sim/Não` | Foco visível? `Sim/Não` (`a11y-foco-teclado.png`)

---

## 3. Violações Encontradas por Tela (`axe-core`)
| Tela | Regra (`id`) | Impacto | Critério WCAG | Ocorrências | Elemento Exemplo |
|---|---|---|---|---|---|
| Vitrine de Eventos | | | | | |
| Detalhe do Evento | | | | | |
| Dados do Comprador | | | | | |

---

## 4. Verificações Manuais Pendentes
> Conforme boas práticas, a varredura automática (`axe-core`) cobre apenas parte dos critérios WCAG. Os itens abaixo exigem validação manual complementar:
- [ ] Ordem lógica de leitura com leitor de tela (NVDA / VoiceOver)
- [ ] Clareza e contexto de mensagens de erro e rótulos dinâmicos
- [ ] Contraste e legibilidade em zoom de 200%

---

## 5. Recomendações de Correção
1. 
2. 
