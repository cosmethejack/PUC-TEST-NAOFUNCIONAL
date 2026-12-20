// Medição automática de usabilidade e heurísticas de Nielsen no TicketLab.
// Gera: ../resultados/usabilidade-ticketlab.json e prints por etapa para o laudo.
import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const PASTA = path.join(process.cwd(), 'resultados');

test.describe('TicketLab — Usabilidade & Heurísticas de Nielsen', { tag: ['@usabilidade', '@regressao'] }, () => {
  test('mede esforço (cliques, campos, tempo) e avalia heurísticas @usabilidade', async ({ page }) => {
    fs.mkdirSync(PASTA, { recursive: true });
    const print = (etapa) => page.screenshot({ path: path.join(PASTA, `usabilidade-${etapa}.png`) });

    let cliques = 0;
    let camposPreenchidos = 0;
    let usouAlertNativo = false;

    page.on('dialog', async (dialog) => {
      usouAlertNativo = true;
      await dialog.accept();
    });

    const clicar = async (locator) => {
      cliques++;
      await locator.click();
    };
    const preencher = async (locator, valor) => {
      camposPreenchidos++;
      await locator.fill(valor);
    };

    const inicio = Date.now();
    await page.goto('/');
    await page.waitForSelector('#lista-eventos .card');
    await print('1-vitrine');

    // Selecionar evento
    await clicar(page.locator('#lista-eventos .card').first());
    await expect(page.locator('#step-detalhe')).toBeVisible();

    // Verifica existência de busca/filtro na vitrine (Nielsen 6 & 7: flexibilidade e eficiência)
    const temBuscaOuFiltro = (await page.locator('input[type="search"], input[placeholder*="Buscar"], select.filtro').count()) > 0;

    // Verifica indicador de progresso / stepper (Nielsen 1: visibilidade do estado do sistema)
    const temStepper = (await page.locator('.stepper, [role="progressbar"], .progress-steps').count()) > 0;

    // Avança para reserva
    await clicar(page.locator('#step-detalhe button:has-text("Comprar Ingressos")'));
    await expect(page.locator('#step-comprador')).toBeVisible();
    await print('2-dados-comprador');

    // Testa validação inline ao sair do campo vazio (Nielsen 5 e 9: prevenção e recuperação de erros)
    await page.locator('#comp-nome').click();
    await page.keyboard.press('Tab');
    const temValidacaoInline = (await page.locator('.field-error, .error-message, [aria-invalid="true"]').count()) > 0;

    // Preenche formulário
    await preencher(page.locator('#comp-nome'), 'Aluno Usabilidade');
    await preencher(page.locator('#comp-cpf'), '52998224725');
    await preencher(page.locator('#comp-email'), `usab_${Date.now()}@teste.com.br`);
    await preencher(page.locator('#comp-tel'), '(11) 98888-7777');
    await preencher(page.locator('#comp-end'), 'Rua das Flores, 42');
    await clicar(page.locator('#step-comprador button'));

    await expect(page.locator('#step-otp')).toBeVisible();
    await print('3-otp');
    await clicar(page.locator('#step-otp button'));

    await expect(page.locator('#step-pagamento')).toBeVisible();
    await print('4-pagamento');
    await clicar(page.locator('#step-pagamento button'));

    await expect(page.locator('#step-sucesso')).toBeVisible({ timeout: 10000 });
    const tempoMs = Date.now() - inicio;
    await print('5-confirmacao');

    // Verifica clareza da confirmação (Nielsen 1)
    const textoSucesso = await page.locator('#resumo-sucesso').innerText();
    const confirmacaoComCodigo = /TKT-[A-Z0-9]+/.test(textoSucesso);

    const resultado = {
      produto: 'TicketLab HML',
      url: page.url(),
      eficiencia: {
        cliques,
        campos_preenchidos: camposPreenchidos,
        tempo_total_ms: tempoMs,
      },
      heuristicas_nielsen: {
        H1_stepper_progresso_visivel: temStepper,
        H1_confirmacao_com_codigo_ingresso: confirmacaoComCodigo,
        H5_H9_validacao_inline_por_campo: temValidacaoInline,
        H7_busca_ou_filtro_na_vitrine: temBuscaOuFiltro,
        H9_evitou_alert_nativo_bloqueante: !usouAlertNativo,
      },
    };

    fs.writeFileSync(
      path.join(PASTA, 'usabilidade-ticketlab.json'),
      JSON.stringify(resultado, null, 2),
      'utf-8'
    );

    // Asserções de Usabilidade (Heurísticas de Nielsen):
    // Na 1ª execução (baseline), devem falhar nos pontos ausentes; após correção no index.html, devem passar.
    expect(confirmacaoComCodigo, 'H1: Confirmação deve exibir código do ingresso (TKT-)').toBe(true);
    expect(temStepper, 'H1: Stepper de progresso deve estar visível').toBe(true);
    expect(temValidacaoInline, 'H5/H9: Validação inline por campo deve aparecer ao sair do campo').toBe(true);
    expect(temBuscaOuFiltro, 'H7: Vitrine deve possuir busca ou filtro de eventos').toBe(true);
  });
});
