// Tira prints dos painéis do Grafana da janela do teste, para anexar ao laudo como evidência.
// Uso: node capturar-grafana.mjs <inicio_epoch_ms> <fim_epoch_ms> <pasta_saida>
import { chromium } from '@playwright/test'  // usa o Playwright instalado em testes-de-usabilidade/testes-playwright
const [from, to, out] = process.argv.slice(2)
const paineis = [
  ['k6-perf-tests', 'Taxa de Erro % (por Tipo de Teste)', 'evidencia-taxa-erro.png'],
  ['k6-perf-tests', 'Requisições por Segundo (RPS)', 'evidencia-rps.png'],
  ['k6-perf-tests', 'Taxa de Erro % por Endpoint', 'evidencia-erro-por-endpoint.png'],
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, deviceScaleFactor: 2 })
for (const [uid, titulo, arquivo] of paineis) {
  await page.goto(`http://localhost:3001/d/${uid}?orgId=1&from=${from}&to=${to}&kiosk&theme=light`)
  const painel = page.locator('[data-viz-panel-key], .react-grid-item').filter({ hasText: titulo }).first()
  await painel.waitFor({ timeout: 20000 })
  await painel.scrollIntoViewIfNeeded()   // o Grafana só desenha o painel quando ele aparece na tela
  await page.waitForTimeout(4000)
  await painel.screenshot({ path: `${out}/${arquivo}` })
  console.log('ok', arquivo)
}
await browser.close()
