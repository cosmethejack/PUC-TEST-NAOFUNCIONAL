import { test, expect } from '@playwright/test'

const RUIM = 'http://localhost:3000'
const BOA = 'http://localhost:3001'

// Helper: complete a full order flow on a given base URL
async function completarPedido(page, baseUrl, options = {}) {
  const { cupom = null } = options

  // Step 1: Menu - add a pizza
  await page.goto(baseUrl)
  await expect(page).toHaveTitle(/PizzaExpress/)

  // Wait for pizzas to load
  await page.waitForSelector('.pizza-card')
  const cards = page.locator('.pizza-card')
  await expect(cards).not.toHaveCount(0)

  // Add first pizza
  await cards.first().locator('button').click()

  // Step 2: Go to cart
  await page.click('button:has-text("Carrinho")')
  await expect(page.url()).toContain('/carrinho')
  await expect(page.locator('.cart-item')).toHaveCount(1)

  // Apply coupon if specified
  if (cupom) {
    // For version-boa: coupon is visible
    // For version-ruim: need to open details first
    const detailsEl = page.locator('details')
    if (await detailsEl.isVisible()) {
      await detailsEl.click() // open collapsed section
    }
    const cupomInput = page.locator('input[placeholder*="cupom"], input[placeholder*="BEMVINDO"]')
    if (await cupomInput.isVisible()) {
      await cupomInput.fill(cupom)
    }
  }

  // Continue to checkout
  await page.click('button:has-text("Prosseguir"), button:has-text("Continuar")')
  await expect(page.url()).toContain('/checkout')

  // Step 3: Checkout - fill form
  await page.locator('input[placeholder*="nome"], input[placeholder*="Seu nome"]').fill('Aluno Teste')
  await page.locator('input[placeholder*="Rua"]').fill('Rua das Pizzas')

  // Select payment via label click (works for both plain radio and card-style hidden radio)
  await page.locator('label').filter({ hasText: 'Pix' }).first().click()

  // Submit and wait for navigation
  await Promise.all([
    page.waitForURL('**/confirmacao', { timeout: 10000 }),
    page.click('button[type="submit"]'),
  ])

  // Step 4: Confirmation
  await expect(page.url()).toContain('/confirmacao')
  return page
}

test.describe('version-ruim — fluxo completo', () => {
  test('carrega menu com 15 pizzas', async ({ page }) => {
    await page.goto(RUIM)
    await page.waitForSelector('.pizza-card')
    const count = await page.locator('.pizza-card').count()
    expect(count).toBe(15)
  })

  test('adicionar pizza ao carrinho sem feedback visual', async ({ page }) => {
    await page.goto(RUIM)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    // Version ruim: NO toast, no badge
    await expect(page.locator('.toast')).toHaveCount(0)
    await expect(page.locator('.cart-badge')).toHaveCount(0)
  })

  test('cupom de desconto escondido em Opções avançadas', async ({ page }) => {
    await page.goto(RUIM)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    // The coupon input should NOT be visible until user opens details
    const cupomInput = page.locator('input[placeholder="Digite o cupom"]')
    await expect(cupomInput).not.toBeVisible()
    // Open the details element
    await page.click('details summary')
    await expect(cupomInput).toBeVisible()
  })

  test('fluxo completo de pedido', async ({ page }) => {
    await completarPedido(page, RUIM)
    // version ruim: no order number shown
    await expect(page.locator('text=Pedido realizado com sucesso!')).toBeVisible()
    // Should NOT have order number
    const orderNumber = page.locator('.order-number')
    await expect(orderNumber).toHaveCount(0)
  })

  test('validação de formulário só no submit', async ({ page }) => {
    await page.goto(RUIM)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    await page.click('button:has-text("Prosseguir")')
    // Submit without filling anything
    await page.click('button[type="submit"]')
    // Errors appear at TOP in a list
    await expect(page.locator('.form-errors')).toBeVisible()
    // NO inline field errors
    await expect(page.locator('.field-error')).toHaveCount(0)
  })
})

test.describe('version-boa — fluxo completo', () => {
  test('carrega menu com abas de categoria', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    await expect(page.locator('.categoria-tabs')).toBeVisible()
    await expect(page.locator('.tab')).not.toHaveCount(0)
  })

  test('busca filtra pizzas por nome', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    const totalAntes = await page.locator('.pizza-card').count()
    await page.fill('input[placeholder*="Buscar"]', 'Margherita')
    const totalDepois = await page.locator('.pizza-card').count()
    expect(totalDepois).toBeLessThan(totalAntes)
    await expect(page.locator('text=Margherita')).toBeVisible()
  })

  test('adicionar pizza mostra toast e badge', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    // Version boa: toast appears
    await expect(page.locator('.toast')).toBeVisible()
    // Badge shows count
    await expect(page.locator('.cart-badge')).toBeVisible()
    await expect(page.locator('.cart-badge')).toHaveText('1')
  })

  test('cupom de desconto visível no carrinho', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    // Coupon input should be IMMEDIATELY visible (not hidden)
    const cupomInput = page.locator('input[placeholder*="BEMVINDO"]')
    await expect(cupomInput).toBeVisible()
  })

  test('stepper de progresso visível no checkout', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    await page.click('button:has-text("Continuar")')
    await expect(page.locator('.stepper')).toBeVisible()
  })

  test('validação inline aparece no blur', async ({ page }) => {
    await page.goto(BOA)
    await page.waitForSelector('.pizza-card')
    await page.locator('.pizza-card').first().locator('button').click()
    await page.click('button:has-text("Carrinho")')
    await page.click('button:has-text("Continuar")')
    // Click and leave nome field empty
    await page.click('input[placeholder*="nome"]')
    await page.keyboard.press('Tab')
    // Inline error should appear
    await expect(page.locator('.field-error').first()).toBeVisible()
  })

  test('fluxo completo mostra número do pedido', async ({ page }) => {
    await completarPedido(page, BOA)
    // version boa: order number shown
    await expect(page.locator('.order-number')).toBeVisible()
    await expect(page.locator('.order-eta')).toBeVisible()
  })

  test('fluxo completo com cupom de desconto', async ({ page }) => {
    await completarPedido(page, BOA, { cupom: 'BEMVINDO10' })
    await expect(page.locator('.discount')).toBeVisible()
  })
})
