# Testes de Confiabilidade — Perspectiva do QA
**Pré-requisito:** Aula 01 — Introdução a Testes Não Funcionais

---

## O que é confiabilidade de software?

Confiabilidade é a capacidade de um sistema de continuar funcionando corretamente mesmo quando algo dá errado ao seu redor.

Um sistema confiável **não é um sistema que nunca falha** — falhas são inevitáveis em produção. É um sistema que:
- Detecta a falha rapidamente
- Comunica o problema de forma clara ao usuário
- Se recupera sem intervenção manual (ou com intervenção mínima)
- Mantém as funções essenciais funcionando, mesmo que parcialmente

> **Analogia:** um carro confiável não é aquele que nunca tem problemas. É aquele que, quando o alternador falha, ainda consegue acender a luz de alerta e deixar você parar com segurança — em vez de travar no meio da estrada sem aviso.

---

## O papel do QA nos testes de confiabilidade

Testes de confiabilidade envolvem diferentes profissionais com responsabilidades distintas.

**O desenvolvedor / SRE:**
- Implementa os mecanismos de resiliência
- Configura os experimentos de caos
- Corrige os problemas encontrados

**O QA:**
- Define os critérios de aceite *antes* dos testes: o que significa passar? o que significa reprovar?
- Verifica se os mecanismos de resiliência estão *especificados* nos requisitos
- Documenta o comportamento observado durante e após as falhas
- Comunica o impacto ao usuário final — não o problema técnico

O QA não precisa saber injetar caos nem configurar infraestrutura. Precisa saber **o que perguntar** antes de o sistema ir para produção.

---

## Métricas que o QA usa

### MTTF — Mean Time To Failure

Tempo médio que o sistema funciona antes de apresentar uma falha.

> "O serviço de pedidos cai, em média, uma vez por semana." → MTTF = 7 dias

### MTTR — Mean Time To Recovery

Tempo médio desde o início da falha até o sistema estar funcionando normalmente de novo.

> "Quando cai, leva 7 minutos para voltar." → MTTR = 7 minutos

**O MTTR é a métrica mais importante para o QA.** É o que define o impacto real no usuário.

### Disponibilidade

```
Disponibilidade (%) = MTTF / (MTTF + MTTR) × 100
```

**O que cada nível significa na prática:**

| SLA | Indisponibilidade por ano | Indisponibilidade por mês |
|-----|--------------------------|--------------------------|
| 99% | 87,6 horas | 7,3 horas |
| 99,9% | 8,7 horas | 43,8 minutos |
| 99,99% | 52,6 minutos | 4,4 minutos |
| 99,999% | 5,3 minutos | 26 segundos |

Um sistema com 99% de disponibilidade parece bom — até perceber que representa 87,6 horas fora do ar por ano. Para um e-commerce como o PizzaExpress, isso pode significar dezenas de milhares de pedidos perdidos.

### SLA — Service Level Agreement

É o contrato que define a disponibilidade mínima garantida. O QA usa o SLA como critério de aceite: se o sistema medido ficar abaixo do SLA durante os testes, é um defeito.

---

## Exercício rápido — calculando disponibilidade (15 min)

Um sistema tem MTTR de 7 minutos e falha uma vez por semana.

1. Qual é a indisponibilidade anual em minutos?
2. Qual é a disponibilidade percentual anual?
3. Se o SLA exige 99,9%, o sistema está dentro ou fora?
4. Quantas falhas por semana fariam o sistema violar o SLA de 99,9%?

> **Gabarito:** ver `exercicios/gabarito.md`

---

## Padrões de resiliência — o que o QA verifica

Esta é a parte central da aula. Para cada padrão: o que é, como uma falha se manifesta para o usuário, e **a pergunta que o QA faz para verificar se está implementado**.

---

### 1. Health Check — Superficial vs. Profundo

**O que é:**

Um health check é o endpoint que sistemas de monitoramento e balanceadores de carga consultam para saber se um serviço está saudável.

- **Superficial:** verifica apenas se o processo está vivo. Retorna 200 mesmo que o banco esteja inacessível.
- **Profundo:** verifica se o serviço E suas dependências essenciais estão funcionando. Retorna 503 quando o banco cai.

**Como a falha se manifesta para o usuário:**

O balanceador de carga consulta o health check superficial, recebe 200, e continua mandando tráfego para um serviço que não consegue processar nenhum pedido. O usuário vê erros em todas as operações, mas o sistema de monitoramento mostra tudo verde.

**O que o QA pergunta:**
- *Qual health check o balanceador de carga usa — superficial ou profundo?*
- *O health check profundo lista todas as dependências críticas (banco, fila, serviço de pagamento)?*
- *O sistema está configurado para parar de receber tráfego quando o health check profundo falha?*

**Critério de aceite:**
> O endpoint `/health/deep` deve retornar HTTP 503 sempre que qualquer dependência crítica estiver inacessível. O balanceador de carga deve usar este endpoint, não o superficial.

---

### 2. Timeout

**O que é:**

Timeout é o tempo máximo que o sistema aguarda por uma resposta de um serviço externo antes de desistir e retornar um erro.

Sem timeout configurado, o sistema pode esperar indefinidamente. Requisições se acumulam. O sistema inteiro pode travar esperando por um banco ou API externa que não vai responder.

**Como a falha se manifesta para o usuário:**

O usuário clica em "confirmar pedido" e a tela fica carregando. Sem timeout, ela pode ficar assim por minutos até o navegador desistir sozinho. Com timeout mal configurado, o usuário recebe um erro genérico sem explicação.

**O que o QA pergunta:**
- *Qual é o timeout configurado para cada dependência externa (banco, API de pagamento, serviço de notificação)?*
- *O que o usuário recebe quando o timeout é atingido — erro genérico ou mensagem orientada?*
- *O timeout está documentado nos requisitos ou fica a critério do desenvolvedor?*

**Critério de aceite:**
> O sistema deve retornar uma resposta ao usuário em no máximo X segundos, mesmo que a dependência não responda. A mensagem deve orientar o usuário sobre o que fazer.

---

### 3. Retry e Backoff

**O que é:**

Retry é a capacidade do sistema de tentar novamente automaticamente quando uma operação falha.

Backoff é o intervalo crescente entre as tentativas — a primeira retry acontece após 1s, a segunda após 2s, a terceira após 4s — para não sobrecarregar um serviço que já está com problema.

**Como a falha se manifesta para o usuário:**

Sem retry, uma falha momentânea de rede resulta em erro imediato para o usuário — mesmo que a operação tivesse chance de funcionar 500ms depois. Com retry mal implementado (sem backoff), o sistema bombardeia o serviço com falha e piora a situação.

**O que o QA pergunta:**
- *O sistema tenta de novo automaticamente em caso de falha temporária — ou retorna erro imediato?*
- *Quantas tentativas são feitas? Com qual intervalo entre elas?*
- *Existe um limite máximo de tentativas para não deixar o usuário esperando indefinidamente?*
- *Operações que não podem ser repetidas (ex: cobrança de cartão) estão protegidas contra retry duplo?*

**Critério de aceite:**
> O sistema deve realizar no máximo 3 tentativas com backoff exponencial (1s, 2s, 4s) antes de retornar erro ao usuário. Operações financeiras não devem ser retentadas sem verificação prévia de idempotência.

---

### 4. Circuit Breaker

**O que é:**

Circuit breaker é um mecanismo que detecta quando um serviço externo está com falha repetida e para de chamar esse serviço por um período, retornando erro imediato em vez de continuar acumulando tentativas com falha.

Funciona como o disjuntor elétrico de uma casa: quando detecta sobrecarga, abre o circuito para proteger o restante do sistema.

**Estados do circuit breaker:**
- **Fechado (normal):** chamadas passam normalmente
- **Aberto (falha detectada):** chamadas são bloqueadas imediatamente, sem tentar o serviço
- **Meio-aberto (testando recuperação):** permite uma chamada de teste para ver se o serviço voltou

**Como a falha se manifesta para o usuário:**

Sem circuit breaker, quando o serviço de pagamento fica fora por 2 minutos, o sistema continua tentando chamá-lo em cada pedido. O usuário espera 30 segundos e recebe erro — o sistema está desperdiçando recursos tentando um serviço que não vai responder.

Com circuit breaker, após as primeiras falhas o sistema retorna erro imediato (< 1s) e pode oferecer alternativas.

**O que o QA pergunta:**
- *Se o serviço de pagamento ficar fora por 2 minutos, o sistema continua tentando chamar ele a cada requisição ou para de tentar após um número de falhas?*
- *O usuário recebe resposta imediata quando o circuit breaker está aberto, ou ainda espera o timeout?*
- *Existe um mecanismo para o sistema testar automaticamente quando o serviço externo se recuperou?*

**Critério de aceite:**
> Após 5 falhas consecutivas em um serviço externo, o circuit breaker deve abrir e retornar erro imediato (< 100ms) por 30 segundos, sem chamar o serviço. Após 30 segundos, deve testar com uma requisição e fechar o circuito se bem-sucedido.

---

### 5. Degradação Graciosa

**O que é:**

Degradação graciosa é a capacidade do sistema de manter as funcionalidades essenciais funcionando mesmo quando uma dependência falha — em vez de travar completamente.

**Como a falha se manifesta para o usuário:**

Sem degradação graciosa: o serviço de recomendações de pizza falha → a página de pedidos inteira retorna erro → o usuário não consegue fazer nenhum pedido.

Com degradação graciosa: o serviço de recomendações falha → a página carrega sem a seção de recomendações → o usuário ainda consegue fazer o pedido.

**O que o QA pergunta:**
- *Se o serviço de recomendações cair, o usuário ainda consegue fazer um pedido?*
- *Quais funcionalidades são essenciais (não podem falhar) e quais são opcionais (podem degradar)?*
- *O sistema comunica ao usuário quando está operando em modo degradado — ou simplesmente omite a funcionalidade sem aviso?*
- *Os requisitos distinguem funcionalidades essenciais de funcionalidades de apoio?*

**Critério de aceite:**
> A falha de qualquer funcionalidade não-essencial (recomendações, histórico, avaliações) não deve impedir o fluxo principal (realizar pedido, efetuar pagamento). O sistema deve indicar visualmente quando uma funcionalidade está temporariamente indisponível.

---

## Checklist do QA — 5 perguntas antes de qualquer release

Estas são as perguntas que um QA de confiabilidade faz antes de validar um sistema para produção. Se alguma não tiver resposta clara nos requisitos, é um ponto de atenção a documentar.

```
□ 1. HEALTH CHECK
     Qual health check o balanceador de carga usa — superficial ou profundo?
     O health check profundo cobre todas as dependências críticas?

□ 2. TIMEOUT
     Qual é o timeout máximo configurado para cada dependência externa?
     O que o usuário recebe quando o timeout é atingido?

□ 3. RETRY
     O sistema tenta de novo automaticamente em caso de falha temporária?
     Quantas tentativas, com qual intervalo, e com qual limite máximo?

□ 4. CIRCUIT BREAKER
     Após quantas falhas consecutivas o sistema para de chamar o serviço com problema?
     O usuário recebe resposta imediata quando o circuit breaker está aberto?

□ 5. DEGRADAÇÃO GRACIOSA
     Quais funcionalidades são essenciais e quais são opcionais?
     A falha de uma funcionalidade opcional impede o fluxo principal?
```

---

## Roteiro da Aula (3 horas)

### Bloco 1 — Conceitos e métricas (40 min)

**Teoria (25 min):** o professor apresenta confiabilidade, MTTF, MTTR, disponibilidade e SLA com a tabela dos "noves" traduzida em impacto de negócio para o PizzaExpress.

**Exercício (15 min):** cálculo de disponibilidade em duplas → ver `exercicios/gabarito.md`

---

### Bloco 2 — Padrões de resiliência (50 min)

O professor apresenta cada um dos 5 padrões (10 min cada) com:
- O que é
- Como a falha aparece para o usuário
- A pergunta que o QA faz

Dinâmica para cada padrão: antes de revelar a pergunta, o professor pergunta à turma — "o que vocês perguntariam para verificar se isso está implementado?"

---

### Bloco 3 — Exercício: analisando os requisitos do PizzaExpress (50 min)

Os alunos recebem o documento `exercicios/requisitos-pizzaexpress.md` — uma especificação técnica fictícia com alguns padrões bem definidos, outros vagos, e outros completamente ausentes.

Em duplas, os alunos:
1. Leem os requisitos
2. Preenchem o checklist dos 5 padrões para cada item: **Especificado / Vago / Ausente**
3. Para cada item ausente ou vago, escrevem uma pergunta formal que fariam ao time de desenvolvimento
4. Classificam os riscos encontrados por severidade

Discussão coletiva ao final: quais padrões a turma identificou? Houve divergência entre as duplas?

---

### Bloco 4 — Apresentações e encerramento (20 min)

Cada dupla apresenta em 2 minutos:
- O padrão mais crítico que estava ausente ou vago nos requisitos
- A pergunta que fariam ao time de desenvolvimento
- A severidade do risco

**Encerramento:** o professor revisita o checklist e reforça — o trabalho do QA de confiabilidade começa antes do código existir, na revisão dos requisitos.

---

## Glossário

| Termo | Significado para o QA |
|---|---|
| **MTTR** | Tempo médio de recuperação — quanto o sistema leva para voltar ao normal após uma falha. É a métrica central de confiabilidade. |
| **MTTF** | Tempo médio até a próxima falha — com que frequência o sistema apresenta problemas. |
| **Disponibilidade** | Porcentagem do tempo em que o sistema está operacional. Calculada a partir do MTTF e MTTR. |
| **SLA** | Contrato de nível de serviço — a disponibilidade mínima garantida. O QA usa como critério de aceite. |
| **Health check superficial** | Verifica apenas se o processo está rodando. Não detecta falhas em dependências. |
| **Health check profundo** | Verifica se o processo e suas dependências estão funcionando. Usado por balanceadores de carga. |
| **Timeout** | Tempo máximo que o sistema espera por uma resposta antes de retornar erro. |
| **Retry** | Capacidade de tentar automaticamente novamente após uma falha temporária. |
| **Backoff** | Intervalo crescente entre tentativas de retry para não sobrecarregar um serviço com problema. |
| **Circuit breaker** | Mecanismo que para de chamar um serviço com falha repetida, retornando erro imediato. |
| **Degradação graciosa** | Capacidade de manter funcionalidades essenciais funcionando mesmo com dependências falhando. |
| **Cascata de erros** | Quando a falha de um componente causa falha em outros que dependem dele. |
