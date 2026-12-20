# Laudo Técnico — Testes de Segurança (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Matéria:** Testes Não Funcionais
- **Professor:** Messias Barbosa Bittencourt
- **Alunos (QA):** Damião Barbosa Timóteo · Luiz Angelo Heinzen
- **Data da Execução:** 20/12/2026
- **Padrão de Referência:** OWASP Top 10:2025 + CVSS
- **Ferramenta / TAG:** Playwright (`@seguranca`)
- **Evidência JSON:** `testes-playwright/resultados/seguranca-ticketlab.json`

---

## 2. Sumário Executivo
**Veredito: REPROVADO (5 aprovadas, 1 vulnerabilidade(s)).**

---

## 3. Matriz de Verificações Automatizadas (`@seguranca`)
| ID | Cenário Testado | Referência OWASP:2025 | CVSS | Severidade | Status | Observação |
|---|---|---|---|---|---|---|
| `SEC-01` | SQL Injection (Login) | A05:2025 - Injection | `9.1` | CRITICA | **PASSOU** | Todas as tentativas de SQLi foram rejeitadas com 401 sem erro 500. |
| `SEC-02` | Cross-Site Scripting (XSS) | A05:2025 - Injection | `7.5` | ALTA | **PASSOU** | Payload XSS foi neutralizado na renderização do DOM. |
| `SEC-03` | Bypass de Fluxo (Pagamento sem OTP) | A01:2025 / A06:2025 - Broken Access Control & Insecure Design | `8.6` | CRITICA | **PASSOU** | API bloqueou pagamento fora de estado válido (status 500). |
| `SEC-04` | Rate Limiting / Força Bruta (Login) | A07:2025 - Authentication Failures | `7.5` | ALTA | **PASSOU** | API aplicou bloqueio (429/423) após múltiplas tentativas inválidas. |
| `SEC-05` | Cabeçalhos de Segurança HTTP | A02:2025 - Security Misconfiguration | `5.3` | MEDIA | **PASSOU** | Cabeçalhos básicos de segurança presentes. |
| `SEC-06` | IDOR (Acesso/Alteração de Reserva Alheia por ID Sequencial) | A01:2025 - Broken Access Control | `7.5` | ALTA | **FALHOU** | Qualquer cliente conseguiu sobrescrever a reserva #3992 sem autenticação/posse. |
