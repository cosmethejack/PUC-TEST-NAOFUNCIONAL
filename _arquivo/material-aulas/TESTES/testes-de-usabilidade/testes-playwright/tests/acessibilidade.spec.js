// Teste de Acessibilidade (WCAG 2.2, níveis A e AA): version-ruim × version-boa.
//
// Duas partes:
//  1) Varredura automática com o axe-core (a mesma engine do Lighthouse e da extensão axe DevTools)
//     em cada tela do fluxo de pedido: cardápio, carrinho, entrega e confirmação.
//  2) Navegação só com teclado: dá para adicionar uma pizza sem mouse? O foco aparece na tela?
//
// O axe encontra só parte dos problemas de acessibilidade. O resto (ordem de leitura,
// sentido dos textos, uso real com leitor de tela) exige teste manual, que o laudo cita como pendente.
//
// Resultado: ../resultados/acessibilidade-<versao>.json e prints de cada tela.
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import fs from 'fs'
import path from 'path'

const VERSOES = { ruim: 'http://localhost:3000', boa: 'http://localhost:3001' }
const PASTA = path.join(process.cwd(), '..', 'resultados')
const NIVEIS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']   // WCAG 2.0, 2.1 e 2.2 — A e AA

// Varre a tela atual e devolve um resumo das violações
async function varrer(page, nomeTela) {
  const r = await new AxeBuilder({ page }).withTags(NIVEIS).analyze()
  return {
    tela: nomeTela,
    regras_aprovadas: r.passes.length,
    violacoes: r.violations.map((v) => ({
      regra: v.id,
      impacto: v.impact,                       // critical | serious | moderate | minor
      descricao: v.help,
      criterio_wcag: v.tags.filter((t) => /^wcag\d{3,4}$/.test(t)),
      ocorrencias: v.nodes.length,
      exemplo: v.nodes[0]?.target?.join(' '),
      html: v.nodes[0]?.html?.slice(0, 160),
      referencia: v.helpUrl,
      // para contraste: cor do texto, cor do fundo e razão medida × exigida
      contraste: v.id === 'color-contrast'
        ? [...new Map(v.nodes.map((n) => {
            const d = n.any?.[0]?.data || {}
            const k = `${d.fgColor}|${d.bgColor}`
            return [k, { texto: d.fgColor, fundo: d.bgColor, razao: d.contrastRatio, exigida: d.expectedContrastRatio, exemplo: n.html.slice(0, 80), quantos: 0 }]
          })).values()]
        : undefined,
    })),
  }
}

for (const [nome, url] of Object.entries(VERSOES)) {
  test(`acessibilidade WCAG 2.2 A/AA — version-${nome}`, async ({ page }) => {
    fs.mkdirSync(PASTA, { recursive: true })
    const telas = []

    // 1. Cardápio
    await page.goto(url)
    await page.waitForSelector('.pizza-card')
    telas.push(await varrer(page, 'Cardápio'))

    // 2. Navegação só com teclado: a partir do topo, quantos Tabs até o primeiro "Adicionar"?
    await page.goto(url)
    await page.waitForSelector('.pizza-card')
    let tabs = 0
    let chegou = false
    let focoVisivel = false
    for (; tabs < 40; ) {
      await page.keyboard.press('Tab')
      tabs++
      const info = await page.evaluate(() => {
        const el = document.activeElement
        const s = getComputedStyle(el)
        return {
          texto: (el.innerText || el.getAttribute('aria-label') || '').trim(),
          // foco visível = há contorno (outline) ou sombra quando o elemento está focado
          temFoco: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none',
        }
      })
      if (/adicionar/i.test(info.texto)) { chegou = true; focoVisivel = info.temFoco; break }
    }
    await page.screenshot({ path: path.join(PASTA, `a11y-${nome}-foco-teclado.png`) })
    if (chegou) await page.keyboard.press('Enter')
    const teclado = { chegou_ao_botao_adicionar: chegou, tabs_necessarios: chegou ? tabs : null, foco_visivel: focoVisivel }

    // 3. Carrinho (o item adicionado pelo teclado já está lá; se não chegou, adiciona com o mouse)
    if (!chegou) await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    await expect(page.locator('.cart-item')).toHaveCount(1)
    teclado.item_adicionado_pelo_teclado = chegou
    telas.push(await varrer(page, 'Carrinho'))
    await page.screenshot({ path: path.join(PASTA, `a11y-${nome}-carrinho.png`) })

    // 4. Entrega / checkout
    await page.click('button:has-text("Prosseguir"), button:has-text("Continuar")')
    await expect(page).toHaveURL(/checkout/)
    telas.push(await varrer(page, 'Entrega e pagamento'))
    await page.screenshot({ path: path.join(PASTA, `a11y-${nome}-checkout.png`) })

    // 5. Confirmação
    await page.locator('input[placeholder*="nome"], input[placeholder*="Seu nome"]').fill('Aluno Teste')
    await page.locator('input[placeholder*="Rua"]').fill('Rua das Flores, 42')
    await page.locator('label').filter({ hasText: 'Pix' }).first().click()
    await Promise.all([page.waitForURL('**/confirmacao'), page.click('button[type="submit"]')])
    telas.push(await varrer(page, 'Confirmação'))

    const todas = telas.flatMap((t) => t.violacoes)
    const porImpacto = {}
    for (const v of todas) porImpacto[v.impacto] = (porImpacto[v.impacto] || 0) + 1
    const resultado = {
      versao: nome,
      niveis_verificados: 'WCAG 2.0/2.1/2.2 — A e AA (axe-core)',
      telas,
      teclado,
      total_violacoes: todas.length,
      total_ocorrencias: todas.reduce((s, v) => s + v.ocorrencias, 0),
      violacoes_por_impacto: porImpacto,
    }
    fs.writeFileSync(path.join(PASTA, `acessibilidade-${nome}.json`), JSON.stringify(resultado, null, 2))
    console.log(nome, JSON.stringify({ total_violacoes: resultado.total_violacoes, porImpacto, teclado }))
  })
}
