// Oyunlar için ortak arayüz: kurulum (motor/şanzıman/araç seçimi), küçük HUD (devir göstergesi, hız, vites),
// orta ekran mesajları ve dokunmatik düğmeler.
import { h, setText } from '../core/dom.js';
import { fmt } from '../core/format.js';
import { ENGINES, getEngine } from '../../data/engines.js';
import { VEHICLES } from '../../data/vehicles.js';
import { PAINTS } from '../../data/carStyles.js';
import { MANUAL_5, AUTOMATICS, EV_REDUCTION } from '../../data/gearboxes.js';
import { drawGameTach } from '../render/gameTach.js';
import { TH } from '../core/theme.js';

const SUGGEST = {
  '14tsi': 'kompakt', '16tdi': 'kompakt', '20tdi': 'sedan', '20tsi': 'kompakt', v6: 'sedan', v8: 'suv', v12: 'spor', w16: 'hiper', ev: 'elektrikli',
  '10tsi': 'kompakt', '25tfsi': 'sedan', '30i6': 'sedan', b4: 'coupe', b6: 'coupe', v10: 'spor', v6tdi: 'suv', wankel: 'coupe', hibrit: 'sedan', f1: 'f1',
};

let saved = null; // oturum içinde son seçim

// Kalıcı oyun seçenekleri (zaman, direksiyon hassasiyeti); localStorage'da, iki oyunda ortak
const OPT_KEY = 'mss-game-opts';
export const gameOpts = { time: 'auto', steerSens: 1, easy: true };
try { Object.assign(gameOpts, JSON.parse(window.localStorage.getItem(OPT_KEY) || '{}')); } catch { /* yok say */ }
function saveOpts() { try { window.localStorage.setItem(OPT_KEY, JSON.stringify(gameOpts)); } catch { /* yok say */ } }
export function setGameOpt(k, v) { gameOpts[k] = v; saveOpts(); }

// Seçenek satırı: Zaman (temaya göre / gündüz / gece) + direksiyon hassasiyeti. onChange(opts) anında uygulanır.
export function gameOptions(onChange = () => {}) {
  const time = h('select', { 'aria-label': 'Zaman' }, [['auto', 'Temaya göre'], ['day', 'Gündüz'], ['night', 'Gece']].map(([v, t]) => h('option', { value: v }, t)));
  time.value = gameOpts.time;
  time.addEventListener('change', () => { setGameOpt('time', time.value); onChange(gameOpts); });
  const sens = h('input', { type: 'range', min: '0.4', max: '2', step: '0.05', 'aria-label': 'Direksiyon hassasiyeti' });
  sens.value = String(gameOpts.steerSens);
  const sensVal = h('span', { class: 'val' }, `${Math.round(gameOpts.steerSens * 100)}%`);
  sens.addEventListener('input', () => { setGameOpt('steerSens', Number(sens.value)); sensVal.textContent = `${Math.round(gameOpts.steerSens * 100)}%`; onChange(gameOpts); });
  return h('div', { class: 'controls game-opts' },
    h('label', { class: 'ctrl', style: { flex: '0 1 170px' } }, h('span', { class: 'lbl' }, 'Zaman'), time),
    h('label', { class: 'ctrl', style: { flex: '1 1 220px' }, title: 'Sol/sağ tuşlarına ne kadar hızlı ve ne kadar çok tepki verileceği (yüksek hızda direksiyon sınırı da buna göre gevşer)' },
      h('span', { class: 'lbl' }, 'Direksiyon hassasiyeti (← →) ', sensVal), sens));
}

export function gameSetup({ onStart, startLabel = '▶ Başla', defaults = {} }) {
  const S = saved || { engineId: '20tsi', gbId: 'otomatik9', vehId: 'coupe', paint: 'auto', autoClutch: true, ...defaults };
  const sel = (label, opts, value, onChange) => {
    const s = h('select', { 'aria-label': label }, opts.map(([v, t]) => h('option', { value: v }, t)));
    s.value = value;
    s.addEventListener('change', () => onChange(s.value));
    return { el: h('label', { class: 'ctrl' }, h('span', { class: 'lbl' }, label), s), s };
  };
  const eng = sel('Motor', ENGINES.map(e => [e.id, e.name]), S.engineId, v => {
    S.engineId = v;
    S.vehId = SUGGEST[v] || S.vehId;
    veh.s.value = S.vehId;
    sync();
  });
  const gbs = sel('Şanzıman', [['manuel', 'Manuel 5 ileri'], ['otomatik4', 'Otomatik 4 ileri'], ['otomatik5', 'Otomatik 5 ileri'], ['otomatik9', 'Otomatik 9 ileri (spor)']], S.gbId, v => { S.gbId = v; sync(); });
  const veh = sel('Araç (görünüm + fizik)', VEHICLES.map(v => [v.id, v.name]), S.vehId, v => { S.vehId = v; });
  const paint = sel('Renk', PAINTS, S.paint || 'auto', v => { S.paint = v; });
  const ac = h('input', { type: 'checkbox' });
  ac.checked = S.autoClutch;
  ac.addEventListener('change', () => { S.autoClutch = ac.checked; });
  const acLbl = h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' }, title: 'Manuelde kalkışta ve vites değiştirirken debriyajı oyun yönetir' }, ac, 'Otomatik debriyaj (kolay)');
  const btn = h('button', { type: 'button', class: 'btn primary game-start' }, startLabel);
  btn.addEventListener('click', () => { saved = { ...S }; onStart(config()); });
  function sync() {
    const ev = getEngine(S.engineId).type === 'electric';
    gbs.s.disabled = ev;
    acLbl.style.display = !ev && S.gbId === 'manuel' ? '' : 'none';
  }
  function config() {
    const engine = getEngine(S.engineId);
    const gearbox = engine.type === 'electric' ? EV_REDUCTION : S.gbId === 'manuel' ? MANUAL_5 : AUTOMATICS[Number(S.gbId.slice(8))];
    return { engine, gearbox, vehicle: VEHICLES.find(v => v.id === S.vehId), autoClutch: S.autoClutch, paint: S.paint || 'auto' };
  }
  sync();
  return { el: h('div', { class: 'controls game-setup' }, eng.el, gbs.el, veh.el, paint.el, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Yardım'), acLbl), h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, ' '), btn)), config, btn };
}

// Küçük HUD: sol üstte devir göstergesi, sağ üstte hız + vites
export function gameHud() {
  const tach = h('canvas', { class: 'hud-tach', width: 120, height: 120 });
  const speed = h('div', { class: 'hud-speed' }, '0');
  const unit = h('div', { class: 'hud-unit' }, 'km/h');
  const gear = h('div', { class: 'hud-gear' }, 'N');
  const extra = h('div', { class: 'hud-extra' });
  const center = h('div', { class: 'hud-center' });
  const el = h('div', { class: 'hud' },
    h('div', { class: 'hud-tl' }, tach),
    h('div', { class: 'hud-tr' }, h('div', { class: 'hud-sp' }, speed, unit), gear),
    h('div', { class: 'hud-bl' }, extra),
    center);
  let dpr = 1;
  return {
    el, center,
    update({ rpm, maxRpm, redline, kmh, gearLabel, info, running }) {
      setText(speed, fmt(Math.abs(kmh), 0));
      setText(gear, gearLabel);
      if (info !== undefined) extra.innerHTML = info;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      if (d !== dpr || tach.width !== 120 * d) { dpr = d; tach.width = 120 * d; tach.height = 120 * d; }
      const ctx = tach.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, 120, 120);
      drawGameTach(ctx, 120, { rpm, maxRpm: maxRpm || 7000, redline, running, ev: redline === null });
      void TH;
    },
    message(html, cls = '') {
      center.className = `hud-center ${cls}`;
      center.innerHTML = html;
    },
  };
}

// Dokunmatik düğmeler (kaba işaretçili cihazlarda gösterilir)
export function touchControls(input, extraButtons = []) {
  const mk = (label, key, cls = '') => {
    const b = h('button', { type: 'button', class: `touch-btn ${cls}` }, label);
    const on = e => { e.preventDefault(); input[key] = 1; b.classList.add('on'); };
    const off = e => { e.preventDefault(); input[key] = 0; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
    return b;
  };
  const left = mk('◀', 'left');
  const right = mk('▶', 'right');
  const gas = mk('Gaz', 'gas', 'gas');
  const brake = mk('Fren', 'brakeT', 'brk');
  return h('div', { class: 'touch-pad' }, h('div', { class: 'tp-l' }, left, right), h('div', { class: 'tp-m' }, ...extraButtons), h('div', { class: 'tp-r' }, brake, gas));
}

// Ekran yön düğmeleri (park oyunu; masaüstünde de görünür): ▲ ▼ ◀ ▶ + vites düğmeleri (D, R)
// input: { gas, brakeT, left, right } (basılı = 1); gears: [[etiket, fn, başlık]]
export function drivePad(input, gears = []) {
  const mk = (label, key, title) => {
    const b = h('button', { type: 'button', class: `pad-btn pad-${key}`, title, 'aria-label': title }, label);
    const on = e => { e.preventDefault(); input[key] = 1; b.classList.add('on'); };
    const off = e => { e.preventDefault(); input[key] = 0; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
    return b;
  };
  const g = gears.map(([label, fn, title]) => {
    const b = h('button', { type: 'button', class: 'pad-btn pad-gear', title, 'aria-label': title }, label);
    b.addEventListener('click', e => { e.preventDefault(); fn(); });
    return b;
  });
  return h('div', { class: 'drive-pad' },
    h('div', { class: 'pad-gears' }, ...g),
    h('div', { class: 'pad-arrows' },
      h('span'), mk('▲', 'gas', 'İleri / gaz (↑, W)'), h('span'),
      mk('◀', 'left', 'Sola (←, A)'), mk('▼', 'brakeT', 'Fren / geri (↓, S)'), mk('▶', 'right', 'Sağa (→, D)')));
}

export function gearLabel(pt) {
  if (pt.isEV) return pt.gear;
  if (pt.isAuto) {
    const a = pt.auto;
    return a.selector === 'D' || a.selector === 'M' ? `${a.selector}${a.gear}` : a.selector;
  }
  return pt.gear;
}

// Duraklatma: HUD'da ⏸ düğmesi + orta menü (Devam, Yeniden başlat, Kurulum)
export function pauseUi({ onToggle, onRestart, onSetup, extra = [] }) {
  const btn = h('button', { type: 'button', class: 'hud-pause', title: 'Duraklat / devam (Esc)', 'aria-label': 'Duraklat' }, '⏸');
  btn.addEventListener('click', e => { e.stopPropagation(); onToggle(); });
  const resume = h('button', { type: 'button', class: 'btn primary' }, '▶ Devam et');
  resume.addEventListener('click', () => onToggle(false));
  const restart = h('button', { type: 'button', class: 'btn' }, '↺ Yeniden başlat');
  restart.addEventListener('click', onRestart);
  const setup = h('button', { type: 'button', class: 'btn' }, '⚙ Kurulum');
  setup.addEventListener('click', onSetup);
  const menu = h('div', { class: 'pause-menu', hidden: true },
    h('div', { class: 'pause-title' }, 'Duraklatıldı'),
    h('div', { class: 'pause-sub' }, 'Oyun, fizik ve motor sesi durdu. Devam etmek için Esc.'),
    h('div', { class: 'pause-btns' }, resume, restart, setup, ...extra));
  return {
    btn, menu,
    set(paused) {
      menu.hidden = !paused;
      btn.textContent = paused ? '▶' : '⏸';
      btn.setAttribute('aria-label', paused ? 'Devam et' : 'Duraklat');
      if (paused) resume.focus({ preventScroll: true });
    },
  };
}
