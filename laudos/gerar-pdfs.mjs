import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const playwrightEntry = path.join(rootDir, 'testes-playwright', 'node_modules', 'playwright', 'index.mjs');

if (!fs.existsSync(playwrightEntry)) {
  console.error('[PDF] Playwright não encontrado em testes-playwright/node_modules. Rode npm ci em testes-playwright.');
  process.exit(1);
}

const { chromium } = await import(pathToFileURL(playwrightEntry).href);

const filtroArg = (process.argv[2] || 'regressao').toLowerCase();
const MAPA_ARQS = {
  load: ['laudo-desempenho.md'],
  stress: ['laudo-desempenho.md'],
  spike: ['laudo-desempenho.md'],
  soak: ['laudo-desempenho.md'],
  volume: ['laudo-desempenho.md'],
  desempenho: ['laudo-desempenho.md'],
  confiabilidade: ['laudo-confiabilidade.md'],
  usabilidade: ['laudo-usabilidade.md'],
  acessibilidade: ['laudo-acessibilidade.md'],
  seguranca: ['laudo-seguranca.md'],
  fluxo: [],
  regressao: [
    'laudo-desempenho.md',
    'laudo-usabilidade.md',
    'laudo-acessibilidade.md',
    'laudo-seguranca.md',
    'laudo-confiabilidade.md',
    'roteiro-apresentacao.md',
  ],
};
const ARQUIVOS = MAPA_ARQS[filtroArg] || MAPA_ARQS.regressao;

function inlineFormat(text) {
  const imgs = [];
  const withPlaceholders = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    const resolved = path.resolve(__dirname, src);
    let htmlImg = `<em>[Imagem não encontrada: ${alt} (${src})]</em>`;
    if (fs.existsSync(resolved)) {
      const ext = path.extname(resolved).slice(1).toLowerCase() || 'png';
      const b64 = fs.readFileSync(resolved).toString('base64');
      htmlImg = `<div class="img-box"><img src="data:image/${ext};base64,${b64}" alt="${alt.replace(/"/g, '&quot;')}" /><div class="img-cap">${alt}</div></div>`;
    }
    const idx = imgs.push(htmlImg) - 1;
    return `@@IMG_${idx}@@`;
  });

  return withPlaceholders
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/@@IMG_(\d+)@@/g, (_, i) => imgs[Number(i)]);
}

function mdToHtml(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inList = false;
  let inCode = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeList = () => {
    if (inList) {
      html += '</ul>\n';
      inList = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      html += '</tbody></table>\n';
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.startsWith('```')) {
      closeList();
      closeTable();
      if (!inCode) {
        inCode = true;
        html += '<pre><code>';
      } else {
        inCode = false;
        html += '</code></pre>\n';
      }
      continue;
    }

    if (inCode) {
      html += line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '\n';
      continue;
    }

    if (line.trim() === '') {
      closeList();
      closeTable();
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      closeList();
      closeTable();
      html += '<hr />\n';
      continue;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      closeList();
      const cells = line.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) {
        tableHeaderDone = true;
        continue;
      }
      if (!inTable) {
        inTable = true;
        tableHeaderDone = false;
        html += '<table><thead><tr>';
        for (const c of cells) html += `<th>${inlineFormat(c)}</th>`;
        html += '</tr></thead><tbody>\n';
      } else {
        html += '<tr>';
        for (const c of cells) html += `<td>${inlineFormat(c)}</td>`;
        html += '</tr>\n';
      }
      continue;
    } else {
      closeTable();
    }

    if (line.startsWith('# ')) {
      closeList();
      html += `<h1>${inlineFormat(line.slice(2))}</h1>\n`;
    } else if (line.startsWith('## ')) {
      closeList();
      html += `<h2>${inlineFormat(line.slice(3))}</h2>\n`;
    } else if (line.startsWith('### ')) {
      closeList();
      html += `<h3>${inlineFormat(line.slice(4))}</h3>\n`;
    } else if (line.startsWith('> ')) {
      closeList();
      html += `<blockquote>${inlineFormat(line.slice(2))}</blockquote>\n`;
    } else if (/^[-*] /.test(line) || /^\d+\. /.test(line)) {
      if (!inList) {
        inList = true;
        html += '<ul>\n';
      }
      const content = line.replace(/^([-*]|\d+\.)\s+/, '');
      html += `<li>${inlineFormat(content)}</li>\n`;
    } else {
      closeList();
      html += `<p>${inlineFormat(line)}</p>\n`;
    }
  }

  closeList();
  closeTable();
  return html;
}

const CSS = `
  @page { size: A4; margin: 16mm 14mm; }
  body {
    font-family: 'Segoe UI', Roboto, Arial, sans-serif;
    color: #0f172a;
    font-size: 10.5pt;
    line-height: 1.5;
    margin: 0;
  }
  h1 {
    font-size: 17pt;
    color: #0369a1;
    border-bottom: 2px solid #0284c7;
    padding-bottom: 6px;
    margin: 0 0 12px 0;
  }
  h2 {
    font-size: 13pt;
    color: #0f172a;
    margin: 18px 0 8px 0;
    border-left: 4px solid #0284c7;
    padding-left: 8px;
  }
  h3 { font-size: 11pt; color: #1e293b; margin: 12px 0 6px 0; }
  p, li { margin: 4px 0; }
  ul { padding-left: 18px; margin: 6px 0; }
  hr { border: none; border-top: 1px solid #cbd5e1; margin: 12px 0; }
  code {
    font-family: Consolas, 'Courier New', monospace;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 9.5pt;
  }
  pre {
    background: #0f172a;
    color: #f8fafc;
    padding: 10px 12px;
    border-radius: 6px;
    overflow-x: auto;
    font-size: 9pt;
  }
  pre code { background: transparent; color: inherit; padding: 0; }
  blockquote {
    border-left: 3px solid #94a3b8;
    background: #f8fafc;
    padding: 6px 10px;
    margin: 8px 0;
    color: #334155;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0 14px 0;
    font-size: 9.5pt;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    text-align: left;
  }
  th { background: #e0f2fe; color: #0c4a6e; font-weight: 600; }
  tr:nth-child(even) td { background: #f8fafc; }
  .img-box { margin: 10px 0 14px 0; text-align: center; page-break-inside: avoid; }
  .img-box img { max-width: 100%; max-height: 360px; border: 1px solid #cbd5e1; border-radius: 6px; }
  .img-cap { font-size: 8.5pt; color: #475569; margin-top: 4px; }
`;

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const nome of ARQUIVOS) {
    const mdPath = path.join(__dirname, nome);
    if (!fs.existsSync(mdPath)) continue;
    const md = fs.readFileSync(mdPath, 'utf-8');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><style>${CSS}</style></head><body>${mdToHtml(md)}</body></html>`;
    const pdfPath = mdPath.replace(/\.md$/, '.pdf');
    await page.setContent(html, { waitUntil: 'load' });
    try {
      await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
      console.log(`[PDF] Gerado: ${path.basename(pdfPath)}`);
    } catch (err) {
      if (err.code === 'EBUSY') {
        const altPath = pdfPath.replace(/\.pdf$/, '-atualizado.pdf');
        await page.pdf({ path: altPath, format: 'A4', printBackground: true });
        console.warn(`[PDF] ${path.basename(pdfPath)} está aberto em outro programa; salvo em ${path.basename(altPath)}`);
      } else {
        throw err;
      }
    }
  }
} finally {
  await browser.close();
}
