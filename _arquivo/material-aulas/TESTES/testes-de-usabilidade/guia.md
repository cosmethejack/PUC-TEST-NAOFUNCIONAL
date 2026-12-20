# Testes de Usabilidade na Prática

## Pré-requisitos

- Docker Desktop instalado e em execução
- Node.js 20+ e npm (para os testes Playwright)
- Navegador moderno (Chrome recomendado)
- Grupos de 2–4 alunos

---

## Objetivos da Aula

Ao final desta aula, o aluno será capaz de:

1. Conduzir uma sessão de teste Think-Aloud com facilitador e observador.
2. Identificar problemas de usabilidade usando as Heurísticas de Nielsen.
3. Aplicar e calcular o System Usability Scale (SUS).
4. Classificar problemas por gravidade (escala 0–4 de Nielsen).
5. Comparar métricas objetivas (tempo de tarefa, taxa de erro) entre duas versões do mesmo produto.
6. Executar testes automatizados com Playwright para verificar comportamentos de UX específicos.

---

## Visão Geral do Ambiente

O exercício usa o **PizzaExpress**, um app de pedido de pizza com duas versões de frontend e uma única API compartilhada:

| Serviço | URL | Descrição |
|---------|-----|-----------|
| version-ruim | http://localhost:3000 | App funcional com fricções de UX intencionais |
| version-boa | http://localhost:3001 | Mesma app com boas práticas de UX aplicadas |
| API / Swagger | http://localhost:8000/docs | FastAPI com 15 pizzas e endpoint de pedidos |

Ambas as versões são **100% funcionais** — os problemas são de experiência, não de funcionalidade.

---

## Bloco 1 — Setup e Teoria (30 min)

### 1.1 Subir o ambiente (5 min)

```bash
# A partir da raiz do projeto
cd infra
bash setup.sh
```

Aguarde a mensagem `✅ Ambiente pronto!`. Verifique:
- http://localhost:3000 → version-ruim carrega o cardápio com 15 pizzas
- http://localhost:3001 → version-boa carrega com barra de busca e abas de categoria
- http://localhost:8000/docs → Swagger UI da API

### 1.2 Teoria: O que é um teste Think-Aloud? (10 min)

**Definição:** Técnica de avaliação em que o participante verbaliza seu raciocínio enquanto usa o sistema — sem parar, sem esperar ser perguntado.

**Papéis:**
- **Facilitador:** apresenta as tarefas, faz perguntas neutras ("O que você está pensando agora?"), nunca ajuda.
- **Observador:** registra tempos, erros, citações e heurísticas violadas na folha de observação.
- **Participante (usuário):** realiza as tarefas, pensa em voz alta.

**Regra de ouro:** se o participante ficar em silêncio por mais de 10 segundos, o facilitador pergunta: *"O que está passando pela sua cabeça agora?"*

### 1.3 Teoria: Heurísticas de Nielsen e Escala SUS (15 min)

Apresentar as 10 heurísticas e a escala de gravidade 0–4 (ver `tarefas/roteiro-tarefas.md`).

**Pontos-chave a destacar:**
- H1 (Visibilidade do status) e H5 (Prevenção de erros) são as mais violadas em e-commerce.
- SUS < 51 = produto com problemas sérios; SUS > 85 = produto excelente.
- Um único problema de gravidade 4 pode invalidar o lançamento de um produto.

---

## Bloco 2 — Sessão 1: Time A testa version-ruim, Time B observa (50 min)

### Divisão dos times

Divida a turma em pares ou trios:
- **Time A** (participantes): testam a version-ruim em http://localhost:3000
- **Time B** (observadores): registram na folha de observação de `tarefas/roteiro-tarefas.md`

### Procedimento

1. Time B abre a folha de observação (impressa ou digital).
2. Time A abre o navegador em http://localhost:3000 **no modo anônimo** (limpa localStorage).
3. Facilitador (aluno do Time B) lê o script de abertura:
   > *"Você vai usar um app de pedido de pizza. Pense em voz alta enquanto realiza as tarefas — diga o que está vendo e o que está tentando fazer. Não existe resposta errada."*
4. Facilitador apresenta as tarefas T1–T7 uma por vez (ver `tarefas/roteiro-tarefas.md`).
5. Observadores registram: tempo, erros, frases, heurística violada.

### Tarefas para a version-ruim (resumo)

| # | Tarefa |
|---|--------|
| T1 | Encontre todas as pizzas vegetarianas disponíveis |
| T2 | Adicione uma pizza ao carrinho |
| T3 | Mude a quantidade para 2 no carrinho |
| T4 | Aplique o cupom BEMVINDO10 |
| T5 | Informe: Rua das Flores, 42, Apt 3 |
| T6 | Selecione Pix como forma de pagamento |
| T7 | Finalize o pedido e confirme que foi recebido |

**Ao final:** participante preenche o questionário SUS.

---

## Bloco 3 — Sessão 2: Rodízio (Time B testa version-boa) (50 min)

Os times trocam de papel:
- **Time B** (agora participantes): testam a version-boa em http://localhost:3001
- **Time A** (agora observadores): registram na folha de observação

O procedimento é idêntico ao Bloco 2, mas com a version-boa.

**Ponto de atenção para os observadores:** registre quando e como cada boa prática resolve o problema que foi observado na sessão anterior. Exemplos:
- O toast aparece → o participante não clica duas vezes.
- O badge do carrinho atualiza → o participante sabe quantos itens foram adicionados.
- O cupom está visível → o participante aplica o desconto sem hesitação.

**Ao final:** participante preenche o questionário SUS para a version-boa.

---

## Bloco 4 — Consolidação: Affinity Map e SUS Score (40 min)

### 4.1 Calcular o SUS Score (10 min)

**Fórmula:**

```
Para itens ímpares (1, 3, 5, 7, 9):  valor ajustado = resposta - 1
Para itens pares  (2, 4, 6, 8, 10):  valor ajustado = 5 - resposta

SUS Score = (soma dos 10 valores ajustados) × 2,5
```

Calcule um score por participante, depois tire a média do grupo.

**Scores esperados neste exercício:**
- version-ruim: **40–50** (classificação: Ruim)
- version-boa: **78–88** (classificação: Bom/Excelente)

### 4.2 Affinity Map dos problemas (20 min)

Em post-its (físicos ou no Miro/Figma):

1. Cada observador escreve **um problema por post-it** (o que observou).
2. O grupo agrupa os post-its em temas: *Feedback*, *Navegação*, *Formulários*, *Linguagem*, *Confiança*.
3. Para cada cluster, o grupo atribui a heurística de Nielsen principal e uma gravidade 0–4.

### 4.3 Tabela comparativa (10 min)

Preencha a tabela abaixo com os dados coletados:

```
┌─────────────────────────────┬─────────────────┬─────────────────┐
│ Métrica                     │ version-ruim    │ version-boa     │
├─────────────────────────────┼─────────────────┼─────────────────┤
│ SUS Score médio             │                 │                 │
│ Tempo médio total (T1–T7)   │                 │                 │
│ Taxa de sucesso T4 (cupom)  │                 │                 │
│ Taxa de sucesso T7 (confirm)│                 │                 │
│ Nº de problemas gravidade 4 │                 │                 │
│ Citações de frustração      │                 │                 │
└─────────────────────────────┴─────────────────┴─────────────────┘
```

---

## Bloco 5 — Apresentações + Laudo + Encerramento (30 min)

### 5.1 Apresentações dos grupos (15 min)

Cada grupo apresenta em 3 minutos:
- SUS Score das duas versões
- O problema de maior gravidade encontrado na version-ruim
- Como a version-boa resolve esse problema
- Uma recomendação de melhoria que não estava na version-boa

### 5.2 Laudo de Usabilidade (individual, para entrega) (10 min de orientação)

Cada aluno escreve um laudo com:

```
1. Identificação
   - Produto: PizzaExpress
   - Versão avaliada: ruim / boa
   - Data e método: Think-Aloud + SUS

2. Sumário Executivo (3–5 linhas)
   - SUS Score obtido e classificação
   - Principais achados

3. Problemas Encontrados (tabela)
   - Tarefa | Descrição | Heurística | Gravidade | Evidência (citação)

4. Recomendações
   - Uma recomendação por problema de gravidade ≥ 3

5. Conclusão
   - Comparação entre as versões
   - O que os dados quantitativos (SUS, tempo) confirmam
```

### 5.3 Encerramento (5 min)

Revisão dos conceitos cobertos:
- Think-Aloud como método qualitativo (observação de comportamento real)
- SUS como métrica quantitativa padronizada e comparável
- Heurísticas como framework de diagnóstico
- A diferença entre testar funcionalidade (o app funciona?) e testar usabilidade (o usuário consegue usá-lo sem fricção?)

---

## Rodando os Testes Automatizados (Playwright)

Os testes automatizados verificam programaticamente que os comportamentos de UX estão implementados conforme especificado.

```bash
cd testes-playwright

# Instalar dependências
npm ci

# Instalar browser
npx playwright install chromium

# Rodar todos os testes (ambas as versões devem estar no ar)
npm test

# Rodar apenas os testes da version-ruim
npm run test:ruim

# Rodar apenas os testes da version-boa
npm run test:boa

# Ver relatório HTML
npx playwright show-report
```

**O que os testes verificam:**

| Teste | version-ruim | version-boa |
|-------|-------------|-------------|
| Cardápio carrega | 15 pizzas, sem filtro | Com abas de categoria e busca |
| Feedback ao adicionar | Sem toast, sem badge | Toast + badge atualizado |
| Cupom | Escondido em `<details>` | Visível com placeholder claro |
| Checkout | Sem stepper | Stepper de progresso visível |
| Validação | Só no submit (lista no topo) | Inline por campo (blur) |
| Confirmação | Sem número de pedido | Número + ETA + resumo |

---

## Parar o Ambiente

```bash
cd infra
bash teardown.sh
```

Ou diretamente:

```bash
cd infra
docker compose down
```

---

## Referências

- Nielsen, J. (1994). *Usability Engineering*. Morgan Kaufmann.
- Brooke, J. (1996). SUS: A 'Quick and Dirty' Usability Scale. *Usability Evaluation in Industry*, 189–194.
- Nielsen Norman Group. (2012). *Thinking Aloud: The #1 Usability Tool*. https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/
