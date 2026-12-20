# Roteiro de Tarefas — Sessão Think-Aloud
## PizzaExpress · Testes de Usabilidade

---

## Instruções para o Facilitador

### Antes de começar
- Abra o app no navegador em tela cheia (modo anônimo para evitar localStorage residual).
- Diga ao participante: *"Vou pedir que você realize algumas tarefas em um aplicativo de pedido de pizza. Pense em voz alta enquanto age — diga o que está vendo, o que está tentando fazer e o que está sentindo. Não existe certo ou errado; estamos testando o sistema, não você."*
- Lembre: o facilitador **não ajuda** nem confirma se a ação está certa. Respostas neutras: "O que você faria a seguir?" / "O que você está pensando agora?".

### Durante cada tarefa
Registre na folha de observação:
- **Tempo de conclusão** (cronômetro por tarefa)
- **Número de erros / cliques desnecessários**
- **Frases de frustração** (citação direta entre aspas)
- **Heurística de Nielsen violada** (ver tabela de referência)
- **Gravidade percebida** (escala 0–4)

---

## Tarefas (T1–T7)

### T1 — Explorar o cardápio
**Enunciado:** *"Você quer pedir uma pizza vegetariana. Encontre todas as opções vegetarianas disponíveis."*

**Objetivo de observação:**
- Na version-ruim: o usuário varre manualmente todos os 15 cards sem filtro ou marcação visual.
- Na version-boa: o usuário usa a aba "Vegana" ou identifica o badge "🌿 Vegetariana" nos cards.

**Critério de sucesso:** Usuário identifica pelo menos 2 pizzas vegetarianas.

---

### T2 — Adicionar item ao carrinho
**Enunciado:** *"Escolha uma pizza da sua preferência e adicione ao carrinho."*

**Objetivo de observação:**
- Na version-ruim: o usuário clica em "Adicionar" e não recebe nenhum feedback — pode clicar várias vezes achando que não funcionou.
- Na version-boa: o toast aparece imediatamente; o badge do carrinho atualiza.

**Critério de sucesso:** Usuário consegue adicionar e tem certeza de que funcionou.

---

### T3 — Verificar e editar o carrinho
**Enunciado:** *"Você quer pedir 2 pizzas iguais. Ajuste a quantidade no carrinho para 2."*

**Objetivo de observação:**
- Na version-ruim: o usuário encontra um campo de número sem contexto visual de +/−.
- Na version-boa: o usuário usa os botões −/+ e vê o subtotal atualizado em tempo real.

**Critério de sucesso:** Quantidade alterada com sucesso para 2.

---

### T4 — Aplicar cupom de desconto
**Enunciado:** *"Você recebeu um cupom chamado BEMVINDO10. Aplique-o antes de finalizar o pedido."*

**Objetivo de observação:**
- Na version-ruim: o campo de cupom está escondido em "Opções avançadas" — a maioria dos usuários não acha sem ajuda.
- Na version-boa: o campo é exibido com label "Tem um cupom? Aplique aqui".

**Critério de sucesso:** Cupom aplicado com sucesso.

---

### T5 — Preencher dados de entrega
**Enunciado:** *"Informe seu endereço para entrega. Use: Rua das Flores, número 42, Apartamento 3."*

**Objetivo de observação:**
- Na version-ruim: o campo "Complemento" não indica que deve conter o número; o usuário pode colocar o número no endereço e o apartamento em outro lugar, ou se confundir.
- Na version-boa: o campo "Número e Complemento" com placeholder "ex: 42, Ap 3, Bloco B" guia claramente.

**Critério de sucesso:** Endereço completo preenchido corretamente.

---

### T6 — Selecionar forma de pagamento
**Enunciado:** *"Você quer pagar com Pix. Selecione essa opção."*

**Objetivo de observação:**
- Na version-ruim: o Pix aparece como "Pix (sujeito à disponibilidade)" — gera dúvida se está disponível.
- Na version-boa: aparece como "Pix ⚡ — Aceito — aprovação imediata", com visual de card e check quando selecionado.

**Critério de sucesso:** Pix selecionado sem hesitação.

---

### T7 — Finalizar o pedido e confirmar
**Enunciado:** *"Finalize seu pedido e confirme que ele foi recebido."*

**Objetivo de observação:**
- Na version-ruim: a tela de confirmação mostra apenas "Pedido realizado com sucesso!" sem número de pedido nem tempo estimado — o usuário pode não ter certeza se o pedido foi mesmo enviado.
- Na version-boa: exibe número do pedido, tempo estimado (35–45 min), resumo dos itens e endereço de entrega.

**Critério de sucesso:** Usuário verbaliza que tem certeza de que o pedido foi confirmado.

---

## Folha de Observação

```
Participante: ___________________  Versão testada: [ ] ruim  [ ] boa
Data/Hora: ______________________  Observador: _________________

┌──────┬──────────────┬────────┬───────────────┬─────────────────────┬──────────┐
│Tarefa│Concluiu?     │Tempo   │Erros /        │Frase de frustração  │Heurística│
│      │S / N / Parcial│(mm:ss)│Cliques extras │(citação direta)     │violada   │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T1  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T2  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T3  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T4  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T5  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T6  │              │        │               │                     │          │
├──────┼──────────────┼────────┼───────────────┼─────────────────────┼──────────┤
│  T7  │              │        │               │                     │          │
└──────┴──────────────┴────────┴───────────────┴─────────────────────┴──────────┘

Notas gerais do observador:
_______________________________________________________________________________
_______________________________________________________________________________
```

---

## Questionário SUS (System Usability Scale)

*Instrução ao participante: Para cada afirmação abaixo, marque de 1 (discordo totalmente) a 5 (concordo totalmente).*

| # | Afirmação | 1 | 2 | 3 | 4 | 5 |
|---|-----------|---|---|---|---|---|
| 1 | Eu usaria este sistema com frequência. | | | | | |
| 2 | Achei o sistema desnecessariamente complexo. | | | | | |
| 3 | O sistema foi fácil de usar. | | | | | |
| 4 | Precisaria de suporte técnico para usar este sistema. | | | | | |
| 5 | As funções do sistema estão bem integradas. | | | | | |
| 6 | Havia muita inconsistência no sistema. | | | | | |
| 7 | A maioria das pessoas aprenderia este sistema rapidamente. | | | | | |
| 8 | O sistema foi muito difícil de usar. | | | | | |
| 9 | Me senti confiante ao usar o sistema. | | | | | |
| 10 | Precisei aprender muitas coisas antes de usar o sistema. | | | | | |

### Cálculo do SUS Score

1. Para itens **ímpares** (1, 3, 5, 7, 9): subtraia 1 da resposta.
2. Para itens **pares** (2, 4, 6, 8, 10): subtraia a resposta de 5.
3. Some os 10 valores ajustados.
4. Multiplique por 2,5.

**Resultado:** Score de 0 a 100.

| Score | Classificação |
|-------|--------------|
| ≥ 85  | Excelente     |
| 71–84 | Bom           |
| 51–70 | Razoável      |
| 26–50 | Ruim          |
| < 26  | Inaceitável   |

*Expectativa para este exercício: version-ruim ≈ 40–50 · version-boa ≈ 78–88*

---

## Heurísticas de Nielsen — Referência Rápida

| # | Heurística | Descrição resumida |
|---|------------|-------------------|
| H1 | Visibilidade do status do sistema | O sistema deve manter o usuário informado sobre o que está acontecendo |
| H2 | Correspondência com o mundo real | Linguagem e convenções que o usuário já conhece |
| H3 | Controle e liberdade do usuário | Saídas de emergência claras; desfazer e refazer |
| H4 | Consistência e padrões | Mesmas palavras e ações devem significar a mesma coisa |
| H5 | Prevenção de erros | Design que evita que erros ocorram |
| H6 | Reconhecimento em vez de memorização | Minimize a carga de memória; opções visíveis |
| H7 | Flexibilidade e eficiência de uso | Atalhos e aceleradores para usuários experientes |
| H8 | Estética e design minimalista | Sem informações irrelevantes que disputem atenção |
| H9 | Ajuda para reconhecer, diagnosticar e recuperar de erros | Mensagens de erro claras e com solução |
| H10 | Ajuda e documentação | Documentação fácil de encontrar e orientada a tarefas |

---

## Escala de Gravidade de Problemas (Nielsen, 1994)

| Nível | Gravidade | Critério |
|-------|-----------|---------|
| 0 | Não é um problema | Discordância cosmética; pode ser ignorado |
| 1 | Cosmético | Corrija apenas se sobrar tempo no projeto |
| 2 | Pequeno | Baixa prioridade de correção |
| 3 | Grande | Alta prioridade; impede uso eficiente |
| 4 | Catastrófico | Deve ser corrigido antes do lançamento |

---

## Mapeamento Esperado: Problemas na Version-Ruim

| Tarefa | Problema | Heurística violada | Gravidade esperada |
|--------|----------|-------------------|-------------------|
| T1 | Sem filtro por categoria / sem badge vegetariano | H6 – Reconhecimento | 3 |
| T2 | Nenhum feedback ao adicionar ao carrinho | H1 – Visibilidade do status | 3 |
| T3 | Input numérico sem +/− | H2 – Mundo real / H8 – Minimalismo | 2 |
| T4 | Cupom escondido em "Opções avançadas" | H6 – Reconhecimento | 4 |
| T5 | Label "Complemento" sem dica de número | H5 – Prevenção de erros | 3 |
| T6 | "Pix (sujeito à disponibilidade)" gera desconfiança | H1 – Visibilidade / H2 – Mundo real | 3 |
| T7 | Confirmação sem número de pedido nem ETA | H1 – Visibilidade do status | 4 |
