// Medição automática de usabilidade: version-ruim × version-boa.
//
// O Playwright faz o papel de um usuário que JÁ SABE o caminho (um "usuário perfeito"):
// ele mede o MÍNIMO de esforço que cada versão exige. Um usuário real gasta mais tempo
// e erra mais; isso só aparece no teste com pessoas (think-aloud + SUS).
//
// Tarefa medida: pedir 1 pizza, aplicar o cupom BEMVINDO10, preencher a entrega, pagar com Pix
// e chegar à confirmação. Para cada versão, registra:
//   - cliques e campos preenchidos até concluir (eficiência)
//   - tempo até concluir (eficiência)
//   - 5 verificações ligadas às heurísticas de Nielsen (o que a interface mostra ou esconde)
//   - um print de cada etapa, como evidência para o laudo
// Resultado: ../resultados/usabilidade-<versao>.json e ../resultados/<versao>-<etapa>.png
import { test, expect } from '@playwright/test'
import fs from 'fs'
import path from 'path'

const VERSOES = { ruim: 'http://localhost:3000', boa: 'http://localhost:3001' }
const PASTA = path.join(process.cwd(), '..', 'resultados')

for (const [nome, url] of Object.entries(VERSOES)) {
  test(`medir esforço e heurísticas — version-${nome}`, async ({ page }) => {
    fs.mkdirSync(PASTA, { recursive: true })
    const print = (etapa) => page.screenshot({ path: path.join(PASTA, `${nome}-${etapa}.png`) })
    let cliques = 0
    let camposPreenchidos = 0
    const clicar = async (alvo) => { cliques++; await alvo.click() }
    const preencher = async (alvo, valor) => { camposPreenchidos++; await alvo.fill(valor) }
    const h = {}

    const inicio = Date.now()
    await page.goto(url)
    await page.waitForSelector('.pizza-card')

    // Adicionar ao carrinho: houve retorno visual? (Nielsen 1 — visibilidade do estado do sistema)
    await clicar(page.locator('.pizza-card').first().locator('button'))
    await page.waitForTimeout(300)
    h.feedback_ao_adicionar = (await page.locator('.toast').count()) > 0 || (await page.locator('.cart-badge').count()) > 0
    await print('1-cardapio-apos-adicionar')

    // Carrinho
    await clicar(page.locator('button:has-text("Carrinho")'))
    await expect(page.locator('.cart-item')).toHaveCount(1)

    // Cupom: visível ou escondido? (Nielsen 6 — reconhecer em vez de lembrar)
    const cupom = page.locator('input[placeholder*="cupom"], input[placeholder*="BEMVINDO"]')
    h.cupom_visivel_sem_procurar = await cupom.first().isVisible()
    await print('2-carrinho')
    if (!h.cupom_visivel_sem_procurar) {
      await clicar(page.locator('details summary'))   // clique extra para achar o cupom
    }
    await preencher(cupom.first(), 'BEMVINDO10')

    // Checkout
    await clicar(page.locator('button:has-text("Prosseguir"), button:has-text("Continuar")'))
    await expect(page).toHaveURL(/checkout/)

    // Erro avisado no próprio campo, na hora? (Nielsen 5 e 9 — prevenir e ajudar a corrigir erros)
    const nomeCampo = page.locator('input[placeholder*="nome"], input[placeholder*="Seu nome"]')
    await nomeCampo.click()
    await page.keyboard.press('Tab')
    h.erro_avisado_no_campo = (await page.locator('.field-error').count()) > 0
    // Em que etapa da compra estou? (Nielsen 1)
    h.mostra_em_que_etapa_esta = (await page.locator('.stepper').count()) > 0
    await print('3-checkout')

    await preencher(nomeCampo, 'Aluno Teste')
    await preencher(page.locator('input[placeholder*="Rua"]'), 'Rua das Flores, 42')
    await clicar(page.locator('label').filter({ hasText: 'Pix' }).first())

    // Finalizar
    cliques++
    await Promise.all([
      page.waitForURL('**/confirmacao', { timeout: 10000 }),
      page.click('button[type="submit"]'),
    ])
    const tempoMs = Date.now() - inicio
    // Confirmação traz número do pedido? (Nielsen 1 — o usuário tem certeza de que deu certo?)
    h.confirmacao_com_numero_do_pedido = (await page.locator('.order-number').count()) > 0
    await print('4-confirmacao')

    const atendidas = Object.values(h).filter(Boolean).length
    const resultado = {
      versao: nome,
      tarefa_concluida: true,
      cliques,
      campos_preenchidos: camposPreenchidos,
      interacoes_totais: cliques + camposPreenchidos,
      tempo_ms_usuario_perfeito: tempoMs,
      heuristicas: h,
      heuristicas_atendidas: `${atendidas} de ${Object.keys(h).length}`,
    }
    fs.writeFileSync(path.join(PASTA, `usabilidade-${nome}.json`), JSON.stringify(resultado, null, 2))
    console.log(JSON.stringify(resultado))
  })
}
