# Laudo Técnico — Testes de Segurança (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (`http://localhost:8010`)
- **Data da Execução:** DD/MM/AAAA
- **Padrão de Referência:** OWASP Top 10:2025 + CVSS v3/v4
- **Ferramentas / TAGs:** Playwright (`@seguranca`) + OWASP ZAP / Bandit / `pip-audit` (`-Tag seguranca-audit`)
- **Arquivos de Evidência:** `testes-playwright/resultados/seguranca-ticketlab.json` e `laudos/evidencias/seguranca/`

---

## 2. Sumário Executivo
- **Total de Verificações (`@seguranca`):** `6`
- **Aprovadas:** `X` | **Reprovadas:** `X`
- **Achados Críticos / Altos:** `X`
- **Parecer Inicial:**

---

## 3. Matriz de Verificações Automatizadas (`@seguranca`)
| ID | Cenário Testado | Referência OWASP:2025 | CVSS | Severidade | Status | Observação |
|---|---|---|---|---|---|---|
| `SEC-01` | SQL Injection em `/api/login` | A05:2025 - Injection | `9.1` | Crítica | | |
| `SEC-02` | XSS no fluxo de compra e login | A05:2025 - Injection | `7.5` | Alta | | |
| `SEC-03` | Bypass de OTP no `/pagar` | A01 / A06:2025 - Access Control & Design | `8.6` | Crítica | | |
| `SEC-04` | Rate limiting / Força bruta no login | A07:2025 - Auth Failures | `7.5` | Alta | | |
| `SEC-05` | Cabeçalhos de Segurança HTTP | A02:2025 - Security Misconfiguration | `5.3` | Média | | |
| `SEC-06` | IDOR em reservas sequenciais | A01:2025 - Broken Access Control | `7.5` | Alta | | |

---

## 4. Auditoria Complementar (DAST / SAST / SCA — `seguranca-audit`)
| Tipo | Ferramenta | Alvo | Evidência | Resultado / Alertas |
|---|---|---|---|---|
| **DAST** | OWASP ZAP (`zap-api-scan.py`) | `/openapi.json` | `laudos/evidencias/seguranca/relatorio-zap.html` | |
| **SAST** | Bandit | `api/` | `laudos/evidencias/seguranca/bandit-api.json` | |
| **SCA** | `pip-audit` | `api/requirements.txt` | `laudos/evidencias/seguranca/pip-audit.json` | |

---

## 5. Riscos Arquiteturais Observados na API
- Exposição de `otp_hml_preview` em `/api/reservas/{id}/comprador` (A04:2025 / A02:2025 — aceitável apenas em HML; proibido em produção).
- Senha inicial derivada dos 6 primeiros dígitos do CPF armazenada em texto puro (`Ingresso.senha_acesso`), sem hash (`bcrypt`/`argon2`) (A04:2025 - Cryptographic Failures).

---

## 6. Recomendações de Correção
1. Validar posse/sessão da reserva (mitigar IDOR) e exigir transição de estado obrigatória (`reserva.status == "AGUARDANDO_PAGAMENTO"`) antes de processar `/api/reservas/{id}/pagar`.
2. Implementar rate limiting (ex.: `slowapi`) em `/api/login` e `/api/reservas/{id}/validar-otp`.
3. Adicionar middleware de cabeçalhos de segurança (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy`).
4. Substituir armazenamento de senha em texto puro por hash seguro e desabilitar `otp_hml_preview` fora de HML.
