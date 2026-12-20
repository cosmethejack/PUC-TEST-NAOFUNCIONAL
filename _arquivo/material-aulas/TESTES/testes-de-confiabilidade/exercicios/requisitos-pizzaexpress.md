# Especificação Técnica — PizzaExpress v2.1
**Documento:** Requisitos Não Funcionais — Módulo de Pedidos  
**Versão:** 2.1 | **Status:** Em revisão pelo time de QA

---

## Contexto

O módulo de pedidos do PizzaExpress integra quatro serviços externos:

| Serviço | Função | Criticidade |
|---------|--------|-------------|
| Serviço de Pagamento (PayFast) | Processar cobranças de cartão e PIX | Essencial |
| Serviço de Notificação (NotifyNow) | Enviar SMS e e-mail de confirmação | Secundária |
| Serviço de Recomendação (TasteAI) | Sugerir pizzas baseadas no histórico | Secundária |
| Banco de dados PostgreSQL | Persistir pedidos e usuários | Essencial |

---

## Requisitos de Confiabilidade

### REQ-01 — Disponibilidade geral

O módulo de pedidos deve ter disponibilidade mínima de 99,5% durante o horário de pico (11h–14h e 18h–22h).

---

### REQ-02 — Monitoramento de saúde

O sistema deve expor dois endpoints de verificação de saúde:

- `GET /health` — retorna HTTP 200 se o processo da API estiver ativo
- `GET /health/deep` — retorna HTTP 200 se a API e o banco de dados estiverem acessíveis; retorna HTTP 503 caso contrário

O balanceador de carga utilizará o endpoint `/health` para decidir se redireciona tráfego para a instância.

---

### REQ-03 — Integração com o serviço de pagamento (PayFast)

O sistema deve processar o pagamento via PayFast. Em caso de falha na comunicação, o sistema deve informar o usuário e orientá-lo a tentar novamente.

O time de desenvolvimento definirá os parâmetros de timeout e retry conforme as melhores práticas da plataforma.

---

### REQ-04 — Integração com o serviço de notificação (NotifyNow)

O envio de SMS e e-mail de confirmação deve ocorrer após a confirmação do pedido.

Se o NotifyNow estiver indisponível, o pedido deve ser registrado normalmente. O sistema deve tentar reenviar a notificação até 3 vezes com intervalo de 5 minutos entre as tentativas.

---

### REQ-05 — Integração com o serviço de recomendação (TasteAI)

O sistema deve exibir até 3 sugestões de pizza na tela de pedido, geradas pelo TasteAI com base no histórico do usuário.

As sugestões devem ser carregadas antes da exibição da tela de pedido.

---

### REQ-06 — Comportamento durante falha do banco de dados

Em caso de indisponibilidade do banco de dados, o sistema deve retornar HTTP 503 para todas as requisições que dependam de persistência.

O sistema deve se recuperar automaticamente quando o banco de dados voltar a ficar disponível.

---

### REQ-07 — Experiência do usuário durante degradação

Em caso de falha em qualquer componente, o sistema deve exibir a mensagem: *"Serviço temporariamente indisponível. Tente novamente em instantes."*

---

## Restrições adicionais

- O tempo de resposta médio do módulo de pedidos não deve ultrapassar 800ms em condições normais de operação.
- O sistema deve suportar até 500 pedidos simultâneos no horário de pico.
