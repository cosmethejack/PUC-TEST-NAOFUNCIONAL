import { test, expect } from '@playwright/test';

test.describe('TicketLab — Fluxo E2E de Compra', { tag: ['@fluxo', '@regressao'] }, () => {
  test('carrega vitrine de eventos e conclui compra com login pós-compra @fluxo', async ({ page }) => {
    const emailTeste = `e2e_${Date.now()}@teste.com.br`;
    let alertaMensagem = null;

    page.on('dialog', async (dialog) => {
      alertaMensagem = dialog.message();
      await dialog.accept();
    });

    // 1. Vitrine
    await page.goto('/');
    await expect(page).toHaveTitle(/TicketLab/);
    await page.waitForSelector('#lista-eventos .card');
    const totalEventos = await page.locator('#lista-eventos .card').count();
    expect(totalEventos).toBeGreaterThan(0);

    // 2. Seleciona primeiro evento
    await page.locator('#lista-eventos .card').first().click();
    await expect(page.locator('#step-detalhe')).toBeVisible();

    // 3. Reserva
    await page.fill('#qtd-ingressos', '1');
    await page.click('#step-detalhe button:has-text("Comprar Ingressos")');
    await expect(page.locator('#step-comprador')).toBeVisible();

    // 4. Dados do comprador
    await page.fill('#comp-nome', 'Maria Silva Teste');
    await page.fill('#comp-cpf', '52998224725');
    await page.fill('#comp-email', emailTeste);
    await page.fill('#comp-tel', '(11) 99999-8888');
    await page.fill('#comp-end', 'Rua das Flores, 123 - Centro');
    await page.click('#step-comprador button');
    await expect(page.locator('#step-otp')).toBeVisible();

    // 5. Validação OTP
    const otpValor = await page.inputValue('#input-otp');
    expect(otpValor).toMatch(/^\d{6}$/);
    await page.click('#step-otp button');
    await expect(page.locator('#step-pagamento')).toBeVisible();

    // 6. Pagamento (tolera eventual recusa simulada de 2% tentando mais uma vez)
    await page.selectOption('#pag-metodo', 'PIX');
    await page.click('#step-pagamento button');
    await page.waitForTimeout(400);
    if (alertaMensagem && alertaMensagem.includes('Falha no pagamento')) {
      alertaMensagem = null;
      await page.click('#step-pagamento button');
    }

    await expect(page.locator('#step-sucesso')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#resumo-sucesso')).toContainText('TKT-');

    // 7. Login pós-compra
    await page.click('#step-sucesso button');
    await expect(page.locator('#step-login')).toBeVisible();
    await page.click('#step-login button');
    await expect(page.locator('#meus-ingressos-lista')).toContainText('Maria Silva Teste');
  });
});
