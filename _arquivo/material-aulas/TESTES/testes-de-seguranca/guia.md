# Testes de Segurança na Prática
**Pré-requisito:** Aula 01 — Introdução a Testes Não Funcionais

---

## O que é Teste de Segurança de Software?

Teste de segurança é uma especialidade de QA cujo objetivo é encontrar vulnerabilidades em um sistema antes que um atacante o faça. Diferente do teste funcional — que verifica se o sistema faz o que deveria — o teste de segurança verifica se o sistema faz coisas que **não deveria**.

**A diferença fundamental:**

> **Teste funcional:** "O usuário consegue fazer login com as credenciais corretas?"
>
> **Teste de segurança:** "O que acontece quando alguém tenta fazer login com 10.000 senhas diferentes em sequência? Um usuário consegue ver os dados de outro? A senha do usuário aparece na resposta da API?"

No teste funcional, o adversário é a falta de implementação. No teste de segurança, o adversário é **um ser humano com intenção maliciosa** — e o QA precisa pensar como esse adversário para encontrar as falhas antes dele.

### Testes de segurança dentro dos testes não funcionais

| | Desempenho | Confiabilidade | Segurança |
|---|---|---|---|
| **Pergunta central** | "Quão rápido?" / "Até onde aguenta?" | "O que acontece quando algo quebra?" | "O que um atacante consegue fazer?" |
| **Adversário** | Carga e tempo | Falhas de infraestrutura | Usuário mal-intencionado |
| **Como se testa** | Scripts de carga (k6) | Injeção de caos (toxiproxy) | Varredura automatizada + sondagem manual |
| **O que se mede** | Latência, RPS, taxa de erro | MTTR, disponibilidade | Vulnerabilidades, superfície de ataque |
| **Artefato de saída** | Dashboard + laudo de desempenho | Dashboard + MTTR medido | Relatório de vulnerabilidades + severidade |

### O papel do QA de segurança

O QA de segurança **não é um pentester**. O pentester é um especialista em ataque contratado para tentar invadir o sistema — muitas vezes sem documentação, simulando um atacante externo. O QA de segurança trabalha **de dentro do processo de desenvolvimento**, com acesso à documentação e aos requisitos, e tem a responsabilidade de:

- Identificar vulnerabilidades nos requisitos, antes de o código ser escrito
- Executar testes de segurança como parte do ciclo de qualidade
- **Documentar vulnerabilidades com clareza** para que desenvolvedores possam corrigi-las
- Validar que as correções foram implementadas corretamente
- Bloquear releases quando vulnerabilidades críticas estão abertas

O QA não precisa saber corrigir uma vulnerabilidade — precisa saber **reconhecê-la, reproduzi-la e documentá-la com precisão**.

---

## O que é DAST?

**DAST** (Dynamic Application Security Testing) é a categoria de testes de segurança executada com a aplicação **em funcionamento**, sem acesso ao código-fonte. É o oposto do SAST (Static Application Security Testing), que analisa o código sem executar.

| Tipo | Analisa | Quando encontra falhas | Ferramenta típica |
|---|---|---|---|
| **DAST** | Aplicação em execução (requisições e respostas HTTP) | Em runtime — testa o comportamento real | OWASP ZAP |
| **SAST** | Código-fonte | Antes de executar — analisa o texto do código | Bandit (Python), SonarQube |

O grosso desta aula é DAST: a API está rodando e os testes interagem com ela via HTTP, exatamente como um usuário (ou atacante) real faria. O Bloco 4 complementa com uma prática curta de SAST e SCA, para comparar o que cada categoria encontra.

---

## O que é OWASP?

**OWASP** (Open Web Application Security Project) é uma fundação sem fins lucrativos que produz documentação, ferramentas e padrões abertos para segurança de software. O documento mais conhecido é o **OWASP Top 10** — uma lista das dez categorias de vulnerabilidades mais críticas e prevalentes em aplicações web, atualizada com base em dados reais de incidentes reportados por empresas ao redor do mundo.

O OWASP Top 10 é o vocabulário padrão da indústria para classificar vulnerabilidades. Quando um QA documenta um bug de segurança, referenciar a categoria OWASP correspondente deixa claro para o desenvolvedor, para o gestor e para auditores externos qual é a natureza e a gravidade do problema.

---

## OWASP Top 10 — qual edição usamos

Nesta disciplina usamos o **OWASP Top 10:2025**, a edição atual, publicada em novembro de 2025: <https://owasp.org/Top10/2025/>. A edição anterior é a de 2021 (<https://owasp.org/Top10/2021/>). Não existe edição 2020 nem 2024. A descrição detalhada abaixo ainda segue a numeração de 2021, porque muito material na internet usa essa numeração; a tabela mostra onde cada categoria foi parar em 2025.

| 2021 | 2025 |
|---|---|
| A01 Broken Access Control | A01 Broken Access Control (absorveu SSRF) |
| A02 Cryptographic Failures | A04 Cryptographic Failures |
| A03 Injection | A05 Injection |
| A04 Insecure Design | A06 Insecure Design |
| A05 Security Misconfiguration | A02 Security Misconfiguration |
| A06 Vulnerable and Outdated Components | A03 Software Supply Chain Failures (ampliada) |
| A07 Identification and Authentication Failures | A07 Authentication Failures |
| A08 Software and Data Integrity Failures | A08 Software or Data Integrity Failures |
| A09 Security Logging and Monitoring Failures | A09 Security Logging & Alerting Failures |
| A10 SSRF | incorporada à A01 |
| (não existia) | A10 Mishandling of Exceptional Conditions (nova) |

## OWASP Top 10 (2021) — Perspectiva do QA

Para cada categoria: o que ela significa na prática, qual é o impacto para o usuário e para o negócio, e como o QA reconhece quando encontra uma.

---

### A01 — Broken Access Control (Controle de Acesso Quebrado)

**O que é:** O sistema permite que usuários acessem recursos ou executem ações que não deveriam ser permitidas para eles.

**Impacto:** Um usuário comum vê dados de outros usuários. Um cliente acessa o painel administrativo. Uma conta desativada continua funcionando.

**Como o QA reconhece:** Ao autenticar como usuário A e tentar acessar um recurso que pertence ao usuário B (ex: `GET /pedidos/99` com o token de outro usuário), o sistema retorna os dados em vez de um erro 403. Também se manifesta quando endpoints administrativos funcionam sem nenhum token.

**Exemplos nesta API:** V2 (IDOR em pedidos) e V3 (endpoints admin sem autenticação).

---

### A02 — Cryptographic Failures (Falhas Criptográficas)

**O que é:** Dados sensíveis são transmitidos ou armazenados sem proteção adequada — senhas em texto puro, tokens sem expiração, segredos fracos.

**Impacto:** Se o banco de dados for comprometido, todas as senhas ficam expostas imediatamente. Tokens vazados concedem acesso permanente à conta. Segredos fracos são quebrados em segundos por ferramentas automatizadas.

**Como o QA reconhece:** A resposta da API contém um campo `"password"` com a senha visível. O token JWT decodificado não contém campo de expiração (`exp`). Dados de cartão de crédito aparecem em logs ou respostas.

**Exemplos nesta API:** V4 (senhas em plaintext) e V6 (JWT com segredo fraco e sem expiração).

---

### A03 — Injection (Injeção)

**O que é:** A entrada do usuário é interpretada como código pelo sistema — SQL, comandos de sistema operacional, scripts de navegador (XSS).

**Impacto:** Vazamento de todos os dados do banco. Modificação ou exclusão de registros. Em casos extremos, execução de comandos no servidor.

**Como o QA reconhece:** Inserir caracteres especiais de SQL (`'`, `--`, `OR 1=1`) em campos de busca e observar se o comportamento da resposta muda de forma anormal — retornando mais dados do que esperado, ou causando erros internos.

**Exemplo nesta API:** V1 (SQL Injection no endpoint de busca).

---

### A04 — Insecure Design (Design Inseguro)

**O que é:** Falhas estruturais na arquitetura — o sistema foi projetado sem considerar casos de uso maliciosos.

**Impacto:** Mesmo que o código esteja perfeitamente escrito, o design permite ataques que a implementação não consegue bloquear.

**Como o QA reconhece:** Fluxos de negócio que não fazem sentido do ponto de vista de segurança: "por que um usuário pode redefinir a senha de outro sem confirmação?" ou "por que o sistema aceita pedido com valor negativo?".

---

### A05 — Security Misconfiguration (Configuração Insegura)

**O que é:** O sistema foi mal configurado — headers de segurança ausentes, mensagens de erro detalhadas expostas, funcionalidades desnecessárias habilitadas.

**Impacto:** Informações técnicas expostas facilitam ataques. Ausência de headers de proteção aumenta o impacto de outros ataques (XSS, clickjacking).

**Como o QA reconhece:** Verificar os headers HTTP das respostas — ausência de `X-Frame-Options`, `Content-Security-Policy`, `Strict-Transport-Security`. Mensagens de erro que revelam stack traces ou nomes de tabelas do banco.

**Exemplo nesta API:** V7 (headers de segurança ausentes).

---

### A06 — Vulnerable and Outdated Components (Componentes Vulneráveis)

**O que é:** O sistema usa bibliotecas ou dependências com vulnerabilidades conhecidas e publicadas.

**Impacto:** Atacantes pesquisam o CVE da dependência vulnerável e exploram a falha documentada publicamente — sem precisar descobrir nada novo.

**Como o QA reconhece:** Verificar se o processo de desenvolvimento inclui varredura de dependências. Pedir o relatório de `pip-audit` ou `trivy` para a equipe de desenvolvimento.

---

### A07 — Identification and Authentication Failures (Falhas de Autenticação)

**O que é:** O sistema não protege adequadamente o processo de autenticação — sem limite de tentativas, senhas fracas aceitas, sessões que nunca expiram.

**Impacto:** Ataques de força bruta descobrem senhas. Tokens vazados permanecem válidos indefinidamente. Contas podem ser sequestradas sem que o usuário perceba.

**Como o QA reconhece:** Enviar dezenas de requisições de login com senhas erradas e observar se o sistema bloqueia ou responde normalmente. Verificar se tokens expiram após algum período.

**Exemplo nesta API:** V5 (sem rate limiting no login).

---

### A08 — Software and Data Integrity Failures

**O que é:** O sistema aceita dados, atualizações ou código de fontes não verificadas sem validar sua integridade.

**Impacto:** Injeção de código malicioso via dependências comprometidas. Alteração de dados críticos sem rastro de auditoria.

**Como o QA reconhece:** Verificar se pacotes de software têm verificação de assinatura. Verificar se dados críticos têm validação de integridade antes de serem processados.

---

### A09 — Security Logging and Monitoring Failures

**O que é:** O sistema não registra eventos de segurança relevantes, ou não monitora esses logs para detectar ataques em andamento.

**Impacto:** Um ataque de força bruta pode durar horas sem ser detectado. Um vazamento de dados pode passar despercebido por meses.

**Como o QA reconhece:** Executar uma sequência de ações suspeitas (múltiplos logins errados, acesso a recursos inexistentes) e verificar se o sistema gera alertas ou se os logs refletem os eventos com detalhes suficientes.

---

### A10 — Server-Side Request Forgery (SSRF)

**O que é:** O servidor faz requisições a endereços controlados pelo atacante — permitindo acesso a sistemas internos que não deveriam ser acessíveis externamente.

**Impacto:** Acesso a serviços internos da infraestrutura (metadados de cloud, bancos de dados internos, outros microsserviços).

**Como o QA reconhece:** Campos que aceitam URLs como entrada (ex: "importar imagem de URL", "webhook destino"). Testar com URLs internas como `http://localhost:8080` ou `http://169.254.169.254` (metadados AWS).

---

## Critérios de Aceite de Segurança

### Como classificar severidade

O QA de segurança precisa classificar cada vulnerabilidade encontrada para que o time de produto possa priorizar a correção. A escala padrão da indústria é baseada no **CVSS** (Common Vulnerability Scoring System) — uma pontuação de 0 a 10 que considera o facilidade de exploração, o impacto e o contexto.

Para o dia a dia do QA, a versão simplificada:

| Severidade | Pontuação CVSS | Critério prático | Decisão de release |
|---|---|---|---|
| **Critica** | 9.0 – 10.0 | Exploração trivial com impacto máximo (vaza dados de todos os usuários, permite acesso administrativo sem credencial) | **Bloqueia o release** — corrija antes de publicar |
| **Alta** | 7.0 – 8.9 | Exploração viável com impacto significativo (força bruta no login, SQL Injection, IDOR) | **Bloqueia o release** — corrija antes de publicar |
| **Média** | 4.0 – 6.9 | Exploração possível mas com limitações (requer contexto adicional, impacto parcial) | Cria issue de alta prioridade — pode ir para produção com prazo definido de correção |
| **Baixa** | 0.1 – 3.9 | Impacto limitado isoladamente (headers ausentes, informações mínimas expostas) | Cria issue normal — corrige no próximo ciclo |
| **Informacional** | 0.0 | Não é uma vulnerabilidade em si — dado relevante para contexto | Registra — avalia junto com outras descobertas |

### O CVSS de forma simplificada

O CVSS considera três grupos de fatores:

**Exploração:** Quão fácil é atacar? Precisa de rede ou acesso físico? Requer autenticação? Exige habilidade técnica avançada?

**Impacto:** O ataque compromete confidencialidade (vaza dados)? Integridade (altera dados)? Disponibilidade (derruba o sistema)?

**Contexto:** O alvo está exposto à internet ou é interno? Há controles compensatórios (WAF, monitoramento)?

Para a documentação do dia a dia, o QA pode usar a calculadora oficial: https://www.first.org/cvss/calculator/3.1

---

## Objetivo da Aula

Explorar e documentar vulnerabilidades de segurança em uma API REST intencionalmente fragilizada (PizzaExpress), usando varredura automatizada com OWASP ZAP e testes manuais com scripts. Ao final, cada aluno terá produzido um bug report de segurança completo para pelo menos uma vulnerabilidade — o artefato central do trabalho de um QA de segurança.

---

## A API desta Aula

A API PizzaExpress foi propositalmente fragilizada com vulnerabilidades reais — erros comuns que aparecem em sistemas de produção por descuido, pressa, ou desconhecimento.

**ATENCAO: este ambiente existe exclusivamente para fins educacionais.**

### Vulnerabilidades implementadas

| # | Vulnerabilidade | Endpoint afetado | OWASP Top 10:2025 | Severidade |
|---|---|---|---|---|
| V1 | SQL Injection | `GET /usuarios/busca?q=` | A05 — Injection | Crítica |
| V2 | IDOR (pedidos) | `GET /pedidos/{id}` | A01 — Broken Access Control | Alta |
| V3 | Endpoint admin sem autenticação | `GET /admin/usuarios`, `DELETE /admin/usuarios/{id}`, `GET /usuarios/{id}` | A01 — Broken Access Control | Crítica |
| V4 | Senha em plaintext | Banco + todas as respostas com usuário | A04 — Cryptographic Failures | Crítica |
| V5 | Sem rate limiting | `POST /auth/login` | A07 — Auth Failures | Alta |
| V6 | JWT fraco | `POST /auth/login` (geração do token) | A04 — Cryptographic Failures | Alta |
| V7 | Headers ausentes | Todas as respostas | A02 — Security Misconfiguration | Média |
| V8 | Stack trace exposto (achado extra do ZAP em 01/12/2026, ninguém plantou) | `GET /usuarios/{id}` com número enorme | A10 — Mishandling of Exceptional Conditions | Média |

---

## Ambiente

| Componente | Função | Endereço |
|---|---|---|
| FastAPI (vulnerável) | API REST com falhas intencionais para a aula | http://localhost:8001/docs |
| PostgreSQL | Banco de dados com senhas em plaintext | localhost:5432 |
| OWASP ZAP | Scanner automatizado de vulnerabilidades | via `./ataques/zap-scan.sh` |

### Usuários do seed

| username | senha | role | user_id |
|---|---|---|---|
| admin | admin123 | admin | 1 |
| joao.silva | pizza123 | user | 2 |
| maria.souza | beatriz42 | user | 3 |
| pedro.alves | 123456 | user | 4 |
| ana.costa | senha123 | user | 5 |

> **Nota:** senhas como `pizza123`, `123456` e `admin123` aparecem nas primeiras posições de qualquer wordlist de força bruta. O ataque do Bloco 3 vai demonstrar isso.

---

## Como o OWASP ZAP Funciona

O OWASP ZAP é o scanner de vulnerabilidades web mais usado do mundo, mantido pela OWASP. Ele funciona como um intermediário entre o cliente e a aplicação, analisando as respostas e injetando payloads de ataque para descobrir falhas automaticamente.

### O que o ZAP detecta — e o que ele não detecta

Esta é uma distinção crítica para o QA entender o valor e os limites da ferramenta:

| Tipo de vulnerabilidade | ZAP detecta? | Por que? |
|---|---|---|
| SQL Injection, XSS | Sim | Reconhece por padrões conhecidos nos payloads e nas respostas |
| Headers de segurança ausentes | Sim | Verifica a presença de headers em cada resposta |
| IDOR | **Nao** | O ZAP não sabe qual ID pertence a qual usuário — exige contexto de negócio |
| Rate limiting ausente | Parcialmente | Detecta ausência de CAPTCHA, mas não simula força bruta de forma inteligente |
| JWT fraco | Parcialmente | Identifica problemas de formato, mas não testa o segredo |
| Senhas em plaintext nas respostas | Nao | Não tem contexto semântico para identificar que um campo é uma senha |

**Conclusão:** o ZAP é eficiente para vulnerabilidades de padrão técnico conhecido. Vulnerabilidades de lógica de negócio — como IDOR, força bruta sem bloqueio e dados sensíveis em respostas — exigem testes manuais direcionados pelo conhecimento do domínio da aplicação. O QA que conhece o sistema encontra o que o ZAP não consegue.

---

## Pré-requisitos de Instalação

| Ferramenta | Para que serve | Verificar com |
|---|---|---|
| Docker Desktop (ou Docker Engine + Compose) | Rodar a API, o banco e o ZAP | `docker compose version` |
| Git | Obter os arquivos da aula | `git --version` |
| curl | Executar os testes manuais | `curl --version` |
| python3 | Formatar saídas JSON nos scripts | `python3 --version` |

> Instalação do Docker: https://docs.docker.com/get-docker/

---

## Roteiro

### Bloco 1 — Teoria + Setup + OWASP Top 10 (35 min)

**Pré-requisitos — validar antes de começar**

Cada aluno (ou dupla) verifica no terminal:
```bash
docker compose version
curl --version
python3 --version
```

**Subir o ambiente**
```bash
# Na pasta infra/
./setup.sh
```

Verificar após o setup:
- http://localhost:8001/docs — o Swagger da API deve abrir com todos os endpoints visíveis
- Explorar o Swagger: testar `GET /health` manualmente no navegador para confirmar que a API responde

**Discussão em sala — OWASP Top 10**

Com o ambiente no ar, o professor conduz uma leitura guiada da tabela de vulnerabilidades da seção anterior. Para cada vulnerabilidade V1–V7 desta API, identificar:
1. Qual categoria do OWASP Top 10 corresponde?
2. Qual seria o impacto para um usuário real do PizzaExpress?
3. Como um atacante descobriria essa falha?

**Conceitos de vocabulário essencial para esta aula:**

| Termo | Definição simplificada |
|---|---|
| Vulnerabilidade | Fraqueza no sistema que pode ser explorada por um atacante |
| Exploit | Técnica ou script que concretamente aproveita uma vulnerabilidade |
| Payload | Dado malicioso enviado à aplicação para disparar uma vulnerabilidade |
| Superfície de ataque | Conjunto de todos os pontos de entrada do sistema que podem ser explorados |
| Vetor de ataque | O caminho que um atacante usa para chegar à vulnerabilidade (ex: via URL, via header HTTP) |
| CVE | Common Vulnerabilities and Exposures — identificador único de vulnerabilidade conhecida |
| WAF | Web Application Firewall — camada de proteção que filtra requisições maliciosas |

---

### Bloco 2 — Varredura Automatizada com OWASP ZAP (25 min)

**Objetivo:** executar uma varredura automatizada e aprender a interpretar o relatório gerado — transformando alertas técnicos em informação útil para o bug report.

**Executar o scan (a partir da pasta `testes-de-segurança/`):**
```bash
./ataques/zap-scan.sh
```

O ZAP roda dentro do Docker, conecta-se à API, lê a especificação OpenAPI e testa automaticamente cada endpoint. O processo leva entre 2 e 5 minutos.

**Relatórios gerados em `relatorio/zap/`:**
- `relatorio-zap.html` — relatório visual para usar no bug report
- `relatorio-zap.json` — dados estruturados

**Abrir o relatório:**
```bash
open relatorio/zap/relatorio-zap.html         # macOS
xdg-open relatorio/zap/relatorio-zap.html     # Linux
# ou arrastar o arquivo para o navegador
```

---

### Como interpretar o relatório do ZAP

O relatório está organizado por **nível de alerta**. Para o QA, cada nível tem uma implicação direta na priorização:

| Nível | Cor | Significado para o QA |
|---|---|---|
| **High** | Vermelho | Vulnerabilidade confirmada com impacto alto — inclua no bug report com severidade Alta ou Critica |
| **Medium** | Laranja | Vulnerabilidade confirmada com impacto moderado — inclua no bug report com severidade Média |
| **Low** | Amarelo | Problema real, impacto limitado isoladamente — registre e avalie em conjunto com outros achados |
| **Informational** | Azul | Dado coletado — não é uma vulnerabilidade por si só, mas pode contextualizar outros alertas |

**O que cada alerta do ZAP contém:**

- **Alert name:** nome técnico da vulnerabilidade (ex: "SQL Injection", "Missing Anti-clickjacking Header")
- **Risk:** o nível High/Medium/Low/Informational
- **Confidence:** o quanto o ZAP tem certeza que é uma vulnerabilidade real (High/Medium/Low)
- **URL:** endpoint específico onde foi encontrada
- **Parameter:** o parâmetro que foi explorado (ex: `q`, `id`)
- **Evidence:** trecho da requisição ou resposta que evidencia a vulnerabilidade
- **Solution:** recomendação técnica do ZAP (útil como referência para a seção de recomendação do bug report)
- **Reference:** links para documentação OWASP e CVEs relacionados

**O que incluir do relatório ZAP no bug report:**

Para cada alerta relevante que você vai reportar, copie:
1. O nome do alerta e o nível de risco
2. A URL afetada
3. O parâmetro e o payload usado (campo "Evidence")
4. A referência OWASP que o ZAP indica

**O que o ZAP não encontrou — e por que importa:**

Após analisar o relatório, compare com a lista V1–V7. As vulnerabilidades V2 (IDOR), V4 (senhas em respostas) e V5 (força bruta) provavelmente **não aparecem** no relatório do ZAP, ou aparecem com nível baixo. Isso não significa que são menos graves — significa que exigem testes manuais. O Bloco 3 cobre exatamente esses casos.

**Discussão em sala:**
- Quais alertas o ZAP encontrou? Batem com as vulnerabilidades V1–V7?
- Quais vulnerabilidades o ZAP não detectou? Qual é a razão técnica para isso?
- Como o relatório do ZAP, sozinho, poderia dar uma falsa sensação de segurança?

---

### Bloco 3 — Testes Manuais com Scripts (40 min)

Para cada ataque: **executar o script → ler a saída → identificar a evidência → anotar para o bug report do Bloco 4**

Os scripts estão em `ataques/` e devem ser executados a partir da raiz de `testes-de-segurança/`.

---

**Ataque 1 — SQL Injection (V1)**
```bash
./ataques/01-sql-injection.sh
```

O que observar na saída:
- A busca normal por `joao` retorna `id`, `username`, `email` e `senha: "N/A"` — a senha está protegida
- O payload com `UNION SELECT` retorna os mesmos campos, mas agora `senha` contém a senha real de cada usuário
- O prefixo `XXXXXX` garante que o SELECT original não retorne nada — apenas o UNION aparece

O que documentar:
- Endpoint afetado: `GET /usuarios/busca?q=`
- Parâmetro vulnerável: `q`
- Evidência: copiar as duas saídas lado a lado — normal com `"senha": "N/A"` e injetada com a senha real
- Impacto: qualquer pessoa sem autenticação pode extrair as senhas de todos os usuários

---

**Ataque 2 — IDOR em Pedidos (V2)**
```bash
./ataques/02-idor-pedido.sh
```

O que observar na saída:
- joao.silva faz login e obtém um token válido
- Com esse token, acessa `GET /pedidos/3` — pedido que pertence a maria.souza
- O script enumera pedidos de ID 1 a 10 e exibe o `user_id` de cada um
- Em nenhum momento o sistema retorna 403 (Proibido) — simplesmente entrega os dados

O que documentar:
- Endpoint afetado: `GET /pedidos/{id}`
- Reprodução: logar como qualquer usuário, tentar acessar pedido com ID diferente dos próprios
- Evidência: copiar a saída mostrando user_id do pedido diferente do usuário autenticado
- Impacto: qualquer usuário autenticado pode ver o histórico de pedidos de todos os outros clientes

---

**Ataque 3 — Força Bruta no Login (V5)**
```bash
./ataques/03-brute-force.sh
```

O que observar na saída:
- O script testa 7 senhas comuns em sequência
- Nenhum delay entre tentativas — todas acontecem em menos de 1 segundo
- A senha `admin123` é encontrada sem nenhum bloqueio ou aviso
- Não há HTTP 429 (Too Many Requests) em nenhum momento

O que documentar:
- Endpoint afetado: `POST /auth/login`
- Evidência: copiar a saída mostrando todas as tentativas sendo aceitas sem bloqueio, e a senha sendo encontrada
- Impacto: senhas fracas como `admin123` e `123456` são descobertas em segundos; com uma wordlist maior, qualquer senha fraca pode ser comprometida

---

**Ataque 4 — Endpoint Admin sem Autenticação (V3)**
```bash
./ataques/04-admin-sem-auth.sh
```

O que observar na saída:
- `GET /admin/usuarios` retorna todos os usuários e suas senhas **sem nenhum header de autenticação**
- `DELETE /admin/usuarios/4` remove pedro.alves com HTTP 204 — sem token, sem credencial
- `GET /usuarios/4` retorna 404 logo depois — o usuário foi removido definitivamente
- Qualquer ferramenta (navegador, curl, Postman) consegue fazer isso

O que documentar:
- Endpoints afetados: `GET /admin/usuarios`, `DELETE /admin/usuarios/{id}`, `GET /usuarios/{id}`
- Evidência: copiar a saída mostrando a lista de usuários retornada sem autenticação, e o HTTP 204 da deleção
- Impacto: qualquer pessoa com acesso à URL pode listar todos os clientes com senhas e deletar contas permanentemente

---

**Ataque 5 — Headers de Segurança Ausentes (V7)**
```bash
./ataques/05-headers.sh
```

O que observar na saída:
- A resposta contém apenas headers básicos: `content-type`, `content-length`, `date`
- Nenhum dos headers de proteção recomendados está presente
- O script exibe uma tabela com os headers esperados vs. os encontrados

O que documentar:
- Afeta: todas as respostas da API
- Evidência: copiar a saída com os headers reais retornados pela API (passo 1 do script)
- Impacto: embora não permita exploração direta, a ausência desses headers aumenta o impacto de outros ataques como XSS e clickjacking

---

**Ataque 6 — Dados Sensíveis e JWT Fraco (V4, V6)**
```bash
./ataques/06-dados-sensiveis.sh
```

O que observar na saída:
- `GET /usuarios/1` retorna o campo `"password": "admin123"` sem autenticação
- `GET /admin/usuarios` expõe as senhas de todos os usuários
- O payload do JWT é legível sem validar a assinatura — só é Base64
- O token não contém campo `exp` — não expira nunca
- O segredo `"secret"` é descoberto na 3a tentativa de força bruta

O que documentar (são duas vulnerabilidades distintas — registrar separadamente):
- **V4:** Endpoint afetado: `GET /usuarios/{id}` e `GET /admin/usuarios`; evidência: campo `password` visível na resposta; impacto: vazamento de todas as senhas em caso de acesso ao endpoint
- **V6:** Endpoint afetado: `POST /auth/login` (emissão do token); evidência: payload JWT sem campo `exp`, segredo descoberto por força bruta; impacto: token vazado concede acesso permanente; segredo comprometido permite forjar tokens para qualquer usuário

---

### Bloco 4 — SAST e SCA na Prática (20 min)

**Objetivo:** ver as duas categorias que a aula não cobriu até aqui — análise do código sem executar (SAST) e análise das bibliotecas usadas (SCA) — e comparar o que cada uma encontra com o que o ZAP e os ataques manuais já encontraram.

**SAST com Bandit**

Bandit lê o código Python e aponta padrões de risco conhecidos, sem precisar da API no ar.

```bash
cd sast-sca/
./rodar-sast.sh
```

O script cria um ambiente virtual próprio na primeira execução, instala o Bandit e analisa duas versões do código.

O que observar na saída:
- Em `api/main.py` (a versão vulnerável usada pela API): dois achados — `B105` (segredo JWT fixo no código, linha do `JWT_SECRET = "secret"`) e `B608` (query SQL montada por concatenação de string, a mesma falha do Ataque 1)
- Em `api/main_corrigido.py`: nenhum achado — o código corrigido não usa mais string concatenada para SQL nem segredo fixo

O que documentar:
- Ferramenta: Bandit (SAST)
- Achado: `B608` bate exatamente com a V1 (SQL Injection) já documentada no Bloco 3, mas encontrada sem precisar rodar a API nem montar um payload
- Achado: `B105` aponta a causa-raiz da V6 (JWT fraco): o segredo está fixo no código-fonte, não em variável de ambiente ou cofre de segredos

**SCA com pip-audit**

pip-audit cruza as dependências do projeto com bancos de vulnerabilidades conhecidas (PyPI Advisory Database e OSV).

```bash
./rodar-sca.sh
```

O que observar na saída:
- O relatório aponta vulnerabilidades conhecidas em `pyjwt` 2.8.0 e em `starlette` 0.36.3, com a versão corrigida de cada uma
- `starlette` não aparece em nenhuma linha de `requirements.txt` — é dependência transitiva do FastAPI. O pip-audit resolve a árvore inteira, não só o que o time escreveu à mão

O que documentar:
- Ferramenta: pip-audit (SCA)
- Achado: dependências com vulnerabilidade conhecida e publicada, incluindo uma transitiva (starlette) que nenhum desenvolvedor da equipe escolheu diretamente
- Recomendação: atualizar para as versões corrigidas indicadas no relatório e repetir a varredura após o `pip install`

**Discussão em sala**
- Qual achado do Bandit já tinha aparecido nos ataques manuais do Bloco 3? Qual não tinha?
- Por que uma dependência que o time nunca escolheu (starlette) ainda é responsabilidade do time corrigir?
- Juntando ZAP (Bloco 2), ataques manuais (Bloco 3), SAST e SCA (este bloco): o que nenhuma das quatro abordagens encontrou? (resposta esperada: falhas de design que exigem julgamento humano, como "por que o sistema aceita pedido com valor negativo")

---

### Bloco 5 — Documentação de Segurança (30 min)

Este é o bloco central para o QA. A vulnerabilidade encontrada sem documentação adequada tem valor mínimo — não chega ao desenvolvedor com clareza, não entra no backlog priorizado, e pode ser ignorada por falta de evidência.

**Um bug report de segurança bem escrito:**
- Permite que qualquer desenvolvedor reproduza a vulnerabilidade sem ambiguidade
- Comunica o impacto de negócio para que gestores possam priorizar
- Fornece evidência objetiva (output do teste) que prova que a falha existe
- Orienta a correção sem ser prescritivo sobre a implementação

---

### Template de Bug Report de Segurança

```
TITULO: [Verbo de impacto] + [recurso afetado] + [como]
Exemplo: "Qualquer usuário pode acessar pedidos de outros clientes sem restrição"

CATEGORIA OWASP: A0X — Nome da Categoria
SEVERIDADE: Critica / Alta / Media / Baixa
PONTUACAO CVSS (estimada): X.X (referência: https://www.first.org/cvss/calculator/3.1)

AMBIENTE:
  - API: http://localhost:8001
  - Versão: vulneravel (main_vulneravel.py)
  - Data do teste: DD/MM/AAAA

ENDPOINT AFETADO:
  METODO /rota/endpoint
  Parâmetro: nome_do_parametro

PASSOS PARA REPRODUZIR:
  1. [Ação concreta e objetiva]
  2. [Próxima ação]
  3. [Observar o resultado]

RESULTADO ESPERADO:
  [O que deveria acontecer segundo as regras de negócio e boas práticas de segurança]

RESULTADO OBTIDO:
  [O que realmente acontece — seja específico]

EVIDENCIA:
  [Colar aqui o output do script ou o trecho relevante da resposta HTTP]

IMPACTO DE NEGOCIO:
  [Descrever o que acontece com usuários reais e com a empresa se essa falha for explorada]

RECOMENDACAO PARA O TIME DE DESENVOLVIMENTO:
  [O que deve ser implementado — sem prescrever código. Ex: "implementar rate limiting de
  5 tentativas por minuto por IP no endpoint de login, com retorno HTTP 429 após exceder o limite"]

STATUS: Confirmado / Aguardando correção / Corrigido / Aceito como risco
```

---

### Exemplo Preenchido — SQL Injection (V1)

```
TITULO: Qualquer pessoa pode extrair todos os dados do banco via parâmetro de busca

CATEGORIA OWASP: A05:2025 — Injection
SEVERIDADE: Alta
PONTUACAO CVSS (estimada): 8.6

AMBIENTE:
  - API: http://localhost:8001
  - Versão: vulneravel
  - Data do teste: 16/06/2026

ENDPOINT AFETADO:
  GET /usuarios/busca
  Parâmetro: q (query string)

PASSOS PARA REPRODUZIR:
  1. Abrir terminal na pasta testes-de-segurança/
  2. Executar: ./ataques/01-sql-injection.sh
  3. Observar a saída do passo 3 (UNION SELECT)

  Ou manualmente:
  1. Busca normal (senha protegida):
     curl -G "http://localhost:8001/usuarios/busca" --data-urlencode "q=joao"

  2. Com SQL Injection (senha exposta):
     curl -G "http://localhost:8001/usuarios/busca" \
       --data-urlencode "q=XXXXXX' UNION SELECT id, username, email, password FROM usuarios --"

RESULTADO ESPERADO:
  A busca deveria retornar apenas usuários cujo nome ou email contenha o termo pesquisado.
  Caracteres especiais de SQL deveriam ser tratados como texto literal, não como código.

RESULTADO OBTIDO:
  A resposta injetada retorna os mesmos campos da busca normal (id, username, email, senha),
  mas agora o campo "senha" contém a senha real de cada usuário em vez de "N/A".
  O sistema executou o código SQL do atacante como se fosse uma instrução legítima.

EVIDENCIA (busca normal):
  [{"id": 2, "username": "joao.silva", "email": "joao@email.com", "senha": "N/A"}]

EVIDENCIA (com SQL Injection):
  [
    {"id": 1, "username": "admin",       "email": "admin@pizzaexpress.com", "senha": "admin123"},
    {"id": 2, "username": "joao.silva",  "email": "joao@email.com",         "senha": "pizza123"},
    {"id": 3, "username": "maria.souza", "email": "maria@email.com",        "senha": "beatriz42"},
    {"id": 4, "username": "pedro.alves", "email": "pedro@email.com",        "senha": "123456"},
    {"id": 5, "username": "ana.costa",   "email": "ana@email.com",          "senha": "senha123"}
  ]

IMPACTO DE NEGOCIO:
  Um atacante sem nenhuma conta pode extrair as senhas em texto puro de todos os clientes
  do PizzaExpress. Como as senhas são reutilizadas em outros serviços (fenômeno comum),
  esse vazamento pode comprometer contas de e-mail, bancos e redes sociais dos clientes.
  A empresa fica sujeita a multas da LGPD por violação de dados pessoais e pode sofrer
  dano reputacional severo.

RECOMENDACAO PARA O TIME DE DESENVOLVIMENTO:
  Substituir a construção manual da query SQL por consultas parametrizadas (prepared
  statements), que tratam a entrada do usuário estritamente como dado, nunca como código.
  A entrada não deve ser concatenada diretamente na instrução SQL em nenhuma circunstância.

STATUS: Confirmado — aguardando correção
```

---

### Como comunicar vulnerabilidades sem ser técnico demais

O bug report de segurança tem dois públicos: o desenvolvedor (que precisa de detalhes técnicos para corrigir) e o gestor ou PO (que precisa entender o impacto para priorizar). A seção de impacto de negócio é escrita para o segundo público.

| Vulnerabilidade | Impacto técnico | Como comunicar para o negócio |
|---|---|---|
| SQL Injection (V1) | Atacante executa SQL arbitrário | "Qualquer pessoa pode baixar a lista completa de clientes com senhas" |
| IDOR (V2) | Acesso a objetos de outros usuários | "Um cliente pode ver o histórico de pedidos de qualquer outro cliente" |
| Admin sem auth (V3) | Endpoints sem verificação de identidade | "Qualquer pessoa com a URL pode deletar contas de clientes permanentemente" |
| Senhas plaintext (V4) | Senhas armazenadas sem hash | "Se o banco for comprometido, todas as senhas ficam expostas imediatamente" |
| Sem rate limiting (V5) | Login aceita tentativas ilimitadas | "Senhas simples podem ser descobertas em segundos com ferramentas gratuitas" |
| JWT fraco (V6) | Token sem expiração, segredo quebrado | "Um token de login roubado concede acesso permanente à conta da vítima" |
| Headers ausentes (V7) | Ausência de defesas de navegador | "O sistema não ativa proteções disponíveis que limitam o impacto de outros ataques" |

### Como priorizar — qual vulnerabilidade reportar primeiro?

Quando há múltiplas vulnerabilidades, a prioridade de reporte segue estas diretrizes:

1. **Criticidade + facilidade de exploração:** V3 (admin sem auth) é critica e trivial — não exige autenticação, qualquer ferramenta reproduz. Reportar primeiro.
2. **Impacto em dados pessoais:** V1 (SQL Injection) e V4 (senhas em plaintext) expõem dados de todos os usuários — alta prioridade por obrigação LGPD.
3. **Impacto em integridade:** V3 (DELETE sem auth) pode causar perda permanente de dados — irreversível, reportar com urgência.
4. **Vulnerabilidades que amplificam outras:** V5 (sem rate limiting) amplifica V6 (JWT fraco) — juntas, facilitam comprometer qualquer conta.
5. **Defesa em profundidade:** V7 (headers) não permite exploração direta, mas remove camadas de proteção — reportar por último, com severidade Baixa/Média.

---

### Bloco 6 — Apresentação e Encerramento (20 min)

**Apresentação rápida (2–3 grupos)**

Cada grupo apresenta em 2 minutos o bug report de uma vulnerabilidade:
- A vulnerabilidade escolhida e o seu impacto de negócio
- A evidência coletada no Bloco 3
- A recomendação para o time de desenvolvimento

**O que o professor demonstra — versão corrigida**

O professor usa o script `trocar-versao.sh` para alternar a API da versão vulnerável para a versão corrigida, sem alterar nenhum código manualmente:

```bash
# Ativar versão corrigida (executado pelo professor)
./ataques/trocar-versao.sh corrigido
```

Após a troca, os alunos podem re-executar os mesmos scripts do Bloco 3 e observar os ataques sendo bloqueados:

```bash
# Os mesmos scripts — agora o comportamento deve ser diferente
./ataques/01-sql-injection.sh    # payload SQL não retorna dados extras
./ataques/02-idor-pedido.sh      # acesso ao pedido de outro usuário retorna 403
./ataques/03-brute-force.sh      # após 5 tentativas, recebe HTTP 429
./ataques/04-admin-sem-auth.sh   # endpoints admin retornam 401 sem token
./ataques/06-dados-sensiveis.sh  # campo password não aparece nas respostas
```

Para voltar à versão vulnerável:
```bash
./ataques/trocar-versao.sh vulneravel
```

O foco desta demonstração é mostrar que **o mesmo teste que detectou a vulnerabilidade serve para validar a correção** — um teste de segurança bem escrito é reutilizável como teste de regressão.

**Encerramento — revisão dos conceitos**

- **Segurança é responsabilidade do QA desde o início:** vulnerabilidades como IDOR e endpoints admin sem auth são testáveis antes de o sistema ir para produção — não são "problema do desenvolvedor"
- **O ZAP encontra o que é padrão, o QA encontra o que é específico:** ferramentas automatizadas não substituem o conhecimento do domínio
- **A documentação é o produto:** uma vulnerabilidade encontrada e mal documentada é quase tão ruim quanto não encontrá-la — o bug report é o entregável do QA de segurança
- **Vulnerabilidades criticas bloqueiam releases:** o critério de aceite de segurança faz parte da definição de pronto, não é opcional
- **Quatro abordagens, nenhuma sozinha é suficiente:** ZAP (padrões técnicos conhecidos), ataques manuais (lógica de negócio), Bandit (padrões de risco no código) e pip-audit (dependências vulneráveis) se completam — nenhuma substitui as outras três
- **Próximos passos:** varredura de imagem de contêiner (`trivy`), SAST mais completo (SonarQube) e integração de tudo isso em pipelines de CI/CD (DevSecOps), para rodar a cada merge em vez de uma vez por semestre

---

## Comandos de Referência

```bash
# Subir ambiente
cd infra/ && ./setup.sh

# Derrubar ambiente (remove contêineres e volumes)
cd infra/ && ./teardown.sh

# Logs em tempo real
docker compose logs -f api
docker compose logs -f db

# Scripts de ataque (a partir de testes-de-segurança/)
./ataques/01-sql-injection.sh
./ataques/02-idor-pedido.sh
./ataques/03-brute-force.sh
./ataques/04-admin-sem-auth.sh
./ataques/05-headers.sh
./ataques/06-dados-sensiveis.sh
./ataques/zap-scan.sh

# SAST e SCA (a partir de testes-de-segurança/)
cd sast-sca/ && ./rodar-sast.sh
cd sast-sca/ && ./rodar-sca.sh

# Alternar entre versão vulnerável e corrigida (professor)
./ataques/trocar-versao.sh vulneravel
./ataques/trocar-versao.sh corrigido

# Abrir relatório ZAP
open relatorio/zap/relatorio-zap.html          # macOS
xdg-open relatorio/zap/relatorio-zap.html      # Linux

# Inspecionar banco de dados diretamente
docker exec -it db-seg psql -U user -d testdb \
  -c "SELECT id, username, email, password, role FROM usuarios;"

docker exec -it db-seg psql -U user -d testdb \
  -c "SELECT p.id, u.username, p.pizza, p.total FROM pedidos p JOIN usuarios u ON p.user_id = u.id;"

# Ver tabelas criadas
docker exec -it db-seg psql -U user -d testdb -c "\dt"
```

---

## Glossário

| Termo | Significado |
|---|---|
| OWASP | Open Web Application Security Project — fundação que publica o Top 10 de vulnerabilidades e mantém o ZAP |
| OWASP Top 10 | Lista das dez categorias de vulnerabilidades mais críticas em aplicações web, atualizada a cada 3–4 anos |
| DAST | Dynamic Application Security Testing — testes de segurança com a aplicação em execução |
| SAST | Static Application Security Testing — análise do código-fonte sem executar a aplicação |
| SCA | Software Composition Analysis — análise das bibliotecas de terceiros em busca de vulnerabilidades conhecidas |
| Pentest | Teste de penetração — simulação autorizada de ataque executada por especialista externo |
| QA de segurança | Profissional de qualidade que integra testes de segurança ao ciclo de desenvolvimento |
| Vulnerabilidade | Fraqueza em um sistema que pode ser explorada por um atacante para causar dano |
| Exploit | Técnica ou script que concretamente aproveita uma vulnerabilidade |
| Payload | Dado malicioso enviado à aplicação para disparar uma vulnerabilidade |
| Superfície de ataque | Conjunto de todos os pontos de entrada que um atacante pode usar |
| SQL Injection | Inserção de código SQL em entradas de usuário para manipular ou vazar dados do banco |
| IDOR | Insecure Direct Object Reference — acesso a recursos de outros usuários manipulando IDs na URL |
| Broken Access Control | Falha nos mecanismos de autorização — usuários acessam o que não deveriam |
| Rate limiting | Limite de requisições por período de tempo — impede força bruta e abuso de API |
| JWT | JSON Web Token — token de sessão assinado digitalmente, usado para autenticação em APIs |
| Plaintext | Dado armazenado sem nenhuma criptografia ou hash — senhas nunca devem estar em plaintext |
| Hash | Função unidirecional e irreversível — transforma uma senha em um valor que não pode ser revertido para a senha original |
| CVE | Common Vulnerabilities and Exposures — identificador único e universal de vulnerabilidades conhecidas |
| CVSS | Common Vulnerability Scoring System — pontuação de gravidade de 0 a 10 usada para classificar vulnerabilidades |
| Credential stuffing | Ataque que usa listas de usuário/senha vazadas de outros serviços para tentar acessar um sistema |
| WAF | Web Application Firewall — camada de proteção que inspeciona e filtra requisições HTTP maliciosas |
| HTTP 401 | Resposta de "não autenticado" — o cliente não enviou credenciais |
| HTTP 403 | Resposta de "proibido" — o cliente está autenticado mas não tem permissão para o recurso |
| HTTP 429 | Resposta de "muitas requisições" — o servidor bloqueou por excesso de tentativas (rate limiting) |
| LGPD | Lei Geral de Proteção de Dados — legislação brasileira que impõe obrigações sobre tratamento de dados pessoais |
