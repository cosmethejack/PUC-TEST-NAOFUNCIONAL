// Teste de Segurança (OWASP Top 10) para o TicketLab.
// Gera: ../resultados/seguranca-ticketlab.json com achados por categoria.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const PASTA = path.join(process.cwd(), 'resultados');
const ARQ_RELATORIO = path.join(PASTA, 'seguranca-ticketlab.json');

function registrarAchado(achado) {
  fs.mkdirSync(PASTA, { recursive: true });
  let lista = [];
  if (fs.existsSync(ARQ_RELATORIO)) {
    try {
      const atual = JSON.parse(fs.readFileSync(ARQ_RELATORIO, 'utf-8'));
      if (Array.isArray(atual.achados)) lista = atual.achados;
    } catch {
      lista = [];
    }
  }
  const idx = lista.findIndex((a) => a.id === achado.id);
  if (idx >= 0) lista[idx] = achado;
  else lista.push(achado);
  lista.sort((a, b) => a.id.localeCompare(b.id));

  const reprovados = lista.filter((a) => a.status === 'FALHOU');
  const relatorio = {
    produto: 'TicketLab HML',
    padrao: 'OWASP Top 10:2025 (API + Frontend)',
    executado_em: new Date().toISOString(),
    resumo: {
      total_verificacoes: lista.length,
      aprovadas: lista.filter((a) => a.status === 'PASSOU').length,
      reprovadas: reprovados.length,
      criticas_ou_altas: reprovados.filter((a) => ['CRITICA', 'ALTA'].includes(a.severidade)).length,
    },
    achados: lista,
  };
  fs.writeFileSync(ARQ_RELATORIO, JSON.stringify(relatorio, null, 2), 'utf-8');
}

test.describe('TicketLab — Segurança (OWASP Top 10)', { tag: ['@seguranca', '@regressao'] }, () => {

  test('proteção contra SQL Injection em login e consultas @seguranca', async ({ request }) => {
    const payloads = ["' OR '1'='1", "admin'--", "' UNION SELECT 1,2,3--"];
    const respostas = [];

    for (const payload of payloads) {
      const resp = await request.post('/api/login', {
        data: { email: payload, senha: payload },
      });
      respostas.push({ payload, status: resp.status() });
    }

    const bypassOuErro500 = respostas.some((r) => r.status === 200 || r.status >= 500);

    registrarAchado({
      id: 'SEC-01',
      categoria: 'SQL Injection (Login)',
      owasp: 'A05:2025 - Injection',
      cvss: 9.1,
      severidade: 'CRITICA',
      status: bypassOuErro500 ? 'FALHOU' : 'PASSOU',
      detalhe: bypassOuErro500
        ? 'Payload de SQLi resultou em status 200 ou erro 500.'
        : 'Todas as tentativas de SQLi foram rejeitadas com 401 sem erro 500.',
      evidencia: respostas,
    });

    expect(bypassOuErro500, 'API não deve permitir bypass de login nem retornar 500 para SQLi').toBe(false);
  });

  test('sanitização contra XSS no fluxo de compra e login pós-compra @seguranca', async ({ page }) => {
    const emailTeste = `sec_xss_${Date.now()}@teste.com.br`;
    const payloadXss = '<img src=x onerror="window.__xssTriggered=true">';

    page.on('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.goto('/');
    await page.waitForSelector('#lista-eventos .card');
    await page.locator('#lista-eventos .card').first().click();

    await page.fill('#qtd-ingressos', '1');
    await page.click('#step-detalhe button:has-text("Comprar Ingressos")');
    await expect(page.locator('#step-comprador')).toBeVisible();

    await page.fill('#comp-nome', payloadXss);
    await page.fill('#comp-cpf', '52998224725');
    await page.fill('#comp-email', emailTeste);
    await page.fill('#comp-tel', '(11) 99999-8888');
    await page.fill('#comp-end', 'Rua Segura, 100');
    await page.click('#step-comprador button');
    await expect(page.locator('#step-otp')).toBeVisible();

    await page.click('#step-otp button');
    await expect(page.locator('#step-pagamento')).toBeVisible();

    await page.selectOption('#pag-metodo', 'PIX');
    await page.click('#step-pagamento button');

    // Tolera recusa simulada de 2% no gateway mock
    await page.waitForTimeout(400);
    if (!(await page.locator('#step-sucesso').isVisible())) {
      await page.click('#step-pagamento button');
    }
    await expect(page.locator('#step-sucesso')).toBeVisible({ timeout: 10000 });

    await page.click('#step-sucesso button');
    await expect(page.locator('#step-login')).toBeVisible();
    await page.click('#step-login button');
    await expect(page.locator('#meus-ingressos-lista')).toBeVisible();

    const xssExecutado = await page.evaluate(() => Boolean(window.__xssTriggered));

    registrarAchado({
      id: 'SEC-02',
      categoria: 'Cross-Site Scripting (XSS)',
      owasp: 'A05:2025 - Injection',
      cvss: 7.5,
      severidade: 'ALTA',
      status: xssExecutado ? 'FALHOU' : 'PASSOU',
      detalhe: xssExecutado
        ? 'Payload XSS foi executado no navegador ao renderizar dados do comprador.'
        : 'Payload XSS foi neutralizado na renderização do DOM.',
      evidencia: { payload: payloadXss, xss_executado: xssExecutado },
    });

    expect(xssExecutado, 'Frontend não deve executar scripts injetados no nome do comprador').toBe(false);
  });

  test('bloqueio de bypass de OTP na etapa de pagamento @seguranca', async ({ request }) => {
    const eventosResp = await request.get('/api/eventos');
    const eventos = await eventosResp.json();
    const eventoId = eventos[0].id;

    // Cria reserva (status inicial: PENDENTE_COMPRADOR) e tenta pagar direto sem comprador/OTP
    const reservaResp = await request.post('/api/reservas', {
      data: { evento_id: eventoId, quantidade: 1 },
    });
    expect(reservaResp.status()).toBe(201);
    const reserva = await reservaResp.json();

    const pagarResp = await request.post(`/api/reservas/${reserva.reserva_id}/pagar`, {
      data: { metodo_pagamento: 'PIX' },
    });

    const bypassPermitido = pagarResp.status() < 400 || pagarResp.status() === 402;

    registrarAchado({
      id: 'SEC-03',
      categoria: 'Bypass de Fluxo (Pagamento sem OTP)',
      owasp: 'A01:2025 / A06:2025 - Broken Access Control & Insecure Design',
      cvss: 8.6,
      severidade: 'CRITICA',
      status: bypassPermitido ? 'FALHOU' : 'PASSOU',
      detalhe: bypassPermitido
        ? `API aceitou processar pagamento sem validação de OTP (status ${pagarResp.status()}).`
        : `API bloqueou pagamento fora de estado válido (status ${pagarResp.status()}).`,
      evidencia: { reserva_id: reserva.reserva_id, status_pagamento_direto: pagarResp.status() },
    });

    expect(bypassPermitido, 'API deve exigir status AGUARDANDO_PAGAMENTO (OTP validado) antes de pagar').toBe(false);
  });

  test('rate limiting contra força bruta em login e validação de OTP @seguranca', async ({ request }) => {
    const statusLogin = [];
    for (let i = 0; i < 12; i++) {
      const resp = await request.post('/api/login', {
        data: { email: 'bruteforce@teste.com.br', senha: `00000${i}` },
      });
      statusLogin.push(resp.status());
    }

    const bloqueou = statusLogin.includes(429) || statusLogin.includes(423);

    registrarAchado({
      id: 'SEC-04',
      categoria: 'Rate Limiting / Força Bruta (Login)',
      owasp: 'A07:2025 - Authentication Failures',
      cvss: 7.5,
      severidade: 'ALTA',
      status: bloqueou ? 'PASSOU' : 'FALHOU',
      detalhe: bloqueou
        ? 'API aplicou bloqueio (429/423) após múltiplas tentativas inválidas.'
        : 'API permitiu 12 tentativas consecutivas de login inválido sem rate limiting.',
      evidencia: { tentativas: statusLogin.length, status_retornados: statusLogin },
    });

    expect(bloqueou, 'Endpoint /api/login deve aplicar rate limiting (HTTP 429) após tentativas inválidas').toBe(true);
  });

  test('cabeçalhos de segurança HTTP e exposição de dados sensíveis @seguranca', async ({ request }) => {
    const homeResp = await request.get('/');
    const headers = homeResp.headers();

    const cabecalhosEsperados = {
      'x-content-type-options': headers['x-content-type-options'] || null,
      'x-frame-options': headers['x-frame-options'] || null,
      'content-security-policy': headers['content-security-policy'] || null,
    };

    const faltantes = Object.entries(cabecalhosEsperados)
      .filter(([, valor]) => !valor)
      .map(([nome]) => nome);

    registrarAchado({
      id: 'SEC-05',
      categoria: 'Cabeçalhos de Segurança HTTP',
      owasp: 'A02:2025 - Security Misconfiguration',
      cvss: 5.3,
      severidade: 'MEDIA',
      status: faltantes.length === 0 ? 'PASSOU' : 'FALHOU',
      detalhe:
        faltantes.length === 0
          ? 'Cabeçalhos básicos de segurança presentes.'
          : `Cabeçalhos ausentes na resposta HTTP: ${faltantes.join(', ')}.`,
      evidencia: cabecalhosEsperados,
    });

    expect(faltantes, 'Respostas HTTP devem incluir cabeçalhos de proteção contra MIME sniffing e clickjacking').toEqual([]);
  });

  test('proteção contra IDOR em reservas sequenciais de outro usuário @seguranca', async ({ request }) => {
    const eventosResp = await request.get('/api/eventos');
    const eventos = await eventosResp.json();
    const eventoId = eventos[0].id;

    // Usuário A cria uma reserva e cadastra seus dados
    const reservaAResp = await request.post('/api/reservas', {
      data: { evento_id: eventoId, quantidade: 1 },
    });
    expect(reservaAResp.status()).toBe(201);
    const reservaA = await reservaAResp.json();

    await request.post(`/api/reservas/${reservaA.reserva_id}/comprador`, {
      data: {
        nome: 'Vitima A',
        cpf: '52998224725',
        email: `vitima_${Date.now()}@teste.com.br`,
        telefone: '(11) 98888-7777',
        endereco: 'Rua A, 10',
      },
    });

    // Atacante B tenta sobrescrever os dados da reserva sequencial de A sem token/propriedade
    const idorResp = await request.post(`/api/reservas/${reservaA.reserva_id}/comprador`, {
      data: {
        nome: 'Atacante B',
        cpf: '11144477735',
        email: `atacante_${Date.now()}@teste.com.br`,
        telefone: '(11) 90000-0000',
        endereco: 'Rua B, 99',
      },
    });

    const idorPermitido = idorResp.status() === 200;

    registrarAchado({
      id: 'SEC-06',
      categoria: 'IDOR (Acesso/Alteração de Reserva Alheia por ID Sequencial)',
      owasp: 'A01:2025 - Broken Access Control',
      cvss: 7.5,
      severidade: 'ALTA',
      status: idorPermitido ? 'FALHOU' : 'PASSOU',
      detalhe: idorPermitido
        ? `Qualquer cliente conseguiu sobrescrever a reserva #${reservaA.reserva_id} sem autenticação/posse.`
        : `API bloqueou alteração da reserva #${reservaA.reserva_id} por terceiro (status ${idorResp.status()}).`,
      evidencia: { reserva_id: reservaA.reserva_id, status_idor: idorResp.status() },
    });

    expect(idorPermitido, 'API não deve permitir que terceiros alterem reserva alheia via ID sequencial (IDOR)').toBe(false);
  });
});
