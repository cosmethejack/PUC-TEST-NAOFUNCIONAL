# Laudo de Testes de Segurança — PizzaExpress API

**Produto:** PizzaExpress API  
**Versão:** 1.0.0 (vulnerável — didático)  
**Data:**  
**Testador(es):**  
**Método:** DAST (OWASP ZAP) + Testes Manuais (curl)  
**Escopo:** http://localhost:8000  

---

## 1. Sumário Executivo

*(3–5 linhas descrevendo o resultado geral: quantas vulnerabilidades encontradas, níveis de severidade, risco geral do sistema)*

---

## 2. Vulnerabilidades Encontradas

### V1 — SQL Injection

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A05:2025 — Injection |
| **Endpoint** | `GET /usuarios/busca?q=` |
| **Severidade** | Alta |
| **CVSS (estimado)** | 9.1 |
| **Ferramenta** | Manual (curl) |

**Descrição:**  
O parâmetro `q` é concatenado diretamente em uma query SQL sem parametrização, permitindo que um atacante manipule a query para extrair dados arbitrários do banco.

**Evidência:**  
```
# Payload utilizado:
q=' OR '1'='1

# Resposta (resumida):
[
  {"id": 1, "username": "admin", "email": "admin@...", "password": "admin123", ...},
  {"id": 2, "username": "joao.silva", ...},
  ...todos os usuários expostos...
]
```

**Impacto:**  
Extração de todos os dados do banco, incluindo senhas. Com payloads avançados, possível escrita no banco.

**Remediação:**  
Usar ORM parametrizado (SQLAlchemy `select().where()`) em vez de `text()` com f-string.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V2 — IDOR em Pedidos

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A01:2025 — Broken Access Control |
| **Endpoint** | `GET /pedidos/{id}` |
| **Severidade** | Alta |
| **CVSS (estimado)** | 7.5 |
| **Ferramenta** | Manual (curl) |

**Descrição:**  
Um usuário autenticado pode acessar pedidos de qualquer outro usuário simplesmente alterando o `id` na URL. Não há verificação de que o pedido pertence ao usuário do token.

**Evidência:**  
```
# joao.silva (user_id=2) acessando pedido de maria.souza (user_id=3):
curl http://localhost:8000/pedidos/3 -H "Authorization: Bearer <token de joao>"
# HTTP 200 — dados do pedido de maria retornados sem restrição
```

**Impacto:**  
Exposição do histórico de pedidos, endereços e hábitos de compra de outros usuários.

**Remediação:**  
Verificar `pedido.user_id == int(claims["sub"])` antes de retornar o pedido; retornar 403 se diferente.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V3 — Endpoints Admin sem Autenticação

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A01:2025 — Broken Access Control |
| **Endpoint** | `GET /admin/usuarios`, `DELETE /admin/usuarios/{id}`, `GET /usuarios/{id}` |
| **Severidade** | Crítica |
| **CVSS (estimado)** | 9.8 |
| **Ferramenta** | Manual (curl) + ZAP |

**Descrição:**  
Endpoints administrativos não exigem nenhum token de autenticação. Qualquer pessoa pode listar, visualizar e deletar usuários sem credenciais.

**Evidência:**  
```
curl http://localhost:8000/admin/usuarios           # HTTP 200 sem token
curl -X DELETE http://localhost:8000/admin/usuarios/4  # HTTP 204 sem token
```

**Impacto:**  
Destruição de dados, exposição de base de usuários, comprometimento total do sistema.

**Remediação:**  
Adicionar `Depends(requer_admin)` em todos os endpoints `/admin/*`. Exigir token também em `/usuarios/{id}`.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V4 — Senhas em Plaintext

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A04:2025 — Cryptographic Failures |
| **Endpoint** | Banco de dados + todos os endpoints que retornam usuários |
| **Severidade** | Crítica |
| **CVSS (estimado)** | 9.1 |
| **Ferramenta** | Manual (curl) |

**Descrição:**  
Senhas são armazenadas sem hash no banco de dados e retornadas em plaintext nas respostas da API, incluindo no endpoint de login.

**Evidência:**  
```
curl http://localhost:8000/usuarios/1
# {"id": 1, "username": "admin", "password": "admin123", ...}
```

**Impacto:**  
Qualquer vazamento do banco (SQL Injection, backup exposto) expõe imediatamente todas as senhas. Afeta também outros sistemas se usuários reutilizarem senhas.

**Remediação:**  
Usar `bcrypt` ou `argon2` para armazenar senhas. Nunca retornar o campo `password` nas respostas. Usar `passlib` com `CryptContext`.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V5 — Ausência de Rate Limiting no Login

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A07:2025 — Authentication Failures |
| **Endpoint** | `POST /auth/login` |
| **Severidade** | Alta |
| **CVSS (estimado)** | 7.5 |
| **Ferramenta** | Manual (curl loop) |

**Descrição:**  
O endpoint de login aceita número ilimitado de tentativas por segundo, sem delay, lockout ou CAPTCHA. Um atacante pode testar senhas em alta velocidade.

**Evidência:**  
```
# Script 03-brute-force.sh encontrou a senha 'admin123' em < 1 segundo
# com apenas 7 tentativas de uma wordlist básica
```

**Impacto:**  
Comprometimento de contas com senhas fracas ou previsíveis, incluindo a conta admin.

**Remediação:**  
Implementar `slowapi` com `@limiter.limit("5/minute")` no endpoint de login. Adicionar lockout após 10 falhas consecutivas.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V6 — JWT Fraco

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A04:2025 — Cryptographic Failures |
| **Endpoint** | `POST /auth/login` (geração do token) |
| **Severidade** | Alta |
| **CVSS (estimado)** | 8.0 |
| **Ferramenta** | Manual (Python + jwt) |

**Descrição:**  
O segredo usado para assinar os JWTs é `"secret"` (hardcoded no código-fonte e presente em qualquer wordlist). Os tokens não têm campo `exp`, logo não expiram nunca.

**Evidência:**  
```
# Script 06-dados-sensiveis.sh quebrou o segredo 'secret' na 3ª tentativa
# Token gerado não contém 'exp' — válido para sempre
```

**Impacto:**  
Tokens vazados têm validade indefinida. O segredo pode ser descoberto offline, permitindo geração de tokens arbitrários (incluindo com `role: admin`).

**Remediação:**  
`JWT_SECRET = os.environ["JWT_SECRET"]` com valor de `secrets.token_hex(32)`. Adicionar `"exp": datetime.utcnow() + timedelta(hours=1)` ao payload.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

### V7 — Headers de Segurança Ausentes

| Campo | Valor |
|---|---|
| **Categoria OWASP** | A02:2025 — Security Misconfiguration |
| **Endpoint** | Todas as respostas |
| **Severidade** | Média |
| **CVSS (estimado)** | 5.3 |
| **Ferramenta** | curl + ZAP |

**Descrição:**  
Nenhum header de proteção é adicionado às respostas. Ausentes: `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Strict-Transport-Security`, `Referrer-Policy`.

**Evidência:**  
```
curl -I http://localhost:8000/health
# Apenas: content-type, content-length, date — sem headers de segurança
```

**Impacto:**  
Remove camadas de defesa contra XSS, clickjacking e MIME sniffing. Não é uma vulnerabilidade diretamente explorável, mas amplifica o impacto de outras.

**Remediação:**  
Adicionar middleware FastAPI que injete os headers em todas as respostas.

**Status:** [ ] Confirmado  [ ] Corrigido  [ ] Aceito como risco

---

## 3. Resumo Comparativo — Antes e Depois das Correções

| Vulnerabilidade | Antes | Depois |
|---|---|---|
| V1 — SQL Injection | Crítico | |
| V2 — IDOR | Alto | |
| V3 — Admin sem auth | Crítico | |
| V4 — Senhas plaintext | Crítico | |
| V5 — Rate limiting | Alto | |
| V6 — JWT fraco | Alto | |
| V7 — Headers ausentes | Médio | |

---

## 4. Conclusão

*(Descreva o risco geral antes das correções, quais foram aplicadas em aula, e quais ficaram como recomendação. Mencione se o ZAP confirmou as correções.)*

---

## 5. Referências

- OWASP Top 10:2025 (edição atual, nov/2025): https://owasp.org/Top10/2025/
- OWASP ZAP: https://www.zaproxy.org/
- CVSS Calculator: https://www.first.org/cvss/calculator/3.1
- FastAPI Security: https://fastapi.tiangolo.com/tutorial/security/
