// Teste de Acessibilidade (WCAG 2.2, níveis A e AA) para o TicketLab.
// Gera: ../resultados/acessibilidade-ticketlab.json e print de foco por teclado.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';
import path from 'path';

const PASTA = path.join(process.cwd(), 'resultados');
const NIVEIS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function varrerTela(page, nomeTela) {
  const r = await new AxeBuilder({ page }).withTags(NIVEIS).analyze();
  return {
    tela: nomeTela,
    regras_aprovadas: r.passes.length,
    violacoes: r.violations.map((v) => ({
      regra: v.id,
      impacto: v.impact,
      descricao: v.help,
      criterio_wcag: v.tags.filter((t) => /^wcag\d{3,4}$/.test(t)),
      ocorrencias: v.nodes.length,
      exemplo: v.nodes[0]?.target?.join(' '),
      referencia: v.helpUrl,
    })),
  };
}

test.describe('TicketLab — Acessibilidade WCAG 2.2', { tag: ['@acessibilidade', '@regressao'] }, () => {
  test('varredura axe-core WCAG 2.2 A/AA e navegação por teclado @acessibilidade', async ({ page }) => {
    fs.mkdirSync(PASTA, { recursive: true });
    const telas = [];

    // 1. Vitrine
    await page.goto('/');
    await page.waitForSelector('#lista-eventos .card');
    telas.push(await varrerTela(page, 'Vitrine de Eventos'));

    // 2. Navegação por teclado até um elemento interativo
    let tabs = 0;
    let chegouEmBotao = false;
    let focoVisivel = false;
    for (; tabs < 25; ) {
      await page.keyboard.press('Tab');
      tabs++;
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { tag: 'BODY', temFoco: false };
        const s = getComputedStyle(el);
        return {
          tag: el.tagName,
          temFoco: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none',
        };
      });
      if (info.tag === 'BUTTON' || info.tag === 'A' || info.tag === 'INPUT') {
        chegouEmBotao = true;
        focoVisivel = info.temFoco;
        break;
      }
    }
    await page.screenshot({ path: path.join(PASTA, 'a11y-foco-teclado.png') });

    // 3. Detalhe do Evento + Dados do Comprador
    await page.locator('#lista-eventos .card').first().click();
    await expect(page.locator('#step-detalhe')).toBeVisible();
    telas.push(await varrerTela(page, 'Detalhe do Evento'));

    await page.click('#step-detalhe button:has-text("Comprar Ingressos")');
    await expect(page.locator('#step-comprador')).toBeVisible();
    telas.push(await varrerTela(page, 'Dados do Comprador'));

    const totalViolacoes = telas.reduce((acc, t) => acc + t.violacoes.length, 0);
    const criticasOuSerias = telas
      .flatMap((t) => t.violacoes)
      .filter((v) => v.impacto === 'critical' || v.impacto === 'serious');

    const relatorio = {
      produto: 'TicketLab HML',
      padrao: 'WCAG 2.2 A/AA',
      teclado: {
        chegou_em_elemento_interativo: chegouEmBotao,
        tabs_necessarios: chegouEmBotao ? tabs : null,
        foco_visivel: focoVisivel,
      },
      resumo: {
        total_regras_violadas: totalViolacoes,
        violacoes_criticas_ou_serias: criticasOuSerias.length,
      },
      telas,
    };

    fs.writeFileSync(
      path.join(PASTA, 'acessibilidade-ticketlab.json'),
      JSON.stringify(relatorio, null, 2),
      'utf-8'
    );

    // Asserções de Acessibilidade (WCAG 2.2 A/AA):
    // Na 1ª execução (baseline), devem falhar se houver violações críticas/sérias ou falta de foco visível;
    // após correção no index.html, devem passar.
    expect(chegouEmBotao, 'WCAG 2.1.1: Deve ser possível navegar por teclado até elementos interativos').toBe(true);
    expect(focoVisivel, 'WCAG 2.4.7: Elemento focado por teclado deve exibir foco visível').toBe(true);
    expect(criticasOuSerias, 'WCAG 2.2: Não deve haver violações críticas ou sérias no axe-core').toEqual([]);
  });
});
