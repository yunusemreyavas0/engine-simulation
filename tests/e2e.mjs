// Uçtan uca duman testi: siteyi gerçek tarayıcıda (Playwright + Chromium) açar,
// konsol hatalarını toplar ve her sayfanın ekran görüntüsünü alır.
// Kullanım: node tests/e2e.mjs [--out klasör] [--only filtre] [--file]
//   --file : sayfaları http yerine file:// ile de açar (çift tıklama senaryosu)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch {
  playwright = require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}

const args = process.argv.slice(2);
const argVal = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = resolve(ROOT, argVal('--out', 'tests/output'));
const ONLY = argVal('--only', '');
const USE_FILE = args.includes('--file');

// Her sayfa: [ad, karma, isteğe bağlı eylem]
export const ROUTES = [
  ['home', '#/'],
  ['motor-14tsi', '#/motor/14tsi'],
  ['motor-16tdi', '#/motor/16tdi'],
  ['motor-20tdi', '#/motor/20tdi'],
  ['motor-20tsi', '#/motor/20tsi'],
  ['motor-v6', '#/motor/v6'],
  ['motor-v8', '#/motor/v8'],
  ['motor-v12', '#/motor/v12'],
  ['motor-w16', '#/motor/w16'],
  ['motor-ev', '#/motor/ev'],
  ['sanziman-manuel', '#/sanziman/manuel'],
  ['sanziman-otomatik', '#/sanziman/otomatik'],
  ['birlikte', '#/birlikte'],
  ['sozluk', '#/sozluk'],
  ['formuller', '#/formuller'],
];

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.md': 'text/plain' };

function startServer() {
  return new Promise(res => {
    const srv = createServer(async (req, resp) => {
      try {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p.endsWith('/')) p += 'index.html';
        const data = await readFile(join(ROOT, p));
        resp.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
        resp.end(data);
      } catch {
        resp.writeHead(404); resp.end('404');
      }
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

async function run() {
  await mkdir(OUT, { recursive: true });
  const srv = await startServer();
  const base = `http://127.0.0.1:${srv.address().port}/index.html`;
  const fileBase = pathToFileURL(join(ROOT, 'index.html')).href;
  const browser = await playwright.chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  let currentName = '';
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${currentName}] console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${currentName}] pageerror: ${e.message}`));

  const routes = ROUTES.filter(([n]) => !ONLY || n.includes(ONLY));
  const modes = USE_FILE ? [['http', base], ['file', fileBase]] : [['http', base]];
  for (const [mode, url] of modes) {
    await page.goto(url);
    for (const [name, hash] of routes) {
      currentName = `${mode}:${name}`;
      await page.evaluate(h => { location.hash = h; }, hash);
      await page.waitForTimeout(1200);
      const shot = join(OUT, `${mode === 'http' ? '' : 'file-'}${name}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      const bodyLen = await page.evaluate(() => document.getElementById('page').innerText.length);
      if (bodyLen < 20) errors.push(`[${currentName}] sayfa boş görünüyor`);
      console.log(`✓ ${currentName} → ${shot}`);
    }
  }
  await browser.close();
  srv.close();
  if (errors.length) {
    console.error('\nHATALAR:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('\nKonsol hatası yok.');
}

run().catch(e => { console.error(e); process.exit(1); });
