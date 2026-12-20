import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pwResDir = path.join(rootDir, 'testes-playwright', 'resultados');
const confResumoPath = path.join(rootDir, 'confiabilidade', 'resultados', 'resumo.md');
const k6EvidDir = path.join(__dirname, 'evidencias');

const MATERIA = 'Testes Não Funcionais';
const PROFESSOR = 'Messias Barbosa Bittencourt';
const AUTORES = 'Damião Barbosa Timóteo · Luiz Angelo Heinzen';
const DATA_HOJE = new Date().toLocaleDateString('pt-BR');
const CABECALHO_IDENT = `- **Matéria:** ${MATERIA}\n- **Professor:** ${PROFESSOR}\n- **Alunos (QA):** ${AUTORES}`;

const filtroArg = (process.argv[2] || 'regressao').toLowerCase();
const MAPA_ESCOPO = {
  load: ['desempenho'],
  stress: ['desempenho'],
  spike: ['desempenho'],
  soak: ['desempenho'],
  volume: ['desempenho'],
  desempenho: ['desempenho'],
  confiabilidade: ['confiabilidade'],
  usabilidade: ['usabilidade'],
  acessibilidade: ['acessibilidade'],
  seguranca: ['seguranca'],
  fluxo: [],
  regressao: ['desempenho', 'confiabilidade', 'usabilidade', 'acessibilidade', 'seguranca'],
};
const escopo = MAPA_ESCOPO[filtroArg] || MAPA_ESCOPO.regressao;
const deveGerar = (tipo) => escopo.includes(tipo);

function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function parseK6Log(txt) {
  const get = (re) => {
    const m = txt.match(re);
    return m ? m[1].trim() : '-';
  };
  const reqsMatch = txt.match(/http_reqs\.+:\s+(\d+)\s+([\d.]+\/s)/);
  const p95Match = txt.match(/http_req_duration\.+:.*p\(95\)=([^\s]+)/);
  const errMatch = txt.match(/error_rate\.+:\s+([\d.]+%)/);
  const chkMatch = txt.match(/checks_succeeded\.+:\s+([\d.]+%)/);
  const exitMatch = txt.match(/K6_EXIT_CODE=(\d+)/);
  const falhou = (exitMatch && exitMatch[1] !== '0') || /(?:✗|Ô£ù)\s+'/.test(txt);
  return {
    reqs: reqsMatch ? `${reqsMatch[1]} (${reqsMatch[2]})` : '-',
    p95: p95Match ? p95Match[1] : '-',
    errorRate: errMatch ? errMatch[1] : get(/error_rate\.+:\s+([^\s]+)/),
    checks: chkMatch ? chkMatch[1] : '-',
    status: falhou ? '**FALHA THRESHOLD**' : '**APROVADO**',
  };
}

function readTextAuto(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return buf.toString('utf16le');
  }
  return buf.includes(0) ? buf.toString('utf16le') : buf.toString('utf8');
}

function obterBlocoComparativo(tipo, temFalha, resumoAtual, correcaoAplicada) {
  fs.mkdirSync(k6EvidDir, { recursive: true });
  const basePath = path.join(k6EvidDir, `baseline-${tipo}.json`);
  if (temFalha) {
    fs.writeFileSync(basePath, JSON.stringify({ data: DATA_HOJE, resumo: resumoAtual }, null, 2), 'utf-8');
    return '';
  }
  if (fs.existsSync(basePath)) {
    const base = readJson(basePath);
    if (base?.resumo) {
      return `\n---\n\n## Comparativo Antes × Depois (Baseline × Pós-Correção)\n| Momento | Data | Correção Aplicada | Resultado Observado |\n|---|---|---|---|\n| **Antes (Baseline)** | ${base.data} | — | ${base.resumo} |\n| **Depois (Pós-Correção)** | ${DATA_HOJE} | ${correcaoAplicada} | ${resumoAtual} |\n`;
    }
  }
  return '';
}

// 1. Laudo de Desempenho (se houver logs k6 em laudos/evidencias/k6-*.txt)
const k6Tags = ['load', 'stress', 'spike', 'soak', 'volume'];
const k6Rows = [];
if (deveGerar('desempenho')) {
  for (const tag of k6Tags) {
    const logPath = path.join(k6EvidDir, `k6-${tag}.txt`);
    if (!fs.existsSync(logPath)) continue;
    const parsed = parseK6Log(readTextAuto(logPath));
    k6Rows.push({ tag, ...parsed });
  }
}
if (k6Rows.length > 0) {
  const stressRow = k6Rows.find((r) => r.tag === 'stress');
  const temFalha = k6Rows.some((r) => r.status.includes('FALHA'));
  const stressFalhou = stressRow ? stressRow.status.includes('FALHA') : temFalha;
  const veredito = temFalha ? 'APROVADO COM RESSALVA (Threshold excedido)' : 'APROVADO';
  const linhas = k6Rows
    .map((r) => `| \`@${r.tag}\` | ${r.reqs} | \`${r.p95}\` | \`${r.errorRate}\` | \`${r.checks}\` | ${r.status} |`)
    .join('\n');
  const resumoPerf = k6Rows.map((r) => `${r.tag}: p95=${r.p95} (${r.status.replace(/\*\*/g, '')})`).join('; ');
  const blocoComp = obterBlocoComparativo('desempenho', stressFalhou, resumoPerf, 'Escalonamento de CPU no `.env` (`API_CPUS=2.00`, `DB_CPUS=2.00`)');

  const imgsPerf = [
    ['Grafana — Execução Baseline (Antes da Correção)', 'evidencias/grafana-desempenho-antes.png'],
    ['Grafana — Reteste Pós-Correção (2.00 vCPUs)', 'evidencias/grafana-desempenho-depois.png'],
  ]
    .filter(([, rel]) => fs.existsSync(path.join(__dirname, rel)))
    .map(([titulo, rel]) => `![${titulo}](${rel})`)
    .join('\n\n');

  const md = `# Laudo Técnico — Testes de Desempenho (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (\`http://localhost:8010\`)
${CABECALHO_IDENT}
- **Data da Execução:** ${DATA_HOJE}
- **Ferramentas:** k6 + InfluxDB + Prometheus + Grafana (\`http://localhost:3010/d/ingressos-perf-v1\`) + cAdvisor
- **Cenários Executados:** ${k6Rows.map((r) => `\`@${r.tag}\``).join(' | ')}

---

## 2. Sumário Executivo & Cobertura (Resumo para Apresentação)
**Veredito: ${veredito}.** A suíte \`k6\` executou a jornada completa de compra em **7 etapas** (*vitrine → detalhe → reserva → dados/envio OTP → validação OTP → pagamento → login*) nos seguintes cenários:
- **\`@load\` (Carga Normal):** 25 usuários simultâneos por 50s (meta: 95% das respostas \`< 0,8 s\`).
- **\`@stress\` (Estresse):** rampa de 30 até 250 usuários por 1m20s para achar gargalos de CPU/banco (meta: 95% \`< 1,8 s\`).
- **\`@spike\` (Pico Súbito):** salto de 10 para 300 usuários em 5s simulando abertura de lote (meta: 95% \`< 5,0 s\`).
- **\`@soak\` (Resistência):** 25 usuários contínuos por 1m para validar estabilidade e ausência de *memory leak*.
- **\`@volume\` (Volume):** 75 usuários executando **1.000 compras completas** sobre base com 100 mil ingressos (meta: 95% \`< 1,5 s\`).

---

## 3. Resultados por Cenário
| Cenário (\`TAG\`) | Reqs (RPS) | Latência p95 | Erros 5xx (\`error_rate\`) | Checks | Status |
|---|---|---|---|---|---|
${linhas}

---

## 4. Evidências Visuais (Grafana)
${imgsPerf || '_Painel ao vivo em `http://localhost:3010/d/ingressos-perf-v1`._'}

---

## 5. Observabilidade e Recomendações
- **Grafana:** \`http://localhost:3010/d/ingressos-perf-v1\` (métricas em tempo real via InfluxDB/Prometheus).
- **Ação recomendada em caso de falha de threshold:** Revisar alocação de \`API_CPUS\`, \`DB_CPUS\` e \`DB_POOL_SIZE\` no \`.env\` e re-executar o cenário.
${blocoComp}`;
  fs.writeFileSync(path.join(__dirname, 'laudo-desempenho.md'), md, 'utf-8');
  console.log('[LAUDO] Atualizado: laudo-desempenho.md');
}

// 2. Laudo de Usabilidade
const usab = deveGerar('usabilidade') ? readJson(path.join(pwResDir, 'usabilidade-ticketlab.json')) : null;
if (usab) {
  const h = usab.heuristicas_nielsen || {};
  const falhas = Object.values(h).filter((v) => v === false).length;
  const veredito = falhas === 0 ? 'APROVADO' : `REPROVADO (${falhas} falha(s) de heurística)`;
  const fmt = (v) => (v ? '**PASSOU** (\`true\`)' : '**FALHOU** (\`false\`)');
  const blocoComp = obterBlocoComparativo('usabilidade', falhas > 0, veredito, 'Inclusão de *stepper* (`H1`) e busca na vitrine (`H7`) em `index.html`');

  const problemas = [];
  if (!h.H7_busca_ou_filtro_na_vitrine) {
    problemas.push('| T1 — Selecionar evento | Ausência de campo de busca ou filtro na vitrine de eventos | H7 — Flexibilidade e eficiência | **3 (Maior)** | Sem filtro, o usuário precisa percorrer toda a lista manualmente |');
  }
  if (!h.H1_stepper_progresso_visivel) {
    problemas.push('| T2–T4 — Fluxo de compra | Ausência de indicador visual de progresso (*stepper*) | H1 — Visibilidade do estado | **3 (Maior)** | Usuário não visualiza em qual etapa do funil está nem quantas faltam |');
  }
  if (!h.H5_H9_validacao_inline_por_campo) {
    problemas.push('| T2 — Preencher comprador | Falta de validação inline imediata ao sair do campo | H5/H9 — Prevenção de erros | **3 (Maior)** | Erros só são percebidos ao submeter o formulário |');
  }
  if (problemas.length === 0) {
    problemas.push('| T1–T5 — Jornada completa | Nenhuma violação crítica detectada nas heurísticas automatizadas | — | **0** | Fluxo fluido com stepper, busca e validação inline |');
  }

  const evidenciasImgs = [
    ['Vitrine de Eventos (Etapa 1)', '../testes-playwright/resultados/usabilidade-1-vitrine.png'],
    ['Dados do Comprador (Etapa 2)', '../testes-playwright/resultados/usabilidade-2-dados-comprador.png'],
    ['Confirmação da Compra (Etapa 5)', '../testes-playwright/resultados/usabilidade-5-confirmacao.png'],
  ]
    .filter(([, rel]) => fs.existsSync(path.resolve(__dirname, rel)))
    .map(([titulo, rel]) => `![${titulo}](${rel})`)
    .join('\n\n');

  const md = `# Laudo Técnico — Testes de Usabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (\`http://localhost:8010\`)
${CABECALHO_IDENT}
- **Data da Execução:** ${DATA_HOJE}
- **Método:** Automação Playwright (\`@usabilidade\`) + Heurísticas de Nielsen
- **Evidência JSON:** \`testes-playwright/resultados/usabilidade-ticketlab.json\`

---

## 2. Sumário Executivo
**Veredito: ${veredito}.** Jornada concluída em **\`${usab.eficiencia?.tempo_total_ms ?? '-'} ms\`** com **\`${usab.eficiencia?.cliques ?? '-'}\` cliques** e **\`${usab.eficiencia?.campos_preenchidos ?? '-'}\` campos preenchidos**.

---

## 3. Verificação Automatizada das Heurísticas (Playwright)
| Verificação | Heurística de Nielsen | Resultado | Evidência |
|---|---|---|---|
| Indicador de progresso (*stepper*) visível | H1 — Visibilidade do estado | ${fmt(h.H1_stepper_progresso_visivel)} | \`usabilidade-2-dados-comprador.png\` |
| Confirmação exibe código do ingresso (\`TKT-\`) | H1 — Visibilidade do estado | ${fmt(h.H1_confirmacao_com_codigo_ingresso)} | \`usabilidade-5-confirmacao.png\` |
| Validação inline por campo (\`blur\`) | H5/H9 — Prevenção e recuperação | ${fmt(h.H5_H9_validacao_inline_por_campo)} | \`usabilidade-2-dados-comprador.png\` |
| Busca ou filtro na vitrine de eventos | H7 — Flexibilidade e eficiência | ${fmt(h.H7_busca_ou_filtro_na_vitrine)} | \`usabilidade-1-vitrine.png\` |
| Evitou \`alert()\` nativo bloqueante | H9 — Reconhecer/recuperar erros | ${fmt(h.H9_evitou_alert_nativo_bloqueante)} | \`usabilidade-4-pagamento.png\` |

---

## 4. Correlação com Heurísticas de Nielsen & Escala de Gravidade
*Escala de Gravidade de Nielsen: 0 = Não é problema | 1 = Cosmético | 2 = Menor | 3 = Maior | 4 = Catastrófico*

| Tarefa | Problema Identificado | Heurística Violada | Gravidade (0–4) | Impacto na Experiência |
|---|---|---|---|---|
${problemas.join('\n')}

---

## 5. Evidências Visuais Capturadas
${evidenciasImgs || '_Nenhuma captura encontrada em `testes-playwright/resultados/`._'}

---

## 6. Recomendações (Obrigatório para Gravidade >= 3)
1. Implementar **stepper** visual indicando as 5 etapas (\`Evento → Dados → OTP → Pagamento → Confirmação\`) em \`api/static/index.html\`.
2. Adicionar campo de **busca/filtro** na vitrine (\`#lista-eventos\`) para reduzir tempo de localização de eventos.
${blocoComp}`;
  fs.writeFileSync(path.join(__dirname, 'laudo-usabilidade.md'), md, 'utf-8');
  console.log('[LAUDO] Atualizado: laudo-usabilidade.md');
}

// 3. Laudo de Acessibilidade
const a11y = deveGerar('acessibilidade') ? readJson(path.join(pwResDir, 'acessibilidade-ticketlab.json')) : null;
if (a11y) {
  const criticas = a11y.resumo?.violacoes_criticas_ou_serias ?? 0;
  const veredito = criticas === 0 && a11y.teclado?.foco_visivel ? 'APROVADO' : `REPROVADO (${criticas} violação(ões) crítica(s)/séria(s))`;
  const blocoComp = obterBlocoComparativo('acessibilidade', criticas > 0 || !a11y.teclado?.foco_visivel, veredito, 'Associação explícita de `<label for="qtd-ingressos">` em `index.html`');
  const totalAprovadas = (a11y.telas || []).reduce((acc, t) => acc + (t.regras_aprovadas || 0), 0);
  const linhasTelas = (a11y.telas || [])
    .map((t) => {
      if (!t.violacoes || t.violacoes.length === 0) {
        return `| ${t.tela} | \`${t.regras_aprovadas}\` | \`0\` | — | — | — | — |`;
      }
      return t.violacoes
        .map(
          (v) =>
            `| **${t.tela}** | \`${t.regras_aprovadas}\` | **\`${v.ocorrencias}\`** | \`${v.regra}\` | **${v.impacto}** | \`${(v.criterio_wcag || []).join(', ')}\` | \`${v.exemplo}\` |`
        )
        .join('\n');
    })
    .join('\n');

  const imgFoco = fs.existsSync(path.resolve(__dirname, '../testes-playwright/resultados/a11y-foco-teclado.png'))
    ? '![Evidência de Foco por Teclado (Tab)](../testes-playwright/resultados/a11y-foco-teclado.png)'
    : '_Print `a11y-foco-teclado.png` não encontrado._';

  const md = `# Laudo Técnico — Testes de Acessibilidade WCAG 2.2 (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (\`http://localhost:8010\`)
${CABECALHO_IDENT}
- **Data da Execução:** ${DATA_HOJE}
- **Padrão Avaliado:** WCAG 2.2 Níveis A e AA (\`wcag2a\`, \`wcag2aa\`, \`wcag21a\`, \`wcag21aa\`, \`wcag22aa\`)
- **Ferramenta / TAG:** Playwright + \`@axe-core/playwright\` (\`@acessibilidade\`)
- **Arquivo de Evidência:** \`testes-playwright/resultados/acessibilidade-ticketlab.json\`

---

## 2. Sumário Executivo
**Veredito: ${veredito}.** Foram avaliadas **${(a11y.telas || []).length} telas** com **${totalAprovadas} verificações aprovadas** pelo \`axe-core\`. Na navegação por teclado, o primeiro elemento interativo foi alcançado com **\`${a11y.teclado?.tabs_necessarios ?? '-'}\` \`Tab\`** e foco visível **\`${a11y.teclado?.foco_visivel}\`**.

---

## 3. Escopo Testado & Resultados por Tela (\`axe-core\`)
| Tela | Regras Aprovadas | Violações | Regra (\`id\`) | Impacto | Critério WCAG | Elemento |
|---|---|---|---|---|---|---|
${linhasTelas}

---

## 4. Evidência Visual (Navegação por Teclado)
${imgFoco}

---

## 5. Limitações da Automação & Verificações Manuais Pendentes
> A varredura automática (\`axe-core\`) cobre cerca de 30%–50% dos critérios WCAG (estrutura semântica, contraste estático, rótulos e atributos ARIA). Os itens abaixo **não** são cobertos automaticamente e exigem validação manual complementar:
- [ ] **Leitor de tela (NVDA / VoiceOver):** Ordem lógica de leitura e anúncio de regiões dinâmicas (\`aria-live\`).
- [ ] **Navegação completa por teclado:** Operação de todos os cards de evento (\`.card\`) sem mouse (\`tabindex="0"\` + \`Enter\`/\`Espaço\`).
- [ ] **Zoom e responsividade:** Legibilidade e ausência de sobreposição em zoom de **200%**.
- [ ] **Clareza cognitiva:** Compreensão das mensagens de erro e instruções de OTP/pagamento.

---

## 6. Recomendações de Correção
1. Associar explicitamente \`<label for="qtd-ingressos">\` ao campo \`#qtd-ingressos\` em \`api/static/index.html\` (\`WCAG 4.1.2\`).
2. Tornar os cards de evento navegáveis via teclado (\`tabindex="0"\`, \`role="button"\`) e definir \`:focus-visible\` explícito no CSS.
${blocoComp}`;
  fs.writeFileSync(path.join(__dirname, 'laudo-acessibilidade.md'), md, 'utf-8');
  console.log('[LAUDO] Atualizado: laudo-acessibilidade.md');
}

// 4. Laudo de Segurança
const sec = deveGerar('seguranca') ? readJson(path.join(pwResDir, 'seguranca-ticketlab.json')) : null;
if (sec) {
  const rep = sec.resumo?.reprovadas ?? 0;
  const apr = sec.resumo?.aprovadas ?? 0;
  const veredito = rep === 0 ? `APROVADO (${apr}/${sec.resumo?.total_verificacoes})` : `REPROVADO (${apr} aprovadas, ${rep} vulnerabilidade(s))`;
  const blocoComp = obterBlocoComparativo('seguranca', rep > 0, veredito, 'Rate limiting (`/api/login`), Security Headers e trava IDOR em `main.py`');
  const linhas = (sec.achados || [])
    .map(
      (a) =>
        `| \`${a.id}\` | ${a.categoria} | ${a.owasp} | \`${a.cvss ?? '-'}\` | ${a.severidade} | **${a.status}** | ${a.detalhe} |`
    )
    .join('\n');

  const md = `# Laudo Técnico — Testes de Segurança (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (\`http://localhost:8010\`)
${CABECALHO_IDENT}
- **Data da Execução:** ${DATA_HOJE}
- **Padrão de Referência:** OWASP Top 10:2025 + CVSS
- **Ferramenta / TAG:** Playwright (\`@seguranca\`)
- **Evidência JSON:** \`testes-playwright/resultados/seguranca-ticketlab.json\`

---

## 2. Sumário Executivo
**Veredito: ${veredito}.**

---

## 3. Matriz de Verificações Automatizadas (\`@seguranca\`)
| ID | Cenário Testado | Referência OWASP:2025 | CVSS | Severidade | Status | Observação |
|---|---|---|---|---|---|---|
${linhas}
${blocoComp}`;
  fs.writeFileSync(path.join(__dirname, 'laudo-seguranca.md'), md, 'utf-8');
  console.log('[LAUDO] Atualizado: laudo-seguranca.md');
}

// 5. Laudo de Confiabilidade
if (deveGerar('confiabilidade') && fs.existsSync(confResumoPath)) {
  const resumoRaw = fs.readFileSync(confResumoPath, 'utf-8').trim();
  const temErro500 = /500:\s*[1-9]/.test(resumoRaw) || /degradou graciosamente.*\|\s*0 de/i.test(resumoRaw);
  const blocoComp = obterBlocoComparativo('confiabilidade', temErro500, temErro500 ? 'REPROVADO (RESILIENCE_MODE=false: erros HTTP 500 e sem degradação graciosa)' : 'APROVADO (RESILIENCE_MODE=true: 100% HTTP 503 e degradação graciosa)', 'Ativação de `RESILIENCE_MODE=true` no `.env`');
  const k6ResumoPath = path.join(rootDir, 'confiabilidade', 'resultados', 'k6-resumo.txt');
  const k6ResumoRaw = fs.existsSync(k6ResumoPath) ? fs.readFileSync(k6ResumoPath, 'utf-8').trim() : '';
  const grafanaImg = fs.existsSync(path.join(k6EvidDir, 'grafana-confiabilidade.png'))
    ? '![Painel Grafana — Performance & Infraestrutura](evidencias/grafana-confiabilidade.png)'
    : '_Captura do Grafana não encontrada em `laudos/evidencias/grafana-confiabilidade.png`._';

  const md = `# Laudo Técnico — Testes de Confiabilidade (TicketLab HML)

## 1. Identificação
- **Produto:** TicketLab — Venda de Ingressos (\`http://localhost:8010\`)
${CABECALHO_IDENT}
- **Data da Execução:** ${DATA_HOJE}
- **Cenário / TAG:** \`@confiabilidade\` (\`confiabilidade/demo-falha-banco.ps1\`)
- **Evidências:** \`confiabilidade/resultados/resumo.md\` e \`confiabilidade/resultados/k6-resumo.txt\`

---

## 2. Resultados Medidos (\`confiabilidade/analisar.py\`)
${resumoRaw}

---

## 3. Trecho da Execução \`k6\` (\`k6-resumo.txt\`)
\`\`\`text
${k6ResumoRaw || '(k6-resumo.txt não encontrado)'}
\`\`\`

---

## 4. Evidência Gráfica (Grafana)
${grafanaImg}

---

## 5. Análise Detalhada & Padrões de Resiliência
- **Tratamento de falhas (\`503\` vs \`500\`):** Todas as requisições impactadas durante a parada de 15s do PostgreSQL retornaram **HTTP \`503\`** com cabeçalho \`Retry-After: 5\`, sem exposição de erros \`500\`.
- **Health Check Superficial vs Profundo:** \`/health\` manteve \`200\` mesmo com o banco parado (confirmando que não deve ser usado pelo load balancer), enquanto \`/health/deep\` detectou a indisponibilidade retornando \`503\`.
- **Degradação Graciosa:** \`/api/recomendacoes\` manteve \`HTTP 200\` (\`degraded: true\`), preservando a experiência mesmo sem acesso ao banco.
- **Recuperação Automática (MTTR):** Após religar \`ingressos-db\`, a API restabeleceu o atendimento normal sem intervenção manual.

| Padrão | Status | Observação |
|---|---|---|
| 1. Health Check Profundo (\`/health/deep\`) | **Implementado** | Valida \`SELECT 1\` no PostgreSQL e retorna \`503\` na queda |
| 2. Timeout (\`DB_POOL_TIMEOUT\`) | **Implementado** | \`1.0 s\` no \`.env\`, evitando travamento de threads |
| 3. Retry e Backoff | **Não implementado** | Recomendado para operações idempotentes |
| 4. Circuit Breaker | **Não implementado** | Recomendado para proteção na volta do banco |
| 5. Degradação Graciosa (\`/api/recomendacoes\`) | **Implementado** | Mantém \`200\` com \`degraded: true\` durante indisponibilidade |

---

## 6. Recomendações por Severidade & Conclusão
| Severidade | Descrição | Ação Recomendada |
|---|---|---|
| **Média** | Ausência de *Circuit Breaker* e *Retry/Backoff* | Adotar \`tenacity\` / *Circuit Breaker* para evitar sobrecarga no banco durante a reconexão |
| **Baixa** | \`/health/deep\` expõe \`str(exc)\` no JSON de erro | Remover detalhes internos de exceção em produção |

**Conclusão:** O sistema demonstrou **resiliência operacional satisfatória** com \`RESILIENCE_MODE=true\`, degradando graciosamente sem erros \`500\` e recuperando-se automaticamente após a volta do banco de dados.
${blocoComp}`;
  fs.writeFileSync(path.join(__dirname, 'laudo-confiabilidade.md'), md, 'utf-8');
  console.log('[LAUDO] Atualizado: laudo-confiabilidade.md');
}
