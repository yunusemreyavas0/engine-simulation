// Uçtan uca duman testi: siteyi gerçek tarayıcıda (Playwright + Chromium) açar,
// konsol hatalarını toplar ve her sayfanın ekran görüntüsünü alır.
// Kullanım: node tests/e2e.mjs [--out klasör] [--only filtre] [--file]
//   --file : sayfaları http yerine file:// ile de açar (çift tıklama senaryosu)
//   --light: açık temada açar · --mobile: 390 px · --perf: kare süresi
//   Her modda ilk sayfada bir tık yapılır (kullanıcı hareketi) ve motor sesinin AudioContext'i denetlenir.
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
const MOBILE = args.includes('--mobile');
const PERF = args.includes('--perf');
const LIGHT = args.includes('--light');
const WIDTH = Number(argVal('--width', 1440));

const wait = 'await new Promise(r => setTimeout(r, 400));';
// Etkileşim senaryoları (sayfa içinde çalışır)
const click3d = `[...document.querySelectorAll('.view-tabs button')].find(b => b.textContent.includes('3D')).click();`;
const click2d = `[...document.querySelectorAll('.view-tabs button')].find(b => b.textContent.includes('2D')).click();`;
const ACT = {
  engine: `const p = window.__sim.page; p.state.eng = 'crank'; await new Promise(r => setTimeout(r, 1600)); p.state.speed = 0.1; ${wait} p.state.paused = true; p.state.deg = 375; ${wait}`,
  manual: `const p = window.__sim.page; p.pt.startEngine(); p.state.clutchHold = true; await new Promise(r => setTimeout(r, 1200)); p.pt.requestGear('1'); ${wait} p.state.throttle = 0.5; p.state.clutchHold = false; await new Promise(r => setTimeout(r, 2500));`,
  auto: `const p = window.__sim.page; p.pt.startEngine(); p.state.brake = 1; await new Promise(r => setTimeout(r, 1200)); p.pt.requestSelector('D'); p.state.brake = 0; p.state.throttle = 0.8; await new Promise(r => setTimeout(r, 3000));`,
  combined: `const p = window.__sim.page; p.pt.startEngine(); p.state.clutchHold = true; await new Promise(r => setTimeout(r, 1200)); p.pt.requestGear('1'); ${wait} p.state.throttle = 0.7; p.state.clutchHold = false; await new Promise(r => setTimeout(r, 3000));`,
  jet: `const p = window.__sim.page; p.engine.start(); await new Promise(r => setTimeout(r, 9000)); const t = document.querySelector('main .controls input[type=range]'); t.value = 70; t.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 2500));`,
  ev: `const p = window.__sim.page; document.querySelector('main .btn.primary').click(); await new Promise(r => setTimeout(r, 900)); p.state.pedal = -0.5; ${wait}`,
};

// Her sayfa: [ad, karma, isteğe bağlı eylem]
export const ROUTES = [
  ['home', '#/'],
  ['motor-14tsi', '#/motor/14tsi', ACT.engine],
  ['motor-14tsi-3d', '#/motor/14tsi', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1500));`],
  ['motor-v8-3d', '#/motor/v8', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-w16-3d', '#/motor/w16', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-b4-3d', '#/motor/b4', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-v6-3d', '#/motor/v6', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-20tdi-3d', '#/motor/20tdi', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-wankel-3d', '#/motor/wankel', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-hibrit-3d', '#/motor/hibrit', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-ev-3d', '#/motor/ev', `${click3d} ${ACT.ev} await new Promise(r => setTimeout(r, 1500));`],
  ['sanziman-manuel-3d', '#/sanziman/manuel', `${click3d} ${ACT.manual} await new Promise(r => setTimeout(r, 1500));`],
  ['sanziman-otomatik9-3d', '#/sanziman/otomatik/9', `${click3d} ${ACT.auto} await new Promise(r => setTimeout(r, 1500));`],
  ['motor-14tsi-3d-patlat', '#/motor/14tsi', `${click3d} ${ACT.engine} const ex = document.querySelector('.v3-controls input[type=range]'); ex.value = 60; ex.dispatchEvent(new Event('input')); [...document.querySelectorAll('.v3-item')].find(b => b.textContent.startsWith('Piston'))?.click(); await new Promise(r => setTimeout(r, 2500));`],
  ['motor-14tsi-3d-kesit', '#/motor/14tsi', `${click3d} ${ACT.engine} const cb = document.querySelector('.v3-controls input[type=checkbox]'); cb.checked = true; cb.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 2500));`],
  ['motor-16tdi', '#/motor/16tdi'],
  ['motor-20tdi', '#/motor/20tdi'],
  ['motor-20tsi', '#/motor/20tsi'],
  ['motor-v6', '#/motor/v6'],
  ['motor-v8', '#/motor/v8'],
  ['motor-v12', '#/motor/v12'],
  ['motor-w16', '#/motor/w16', ACT.engine],
  ['motor-10tsi', '#/motor/10tsi'],
  ['motor-25tfsi', '#/motor/25tfsi'],
  ['motor-30i6', '#/motor/30i6'],
  ['motor-b4', '#/motor/b4'],
  ['motor-b6', '#/motor/b6', ACT.engine],
  ['motor-v10', '#/motor/v10'],
  ['motor-v6tdi', '#/motor/v6tdi'],
  ['motor-wankel', '#/motor/wankel', ACT.engine],
  ['motor-hibrit', '#/motor/hibrit', ACT.engine],
  ['motor-ev', '#/motor/ev', ACT.ev],
  ['motor-x16', '#/motor/x16', `${click2d} ${ACT.engine}`],
  ['motor-x16-3d', '#/motor/x16', `${click3d} ${ACT.engine} await new Promise(r => setTimeout(r, 1200));`],
  ['motor-jet', '#/motor/turbofan', `${click2d} ${ACT.jet}`],
  ['motor-jet-3d', '#/motor/turbofan', `${click3d} ${ACT.jet}`],
  ['sanziman-manuel', '#/sanziman/manuel', ACT.manual],
  ['sanziman-otomatik', '#/sanziman/otomatik', ACT.auto],
  ['sanziman-otomatik9', '#/sanziman/otomatik/9', ACT.auto],
  ['birlikte', '#/birlikte', ACT.combined],
  ['birlikte-arka', '#/birlikte', `${ACT.combined} window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' })); ${wait}`],
  ['surus', '#/surus', `document.querySelector('.game-start').click(); await new Promise(r => setTimeout(r, 3600)); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })); await new Promise(r => setTimeout(r, 2500));`],
  ['surus-uzak', '#/surus', `const g = window.__sim.page.game; g.pose.y += 50000; g.pose.x = 7; window.__sim.page.world.snap = true; await new Promise(r => setTimeout(r, 2500));`],
  ['surus-duraklat', '#/surus', `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await new Promise(r => setTimeout(r, 800)); if (!window.__sim.page.game.paused) throw new Error('duraklamadı');`],
  ['surus-carpisma', '#/surus', `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); if (window.__sim.page.game.state === 'ready') document.querySelector('.game-start').click(); const g = window.__sim.page.game; for (let i = 0; i < 400 && g.state !== 'run'; i++) await new Promise(r => setTimeout(r, 200)); g.pose.x = 0; g.pose.psi = 0; g.pt.v = 25; g.traffic.push({ id: 999, lane: 1, x: 0.5, y: g.pose.y + 7, v: 2, len: 4.4, width: 1.85, passed: false, color: 0x2f6fd6 }); for (let i = 0; i < 75 && g.state !== 'crash'; i++) await new Promise(r => setTimeout(r, 200)); if (g.state !== 'crash') throw new Error('çarpmadı: ' + g.state); if (g.pt.engineState !== 'off') throw new Error('motor çalışıyor');`],
  ['park', '#/park', `document.querySelector('.game-start').click(); await new Promise(r => setTimeout(r, 3600)); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })); await new Promise(r => setTimeout(r, 1500)); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' }));`],
  ['park-ustten', '#/park', `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' })); await new Promise(r => setTimeout(r, 1200));`],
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
  // 3D/oyunlar için yazılım GL (SwiftShader)
  const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext(MOBILE
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: WIDTH, height: 1000 }, deviceScaleFactor: 1 });
  if (LIGHT) await ctx.addInitScript(() => { try { localStorage.setItem('mss-theme', 'light'); } catch (e) { /* yok */ } });
  else await ctx.addInitScript(() => { try { localStorage.setItem('mss-theme', 'dark'); } catch (e) { /* yok */ } });
  const page = await ctx.newPage();
  const errors = [];
  let currentName = '';
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${currentName}] console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${currentName}] pageerror: ${e.message}`));

  const routes = ROUTES.filter(([n]) => !ONLY || n.includes(ONLY));
  const perf = [];
  const modes = USE_FILE ? [['http', base], ['file', fileBase]] : [['http', base]];
  for (const [mode, url] of modes) {
    await page.goto(url);
    await page.click('.topbar .owner'); // (sol üstte artık menü düğmesi var) // kullanıcı hareketi (tık) → AudioContext başlar
    for (const [name, hash, action] of routes) {
      currentName = `${mode}:${name}`;
      const tStart = Date.now();
      await page.evaluate(h => { location.hash = h; }, hash);
      await page.waitForTimeout(1000);
      if (action) await page.evaluate(`(async () => { ${action} })()`);
      if (PERF) {
        // Bir karenin (update + draw) ortalama süresi
        const ms = await page.evaluate(() => {
          const p = window.__sim.page;
          const t0 = performance.now();
          for (let k = 0; k < 60; k++) { if (p.update) p.update(1 / 60); if (p.draw) p.draw(); }
          return (performance.now() - t0) / 60;
        });
        perf.push([name, ms]);
      }
      await page.waitForTimeout(200);
      const shot = join(OUT, `${MOBILE ? 'mobile-' : ''}${LIGHT ? 'light-' : ''}${mode === 'http' ? '' : 'file-'}${name}.png`);
      await page.screenshot({ path: shot, fullPage: true, timeout: 120000 }); // yazılım GL'de mobil (DPR 2) görüntü 30 s'yi aşabilir
      const bodyLen = await page.evaluate(() => document.getElementById('page').innerText.length);
      if (bodyLen < 20) errors.push(`[${currentName}] sayfa boş görünüyor`);
      const overflow = await page.evaluate(m => document.documentElement.scrollWidth - (m ? 390 : window.innerWidth), MOBILE);
      if (overflow > 2) errors.push(`[${currentName}] yatay taşma: ${overflow}px`);
      console.log(`✓ ${currentName} → ${shot} (${((Date.now() - tStart) / 1000).toFixed(1)} s)`);
    }
    const audio = await page.evaluate(() => (window.__sound ? window.__sound.ctx.state : 'yok'));
    const smode = await page.evaluate(async () => (window.__sound ? await window.__sound.ready : 'yok'));
    console.log(`  ses (AudioContext): ${audio}, sentez: ${smode}`);
    if (smode !== 'worklet' && smode !== 'script') errors.push(`[${mode}] ses sentezi başlamadı: ${smode}`);
    if (audio !== 'running') errors.push(`[${mode}] motor sesi AudioContext durumu: ${audio}`);
  }
  await browser.close();
  srv.close();
  if (PERF) {
    console.log('\nKare süresi (update + draw, ortalama):');
    perf.forEach(([n, ms]) => console.log(`  ${n.padEnd(20)} ${ms.toFixed(2)} ms`));
  }
  if (errors.length) {
    console.error('\nHATALAR:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('\nKonsol hatası yok.');
}

run().catch(e => { console.error(e); process.exit(1); });
