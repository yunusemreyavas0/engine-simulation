// 5. menü: Park Oyunu — dik, paralel, 45° çapraz ve geri geri dik park senaryoları (kolaydan zora).
// Aynı 3D coupe, motor/şanzıman seçimi, ses, marş, HUD, tema ve geri sayım; bisiklet modeli direksiyon.
import { h } from '../../core/dom.js';
import { fmt } from '../../core/format.js';
import { rich } from '../../../data/glossary.js';
import { pageHeader, card, shouldIgnoreKey, segmented } from '../components.js';
import { gameSetup, gameHud, gearLabel, pauseUi, gameOptions, gameOpts, setGameOpt, drivePad } from '../gameUi.js';
import { ParkingGame, SCENARIOS } from '../../game/parking.js';
import { arcadeDrive, inReverse } from '../../game/controls.js';
import { ParkWorld } from '../../three/gameScene.js';
import { feedPowertrain, beep, silenceSound } from '../soundControl.js';
import { qualityPref } from '../view3d.js';

let lastScenario = 0;

export function createParkingGamePage() {
  const ui = {};
  let game = null;
  let world = null;
  let failed = false;
  let scIdx = lastScenario;
  let camMode = 'chase';
  const keys = { gas: 0, brake: 0, left: 0, right: 0, clutch: 0 };
  const touch = { gas: 0, brakeT: 0, left: 0, right: 0 };
  let keyDown = null;
  let keyUp = null;
  let steerS = 0;
  let beepT = 0;
  let sensorOn = true;

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Oyun', title: 'Park Oyunu',
      desc: 'Aracı yeşil/sarı yuvaya park et: araç yuvanın içinde, doğru açıda ve yaklaşık 1 saniye durunca başarılı sayılır. Çarpışmalar sayılır.',
    }));
    ui.setup = gameSetup({ onStart: cfg => newGame(cfg, true), startLabel: '▶ Başla' });
    const scSel = h('select', { 'aria-label': 'Senaryo' }, SCENARIOS.map((s, i) => h('option', { value: String(i) }, `${s.level}. ${s.title}`)));
    scSel.value = String(scIdx);
    scSel.addEventListener('change', () => { scIdx = Number(scSel.value); lastScenario = scIdx; newGame(ui.setup.config(), false); });
    ui.scSel = scSel;
    ui.camSeg = segmented({ value: camMode, label: 'Kamera (V)', options: [{ value: 'chase', label: 'Takip' }, { value: 'top', label: 'Üstten' }], onChange: v => setCam(v) });
    const sensCb = h('input', { type: 'checkbox' });
    sensCb.checked = true;
    sensCb.addEventListener('change', () => { sensorOn = sensCb.checked; });
    ui.desc = h('p', { class: 'game-keys' });
    const easyCb = h('input', { type: 'checkbox' });
    easyCb.checked = gameOpts.easy !== false;
    easyCb.addEventListener('change', () => setGameOpt('easy', easyCb.checked));
    root.appendChild(ui.setupCard = card({ title: 'Kurulum' }, ui.setup.el,
      gameOptions(o => { if (world) world.setTime(o.time); }),
      h('div', { class: 'controls', style: { marginTop: '10px' } },
        h('label', { class: 'ctrl' }, h('span', { class: 'lbl' }, 'Senaryo (kolaydan zora)'), scSel), ui.camSeg.el,
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Park sensörü'), h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, sensCb, 'Bip sesi')),
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Kolay kontrol'), h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' }, title: 'Araç dururken ↓ basılı tutunca kendiliğinden R\'ye geçer ve geri gider; ↑ ile yeniden ileri (D/1)' }, easyCb, '↓ ile geri git'))),
      ui.desc,
      h('p', { class: 'game-keys', html: rich(
        '<kbd>Esc</kbd> duraklat/devam · <kbd>↑</kbd>/<kbd>W</kbd> gaz · <kbd>↓</kbd>/<kbd>S</kbd> fren (kolay kontrolde durunca geri) · <kbd>←</kbd>/<kbd>A</kbd> <kbd>→</kbd>/<kbd>D</kbd> direksiyon (bırakınca yavaşça ortalanır) · <kbd>K</kbd> marş · ' +
        'Otomatik: <kbd>1</kbd> ileri (D), <kbd>R</kbd> geri · Ekrandaki ▲ ▼ ◀ ▶ ve D/R düğmeleri · Manuel: <kbd>1</kbd>, <kbd>R</kbd>, <kbd>N</kbd>, <kbd>C</kbd> · <kbd>V</kbd> kamera · <kbd>Boşluk</kbd> başla/tekrar') })));
    ui.stage = h('div', { class: 'game-stage' });
    ui.hud = gameHud();
    ui.stage.appendChild(ui.hud.el);
    ui.pause = pauseUi({
      onToggle: v => togglePause(v),
      onRestart: () => newGame(ui.setup.config(), true),
      onSetup: () => { togglePause(true); ui.setupCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    });
    ui.stage.appendChild(ui.pause.btn);
    ui.stage.appendChild(ui.pause.menu);
    ui.vis = () => { if (document.hidden && game) togglePause(true); };
    document.addEventListener('visibilitychange', ui.vis);
    ui.sensor = h('div', { class: 'park-sensor' });
    ui.stage.appendChild(ui.sensor);
    // Ekran yön düğmeleri (masaüstü + dokunmatik): ▲ ▼ ◀ ▶ ve D / R vites düğmeleri
    ui.pad = drivePad(touch, [
      ['D', () => game && game.shift(game.pt.isAuto || game.pt.isEV ? 'D' : '1'), 'İleri vites (D / 1)'],
      ['R', () => game && game.shift('R'), 'Geri vites (R)'],
    ]);
    ui.padGears = ui.pad.querySelectorAll('.pad-gear');
    ui.stage.appendChild(ui.pad);
    root.appendChild(h('section', { class: 'card game-card' }, ui.stage));
    root.appendChild(card({ title: 'Park ederken fizik' }, h('div', { class: 'info', html: rich(
      'Düşük hızda araç bir bisiklet modeliyle hareket eder: arka aks merkezi, ön tekerleklerin açısı δ ile R = L / tan δ yarıçaplı bir çember çizer ' +
      `(L = dingil mesafesi 2,65 m; en çok δ ≈ 34° → en küçük dönüş yarıçapı ≈ ${fmt(2.65 / Math.tan((34 * Math.PI) / 180), 1)} m). ` +
      'Geri giderken arka tekerlekler bu çemberin iç tarafında kaldığı için paralel parkta önce direksiyonu yuvaya doğru kırıp, araç yarı girince ters yöne çevirmek gerekir. ' +
      'Otomatik vites D/R konumunda rölantide araç kendiliğinden yavaşça ilerler (tork konvertörü sürünmesi); frenle kontrol et.') })));
    keyDown = e => onKey(e, true);
    keyUp = e => onKey(e, false);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    newGame(ui.setup.config(), false);
  }

  function setCam(v) {
    camMode = v;
    if (ui.camSeg) ui.camSeg.set(v);
    if (world) { world.camMode = v; world.snap = true; }
  }

  function newGame(cfg, autostart) {
    const sc = SCENARIOS[scIdx];
    game = new ParkingGame({ ...cfg, scenario: sc });
    ui.desc.innerHTML = `<b>${sc.level}. ${sc.title}:</b> ${sc.desc}`;
    if (!world && !failed) {
      try {
        world = new ParkWorld(ui.stage, { vehicle: cfg.vehicle, paint: cfg.paint, quality: qualityPref(), time: gameOpts.time });
        world.viewer.canvas.classList.add('game-canvas');
      } catch (err) {
        failed = true;
        ui.hud.message('Bu tarayıcıda 3D (WebGL) kullanılamıyor.', 'show');
        console.warn(err);
      }
    }
    if (world && world.carKey !== `${cfg.vehicle && cfg.vehicle.id}|${cfg.paint}`) world.setCar(cfg.vehicle, cfg.paint);
    if (world) { world.load(sc); world.camMode = camMode; }
    ui.successShown = false;
    ui.hud.message(autostart ? '' : `<div class="hud-big" style="font-size:40px">${sc.level}. ${sc.title}</div><div>Başla düğmesine veya <kbd>Boşluk</kbd> tuşuna bas.</div>`, autostart ? '' : 'show');
    if (ui.pause) ui.pause.set(false);
    if (autostart) game.start();
  }

  function nextScenario() {
    scIdx = (scIdx + 1) % SCENARIOS.length;
    lastScenario = scIdx;
    ui.scSel.value = String(scIdx);
    newGame(ui.setup.config(), true);
  }

  function togglePause(v) {
    if (!game) return;
    const p = game.togglePause(v);
    ui.pause.set(p);
    if (p) { silenceSound(); ui.hud.message('', ''); ui.cdShown = true; }
  }

  function onKey(e, down) {
    if (shouldIgnoreKey(e)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (down) { e.preventDefault(); togglePause(); } return; }
    // WASD + yön tuşları; D sağ direksiyon olduğu için otomatikte ileri vites 1 tuşu (veya ekrandaki D düğmesi)
    const map = { arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', c: 'clutch' };
    if (map[k] !== undefined) { keys[map[k]] = down ? 1 : 0; e.preventDefault(); return; }
    if (!down) return;
    if (game && game.paused && (k === ' ' || k === 'enter')) { e.preventDefault(); togglePause(false); return; }
    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (!game || game.state === 'success') newGame(ui.setup.config(), true);
      else if (game.state === 'ready') game.start();
      return;
    }
    if (k === 'v') { setCam(camMode === 'chase' ? 'top' : 'chase'); return; }
    if (!game) return;
    const pt = game.pt;
    if (k === 'k') { pt.toggleEngine(); return; }
    if (pt.isAuto || pt.isEV) { if (k === '1') game.shift('D'); else if (['r', 'n', 'p'].includes(k)) game.shift(k.toUpperCase()); return; }
    if (['1', '2', '3', '4', '5', 'r', 'n'].includes(k)) game.shift(k.toUpperCase());
  }

  function update(dt) {
    if (!game) return;
    const inp = game.input;
    const up = Math.max(keys.gas, touch.gas);
    const down = Math.max(keys.brake, touch.brakeT);
    if (gameOpts.easy !== false && game.state === 'run') Object.assign(inp, arcadeDrive(game, up, down)); // ↓ ile geri
    else { inp.throttle = up; inp.brake = down; }
    inp.clutch = keys.clutch;
    const sens = gameOpts.steerSens || 1;
    game.steerSens = sens;
    const want = (keys.right || touch.right ? 1 : 0) - (keys.left || touch.left ? 1 : 0);
    steerS += (want - steerS) * Math.min(1, dt * 10 * sens);
    inp.steer = steerS;
    if (game.paused) return;
    game.step(Math.min(dt, 0.05));
    feedPowertrain(game.pt, game.pt.snapshot());
    // Park sensörü bip
    const iv = game.state === 'run' && sensorOn ? game.beepInterval() : null;
    beepT -= dt;
    if (iv !== null && beepT <= 0) { beep(iv === 0 ? 2100 : 1800, iv === 0 ? 0.12 : 0.06); beepT = iv === 0 ? 0.12 : iv; }
    if (game.state === 'success' && !ui.successShown) {
      ui.successShown = true;
      const r = game.result;
      ui.hud.message(`<div class="hud-big win">Tebrikler!</div><div>Süre: <b>${fmt(r.time, 1)} s</b> · Çarpışma: <b>${r.collisions}</b> · Açı hatası: ${fmt(r.angleErrDeg, 1)}°</div>`, 'show');
      const btns = h('div', { class: 'hud-btns' });
      const again = h('button', { type: 'button', class: 'btn' }, '↺ Tekrar');
      again.addEventListener('click', () => newGame(ui.setup.config(), true));
      const next = h('button', { type: 'button', class: 'btn primary' }, 'Sonraki senaryo ▶');
      next.addEventListener('click', nextScenario);
      btns.append(again, next);
      ui.hud.center.appendChild(btns);
    }
  }

  function draw(dt = 1 / 60) {
    if (!game) return;
    const pt = game.pt;
    const cd = game.countdownText;
    if (game.paused) { /* duraklatma menüsü görünür */ } else if (game.state === 'countdown' || (game.state === 'run' && cd)) {
      ui.hud.message(`<div class="hud-big ${cd === 'START' ? 'go' : ''}">${cd}</div>`, 'show');
      ui.cdShown = true;
    } else if (ui.cdShown && game.state === 'run') { ui.hud.message('', ''); ui.cdShown = false; }
    const e = pt.engine;
    const ps = game.parkState;
    ui.hud.update({
      rpm: pt.rpm, maxRpm: e.maxRpm, redline: pt.isEV ? null : e.redline, kmh: pt.v * 3.6, gearLabel: gearLabel(pt), running: pt.running,
      info: `Senaryo ${game.sc.level}/${SCENARIOS.length} · Süre <b>${fmt(game.time, 1)} s</b> · Çarpışma <b>${game.collisions}</b>` +
        (ps ? ` · ${ps.inside ? '<span style="color:#3fcf6e">yuvada</span>' : 'yuva dışında'} · açı farkı ${fmt((ps.herr * 180) / Math.PI, 0)}°` : '') +
        (game.hold > 0 ? ` · bekle… ${fmt(Math.max(0, 1 - game.hold), 1)} s` : ''),
    });
    if (ui.padGears) { const rev = inReverse(pt); ui.padGears[0].classList.toggle('active', !rev && gearLabel(pt) !== 'P' && gearLabel(pt) !== 'N'); ui.padGears[1].classList.toggle('active', rev); }
    const d = game.sensor;
    ui.sensor.className = `park-sensor ${d < 0.3 ? 'red' : d < 0.8 ? 'amber' : d < 1.5 ? 'green' : ''}`;
    ui.sensor.textContent = d < 1.5 ? `Sensör ${fmt(d, 2)} m` : '';
    if (world) { world.sync(game, dt); world.render(); }
  }

  function unmount() {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    document.removeEventListener('visibilitychange', ui.vis);
    if (world) world.dispose();
    world = null;
  }

  return { title: 'Park Oyunu', mount, update, draw, unmount, get game() { return game; }, get world() { return world; } };
}
