import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const playwrightEntry = path.join(rootDir, 'testes-playwright', 'node_modules', 'playwright', 'index.mjs');
const evidDir = path.join(__dirname, 'evidencias');

const nomeArquivo = process.argv[2] || 'grafana-desempenho.png';
const outPath = path.join(evidDir, nomeArquivo);

if (!fs.existsSync(playwrightEntry)) {
  console.warn('[GRAFANA] Playwright não encontrado; pulando captura.');
  process.exit(0);
}

fs.mkdirSync(evidDir, { recursive: true });
const { chromium } = await import(pathToFileURL(playwrightEntry).href);
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:3010/d/ingressos-perf-v1?from=now-15m&to=now', {
    waitUntil: 'networkidle',
    timeout: 15000,
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: outPath, fullPage: true });
  console.log(`[GRAFANA] Print salvo: evidencias/${nomeArquivo}`);
} catch (err) {
  console.warn(`[GRAFANA] Não foi possível capturar print: ${err.message}`);
} finally {
  await browser.close();
}
