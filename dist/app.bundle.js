// OTOMATİK ÜRETİLDİ — elle düzenlemeyin. Kaynak: src/ ve data/. Yenilemek için: node tools/bundle.mjs
(function () {
"use strict";
const __defs = {};
const __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id];
  const ex = {};
  __cache[id] = ex;
  __defs[id](ex, __require);
  return ex;
}
__defs["src/core/dom.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "h", { enumerable: true, get: () => h });
Object.defineProperty(__exports, "clear", { enumerable: true, get: () => clear });
Object.defineProperty(__exports, "setText", { enumerable: true, get: () => setText });
// Küçük DOM yardımcıları (çerçeve kullanmadan eleman üretmek için).

// h('div', { class: 'card', onclick: fn }, 'metin', çocukEleman)
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) appendChildren(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// Metni yalnızca değiştiyse günceller (her karede DOM yazmamak için).
function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

};
__defs["src/core/theme.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "resolveTheme", { enumerable: true, get: () => resolveTheme });
Object.defineProperty(__exports, "mapColor", { enumerable: true, get: () => mapColor });
Object.defineProperty(__exports, "initTheme", { enumerable: true, get: () => initTheme });
Object.defineProperty(__exports, "setTheme", { enumerable: true, get: () => setTheme });
Object.defineProperty(__exports, "toggleTheme", { enumerable: true, get: () => toggleTheme });
Object.defineProperty(__exports, "onThemeChange", { enumerable: true, get: () => onThemeChange });
Object.defineProperty(__exports, "themeContext", { enumerable: true, get: () => themeContext });
Object.defineProperty(__exports, "STORAGE_KEY", { enumerable: true, get: () => STORAGE_KEY });
Object.defineProperty(__exports, "TOKENS", { enumerable: true, get: () => TOKENS });
Object.defineProperty(__exports, "TH", { enumerable: true, get: () => TH });
// Tema (Koyu / Açık) — yeniden kullanılabilir modül (ileride 3D sahneler de kullanacak).
//  - Varsayılan: sistem teması (prefers-color-scheme). Kullanıcı seçimi localStorage'da (try/catch içinde).
//  - CSS: <html data-theme="dark|light">, renkler css/main.css değişkenlerinde.
//  - Canvas: çizimler koyu tema renkleriyle yazılmıştır. Açık temada nötr tonlar (arka plan, yazı, ızgara)
//    ve açık zeminde okunmayan parlak tonlar, bağlamın fillStyle/strokeStyle atamasında otomatik
//    eşleştirilir (themeContext). Renk tonu taşıyan çizimler (gaz, alev, araç) değişmez.
//  - TH: o anki temanın renk belirteçleri (yeni kod doğrudan TH.text vb. kullanabilir).

const STORAGE_KEY = 'mss-theme';

const TOKENS = {
  dark: {
    bg: '#0d1117', canvas: '#0f151d', panel: '#151b23', text: '#e6edf3', label: '#c9d4df', muted: '#8b98a5',
    grid: 'rgba(139,152,165,0.14)', axis: 'rgba(139,152,165,0.55)', ink: '#ffffff', accent: '#4fb3ff',
  },
  light: {
    bg: '#f4f6f9', canvas: '#ffffff', panel: '#ffffff', text: '#1b2430', label: '#2f3b48', muted: '#5a6877',
    grid: 'rgba(60,75,92,0.13)', axis: 'rgba(60,75,92,0.55)', ink: '#1b2430', accent: '#1a73c9',
  },
};

// Açık tema eşleştirmesi (anahtar: küçük harf, boşluksuz). rgba için yalnızca r,g,b eşleşir, alfa korunur.
const LIGHT_HEX = {
  // arka planlar / paneller
  '#0d1117': '#f4f6f9', '#0f151d': '#ffffff', '#151b23': '#f7f9fb', '#0b0f14': '#e9edf2',
  '#1c2430': '#eef1f5', '#232d3b': '#e4e9ef', '#2a3544': '#d3dae3', '#1c2633': '#f6f8fb', '#0d131b': '#dde3ea',
  // BİRLİKTE yol sahnesi: gece → gündüz gökyüzü ve tepeler
  '#0d1520': '#a9cdee', '#1a2533': '#e4eff9', '#18222e': '#b4c6ab', '#26302a': '#a3bb8f',
  // yazılar
  '#e6edf3': '#1b2430', '#c9d4df': '#2f3b48', '#8b98a5': '#5a6877', '#9aa7b5': '#586676', '#ffffff': '#1b2430', '#fff': '#1b2430',
  '#d9dee4': '#3a4654',
  // açık zeminde soluk kalan parlak tonlar → koyulaştırılmış
  '#ffd166': '#b07d00', '#7ee0c3': '#13906c', '#fff6a8': '#9c8600', '#ffd36b': '#a87a00', '#ffd43b': '#a68400',
  '#4fb3ff': '#1a73c9', '#5aa9ff': '#1d6fc2', '#a9e34b': '#4f8a0c', '#69db7c': '#258a3b', '#ffe7a3': '#9a7300',
  '#ffb347': '#c46f00', '#ff9f43': '#c76400', '#9fc6ff': '#2e6fb8', '#f5b041': '#b97800', '#ffa94d': '#c26a00',
  '#e0a458': '#a8691a', '#3fcf6e': '#1f9a4b',
};
const LIGHT_RGB = {
  '13,17,23': '248,250,252', '15,21,29': '255,255,255', '11,15,20': '233,237,242',
  '201,212,223': '47,59,72', '230,237,243': '27,36,48', '139,152,165': '70,84,99', '255,255,255': '27,36,48',
  '126,224,195': '19,144,108', '79,179,255': '26,115,201', '255,209,102': '176,125,0',
};

function resolveTheme(stored, systemDark) {
  if (stored === 'dark' || stored === 'light') return stored;
  return systemDark ? 'dark' : 'light';
}

// Renk dizgesini temaya göre eşleştirir (bilinmeyen renk ve gradyan/desen nesneleri aynen döner)
function mapColor(c, theme) {
  if (theme !== 'light' || typeof c !== 'string') return c;
  const k = c.toLowerCase().replace(/\s+/g, '');
  if (LIGHT_HEX[k]) return LIGHT_HEX[k];
  const m = /^rgba?\((\d+),(\d+),(\d+)(,[\d.]+)?\)$/.exec(k);
  if (m) {
    const rgb = LIGHT_RGB[`${m[1]},${m[2]},${m[3]}`];
    if (rgb) return m[4] ? `rgba(${rgb}${m[4]})` : `rgb(${rgb})`;
  }
  return c;
}

const TH = { name: 'dark', version: 0, ...TOKENS.dark };
const listeners = new Set();

function readStored() {
  try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function writeStored(v) {
  try { window.localStorage.setItem(STORAGE_KEY, v); } catch { /* gizli pencere vb.: yok say */ }
}
function systemDark() {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch { return true; }
}

function apply(name) {
  Object.assign(TH, TOKENS[name], { name, version: TH.version + 1 });
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = name;
    document.documentElement.style.colorScheme = name;
  }
  listeners.forEach(fn => fn(name));
}

function initTheme() {
  apply(resolveTheme(readStored(), systemDark()));
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      if (!readStored()) apply(e.matches ? 'dark' : 'light');
    });
  } catch { /* eski tarayıcı */ }
  return TH.name;
}

function setTheme(name) {
  writeStored(name);
  apply(name);
}

function toggleTheme() {
  setTheme(TH.name === 'dark' ? 'light' : 'dark');
  return TH.name;
}

function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 2D bağlamın renk atamalarını temaya bağlar (bağlam başına bir kez çağrılır)
function themeContext(ctx) {
  if (!ctx || ctx.__themed) return ctx;
  const proto = Object.getPrototypeOf(ctx);
  for (const prop of ['fillStyle', 'strokeStyle', 'shadowColor']) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set) continue;
    Object.defineProperty(ctx, prop, {
      configurable: true,
      get() { return d.get.call(this); },
      set(v) { d.set.call(this, mapColor(v, TH.name)); },
    });
  }
  // Gradyan durakları da eşleşsin
  const cl = ctx.createLinearGradient.bind(ctx);
  const cr = ctx.createRadialGradient.bind(ctx);
  const wrapG = g => {
    const add = g.addColorStop.bind(g);
    g.addColorStop = (o, c) => add(o, mapColor(c, TH.name));
    return g;
  };
  ctx.createLinearGradient = (...a) => wrapG(cl(...a));
  ctx.createRadialGradient = (...a) => wrapG(cr(...a));
  ctx.__themed = true;
  return ctx;
}

};
__defs["src/audio/engineSound.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "firingFrequency", { enumerable: true, get: () => firingFrequency });
Object.defineProperty(__exports, "evWhineFrequencies", { enumerable: true, get: () => evWhineFrequencies });
Object.defineProperty(__exports, "turboWhistleFrequency", { enumerable: true, get: () => turboWhistleFrequency });
Object.defineProperty(__exports, "superchargerWhineFrequency", { enumerable: true, get: () => superchargerWhineFrequency });
Object.defineProperty(__exports, "starterFrequency", { enumerable: true, get: () => starterFrequency });
Object.defineProperty(__exports, "soundProfile", { enumerable: true, get: () => soundProfile });
Object.defineProperty(__exports, "EngineSound", { enumerable: true, get: () => EngineSound });
Object.defineProperty(__exports, "STARTER_RPM", { enumerable: true, get: () => STARTER_RPM });
// Motor sesi sentezi (Web Audio API, ses dosyası yok) — yeniden kullanılabilir modül (oyunlar da kullanacak).
//
// Temel fikir: 4 zamanlı motorda her silindir 2 turda bir ateşler →
//   ateşleme frekansı f₀ = (n / 60) · (z / 2)   [Hz]   (n: d/dk, z: silindir sayısı)
// Wankel: her rotor milin her turunda bir kez ateşler → f₀ = (n / 60) · rotor = (n / 60) · (z / 2) / 1,5
// Ses = f₀ ve katları (harmonikler) + egzoz darbesi gürültüsü (f₀ ritminde genlik modülasyonu)
//      + motora özgü karakter (V8 gurultusu = f₀/2 alt harmoniği, dizel tıkırtısı, turbo ıslığı, Wankel vızıltısı...).
// Elektrik motoru: stator oluk frekansı f = oluk · n / 60 ve elektriksel frekans f_e = p · n / 60 (vınlama).
//
// Kullanım:
//   const s = new EngineSound({ AudioContextClass: window.AudioContext });  // kullanıcı hareketinden SONRA
//   s.setEngine(engine);  s.update({ rpm, load, throttle, state: 'run'|'crank'|'off', boost: 0..1 });
//   s.setVolume(0.6);  s.setEnabled(false);  s.dispose();

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- Saf fonksiyonlar (Node'da test edilir) ----------

function firingFrequency(engine, rpm) {
  if (!engine || engine.type === 'electric') return 0;
  return ((Math.abs(rpm) / 60) * (engine.cylinders / 2)) / (engine.cycleShaftRatio || 1);
}

// Elektrik motoru vınlaması: [oluk frekansı, elektriksel frekans]
function evWhineFrequencies(engine, rpm) {
  const n = Math.abs(rpm) / 60;
  return [n * (engine.statorSlots || 12), n * (engine.polePairs || 4)];
}

// Turbo ıslığı: kompresör çarkı devriyle (şarj basıncı oranıyla) yükselir
function turboWhistleFrequency(boostFrac) {
  return 2600 + 5400 * clamp(boostFrac, 0, 1);
}

// Mekanik kompresör uğultusu: kasnak oranı 2,5 × rotor lob geçişi (≈ 8 darbe/tur)
function superchargerWhineFrequency(rpm) {
  return (Math.abs(rpm) / 60) * 2.5 * 8;
}

// Marş motoru: ~200 d/dk krank devri, marş dişlisi oranı ≈ 12 → marş motoru ≈ 2400 d/dk; armatür vınlaması
const STARTER_RPM = 200;
function starterFrequency() {
  return ((STARTER_RPM * 12) / 60) * 3; // 3 kutuplu komütatör darbeleri ≈ 120 Hz
}

// Motor karakteri: harmonikler (f₀ katları ve genlikleri) + gürültü/özel katmanlar
function soundProfile(engine) {
  if (!engine) return null;
  if (engine.type === 'electric') return { kind: 'ev', harmonics: [], whine: 1 };
  const base = {
    kind: 'inline', wave: 'sawtooth', harmonics: [[1, 1], [2, 0.45], [3, 0.2]], sub: 0, noise: 0.35, clatter: 0,
    cutoff: 900, cutoffLoad: 2200, turbo: engine.aspiration === 'turbo', supercharger: engine.aspiration === 'supercharger',
  };
  const z = engine.cylinders;
  if (engine.type === 'wankel') return { ...base, kind: 'wankel', wave: 'square', harmonics: [[1, 1], [2, 0.35], [3, 0.5], [5, 0.25]], noise: 0.25, cutoff: 1500, cutoffLoad: 3500 };
  if (engine.type === 'diesel') return { ...base, kind: 'diesel', harmonics: [[1, 1], [2, 0.5], [4, 0.2]], noise: 0.3, clatter: 0.55, cutoff: 650, cutoffLoad: 1300 };
  if (engine.layout === 'boxer') return { ...base, kind: 'boxer', harmonics: [[1, 1], [1.5, 0.25], [2, 0.4]], sub: z <= 4 ? 0.55 : 0.2, noise: 0.45, cutoff: 800, cutoffLoad: 2000 };
  if (engine.layout === 'V' && z === 8) return { ...base, kind: 'v8', harmonics: [[1, 1], [2, 0.5], [3, 0.2]], sub: 0.7, noise: 0.55, cutoff: 750, cutoffLoad: 1900 };
  if (z >= 10) return { ...base, kind: 'smooth', harmonics: [[1, 1], [2, 0.6], [3, 0.35], [4, 0.2]], sub: 0, noise: 0.18, cutoff: 1500, cutoffLoad: 4200 };
  if (z % 2 === 1) return { ...base, kind: 'odd', harmonics: [[1, 1], [2, 0.35], [3, 0.3]], sub: 0.3, noise: 0.4 };
  return base;
}

// ---------- Ses grafiği ----------

class EngineSound {
  constructor({ AudioContextClass = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null, context = null } = {}) {
    this.ctx = context || (AudioContextClass ? new AudioContextClass() : null);
    if (!this.ctx) throw new Error('Web Audio desteklenmiyor');
    this.engine = null;
    this.nodes = null;
    this.volume = 0.6;
    this.enabled = true;
    this.lastThrottle = 0;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.comp = this.ctx.createDynamicsCompressor ? this.ctx.createDynamicsCompressor() : null;
    if (this.comp) { this.master.connect(this.comp); this.comp.connect(this.ctx.destination); } else this.master.connect(this.ctx.destination);
    this.noiseBuf = this.makeNoise();
    this.applyVolume();
  }

  makeNoise() {
    const len = Math.floor(this.ctx.sampleRate * 2);
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff) - 1; }
    return b;
  }

  noise() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    return s;
  }

  osc(type, f) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    return o;
  }

  gain(v = 0) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  filter(type, f, q = 0.8) {
    const fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    return fl;
  }

  setEngine(engine) {
    if (engine === this.engine) return;
    this.teardown();
    this.engine = engine;
    if (!engine) return;
    const P = soundProfile(engine);
    const N = { profile: P, sources: [], harm: [] };
    const out = this.gain(0); // motor seviyesi (durum + yük)
    out.connect(this.master);
    N.out = out;
    const start = n => { n.start(); N.sources.push(n); return n; };

    if (P.kind === 'ev') {
      N.whine = start(this.osc('sine', 100));
      N.whineG = this.gain(0);
      N.whine.connect(N.whineG); N.whineG.connect(out);
      N.elec = start(this.osc('triangle', 50));
      N.elecG = this.gain(0);
      N.elec.connect(N.elecG); N.elecG.connect(out);
      N.inv = start(this.osc('sine', 7800)); // inverter anahtarlama tonu (çok hafif)
      N.invG = this.gain(0);
      N.inv.connect(N.invG); N.invG.connect(out);
      this.nodes = N;
      return;
    }
    // Harmonikler → alçak geçiren süzgeç
    N.lp = this.filter('lowpass', P.cutoff, 0.9);
    N.lp.connect(out);
    for (const [k, a] of P.harmonics) {
      const o = start(this.osc(k === 1 ? P.wave : 'sine', 50 * k));
      const g = this.gain(a * (k === 1 ? 0.5 : 0.35));
      o.connect(g); g.connect(N.lp);
      N.harm.push({ o, k });
    }
    if (P.sub) {
      N.sub = start(this.osc('triangle', 25));
      N.subG = this.gain(P.sub * 0.45);
      N.sub.connect(N.subG); N.subG.connect(N.lp);
    }
    // Egzoz darbesi: gürültü × (f₀ ritminde kare dalga)
    const nz = start(this.noise());
    N.exBp = this.filter('bandpass', 260, 0.7);
    N.exAm = this.gain(P.noise * 0.25);
    N.exLfo = start(this.osc('square', 50));
    N.exLfoG = this.gain(P.noise * 0.25);
    N.exLfo.connect(N.exLfoG); N.exLfoG.connect(N.exAm.gain);
    nz.connect(N.exBp); N.exBp.connect(N.exAm); N.exAm.connect(out);
    if (P.clatter) {
      N.clBp = this.filter('bandpass', 2600, 1.2);
      N.clAm = this.gain(0);
      N.clLfo = start(this.osc('square', 50));
      N.clLfoG = this.gain(P.clatter * 0.18);
      N.clLfo.connect(N.clLfoG); N.clLfoG.connect(N.clAm.gain);
      nz.connect(N.clBp); N.clBp.connect(N.clAm); N.clAm.connect(out);
    }
    if (P.turbo || P.supercharger) {
      N.tu = start(this.osc('sine', 3000));
      N.tuG = this.gain(0);
      N.tu.connect(N.tuG); N.tuG.connect(this.master);
    }
    if (P.turbo) {
      // "Psşt": gaz kesilince basınç tahliye valfi (blow-off) — yüksek geçiren gürültü patlaması
      N.bovHp = this.filter('highpass', 1800, 0.7);
      N.bovG = this.gain(0);
      nz.connect(N.bovHp); N.bovHp.connect(N.bovG); N.bovG.connect(this.master);
    }
    // Marş motoru vınlaması
    N.st = start(this.osc('sawtooth', starterFrequency()));
    N.stLp = this.filter('lowpass', 700, 1);
    N.stG = this.gain(0);
    N.st.connect(N.stLp); N.stLp.connect(N.stG); N.stG.connect(this.master);
    this.nodes = N;
  }

  teardown() {
    if (!this.nodes) return;
    for (const s of this.nodes.sources) { try { s.stop(); } catch { /* zaten durmuş */ } }
    try { this.nodes.out.disconnect(); } catch { /* yok say */ }
    for (const k of ['tuG', 'bovG', 'stG']) if (this.nodes[k]) { try { this.nodes[k].disconnect(); } catch { /* yok say */ } }
    this.nodes = null;
  }

  // Parametre yumuşak geçişi (tıkırtısız)
  ramp(param, v, tau = 0.04) {
    const t = this.ctx.currentTime;
    if (param.setTargetAtTime) param.setTargetAtTime(v, t, tau);
    else param.value = v;
  }

  update({ rpm = 0, load = 0, throttle = load, state = 'run', boost = 0 } = {}) {
    const N = this.nodes;
    const e = this.engine;
    if (!N || !e) return;
    const P = N.profile;
    const L = clamp(load, 0, 1);
    if (P.kind === 'ev') {
      const on = state === 'run';
      const [fs, fe] = evWhineFrequencies(e, rpm);
      const sp = clamp(Math.abs(rpm) / (e.maxRpm || 16000), 0, 1);
      this.ramp(N.whine.frequency, Math.max(20, fs));
      this.ramp(N.elec.frequency, Math.max(20, fe));
      this.ramp(N.whineG.gain, on ? (0.04 + 0.22 * L) * Math.min(1, sp * 8) : 0);
      this.ramp(N.elecG.gain, on ? 0.05 * Math.min(1, sp * 6) : 0);
      this.ramp(N.invG.gain, on ? 0.006 + 0.01 * L : 0);
      this.ramp(N.out.gain, on ? 0.9 : 0, 0.1);
      return;
    }
    const crank = state === 'crank';
    const run = state === 'run';
    const n = crank ? STARTER_RPM : rpm;
    const f0 = Math.max(4, firingFrequency(e, n));
    for (const { o, k } of N.harm) this.ramp(o.frequency, f0 * k);
    if (N.sub) this.ramp(N.sub.frequency, f0 / 2);
    this.ramp(N.exLfo.frequency, f0);
    this.ramp(N.exBp.frequency, clamp(120 + f0 * 1.6, 120, 2400));
    if (N.clLfo) {
      this.ramp(N.clLfo.frequency, f0);
      this.ramp(N.clAm.gain, run ? P.clatter * (0.12 + 0.08 * (1 - L)) : 0);
    }
    this.ramp(N.lp.frequency, P.cutoff + P.cutoffLoad * L + f0 * 2);
    // Seviye: rölantide sakin, yük ve devirle artar; marşta alçak
    const level = run ? 0.35 + 0.45 * L + 0.2 * clamp(rpm / (e.redline || 7000), 0, 1) : crank ? 0.22 : 0;
    this.ramp(N.out.gain, level, run || crank ? 0.05 : 0.25);
    this.ramp(N.stG.gain, crank ? 0.12 : 0, 0.03);
    if (N.tu) {
      const tf = P.supercharger ? superchargerWhineFrequency(rpm) : turboWhistleFrequency(boost);
      this.ramp(N.tu.frequency, Math.min(12000, tf));
      this.ramp(N.tuG.gain, run ? (P.supercharger ? 0.012 * L * clamp(rpm / 4000, 0, 1.5) : 0.03 * clamp(boost, 0, 1) ** 1.5) : 0, 0.15);
    }
    if (N.bovG && run && this.lastThrottle > 0.5 && throttle < 0.15 && boost > 0.3) this.blowOff(boost);
    this.lastThrottle = throttle;
  }

  blowOff(boost) {
    const g = this.nodes.bovG.gain;
    const t = this.ctx.currentTime;
    if (g.cancelScheduledValues) g.cancelScheduledValues(t);
    if (g.setValueAtTime) {
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(0.25 * boost, t + 0.02);
      g.setTargetAtTime(0, t + 0.05, 0.12);
    }
  }

  silence() {
    if (this.nodes) this.ramp(this.nodes.out.gain, 0, 0.1);
    if (this.nodes && this.nodes.tuG) this.ramp(this.nodes.tuG.gain, 0, 0.1);
    if (this.nodes && this.nodes.stG) this.ramp(this.nodes.stG.gain, 0, 0.05);
  }

  applyVolume() {
    this.ramp(this.master.gain, this.enabled ? this.volume * 0.5 : 0, 0.05);
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    this.applyVolume();
  }

  setEnabled(on) {
    this.enabled = !!on;
    this.applyVolume();
    if (on && this.ctx.state === 'suspended') this.ctx.resume();
  }

  resume() {
    if (this.ctx.state === 'suspended') return this.ctx.resume();
    return Promise.resolve();
  }

  dispose() {
    this.teardown();
    try { this.ctx.close(); } catch { /* yok say */ }
  }
}

};
__defs["src/ui/soundControl.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "initSound", { enumerable: true, get: () => initSound });
Object.defineProperty(__exports, "feedSound", { enumerable: true, get: () => feedSound });
Object.defineProperty(__exports, "silenceSound", { enumerable: true, get: () => silenceSound });
Object.defineProperty(__exports, "soundControls", { enumerable: true, get: () => soundControls });
Object.defineProperty(__exports, "feedPowertrain", { enumerable: true, get: () => feedPowertrain });
// Motor sesi denetimi: tek bir EngineSound örneği, açık/kapalı + ses düzeyi (localStorage, try/catch).
// AudioContext, tarayıcı kuralı gereği ilk kullanıcı hareketinden (tık/tuş/dokunma) sonra oluşturulur.
// Sayfalar her karede feedSound(motor, durum) çağırır; sayfa değişince silenceSound().
const { h } = __require("src/core/dom.js");
const { EngineSound } = __require("src/audio/engineSound.js");

const KEY = 'mss-sound';
const S = { enabled: true, volume: 0.6, sound: null, failed: false, ui: null };

function load() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (v) { S.enabled = !!v.enabled; S.volume = Number(v.volume) || 0; }
  } catch { /* yok say */ }
}
function save() {
  try { window.localStorage.setItem(KEY, JSON.stringify({ enabled: S.enabled, volume: S.volume })); } catch { /* yok say */ }
}

function ensure() {
  if (S.sound || S.failed) return S.sound;
  try {
    S.sound = new EngineSound();
    S.sound.setVolume(S.volume);
    S.sound.setEnabled(S.enabled);
    window.__sound = S.sound; // test/hata ayıklama
  } catch (err) {
    S.failed = true;
    if (S.ui) S.ui.btn.title = 'Bu tarayıcı Web Audio desteklemiyor';
  }
  return S.sound;
}

function initSound() {
  load();
  const gesture = () => {
    if (!S.enabled) return;
    const s = ensure();
    if (s) s.resume();
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, gesture, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!S.sound) return;
    if (document.hidden) S.sound.ctx.suspend(); else if (S.enabled) S.sound.resume();
  });
}

function feedSound(engine, params) {
  if (!S.sound || !S.enabled) return;
  S.sound.setEngine(engine);
  S.sound.update(params);
}

function silenceSound() {
  if (S.sound) S.sound.silence();
}

function refresh() {
  if (!S.ui) return;
  S.ui.btn.textContent = S.enabled ? '🔊 Ses açık' : '🔇 Ses kapalı';
  S.ui.btn.setAttribute('aria-pressed', String(S.enabled));
  S.ui.vol.value = String(Math.round(S.volume * 100));
}

function soundControls() {
  const btn = h('button', { type: 'button', class: 'btn', title: 'Motor sesini aç/kapat (Web Audio ile üretilir, ses dosyası yok)' });
  const vol = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Ses düzeyi' });
  btn.addEventListener('click', () => {
    S.enabled = !S.enabled;
    const s = S.enabled ? ensure() : S.sound;
    if (s) s.setEnabled(S.enabled);
    save();
    refresh();
  });
  vol.addEventListener('input', () => {
    S.volume = Number(vol.value) / 100;
    if (S.sound) S.sound.setVolume(S.volume);
    save();
  });
  S.ui = { btn, vol };
  refresh();
  return h('span', { class: 'sound-ctl' }, btn, h('label', { class: 'vol' }, 'Düzey', vol));
}

// Güç aktarımı simülasyonu olan sayfalar için kısayol
function feedPowertrain(pt, s) {
  if (!S.sound || !S.enabled) return;
  const e = pt.engine;
  feedSound(e, {
    rpm: s.rpm,
    load: pt.isEV ? Math.max(pt.throttle, pt.brake * 0.6) : s.load || 0,
    throttle: pt.throttle,
    state: s.engineState,
    boost: e.boostBar ? s.boostBar / e.boostBar : 0,
  });
}

};
__defs["src/core/router.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "parseHash", { enumerable: true, get: () => parseHash });
Object.defineProperty(__exports, "onRouteChange", { enumerable: true, get: () => onRouteChange });
Object.defineProperty(__exports, "navigate", { enumerable: true, get: () => navigate });
// URL karma (hash) tabanlı basit yönlendirici: #/motor/14tsi gibi.

function parseHash(hash) {
  const clean = (hash || '').replace(/^#\/?/, '');
  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  return { section: parts[0] || '', sub: parts[1] || '', parts };
}

function onRouteChange(handler) {
  const run = () => handler(parseHash(location.hash));
  window.addEventListener('hashchange', run);
  run();
}

function navigate(path) {
  location.hash = path.startsWith('#') ? path : `#/${path}`;
}

};
__defs["src/core/loop.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "setActivePage", { enumerable: true, get: () => setActivePage });
// Tek animasyon döngüsü. Etkin sayfanın update(dt) ve draw() yöntemlerini çağırır.

let active = null;
let last = 0;
let running = false;

function setActivePage(page) {
  active = page;
  last = 0;
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
}

function frame(t) {
  const dt = last ? Math.min((t - last) / 1000, 0.1) : 0; // sekme geri gelince büyük sıçrama olmasın
  last = t;
  if (active) {
    try {
      if (active.update) active.update(dt);
      if (active.draw) active.draw();
    } catch (err) {
      console.error(err);
      active = null; // sonsuz hata döngüsünü engelle
    }
  }
  requestAnimationFrame(frame);
}

};
__defs["data/engines.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "getEngine", { enumerable: true, get: () => getEngine });
Object.defineProperty(__exports, "ENGINES", { enumerable: true, get: () => ENGINES });
// Motor verileri — gerçeğe yakın TEMSİLİ (yaklaşık) değerlerdir.
// Birimler: çap/strok/biyel [mm], tork [Nm], güç [kW], devir [d/dk], basınç artışı [bar, gösterge].
// Tork eğrisi: tam gazda (tam yük) motor milindeki tork; noktalar arası doğrusal ara değerleme yapılır.
// Açılar "çevrim açısı" α cinsindendir: α=0 emme başı ÜÖN, 360 ateşleme ÜÖN'ü, 720 = çevrim sonu.

const SI_COMBUSTION = { soc: -15, duration: 50, wiebeA: 5, wiebeM: 2, sparkAdvance: 22 };
const DIESEL_COMBUSTION = { soc: -6, duration: 50, wiebeA: 5, wiebeM: 1.2, injectionAdvance: 10 };
const SI_VALVES = { ivo: -10, ivc: 230, evo: 500, evc: 730, intakeLift: 9.5, exhaustLift: 9.0 };
const DIESEL_VALVES = { ivo: -6, ivc: 210, evo: 495, evc: 725, intakeLift: 8.5, exhaustLift: 8.5 };

const ENGINES = [
  {
    id: '14tsi',
    name: '1.4 TSI',
    fullName: '1.4 TSI — 4 silindir turbo benzinli (EA211 benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 74.5, stroke: 80.0, conrod: 140,
    compressionRatio: 10.5,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.2,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 6000, maxRpm: 6500,
    torqueCurve: [[500, 80], [750, 110], [1000, 165], [1250, 205], [1500, 250], [3500, 250], [4000, 245],
      [4500, 231], [5000, 210], [5500, 191], [6000, 175], [6500, 150]],
    ratedPower: { kw: 110, rpm: '5000–6000' }, ratedTorque: { nm: 250, rpm: '1500–3500' },
    inertia: 0.13,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Küçük hacimli ama turbo sayesinde düşük devirden yüksek tork veren modern benzinli motor. ' +
      'Turbo, egzoz gazının enerjisiyle havayı sıkıştırıp silindire daha fazla hava (ve yakıt) sokar.',
  },
  {
    id: '16tdi',
    name: '1.6 TDI',
    fullName: '1.6 TDI — 4 silindir turbo dizel (EA288 benzeri)',
    type: 'diesel',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 79.5, stroke: 80.5, conrod: 140,
    compressionRatio: 16.2,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.5,
    injection: 'Common-rail dizel direkt enjeksiyon + kızdırma bujisi',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 4800, maxRpm: 5000,
    torqueCurve: [[500, 70], [800, 110], [1000, 150], [1250, 205], [1500, 250], [3200, 250], [3500, 232],
      [4000, 203], [4500, 165], [5000, 120]],
    ratedPower: { kw: 85, rpm: '3500–4000' }, ratedTorque: { nm: 250, rpm: '1500–3200' },
    inertia: 0.16,
    combustion: DIESEL_COMBUSTION, valves: DIESEL_VALVES,
    description: 'Dizel motorda buji yoktur: hava çok yüksek oranda sıkıştırılıp ısınır, püskürtülen yakıt ' +
      'bu sıcak havada kendiliğinden tutuşur. Gaz kelebeği yoktur; yük, püskürtülen yakıt miktarıyla ayarlanır.',
  },
  {
    id: '20tdi',
    name: '2.0 TDI',
    fullName: '2.0 TDI — 4 silindir turbo dizel (EA288 benzeri)',
    type: 'diesel',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 81.0, stroke: 95.5, conrod: 144,
    compressionRatio: 15.8,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.6,
    injection: 'Common-rail dizel direkt enjeksiyon + kızdırma bujisi',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 5000, maxRpm: 5200,
    torqueCurve: [[500, 90], [800, 130], [1000, 175], [1250, 245], [1500, 310], [1750, 340], [3000, 340],
      [3500, 300], [4000, 263], [4500, 215], [5000, 168], [5200, 140]],
    ratedPower: { kw: 110, rpm: '3500–4000' }, ratedTorque: { nm: 340, rpm: '1750–3000' },
    inertia: 0.2,
    combustion: DIESEL_COMBUSTION, valves: DIESEL_VALVES,
    description: 'Uzun stroklu (strok > çap) dizel motor; düşük devirde yüksek tork üretir. ' +
      'Yüksek sıkıştırma oranı sayesinde verimi benzinliye göre yüksektir.',
  },
  {
    id: '20tsi',
    name: '2.0 TSI',
    fullName: '2.0 TSI — 4 silindir turbo benzinli (EA888 benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 82.5, stroke: 92.8, conrod: 144,
    compressionRatio: 9.6,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.5,
    injection: 'Benzin direkt + port enjeksiyon, buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 110], [750, 150], [1000, 225], [1250, 290], [1500, 350], [4400, 350], [4500, 344],
      [5000, 309], [5500, 281], [6000, 258], [6200, 250], [6500, 225], [6800, 200]],
    ratedPower: { kw: 162, rpm: '4500–6200' }, ratedTorque: { nm: 350, rpm: '1500–4400' },
    inertia: 0.16,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Performans otomobillerinde sık kullanılan 2 litrelik turbo benzinli motor. ' +
      'Geniş bir devir aralığında sabit (düz) tork verir.',
  },
  {
    id: 'v6',
    name: 'V6 3.0 (kompresörlü)',
    fullName: 'V6 3.0 — 90° V6, mekanik kompresörlü benzinli (3.0 TFSI benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 6,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3], label: 'Sol sıra (A)' }, { angle: 45, cyl: [4, 5, 6], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 4, 3, 6, 2, 5],
    bore: 84.5, stroke: 89.0, conrod: 153,
    compressionRatio: 10.5,
    aspiration: 'supercharger', turboCount: 0, boostBar: 0.8,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 700, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 200], [700, 250], [1000, 300], [1500, 350], [2000, 390], [2500, 420], [2900, 440],
      [5300, 440], [5500, 425], [6000, 390], [6500, 360], [6800, 330]],
    ratedPower: { kw: 245, rpm: '5500–6500' }, ratedTorque: { nm: 440, rpm: '2900–5300' },
    inertia: 0.22,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Silindirler iki sıra halinde "V" şeklinde dizilmiştir; motor kısa ve kompakt olur. ' +
      'Kompresör (süper şarj) krank milinden kayışla döndürülür, bu yüzden turbo gecikmesi yoktur.',
  },
  {
    id: 'v8',
    name: 'V8 4.0 (çift turbo)',
    fullName: 'V8 4.0 — 90° V8, çift turbo benzinli (4.0 TFSI benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 8,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3, 4], label: 'Sol sıra (A)' }, { angle: 45, cyl: [5, 6, 7, 8], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 5, 4, 8, 6, 3, 7, 2],
    bore: 84.5, stroke: 89.0, conrod: 154,
    compressionRatio: 10.1,
    aspiration: 'turbo', turboCount: 2, boostBar: 1.3,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 650, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 220], [700, 300], [1000, 420], [1400, 550], [5200, 550], [5500, 536], [6000, 492],
      [6400, 461], [6800, 420]],
    ratedPower: { kw: 309, rpm: '5500–6400' }, ratedTorque: { nm: 550, rpm: '1400–5200' },
    inertia: 0.25,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Çapraz düzlemli krank milli V8: her 90°de bir silindir ateşlenir, motor çok dengeli ve ' +
      'güçlüdür. İki turbo V\'nin içine yerleştirilmiştir ("sıcak V").',
  },
  {
    id: 'v12',
    name: 'V12 6.5 (atmosferik)',
    fullName: 'V12 6.5 — 60° V12, atmosferik benzinli (süper spor otomobil benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 12,
    bankAngle: 60,
    rows: [{ angle: -30, cyl: [1, 2, 3, 4, 5, 6], label: 'Sol sıra (A)' }, { angle: 30, cyl: [7, 8, 9, 10, 11, 12], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 7, 4, 10, 2, 8, 6, 12, 3, 9, 5, 11],
    bore: 95.0, stroke: 76.4, conrod: 155,
    compressionRatio: 11.8,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Benzin port enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 900, redline: 8500, maxRpm: 8700,
    torqueCurve: [[500, 300], [1000, 400], [2000, 500], [3000, 570], [4000, 630], [5000, 675], [5500, 690],
      [6500, 680], [7500, 640], [8250, 596], [8500, 560], [8700, 520]],
    ratedPower: { kw: 515, rpm: '8250' }, ratedTorque: { nm: 690, rpm: '5500' },
    inertia: 0.3,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Turbosuz (atmosferik), kısa stroklu (çap > strok), yüksek devirli motor. Her 60°de bir ' +
      'ateşleme olduğu için tork neredeyse hiç dalgalanmaz.',
  },
  {
    id: 'w16',
    name: 'W16 8.0 (dört turbo)',
    fullName: 'W16 8.0 — dört turbolu W16 (hiper otomobil benzeri)',
    type: 'si',
    layout: 'W',
    cylinders: 16,
    bankAngle: 90,
    rows: [
      { angle: -52.5, cyl: [1, 3, 5, 7], label: 'Sol dış sıra' },
      { angle: -37.5, cyl: [2, 4, 6, 8], label: 'Sol iç sıra' },
      { angle: 37.5, cyl: [9, 11, 13, 15], label: 'Sağ iç sıra' },
      { angle: 52.5, cyl: [10, 12, 14, 16], label: 'Sağ dış sıra' },
    ],
    firingOrder: [1, 14, 9, 4, 7, 12, 15, 6, 13, 8, 3, 16, 11, 2, 5, 10],
    bore: 86.0, stroke: 86.0, conrod: 141,
    compressionRatio: 9.0,
    aspiration: 'turbo', turboCount: 4, boostBar: 1.4,
    injection: 'Benzin port enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 6400, maxRpm: 6600,
    torqueCurve: [[500, 350], [800, 520], [1000, 600], [1500, 850], [2000, 1150], [2200, 1250], [5500, 1250],
      [6000, 1171], [6400, 1050], [6600, 980]],
    ratedPower: { kw: 736, rpm: '6000' }, ratedTorque: { nm: 1250, rpm: '2200–5500' },
    inertia: 0.5,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'İki adet dar açılı (15°) VR8 motorun 90° açıyla birleşmesinden oluşan "W" dizilim. ' +
      '16 silindir çok kısa bir blokta toplanır; dört turbo ile 1000 PS üzeri güç üretir.',
  },
  {
    id: '10tsi',
    name: '1.0 TSI (3 silindir)',
    fullName: '1.0 TSI — 3 silindir turbo benzinli (küçük şehir otomobili benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 3,
    rows: [{ angle: 0, cyl: [1, 2, 3] }],
    firingOrder: [1, 2, 3],
    bore: 74.5, stroke: 76.4, conrod: 140,
    compressionRatio: 10.5,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.2,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 6000, maxRpm: 6300,
    torqueCurve: [[500, 70], [800, 100], [1000, 130], [1500, 170], [2000, 200], [3500, 200], [4000, 195], [4500, 178],
      [5000, 162], [5500, 147], [6000, 128], [6300, 115]],
    ratedPower: { kw: 85, rpm: '5000–5500' }, ratedTorque: { nm: 200, rpm: '2000–3500' },
    inertia: 0.1,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Üç silindirli motorda her 240°de bir ateşleme olur. Hafif ve verimlidir; dengesizliği azaltmak için ' +
      'krank milinde karşı ağırlıklar kullanılır. Karakteristik "tırtıklı" bir sesi vardır.',
  },
  {
    id: '25tfsi',
    name: '2.5 TFSI (5 silindir)',
    fullName: '2.5 TFSI — 5 silindir turbo benzinli (spor kompakt benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 5,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4, 5] }],
    firingOrder: [1, 2, 4, 5, 3],
    bore: 82.5, stroke: 92.8, conrod: 144,
    compressionRatio: 10.0,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.6,
    injection: 'Benzin direkt + port enjeksiyon, buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 7000, maxRpm: 7200,
    torqueCurve: [[500, 150], [750, 200], [1000, 260], [1500, 380], [1950, 480], [5850, 480], [6500, 432], [7000, 401], [7200, 370]],
    ratedPower: { kw: 294, rpm: '5850–7000' }, ratedTorque: { nm: 480, rpm: '1950–5850' },
    inertia: 0.18,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Beş silindirde ateşleme aralığı 144°dir; 1-2-4-5-3 sırası kendine has, dalgalı bir egzoz sesi verir.',
  },
  {
    id: '30i6',
    name: '3.0 sıralı 6 (turbo)',
    fullName: '3.0 sıralı 6 silindir turbo benzinli (spor sedan benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 6,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4, 5, 6] }],
    firingOrder: [1, 5, 3, 6, 2, 4],
    bore: 82.0, stroke: 94.6, conrod: 144,
    compressionRatio: 11.0,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.3,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 650, redline: 7000, maxRpm: 7200,
    torqueCurve: [[500, 180], [750, 240], [1000, 320], [1300, 420], [1600, 500], [5000, 500], [5500, 486], [6000, 446], [6500, 411], [7000, 360], [7200, 335]],
    ratedPower: { kw: 280, rpm: '5500–6500' }, ratedTorque: { nm: 500, rpm: '1600–5000' },
    inertia: 0.2,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Sıralı 6 silindir doğası gereği dengelidir: birincil ve ikincil kuvvetler kendiliğinden sönümlenir. Çok pürüzsüz çalışır.',
  },
  {
    id: 'b4',
    name: 'Boxer 4 2.0 (atmosferik)',
    fullName: 'Boxer 4 — 2.0 karşılıklı (yatay) 4 silindir atmosferik benzinli',
    type: 'si',
    layout: 'boxer',
    cylinders: 4,
    bankAngle: 180,
    rows: [{ angle: -90, cyl: [1, 3], label: 'Sol sıra' }, { angle: 90, cyl: [2, 4], label: 'Sağ sıra' }],
    firingOrder: [1, 3, 2, 4],
    bore: 86.0, stroke: 86.0, conrod: 131,
    compressionRatio: 12.5,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Direkt + port enjeksiyon, buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 700, redline: 7400, maxRpm: 7600,
    torqueCurve: [[500, 120], [1000, 160], [2000, 180], [3000, 190], [4000, 182], [5000, 195], [6400, 205], [7000, 200], [7400, 185], [7600, 175]],
    ratedPower: { kw: 147, rpm: '7000' }, ratedTorque: { nm: 205, rpm: '6400–6600' },
    inertia: 0.12,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Boxer motorda silindirler karşılıklı yatar; karşı pistonlar aynı anda içe-dışa gider ve birbirini dengeler. ' +
      'Motor alçak olduğu için ağırlık merkezi düşer.',
  },
  {
    id: 'b6',
    name: 'Boxer 6 3.8 (atmosferik)',
    fullName: 'Boxer 6 — 3.8 karşılıklı 6 silindir atmosferik benzinli (spor otomobil benzeri)',
    type: 'si',
    layout: 'boxer',
    cylinders: 6,
    bankAngle: 180,
    rows: [{ angle: -90, cyl: [1, 2, 3], label: 'Sol sıra' }, { angle: 90, cyl: [4, 5, 6], label: 'Sağ sıra' }],
    firingOrder: [1, 6, 2, 4, 3, 5],
    bore: 102.0, stroke: 77.5, conrod: 128,
    compressionRatio: 12.5,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 7800, maxRpm: 8000,
    torqueCurve: [[500, 250], [1000, 320], [2000, 370], [3000, 390], [4000, 410], [5000, 430], [5600, 440], [6500, 420], [7400, 379], [7800, 350], [8000, 330]],
    ratedPower: { kw: 294, rpm: '7400' }, ratedTorque: { nm: 440, rpm: '5600' },
    inertia: 0.18,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Kısa stroklu, yüksek devirli boxer 6. Karşılıklı pistonlar sayesinde titreşimi çok düşüktür.',
  },
  {
    id: 'v10',
    name: 'V10 5.2 (atmosferik)',
    fullName: 'V10 5.2 — 90° V10, atmosferik benzinli (süper spor benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 10,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3, 4, 5], label: 'Sol sıra (A)' }, { angle: 45, cyl: [6, 7, 8, 9, 10], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 6, 5, 10, 2, 7, 3, 8, 4, 9],
    bore: 84.5, stroke: 92.8, conrod: 154,
    compressionRatio: 12.7,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Direkt + port enjeksiyon, buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 900, redline: 8500, maxRpm: 8700,
    torqueCurve: [[500, 250], [1000, 330], [2000, 400], [3000, 440], [4000, 470], [5000, 510], [6500, 560], [7500, 545], [8250, 520], [8500, 495], [8700, 470]],
    ratedPower: { kw: 449, rpm: '8250' }, ratedTorque: { nm: 560, rpm: '6500' },
    inertia: 0.28,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: '90° V10 motorda kaydırılmış krank muyluları sayesinde her 72°de bir eşit aralıklı ateşleme olur. Yüksek devirde çığlık atan bir sesi vardır.',
  },
  {
    id: 'v6tdi',
    name: 'V6 3.0 TDI (dizel)',
    fullName: 'V6 3.0 TDI — 90° V6 turbo dizel (SUV benzeri)',
    type: 'diesel',
    layout: 'V',
    cylinders: 6,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3], label: 'Sol sıra (A)' }, { angle: 45, cyl: [4, 5, 6], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 4, 3, 6, 2, 5],
    bore: 83.0, stroke: 91.4, conrod: 160,
    compressionRatio: 16.0,
    aspiration: 'turbo', turboCount: 1, boostBar: 2.0,
    injection: 'Common-rail dizel direkt enjeksiyon + kızdırma bujisi',
    valvesPerCyl: 4,
    idleRpm: 650, redline: 4800, maxRpm: 5000,
    torqueCurve: [[500, 200], [800, 330], [1000, 450], [1250, 600], [3250, 600], [3500, 573], [4000, 501], [4500, 420], [5000, 330]],
    ratedPower: { kw: 210, rpm: '3500–4000' }, ratedTorque: { nm: 600, rpm: '1250–3250' },
    inertia: 0.28,
    combustion: DIESEL_COMBUSTION, valves: DIESEL_VALVES,
    description: 'Büyük dizel V6: çok düşük devirden itibaren çok yüksek tork (600 Nm). Ağır araçlar ve çekme işleri için idealdir.',
  },
  {
    id: 'wankel',
    name: 'Wankel 1.3 (iki rotor)',
    fullName: 'Wankel döner motor — 1.3 iki rotorlu (spor coupe benzeri)',
    type: 'wankel',
    layout: 'wankel',
    rotors: 2,
    chamberCc: 654,
    // Model: her rotorun 3 yüzü = 3 "odacık"; toplam 6 odacık, çevrim açısında 120°de bir ateşleme.
    // Eksantrik mili 1080° dönerken her odacık bir 4 zamanlı çevrim tamamlar (çevrim açısı = 2/3 × mil açısı).
    cylinders: 6,
    cycleShaftRatio: 1.5,
    vdTotalEq: 2616, // 4 zamanlı eşdeğer hacim (tork hesabı için): 2 rotor × 2 × 654 cm³
    rows: [{ angle: 0, cyl: [1, 3, 5], label: 'Rotor 1' }, { angle: 0, cyl: [2, 4, 6], label: 'Rotor 2' }],
    firingOrder: [1, 2, 3, 4, 5, 6],
    bore: 94.0, stroke: 94.24, conrod: 100000, // sanal piston: hacim değişimi sinüs biçimli (λ ≈ 0)
    compressionRatio: 10.0,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Port enjeksiyon, rotor başına iki buji (önde/arkada)',
    valvesPerCyl: 0,
    idleRpm: 850, redline: 9000, maxRpm: 9300,
    torqueCurve: [[500, 90], [1000, 120], [2000, 150], [3000, 170], [4000, 185], [5000, 205], [5500, 211], [6500, 207], [7500, 203], [8200, 198], [9000, 180], [9300, 165]],
    ratedPower: { kw: 170, rpm: '8200' }, ratedTorque: { nm: 211, rpm: '5500' },
    inertia: 0.08,
    combustion: SI_COMBUSTION,
    valves: { ivo: -10, ivc: 230, evo: 500, evc: 730, intakeLift: 9, exhaustLift: 9 }, // port açıklıkları (supap yok)
    description: 'Pistonsuz motor: üçgen rotor, oval (epitrokoid) gövdede eksantrik mil etrafında döner. Rotorun her yüzü ayrı bir ' +
      'yanma odası oluşturur; supap yoktur, gaz yolları portlarla açılıp kapanır. Çok yüksek devire çıkar, titreşimi azdır.',
  },
  {
    id: 'hibrit',
    name: 'Hibrit 2.0 (4 silindir + elektrik)',
    fullName: 'Hibrit — 2.0 Atkinson 4 silindir benzinli + elektrik motoru (paralel)',
    type: 'si',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 80.5, stroke: 97.6, conrod: 150,
    compressionRatio: 14.0,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Direkt + port enjeksiyon, Atkinson çevrimi (geç emme supabı kapanışı)',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 110], [1000, 140], [2000, 165], [3000, 178], [4400, 190], [5000, 188], [6000, 178], [6500, 165], [6800, 155]],
    ratedPower: { kw: 112, rpm: '6000' }, ratedTorque: { nm: 190, rpm: '4400' },
    inertia: 0.14,
    combustion: SI_COMBUSTION,
    valves: { ...SI_VALVES, ivc: 250 },
    // Krank miline bağlı elektrik motoru (paralel hibrit): gaza basınca destek verir, frende/yavaşlarken şarj eder
    hybrid: { peakPowerKw: 80, peakTorque: 200, maxRpm: 7000, regenPowerKw: 60, regenTorque: 160, batteryKwh: 1.6, batteryV: 280 },
    description: 'Paralel hibritte benzinli motor ile elektrik motoru aynı mili döndürür. Elektrik motoru düşük devirde anında tork ' +
      'desteği verir, frenlerken enerjiyi bataryaya geri kazanır. Atkinson çevrimi düşük güç ama yüksek verim sağlar.',
  },
  {
    id: 'ev',
    name: 'Elektrik motoru',
    fullName: 'Elektrik motoru — kalıcı mıknatıslı senkron motor (PMSM)',
    type: 'electric',
    layout: 'electric',
    peakPowerKw: 150,
    peakTorque: 310,
    maxRpm: 16000,
    polePairs: 4,
    statorSlots: 12,
    regenPowerKw: 100,
    regenTorque: 250,
    batteryV: 400,
    batteryKwh: 77,
    inertia: 0.06,
    description: 'Elektrik motoru, statordaki bobinlerden geçen 3 fazlı akımla dönen bir manyetik alan ' +
      'üretir; rotordaki mıknatıslar bu alanı takip eder. Sıfır devirden itibaren tam tork verir.',
  },
];

function getEngine(id) {
  return ENGINES.find(e => e.id === id) || null;
}

};
__defs["src/ui/sidebar.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "buildSidebar", { enumerable: true, get: () => buildSidebar });
Object.defineProperty(__exports, "highlightRoute", { enumerable: true, get: () => highlightRoute });
// Sol menü: MOTOR (motor listesi), ŞANZIMAN (Manuel/Otomatik), BİRLİKTE.
const { h, clear } = __require("src/core/dom.js");
const { ENGINES } = __require("data/engines.js");


function buildSidebar(root) {
  clear(root);
  const logo = h('span', {
    class: 'brand-logo',
    html: '<svg viewBox="0 0 64 64" width="34" height="34"><circle cx="32" cy="32" r="25" fill="none" stroke="#4fb3ff" stroke-width="7" stroke-dasharray="9 5.4"/><circle cx="32" cy="32" r="9" fill="#4fb3ff"/></svg>',
  });
  const toggle = h('button', { class: 'btn menu-toggle', 'aria-label': 'Menüyü aç/kapat' }, '☰ Menü');
  toggle.addEventListener('click', () => root.classList.toggle('open'));

  const engineLinks = ENGINES.map(e =>
    h('li', null, h('a', { href: `#/motor/${e.id}`, 'data-route': `motor/${e.id}` },
      h('span', null, e.name), h('span', { class: 'tag' }, engineTag(e)))));

  const body = h('div', { class: 'nav-body' },
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/motor/14tsi', 'data-section': 'motor' }, h('span', { class: 'num' }, '1'), 'MOTOR'),
      h('ul', { class: 'nav-list' }, engineLinks)),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/sanziman/manuel', 'data-section': 'sanziman' }, h('span', { class: 'num' }, '2'), 'ŞANZIMAN'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/sanziman/manuel', 'data-route': 'sanziman/manuel' }, h('span', null, 'Manuel'), h('span', { class: 'tag' }, '5 ileri'))),
        h('li', null, h('a', { href: '#/sanziman/otomatik', 'data-route': 'sanziman/otomatik' }, h('span', null, 'Otomatik'), h('span', { class: 'tag' }, '4/5/9 ileri'))))),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/birlikte', 'data-section': 'birlikte' }, h('span', { class: 'num' }, '3'), 'BİRLİKTE'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/birlikte', 'data-route': 'birlikte' }, h('span', null, 'Motor + şanzıman + araç'))))),
    h('div', { class: 'nav-foot' },
      h('a', { href: '#/sozluk', 'data-route': 'sozluk' }, '📖 Sözlük (terimler)'),
      h('a', { href: '#/formuller', 'data-route': 'formuller' }, '∑ Formüller ve varsayımlar'),
      h('a', { href: '#/', 'data-route': '' }, '⌂ Başlangıç'),
      h('p', { style: { marginTop: '8px' } }, 'Tüm motor ve araç verileri gerçeğe yakın, temsili (yaklaşık) değerlerdir.')));

  root.appendChild(h('div', { style: { display: 'flex', alignItems: 'center' } },
    h('a', { class: 'brand', href: '#/' }, logo,
      h('span', null, h('div', { class: 'brand-title' }, 'Motor & Şanzıman'), h('div', { class: 'brand-sub' }, 'Eğitici fizik simülatörü'))),
    toggle));
  root.appendChild(body);
}

function highlightRoute(root, route) {
  const key = [route.section, route.sub].filter(Boolean).join('/');
  root.querySelectorAll('[data-route]').forEach(a => {
    a.classList.toggle('active', a.dataset.route === key || (route.section === 'motor' && !route.sub && a.dataset.route === 'motor/14tsi'));
  });
  root.querySelectorAll('[data-section]').forEach(a => a.classList.toggle('active', a.dataset.section === route.section));
  root.classList.remove('open');
}

// Kenar çubuğu etiketi: EV, Wankel, hibrit, boxer, sıra, V/W
function engineTag(e) {
  if (e.type === 'electric') return 'EV';
  if (e.type === 'wankel') return `${e.rotors} rotor`;
  if (e.hybrid) return 'hibrit';
  if (e.layout === 'boxer') return `B${e.cylinders}`;
  if (e.layout === 'inline') return `${e.cylinders} sıra`;
  return `${e.layout}${e.cylinders}`;
}

};
__defs["src/core/subtext.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "splitSub", { enumerable: true, get: () => splitSub });
Object.defineProperty(__exports, "subHtml", { enumerable: true, get: () => subHtml });
Object.defineProperty(__exports, "fillTextSub", { enumerable: true, get: () => fillTextSub });
// Alt indis yazımı: "F_{çekiş}" veya "F_x" → F + alt indis.
// HTML için <sub>, canvas için küçük ve aşağı kaydırılmış metin üretilir.

const LETTER = 'A-Za-zçğıöşüÇĞİÖŞÜλμηωθτΔαβεπρφψ';
const RE = new RegExp(`([${LETTER}0-9)\\]])_(?:\\{([^}]+)\\}|([${LETTER}0-9]+))`, 'g');

// Metni parçalara ayırır: [{ t: 'F', sub: false }, { t: 'çekiş', sub: true }, ...]
function splitSub(str) {
  const out = [];
  let last = 0;
  RE.lastIndex = 0;
  let m;
  while ((m = RE.exec(str))) {
    const head = str.slice(last, m.index + m[1].length);
    if (head) out.push({ t: head, sub: false });
    out.push({ t: m[2] ?? m[3], sub: true });
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push({ t: str.slice(last), sub: false });
  return out;
}

// HTML metnindeki alt indis işaretlerini <sub> etiketine çevirir (etiket içlerine dokunmaz).
function subHtml(html) {
  return html.split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part
    : part.replace(RE, (m, a, b, c) => `${a}<sub>${b ?? c}</sub>`).replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>'))).join('');
}

// Canvas'a alt indisli metin yazar. ctx.textAlign ('left' | 'center' | 'right') dikkate alınır.
function fillTextSub(ctx, str, x, y) {
  const parts = splitSub(String(str));
  if (parts.length <= 1) { ctx.fillText(str, x, y); return; }
  const font = ctx.font;
  const size = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [0, 12])[1]);
  const subFont = font.replace(/(\d+(?:\.\d+)?)px/, `${Math.round(size * 0.72)}px`);
  const widths = parts.map(p => { ctx.font = p.sub ? subFont : font; return ctx.measureText(p.t).width; });
  const total = widths.reduce((a, b) => a + b, 0);
  const align = ctx.textAlign;
  let cx = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  ctx.textAlign = 'left';
  parts.forEach((p, i) => {
    ctx.font = p.sub ? subFont : font;
    ctx.fillText(p.t, cx, p.sub ? y + size * 0.28 : y);
    cx += widths[i];
  });
  ctx.font = font;
  ctx.textAlign = align;
}

};
__defs["data/glossary.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "rich", { enumerable: true, get: () => rich });
Object.defineProperty(__exports, "GLOSSARY", { enumerable: true, get: () => GLOSSARY });
const { subHtml } = __require("src/core/subtext.js");

// Sözlük: yeni başlayanlar için kısa terim açıklamaları.
// Metin içinde [[anahtar]] veya [[anahtar|görünen metin]] yazılınca üzerine gelince açıklama çıkar.

const GLOSSARY = {
  // --- Motor temel parçaları ---
  silindir: ['Silindir', 'Pistonun içinde aşağı-yukarı hareket ettiği silindir biçimli oda. Yanma burada olur.'],
  piston: ['Piston', 'Silindir içinde aşağı-yukarı giden parça. Yanan gazın basıncı pistonu iter.'],
  biyel: ['Biyel (bağlantı kolu)', 'Pistonu krank miline bağlayan kol. Doğrusal hareketi dönme hareketine çevirir.'],
  krank: ['Krank mili', 'Biyellerin bağlandığı, dirsekli ana mil. Pistonların itmesini dönme hareketine (torka) çevirir.'],
  eksantrik: ['Eksantrik mili (kam mili)', 'Üzerindeki çıkıntılar (kamlar) supapları iterek açar. 4 zamanlı motorda krank milinin YARI hızında döner.'],
  supap: ['Supap (valf)', 'Silindire hava girişini (emme supabı) ve egzoz çıkışını (egzoz supabı) açıp kapatan mantar biçimli kapak.'],
  buji: ['Buji', 'Benzinli motorda kıvılcım çıkararak sıkıştırılmış hava-yakıt karışımını tutuşturan parça.'],
  enjektor: ['Enjektör', 'Yakıtı çok yüksek basınçla ve ince damlacıklar halinde püskürten valf.'],
  kizdirma: ['Kızdırma bujisi', 'Dizel motorda soğuk çalıştırmada yanma odasını ısıtan eleman. Ateşleme yapmaz; dizel kendiliğinden tutuşur.'],
  volan: ['Volan', 'Krank milinin ucundaki ağır disk. Dönme ataletiyle devri dengeler; debriyaj bunun üzerine bastırır.'],
  // --- Geometri ---
  cap: ['Silindir çapı', 'Silindirin iç çapı (mm). Pistonun üst yüzey alanını belirler.'],
  strok: ['Strok (kurs)', 'Pistonun ÜÖN ile AÖN arasında aldığı yol (mm). Krank yarıçapının 2 katıdır.'],
  hacim: ['Motor hacmi', 'Tüm silindirlerin süpürme hacimlerinin toplamı. Süpürme hacmi = piston alanı × strok.'],
  sikistirma: ['Sıkıştırma oranı', 'Silindirin en büyük hacminin (AÖN) en küçük hacmine (ÜÖN) oranı. Ör. 10,5:1. Yüksek oran = daha yüksek verim.'],
  uon: ['ÜÖN (Üst Ölü Nokta)', 'Pistonun en üst konumu. Burada piston bir an durur ve yön değiştirir.'],
  aon: ['AÖN (Alt Ölü Nokta)', 'Pistonun en alt konumu.'],
  krankacisi: ['Krank açısı', 'Krank milinin döndüğü açı (derece). 4 zamanlı motorda bir tam çevrim 720° (2 tur) sürer.'],
  // --- Çevrim ---
  dortzaman: ['4 zamanlı çevrim', 'Emme → Sıkıştırma → Yanma (İş) → Egzoz. Her zaman yarım tur (180°), tüm çevrim 2 tur (720°) sürer.'],
  emme: ['Emme zamanı', 'Piston aşağı iner, emme supabı açıktır; silindire taze hava (benzinlide hava-yakıt) dolar.'],
  sikistirmazamani: ['Sıkıştırma zamanı', 'Supaplar kapalı, piston yukarı çıkar; gaz sıkışır, basıncı ve sıcaklığı artar.'],
  yanma: ['Yanma (iş) zamanı', 'Yakıt yanar, basınç çok yükselir ve pistonu aşağı iter. Motorun iş ürettiği TEK zamandır.'],
  egzoz: ['Egzoz zamanı', 'Egzoz supabı açılır, piston yukarı çıkarak yanmış gazları dışarı atar.'],
  atesleme: ['Ateşleme sırası', 'Silindirlerin hangi sırayla ateşlendiği (ör. 1-3-4-2). Titreşimi azaltacak şekilde seçilir.'],
  ateslemearaligi: ['Ateşleme aralığı', 'İki ateşleme arasındaki krank açısı. Eşit aralıklı motorda 720° / silindir sayısı.'],
  pv: ['P-V diyagramı', 'Silindir basıncının (P) hacme (V) göre grafiği. Çevrilen alanın büyüklüğü, bir çevrimde yapılan işe eşittir.'],
  politropik: ['Politropik süreç', 'P·Vⁿ = sabit kuralına uyan sıkıştırma/genleşme. n ≈ 1,3: gaz hem ısınır hem de duvarlara biraz ısı kaybeder.'],
  wiebe: ['Wiebe fonksiyonu', 'Yakıtın krank açısına göre nasıl yandığını (ısı salınımını) tarif eden S biçimli matematiksel eğri.'],
  imep: ['IMEP (ortalama indike basınç)', 'Çevrim işini süpürme hacmine bölerek bulunan "ortalama" basınç. Motorlar arası karşılaştırmayı kolaylaştırır.'],
  bmep: ['BMEP (ortalama efektif basınç)', 'Krank milinden alınan torka karşılık gelen ortalama basınç. BMEP = 4π·Tork / Hacim (4 zamanlı).'],
  surtunme: ['Sürtünme kaybı', 'Piston segmanları, yataklar, supap mekanizması ve yağ pompasında kaybolan iş. Devirle artar.'],
  pompalama: ['Pompalama kaybı', 'Gaz kelebeği kısıkken pistonun düşük basınçlı havayı emmek için harcadığı iş. P-V diyagramındaki alt küçük döngü.'],
  kelebek: ['Gaz kelebeği', 'Benzinli motorda emme havasını kısan klape. Kısık kelebek = düşük emme basıncı = az hava = az tork.'],
  rolanti: ['Rölanti', 'Gaza basılmadan motorun kendi kendine çalıştığı en düşük devir (≈ 700–900 d/dk).'],
  redline: ['Kırmızı çizgi', 'Motorun güvenle çıkabileceği en yüksek devir. Devir sınırlayıcı burada yakıtı keser.'],
  dinamometre: ['Dinamometre', 'Motoru istenen devirde tutup ürettiği torku ölçen test tezgâhı. Motor sayfası bu şekilde çalışır.'],
  // --- Tork & güç ---
  tork: ['Tork (döndürme momenti)', 'Mili döndürmeye çalışan kuvvetin etkisi (Nm). "Ne kadar güçlü itiyor" gibi düşünebilirsin.'],
  guc: ['Güç', 'Birim zamanda yapılan iş. Güç = Tork × açısal hız. P[kW] = T[Nm] × n[d/dk] / 9549.'],
  devir: ['Devir (d/dk)', 'Krank milinin bir dakikadaki tur sayısı (rpm).'],
  anliktork: ['Anlık tork', 'Krank milindeki torkun açıya göre değişimi. Silindir sayısı arttıkça dalgalanma azalır.'],
  atalet: ['Atalet kuvveti', 'Hızlanıp yavaşlayan piston ve biyelin kütlesinden doğan kuvvet. Devrin karesiyle artar; ortalama torka katkısı sıfırdır.'],
  // --- Aşırı doldurma ---
  turbo: ['Turbo şarj', 'Egzoz gazının döndürdüğü türbin, aynı mil üzerindeki kompresörle emme havasını sıkıştırır. Daha çok hava = daha çok tork.'],
  kompresor: ['Kompresör (süper şarj)', 'Krank milinden kayışla döndürülen hava pompası. Turbo gibi havayı sıkıştırır ama gecikmesi yoktur.'],
  turbogecikme: ['Turbo gecikmesi', 'Gaza basınca türbinin hızlanıp basınç oluşturması için geçen süre. Düşük devirde daha belirgindir.'],
  sarjbasinci: ['Şarj (turbo) basıncı', 'Emme manifoldundaki basıncın atmosfer basıncının ne kadar üstünde olduğu (bar).'],
  atmosferik: ['Atmosferik motor', 'Turbo veya kompresörü olmayan motor; havayı sadece pistonun emişiyle alır.'],
  // --- Dizilim ---
  boxer: ['Boxer motor', 'Silindirlerin karşılıklı yatay (180°) dizildiği motor. Karşılıklı pistonlar boks yapan yumruklar gibi aynı anda içe-dışa gider; titreşimi azdır, ağırlık merkezi alçaktır.'],
  wankel: ['Wankel (döner) motor', 'Pistonsuz motor: üçgen biçimli rotor oval bir gövdede eksantrik mil etrafında döner. Rotorun her yüzü ayrı bir yanma odasıdır; supap yerine portlar kullanılır.'],
  epitrokoid: ['Epitrokoid', 'Wankel gövdesinin "şişman 8" benzeri iç şekli. Bir dairenin başka bir daire etrafında yuvarlanırken üzerindeki bir noktanın çizdiği eğridir; rotorun köşeleri hep bu yüzeye değer.'],
  hibrit: ['Hibrit', 'Hem içten yanmalı motoru hem de elektrik motoru olan araç. Paralel hibritte ikisi aynı mili döndürür; elektrik motoru destek verir ve frenlerken enerji geri kazanır.'],
  sinirlayici: ['Devir sınırlayıcı', 'Motor kırmızı çizgiye gelince yakıtı/ateşlemeyi azaltarak devrin daha fazla yükselmesini önleyen sistem. Motoru aşırı devirden korur.'],
  sira: ['Sıra motor', 'Tüm silindirler tek sıra halinde arka arkaya dizilir (ör. 4 silindir sıra).'],
  vmotor: ['V motor', 'Silindirler iki sıra halinde V şeklinde dizilir; ortak bir krank milini çevirir. Motor kısalır.'],
  wmotor: ['W motor', 'Dört silindir sırası W biçiminde dizilir. İki dar açılı V motorun birleşimi gibidir.'],
  // --- Elektrik ---
  stator: ['Stator', 'Motorun sabit (dönmeyen) dış kısmı. Üzerindeki bobinler dönen manyetik alanı oluşturur.'],
  rotor: ['Rotor', 'Motorun dönen kısmı. PMSM\'de üzerinde kalıcı mıknatıslar bulunur.'],
  donenalan: ['Dönen manyetik alan', '120° aralıklı üç bobine, aralarında 120° faz farkı olan akım verilince oluşan, dönen mıknatıs etkisi.'],
  ucfaz: ['3 fazlı akım', 'Aynı frekanslı ama birbirine göre 120° kaydırılmış üç alternatif akım.'],
  inverter: ['İnverter (evirici)', 'Bataryanın doğru akımını (DC) motorun ihtiyaç duyduğu 3 fazlı alternatif akıma çeviren güç elektroniği.'],
  rejen: ['Rejeneratif frenleme', 'Fren yaparken motorun jeneratör gibi çalışması: hareket enerjisi elektriğe çevrilip bataryaya geri yüklenir.'],
  sabittork: ['Sabit tork bölgesi', 'Düşük devirlerde elektrik motoru akım sınırı nedeniyle sabit (en yüksek) torku verebilir.'],
  sabitguc: ['Sabit güç bölgesi', 'Temel devrin üstünde gerilim sınırına ulaşılır; güç sabit kalır, tork devirle ters orantılı düşer.'],
  temeldevir: ['Temel devir', 'Sabit tork bölgesinin bittiği devir: n = P / T. Bu devirde hem tam tork hem tam güç vardır.'],
  // --- Şanzıman ---
  sanziman: ['Şanzıman (vites kutusu)', 'Motor devrini ve torkunu tekerleklere uygun oranlarda ileten dişli kutusu.'],
  debriyaj: ['Debriyaj (kavrama)', 'Motor ile şanzımanı birbirine bağlayan/ayıran sürtünmeli kavrama. Pedala basınca ayrılır.'],
  baski: ['Baskı plakası', 'Yaylarıyla debriyaj diskini volana bastıran plaka.'],
  disk: ['Debriyaj diski', 'İki yüzü sürtünme balatalı disk; şanzıman giriş miline bağlıdır.'],
  girismili: ['Giriş mili', 'Debriyajdan şanzımana dönüşü getiren mil. Debriyaj bırakılınca motor devriyle döner.'],
  cikismili: ['Çıkış mili', 'Seçilen vitese göre dönen ve hareketi diferansiyele aktaran mil.'],
  senkromec: ['Senkromeç (senkronizör)', 'Vites takılmadan önce dişli ile mili sürtünmeyle aynı hıza getiren konik halka düzeneği. Vitesin "cızırtısız" geçmesini sağlar.'],
  kavramakovani: ['Kavrama kovanı', 'Senkromeçteki kayan kovan. Vites kolu onu sağa-sola iter; dişliyi mile kilitler.'],
  vitesorani: ['Vites oranı', 'Giriş devri / çıkış devri. Büyük oran (ör. 3,77) = çok tork, az hız. Küçük oran (ör. 0,65) = az tork, çok hız.'],
  sontahrik: ['Son tahrik oranı', 'Diferansiyel dişlisinin oranı. Şanzıman çıkışı ile tekerlek arasındaki son azaltma (ör. 3,94:1).'],
  diferansiyel: ['Diferansiyel', 'Virajda iç ve dış tekerleklerin farklı hızlarda dönmesine izin veren dişli düzeneği.'],
  aradisli: ['Ara dişli (geri vites)', 'Geri viteste dönüş yönünü ters çevirmek için araya giren ek dişli.'],
  disli: ['Dişli', 'Dişleri birbirine geçen çark. Küçük dişli büyük dişliyi çevirince hız azalır, tork artar.'],
  disliorani: ['Dişli oranı', 'Sürülen dişlinin diş sayısı / süren dişlinin diş sayısı. Hız bu oranda azalır, tork bu oranda artar.'],
  torkkonvertoru: ['Tork konvertörü', 'Otomatik şanzımanda debriyaj yerine kullanılan, yağ ile çalışan hidrolik kavrama. Kalkışta torku artırabilir.'],
  pompa: ['Pompa çarkı (impeller)', 'Tork konvertörünün motora bağlı tarafı; yağı dışarı doğru fırlatır.'],
  turbin: ['Türbin', 'Tork konvertörünün şanzımana bağlı tarafı; pompadan gelen yağ akışıyla döner.'],
  statortk: ['Stator (tork konvertörü)', 'Pompa ile türbin arasında, tek yönlü kavrama üzerinde duran kanatlı çark. Yağı yönlendirerek torku artırır.'],
  kilitleme: ['Kilitleme kavraması', 'Tork konvertöründe pompa ile türbini mekanik olarak birleştiren kavrama. Kaymayı ve kaybı sıfırlar.'],
  kayma: ['Kayma (hız oranı)', 'Tork konvertöründe türbin devri / pompa devri. 0 = durma (stall), 1 = tam bağlı.'],
  stall: ['Stall (durma) devri', 'Araç dururken (türbin kilitliyken) tam gazda motorun çıkabildiği devir.'],
  planet: ['Planet dişli seti', 'Güneş dişli, planet dişliler, taşıyıcı ve çember dişliden oluşan dişli grubu. Hangi parçanın tutulduğuna göre farklı oranlar verir.'],
  gunes: ['Güneş dişli', 'Planet setinin ortasındaki dişli.'],
  tasiyici: ['Planet taşıyıcı', 'Planet dişlilerin millerini taşıyan, kendisi de dönebilen parça.'],
  cember: ['Çember (halka) dişli', 'İç tarafı dişli olan, planet dişlileri dıştan saran büyük halka.'],
  ravigneaux: ['Ravigneaux seti', 'İki güneş dişli, iki tip planet ve tek çember dişliden oluşan bileşik planet seti. Az yerde çok vites oranı verir.'],
  kavramaok: ['Çok diskli kavrama', 'Hidrolik basınçla sıkıştırılan disk paketi; iki parçayı birbirine bağlar (ör. girişi güneş dişliye).'],
  fren: ['Fren / bant (otomatik şanzıman)', 'Bir planet elemanını gövdeye kilitleyerek durduran kavrama.'],
  tekyon: ['Tek yönlü kavrama', 'Bir yöne serbest dönüp diğer yöne kilitlenen eleman (serbest çark). Vites geçişini yumuşatır.'],
  valfgovdesi: ['Hidrolik valf gövdesi', 'Yağ kanalları ve sürgülü valflerle kavramalara basınçlı yağ yönlendiren "hidrolik beyin".'],
  solenoid: ['Solenoid valf', 'Elektrikle açılıp kapanan valf. Şanzıman bilgisayarı (TCU) vites geçişlerini bunlarla yönetir.'],
  tcu: ['TCU', 'Şanzıman kontrol ünitesi: hız ve gaz konumuna bakarak hangi vitese geçileceğine karar veren bilgisayar.'],
  vitesharitasi: ['Vites geçiş haritası', 'Hangi hız ve gaz konumunda vites büyütüleceğini/küçültüleceğini gösteren tablo.'],
  // --- Araç ---
  cekis: ['Çekiş kuvveti', 'Lastiğin yola uyguladığı ileri itme kuvveti. Tekerlek torku / tekerlek yarıçapı.'],
  patinaj: ['Patinaj (kayma oranı)', 'Tekerleğin çevresel hızı ile araç hızı arasındaki fark oranı. %10–15 civarında en çok çekiş elde edilir.'],
  mu: ['Sürtünme katsayısı μ', 'Lastik ile yol arasındaki tutunma. Kuru asfaltta ≈1, ıslakta ≈0,7, karda ≈0,3, buzda ≈0,1.'],
  aero: ['Aerodinamik direnç', 'Havanın araca uyguladığı karşı kuvvet: ½·ρ·Cd·A·v². Hızın karesiyle artar.'],
  yuvarlanma: ['Yuvarlanma direnci', 'Lastiğin ezilip düzelmesinden doğan direnç: Crr·m·g. Hızdan neredeyse bağımsızdır.'],
  esdegerkutle: ['Eşdeğer kütle', 'Araç kütlesine, dönen parçaların (tekerlek, motor, dişliler) ataletinin eklenmiş hali. Düşük viteste daha büyüktür.'],
  agirliktransferi: ['Ağırlık transferi', 'Hızlanırken ağırlığın arka aksa, frenlerken ön aksa kayması. Önden çekişte kalkışta çekişi azaltır.'],
  ivme: ['İvme', 'Hızın değişim hızı (m/s²). a = Net kuvvet / kütle.'],
};

// [[anahtar]] veya [[anahtar|metin]] işaretlerini açıklamalı <span>'lara çevirir (HTML döndürür).
// Ayrıca F_{çekiş} gibi alt indisleri <sub> yapar.
function rich(text) {
  return subHtml(text).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, key, label) => {
    const entry = GLOSSARY[key];
    const shown = label || (entry ? entry[0] : key);
    if (!entry) return shown;
    return `<span class="term" data-term="${key}" tabindex="0" role="button">${shown}</span>`;
  });
}

};
__defs["src/ui/tooltip.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "initTooltips", { enumerable: true, get: () => initTooltips });
// Sözlük terimleri için önizleme kartı (Wikipedia önizlemesine benzer).
// Fare ile üzerine gelince, klavye odağıyla (Tab) veya dokununca açılır; Esc ile kapanır.
const { GLOSSARY } = __require("data/glossary.js");

function initTooltips() {
  const tip = document.getElementById('tooltip');
  let current = null;
  let showTimer = 0;
  let hideTimer = 0;

  const place = el => {
    const r = el.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = r.left - 16;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.bottom + 10;
    let above = false;
    if (y + th > window.innerHeight - 8 && r.top - th - 10 > 8) { y = r.top - th - 10; above = true; }
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.classList.toggle('above', above);
    tip.classList.toggle('below', !above);
    const arrow = tip.querySelector('.tt-arrow');
    if (arrow) arrow.style.left = `${Math.max(10, Math.min(tw - 22, r.left + Math.min(r.width / 2, 40) - x - 6))}px`;
  };

  const show = el => {
    const entry = GLOSSARY[el.dataset.term];
    if (!entry) return;
    clearTimeout(hideTimer);
    current = el;
    tip.innerHTML = `<div class="tt-arrow"></div><div class="tt-head"></div><div class="tt-body"></div>` +
      `<div class="tt-foot"><span>Sözlük</span><a href="#/sozluk">Tüm terimler →</a></div>`;
    tip.querySelector('.tt-head').textContent = entry[0];
    tip.querySelector('.tt-body').textContent = entry[1];
    tip.hidden = false;
    place(el);
    requestAnimationFrame(() => tip.classList.add('show'));
    el.setAttribute('aria-describedby', 'tooltip');
  };
  const hide = () => {
    clearTimeout(showTimer);
    if (current) current.removeAttribute('aria-describedby');
    current = null;
    tip.classList.remove('show');
    tip.hidden = true;
  };
  const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 180); };

  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) {
      if (el === current) { clearTimeout(hideTimer); return; }
      clearTimeout(showTimer);
      showTimer = setTimeout(() => show(el), 220);
    } else if (e.target.closest && e.target.closest('#tooltip')) {
      clearTimeout(hideTimer);
    } else if (current) hideSoon();
    else clearTimeout(showTimer);
  });
  document.addEventListener('focusin', e => {
    if (e.target.classList && e.target.classList.contains('term')) show(e.target);
  });
  document.addEventListener('focusout', e => {
    if (e.target.classList && e.target.classList.contains('term')) hideSoon();
  });
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) { if (el === current) hide(); else show(el); }
    else if (!(e.target.closest && e.target.closest('#tooltip'))) hide();
    else if (e.target.closest('a')) hide();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, { passive: true });
}

};
__defs["src/ui/components.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "approxNote", { enumerable: true, get: () => approxNote });
Object.defineProperty(__exports, "pageHeader", { enumerable: true, get: () => pageHeader });
Object.defineProperty(__exports, "card", { enumerable: true, get: () => card });
Object.defineProperty(__exports, "infoBox", { enumerable: true, get: () => infoBox });
Object.defineProperty(__exports, "slider", { enumerable: true, get: () => slider });
Object.defineProperty(__exports, "segmented", { enumerable: true, get: () => segmented });
Object.defineProperty(__exports, "button", { enumerable: true, get: () => button });
Object.defineProperty(__exports, "statRow", { enumerable: true, get: () => statRow });
Object.defineProperty(__exports, "timeControls", { enumerable: true, get: () => timeControls });
Object.defineProperty(__exports, "legend", { enumerable: true, get: () => legend });
Object.defineProperty(__exports, "shouldIgnoreKey", { enumerable: true, get: () => shouldIgnoreKey });
Object.defineProperty(__exports, "ignitionButton", { enumerable: true, get: () => ignitionButton });
// Tekrar kullanılan arayüz bileşenleri (kaydırıcı, düğme grubu, kart, istatistik satırı...).
const { h, setText } = __require("src/core/dom.js");
const { mapColor } = __require("src/core/theme.js");
const { rich } = __require("data/glossary.js");

function approxNote(text = 'Yaklaşık (temsili) değerler') {
  return h('span', { class: 'approx-note', title: 'Veriler gerçeğe yakın ama temsili değerlerdir; belirli bir aracın resmi verisi değildir.' }, '≈ ', text);
}

function pageHeader({ crumbs, title, desc }) {
  return h('header', { class: 'page-header' },
    h('div', null,
      crumbs ? h('div', { class: 'crumbs' }, crumbs) : null,
      h('h1', null, title),
      desc ? h('p', { html: rich(desc) }) : null),
    approxNote());
}

function card({ title, hint, cls = '' } = {}, ...children) {
  return h('section', { class: `card ${cls}` },
    title ? h('div', { class: 'card-title' }, h('h2', { html: rich(title) }), hint ? h('span', { class: 'hint', html: rich(hint) }) : null) : null,
    ...children);
}

function infoBox(text, cls = '') {
  return h('div', { class: `info ${cls}`, html: rich(text) });
}

// Kaydırıcı. format: değeri ekranda göstermek için fonksiyon.
function slider({ label, min, max, step = 1, value, format = v => String(v), onInput, id }) {
  const valEl = h('span', { class: 'val' }, format(value));
  const input = h('input', { type: 'range', min, max, step, value, id, 'aria-label': label.replace(/\[\[|\]\]|\|[^\]]*/g, '') });
  const el = h('div', { class: 'ctrl' }, h('label', null, h('span', { html: rich(label) }), valEl), input);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    setText(valEl, format(v));
    if (onInput) onInput(v);
  });
  return {
    el,
    input,
    get value() { return Number(input.value); },
    set(v, silent = true) {
      input.value = v;
      setText(valEl, format(Number(input.value)));
      if (!silent && onInput) onInput(Number(input.value));
    },
    setMax(m) { input.max = m; },
    setMin(m) { input.min = m; },
  };
}

// Seçenek düğmeleri (tek seçim).
function segmented({ options, value, onChange, label }) {
  const buttons = options.map(o => {
    const b = h('button', { type: 'button', title: o.title || '' }, o.label);
    b.addEventListener('click', () => { api.set(o.value); if (onChange) onChange(o.value); });
    return { o, b };
  });
  const seg = h('div', { class: 'seg', role: 'group' }, buttons.map(x => x.b));
  const el = label ? h('div', { class: 'ctrl', style: { flex: '0 1 auto', minWidth: '0' } }, h('span', { class: 'lbl', html: rich(label) }), seg) : seg;
  const api = {
    el,
    value,
    set(v) {
      api.value = v;
      buttons.forEach(x => x.b.classList.toggle('on', x.o.value === v));
    },
  };
  api.set(value);
  return api;
}

function button(label, onClick, cls = '') {
  const b = h('button', { type: 'button', class: `btn ${cls}` }, label);
  b.addEventListener('click', onClick);
  return b;
}

// İstatistik kutuları: items = [{ key, label, unit }]
function statRow(items) {
  const map = {};
  const el = h('div', { class: 'stat-row' }, items.map(it => {
    const v = h('span', { class: 'v' }, '—');
    map[it.key] = v;
    return h('div', { class: 'stat', title: it.title || '' },
      h('div', { class: 'k', html: rich(it.label) }), v, it.unit ? h('span', { class: 'u' }, it.unit) : null);
  }));
  return { el, set(key, text) { if (map[key]) setText(map[key], text); } };
}

// Zaman kontrolü: duraklat, yavaş çekim seçimi, isteğe bağlı adım düğmeleri.
function timeControls({ speeds, speed, onSpeed, paused = false, onPause, steps = [] }) {
  const pauseBtn = button(paused ? '▶ Devam' : '⏸ Duraklat', () => {
    api.paused = !api.paused;
    pauseBtn.textContent = api.paused ? '▶ Devam' : '⏸ Duraklat';
    if (onPause) onPause(api.paused);
  }, 'primary');
  const seg = segmented({ options: speeds, value: speed, onChange: onSpeed });
  const stepBtns = steps.map(s => button(s.label, s.onClick));
  const el = h('div', { class: 'ctrl', style: { flex: '2 1 380px' } },
    h('span', { class: 'lbl' }, 'Zaman (yavaş çekim / adım adım)'),
    h('div', { class: 'btn-row' }, pauseBtn, seg.el, ...stepBtns));
  const api = {
    el,
    paused,
    setPaused(p) {
      api.paused = p;
      pauseBtn.textContent = p ? '▶ Devam' : '⏸ Duraklat';
    },
    setSpeed(v) { seg.set(v); },
  };
  return api;
}

// Renk açıklaması: items = [[renk, metin], ...]
function legend(items) {
  // Renk kutusu iki temada da okunur: açık tema eşi CSS değişkeniyle verilir
  return h('div', { class: 'legend' }, items.map(([c, t]) => {
    const sw = h('i');
    sw.style.setProperty('--sw-dark', c);
    sw.style.setProperty('--sw-light', mapColor(c, 'light'));
    return h('span', null, sw, h('span', { html: rich(t) }));
  }));
}

// Klavye kısayolu bu olayda yok sayılmalı mı? (metin kutusu, seçim listesi; kaydırıcıda yalnız oklar/boşluk)
function shouldIgnoreKey(e) {
  const t = e.target;
  if (!t || !t.tagName) return false;
  if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return true;
  if (t.tagName === 'INPUT') {
    if (t.type === 'range' || t.type === 'checkbox') return e.key.startsWith('Arrow') || e.code === 'Space';
    return true;
  }
  if (t.tagName === 'BUTTON' && (e.code === 'Space' || e.key === 'Enter')) return true;
  return false;
}

// Kontak düğmesi: "Motoru çalıştır" / "Durdur". getPt: güncel Powertrain'i döndüren fonksiyon.
// update() her karede çağrılır; metin yalnız durum değişince yenilenir.
function ignitionButton(getPt) {
  const b = h('button', { type: 'button', class: 'btn primary ign-btn', title: 'Kontak (kısayol: K)' }, '');
  b.addEventListener('click', () => getPt().toggleEngine());
  let last = '';
  const api = {
    el: b,
    update() {
      const pt = getPt();
      if (!pt) return;
      const st = pt.engineState;
      const key = `${st}|${pt.isEV}`;
      if (key === last) return;
      last = key;
      if (pt.isEV) b.textContent = st === 'run' ? '■ Kapat (Hazır)' : '⏻ Hazır konumuna al';
      else b.textContent = st === 'run' ? '■ Motoru durdur' : st === 'crank' ? '… Marş çeviriyor' : '▶ Motoru çalıştır';
      b.classList.toggle('danger', st === 'run');
      b.classList.toggle('primary', st !== 'run');
    },
  };
  api.update();
  return api;
}

};
__defs["src/ui/pages/home.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createHomePage", { enumerable: true, get: () => createHomePage });
// Başlangıç sayfası: ne yapılabileceğini ve nereden başlanacağını anlatır.
const { h } = __require("src/core/dom.js");
const { pageHeader, card, infoBox } = __require("src/ui/components.js");
const { rich } = __require("data/glossary.js");

function createHomePage() {
  return {
    title: 'Başlangıç',
    mount(root) {
      root.appendChild(pageHeader({
        crumbs: 'Hoş geldin',
        title: 'Motor & Şanzıman Simülatörü',
        desc: 'Bir otomobilin motorunun ve şanzımanının nasıl çalıştığını, gerçek fizik formülleriyle hesaplanan ' +
          'canlı bir simülasyonla keşfet. Altı çizili kelimelerin ([[tork]] gibi) üzerine gelirsen (veya dokunursan) kısa bir açıklama kartı açılır.',
      }));
      const items = [
        ['#/motor/14tsi', '1 · MOTOR', 'Pistonlar, [[biyel]], [[krank]] ve [[supap|supaplar]]; [[dortzaman]] adım adım. ' +
          '[[pv]], tork/güç eğrileri ve [[atesleme]]. 3 silindirden W16’ya, [[boxer]], [[wankel|Wankel]] ve [[hibrit]] dahil 17 içten yanmalı motor + elektrik motoru.'],
        ['#/sanziman/manuel', '2 · ŞANZIMAN', 'Manuel (5 ileri): [[debriyaj]], dişliler, [[senkromec]], [[diferansiyel]]. ' +
          'Otomatik (4/5/9 ileri): [[torkkonvertoru]], [[planet]], kavramalar ve hidrolik mantık.'],
        ['#/birlikte', '3 · BİRLİKTE', 'Seçtiğin motor + şanzıman + araç: gaz, fren, debriyaj ve vitesle sür; ' +
          'tork eğrisinin ve vites oranlarının ivmeyi nasıl belirlediğini gör. Yandan veya arkadan (yol) görünüm.'],
      ];
      root.appendChild(h('div', { class: 'home-cards' }, items.map(([href, t, d]) =>
        h('a', { href }, card({ title: t }, h('p', { html: rich(d) }))))));
      root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
        card({ title: 'Nasıl kullanılır?' },
          infoBox('Soldaki menüden bir bölüm seç. Motorlar kapalı başlar: <b>▶ Motoru çalıştır</b> düğmesi veya <kbd>K</kbd> tuşu. ' +
            'Her sayfada kaydırıcılarla [[devir]] ve gaz verebilir, ' +
            '<b>⏸ Duraklat</b> ve yavaş çekim düğmeleriyle hareketi inceleyebilirsin. ' +
            'Grafiklerdeki nokta, simülasyonun o anki durumunu gösterir. Sağ üstten motor sesini ve Koyu/Açık temayı değiştirebilirsin.')),
        card({ title: 'Doğruluk hakkında' },
          infoBox('Hesaplar gerçek formüllere dayanır: krank-biyel kinematiği, [[politropik]] sıkıştırma, ' +
            '[[wiebe]] yanma modeli, tork-güç ilişkisi, dişli oranları ve araç dinamiği. Motor ve araç verileri ' +
            '<b>gerçeğe yakın temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir. ' +
            'Ayrıntılar: <a href="#/formuller">Formüller ve varsayımlar</a>.', 'warn'))));
    },
  };
}

};
__defs["src/ui/pages/glossary.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createGlossaryPage", { enumerable: true, get: () => createGlossaryPage });
// Sözlük sayfası: tüm terimler alfabetik.
const { h } = __require("src/core/dom.js");
const { pageHeader, card } = __require("src/ui/components.js");
const { GLOSSARY } = __require("data/glossary.js");

function createGlossaryPage() {
  return {
    title: 'Sözlük',
    mount(root) {
      root.appendChild(pageHeader({ crumbs: 'Yardım', title: 'Sözlük', desc: 'Simülatörde geçen terimlerin kısa açıklamaları.' }));
      const search = h('input', { type: 'search', placeholder: 'Terim ara…', style: { width: '100%', padding: '8px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '8px' } });
      const entries = Object.values(GLOSSARY).sort((a, b) => a[0].localeCompare(b[0], 'tr'));
      const dl = h('dl', { class: 'glossary-list' });
      const render = () => {
        const q = search.value.trim().toLocaleLowerCase('tr');
        dl.innerHTML = '';
        entries.filter(([t, d]) => !q || t.toLocaleLowerCase('tr').includes(q) || d.toLocaleLowerCase('tr').includes(q))
          .forEach(([t, d]) => { dl.appendChild(h('dt', null, t)); dl.appendChild(h('dd', null, d)); });
      };
      search.addEventListener('input', render);
      render();
      root.appendChild(card({ title: `${entries.length} terim` }, search, dl));
    },
  };
}

};
__defs["src/core/canvas.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createCanvas", { enumerable: true, get: () => createCanvas });
// Canvas yardımcısı: yüksek çözünürlüklü ekranlar (devicePixelRatio) ve boyut değişimi.
const { h } = __require("src/core/dom.js");
const { themeContext } = __require("src/core/theme.js");

// Bir kapsayıcı içinde canvas oluşturur. aspect: genişlik/yükseklik oranı (ör. 16/9)
// veya { height: px } sabit yükseklik. Dönen nesnenin width/height değerleri CSS pikselidir.
// minWidth: dar ekranlarda canvas bu genişliğin altına inmez, yatay kaydırılır.
function createCanvas(parent, { aspect = 16 / 9, height = null, minHeight = 160, maxHeight = 2000, minWidth = 0 } = {}) {
  const wrap = h('div', { class: 'canvas-wrap' });
  const canvas = h('canvas');
  wrap.appendChild(canvas);
  if (minWidth) {
    wrap.style.minWidth = `${minWidth}px`;
    parent.appendChild(h('div', { class: 'hscroll' }, wrap));
  } else {
    parent.appendChild(wrap);
  }
  const ctx = themeContext(canvas.getContext('2d'));
  const view = { canvas, ctx, wrap, width: 300, height: 150, dpr: 1, version: 0 };

  const resize = () => {
    const w = Math.max(50, wrap.clientWidth);
    let hh = height ?? w / aspect;
    hh = Math.max(minHeight, Math.min(maxHeight, hh));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(w - view.width) < 0.5 && Math.abs(hh - view.height) < 0.5 && dpr === view.dpr) return;
    view.width = w;
    view.height = hh;
    view.dpr = dpr;
    wrap.style.height = `${hh}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    view.version++;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  view.resize = resize;
  view.destroy = () => ro.disconnect();
  // Çizime başlamadan çağır: ölçeği ayarlar ve temizler.
  view.begin = (bg = null) => {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, view.width, view.height);
    } else {
      ctx.clearRect(0, 0, view.width, view.height);
    }
    return ctx;
  };
  return view;
}

};
__defs["src/core/format.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "fmt", { enumerable: true, get: () => fmt });
Object.defineProperty(__exports, "fmtRatio", { enumerable: true, get: () => fmtRatio });
// Türkçe sayı biçimlendirme (ondalık ayırıcı virgül, binlik ayırıcı nokta).

function fmt(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  const s = Math.abs(value).toFixed(digits);
  const [int, dec] = s.split('.');
  const intGrouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 && Number(s) !== 0 ? '−' : '';
  return sign + intGrouped + (dec ? ',' + dec : '');
}

// Oran gösterimi: 3,77:1
function fmtRatio(r, digits = 2) {
  return `${fmt(r, digits)}:1`;
}

};
__defs["src/core/math.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "clamp", { enumerable: true, get: () => clamp });
Object.defineProperty(__exports, "lerp", { enumerable: true, get: () => lerp });
Object.defineProperty(__exports, "degToRad", { enumerable: true, get: () => degToRad });
Object.defineProperty(__exports, "radToDeg", { enumerable: true, get: () => radToDeg });
Object.defineProperty(__exports, "wrap", { enumerable: true, get: () => wrap });
Object.defineProperty(__exports, "rpmToRadS", { enumerable: true, get: () => rpmToRadS });
Object.defineProperty(__exports, "radSToRpm", { enumerable: true, get: () => radSToRpm });
Object.defineProperty(__exports, "interp1", { enumerable: true, get: () => interp1 });
Object.defineProperty(__exports, "solveLinear", { enumerable: true, get: () => solveLinear });
Object.defineProperty(__exports, "approach", { enumerable: true, get: () => approach });
Object.defineProperty(__exports, "TAU", { enumerable: true, get: () => TAU });
Object.defineProperty(__exports, "G", { enumerable: true, get: () => G });
Object.defineProperty(__exports, "P_ATM", { enumerable: true, get: () => P_ATM });
// Genel matematik yardımcıları (DOM'suz).

const TAU = Math.PI * 2;
const G = 9.81; // yerçekimi ivmesi [m/s²]
const P_ATM = 101325; // atmosfer basıncı [Pa]

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function degToRad(d) {
  return (d * Math.PI) / 180;
}

function radToDeg(r) {
  return (r * 180) / Math.PI;
}

// Açıyı [0, period) aralığına getirir.
function wrap(x, period) {
  const r = x % period;
  return r < 0 ? r + period : r;
}

// d/dk (devir/dakika) ↔ rad/s
function rpmToRadS(rpm) {
  return (rpm * TAU) / 60;
}

function radSToRpm(w) {
  return (w * 60) / TAU;
}

// Parçalı doğrusal ara değerleme. table: [[x0, y0], [x1, y1], ...] (x artan)
function interp1(table, x) {
  const n = table.length;
  if (x <= table[0][0]) return table[0][1];
  if (x >= table[n - 1][0]) return table[n - 1][1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid][0] <= x) lo = mid;
    else hi = mid;
  }
  const [x0, y0] = table[lo];
  const [x1, y1] = table[hi];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// Gauss eleme ile A·x = b çözümü (kısmi pivotlama). A: n×n dizi, b: n.
// Tekil (çözümsüz/belirsiz) sistemde null döner.
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Birinci dereceden gecikme (alçak geçiren filtre) adımı: hedefe τ zaman sabitiyle yaklaşır.
function approach(current, target, tau, dt) {
  if (tau <= 0) return target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

};
__defs["src/render/chart.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "Chart", { enumerable: true, get: () => Chart });
Object.defineProperty(__exports, "COLORS", { enumerable: true, get: () => COLORS });
// Hafif çizgi grafik bileşeni (Canvas 2D). Statik katman (eksenler + eğriler) önbelleğe alınır,
// her karede yalnızca hareketli işaretçiler çizilir.
const { fmt } = __require("src/core/format.js");
const { fillTextSub } = __require("src/core/subtext.js");
const { TH, themeContext } = __require("src/core/theme.js");

const COLORS = {
  grid: 'rgba(139,152,165,0.14)',
  axis: 'rgba(139,152,165,0.55)',
  text: '#8b98a5',
  textStrong: '#e6edf3',
  bg: '#0f151d',
};

function niceStep(range, target) {
  const raw = range / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const s = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10;
  return s * mag;
}

class Chart {
  // view: createCanvas() çıktısı
  constructor(view, opts) {
    this.view = view;
    this.o = {
      xLabel: '', yLabel: '', y2Label: '',
      xMin: 0, xMax: 1, yMin: 0, yMax: 1, y2Min: null, y2Max: null,
      logX: false, logY: false,
      xTicks: null, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, 0), y2TickFormat: v => fmt(v, 0),
      pad: { l: 52, r: 16, t: 14, b: 36 },
      ...opts,
    };
    if (this.o.y2Min !== null && opts.pad === undefined) this.o.pad = { ...this.o.pad, r: 52 };
    this.cache = document.createElement('canvas');
    this.cacheKey = null;
  }

  set(opts) { Object.assign(this.o, opts); }

  get plot() {
    const { pad } = this.o;
    return { x: pad.l, y: pad.t, w: this.view.width - pad.l - pad.r, h: this.view.height - pad.t - pad.b };
  }

  tx(x) {
    const { xMin, xMax, logX } = this.o;
    const p = this.plot;
    const t = logX ? (Math.log(x) - Math.log(xMin)) / (Math.log(xMax) - Math.log(xMin)) : (x - xMin) / (xMax - xMin);
    return p.x + t * p.w;
  }

  ty(y, axis2 = false) {
    const p = this.plot;
    const lo = axis2 ? this.o.y2Min : this.o.yMin;
    const hi = axis2 ? this.o.y2Max : this.o.yMax;
    const t = this.o.logY && !axis2 ? (Math.log(y) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (y - lo) / (hi - lo);
    return p.y + p.h - t * p.h;
  }

  frame(ctx) {
    const o = this.o;
    const p = this.plot;
    ctx.save();
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    // X ızgarası
    const xt = o.xTicks || this.ticks(o.xMin, o.xMax, Math.max(3, Math.floor(p.w / 70)), o.logX);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const v of xt) {
      const x = Math.round(this.tx(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(x, p.y + p.h); ctx.stroke();
      ctx.fillText(o.xTickFormat(v), x, p.y + p.h + 4);
    }
    // Y ızgarası
    const yt = this.ticks(o.yMin, o.yMax, Math.max(3, Math.floor(p.h / 40)), o.logY);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const v of yt) {
      const y = Math.round(this.ty(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x + p.w, y); ctx.stroke();
      ctx.fillText(o.yTickFormat(v), p.x - 5, y);
    }
    if (o.y2Min !== null) {
      ctx.textAlign = 'left';
      const y2t = this.ticks(o.y2Min, o.y2Max, Math.max(3, Math.floor(p.h / 40)), false);
      for (const v of y2t) ctx.fillText(o.y2TickFormat(v), p.x + p.w + 5, this.ty(v, true));
    }
    // Eksen çizgileri
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(p.x + 0.5, p.y); ctx.lineTo(p.x + 0.5, p.y + p.h + 0.5); ctx.lineTo(p.x + p.w, p.y + p.h + 0.5);
    ctx.stroke();
    // Eksen adları
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    fillTextSub(ctx, o.xLabel, p.x + p.w / 2, this.view.height - 2);
    ctx.save();
    ctx.translate(12, p.y + p.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'middle';
    fillTextSub(ctx, o.yLabel, 0, 0);
    ctx.restore();
    if (o.y2Label) {
      ctx.save();
      ctx.translate(this.view.width - 10, p.y + p.h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textBaseline = 'middle';
      fillTextSub(ctx, o.y2Label, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  ticks(lo, hi, target, log) {
    if (log) {
      const out = [];
      for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
        for (const m of [1, 2, 5]) {
          const v = m * 10 ** e;
          if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v);
        }
      }
      return out;
    }
    const step = niceStep(hi - lo, target);
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }

  clip(ctx) {
    const p = this.plot;
    ctx.beginPath();
    ctx.rect(p.x, p.y - 2, p.w + 1, p.h + 4);
    ctx.clip();
  }

  // xs, ys: diziler. opts: { color, width, dash, axis2, fill, alpha }
  line(ctx, xs, ys, { color = '#4fb3ff', width = 2, dash = null, axis2 = false, fill = null, alpha = 1 } = {}) {
    ctx.save();
    this.clip(ctx);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < xs.length; i++) {
      const X = this.tx(xs[i]);
      const Y = this.ty(ys[i], axis2);
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    if (fill) {
      ctx.lineTo(this.tx(xs[xs.length - 1]), this.ty(axis2 ? this.o.y2Min : Math.max(this.o.yMin, 0), axis2));
      ctx.lineTo(this.tx(xs[0]), this.ty(axis2 ? this.o.y2Min : Math.max(this.o.yMin, 0), axis2));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
  }

  hline(ctx, y, { color = COLORS.axis, dash = [4, 4], label = '', axis2 = false } = {}) {
    const p = this.plot;
    const Y = this.ty(y, axis2);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(p.x, Y); ctx.lineTo(p.x + p.w, Y); ctx.stroke();
    if (label) {
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      fillTextSub(ctx, label, p.x + p.w - 4, Y - 2);
    }
    ctx.restore();
  }

  vline(ctx, x, { color = COLORS.axis, dash = [4, 4], label = '', width = 1 } = {}) {
    const p = this.plot;
    const X = this.tx(x);
    if (X < p.x - 1 || X > p.x + p.w + 1) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(X, p.y); ctx.lineTo(X, p.y + p.h); ctx.stroke();
    if (label) {
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '11px system-ui, sans-serif';
      const right = X + ctx.measureText(label).width + 6 > p.x + p.w;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.textBaseline = 'top';
      fillTextSub(ctx, label, right ? X - 3 : X + 3, p.y + 2);
    }
    ctx.restore();
  }

  band(ctx, x0, x1, color) {
    const p = this.plot;
    const a = Math.max(p.x, this.tx(x0));
    const b = Math.min(p.x + p.w, this.tx(x1));
    if (b <= a) return;
    ctx.fillStyle = color;
    ctx.fillRect(a, p.y, b - a, p.h);
  }

  marker(ctx, x, y, { color = '#fff', r = 5, label = '', axis2 = false, ring = '#0d1117' } = {}) {
    const X = this.tx(x);
    const Y = this.ty(y, axis2);
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = ring;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (label) {
      ctx.font = '600 11px system-ui, sans-serif';
      const p = this.plot;
      const w = ctx.measureText(label).width;
      let lx = X + 8;
      if (lx + w > p.x + p.w) lx = X - 8 - w;
      let ly = Y - 10;
      if (ly < p.y + 8) ly = Y + 14;
      ctx.fillStyle = 'rgba(13,17,23,0.85)';
      ctx.fillRect(lx - 3, ly - 8, w + 6, 16);
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }

  text(ctx, str, x, y, { color = COLORS.text, align = 'left', baseline = 'top', font = '11px system-ui, sans-serif' } = {}) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    fillTextSub(ctx, str, x, y);
    ctx.restore();
  }

  // Statik katmanı (key değişince) önbelleğe çizer, sonra dinamik katmanı ekler.
  render(key, drawStatic, drawDynamic) {
    const v = this.view;
    const fullKey = `${key}|${v.version}|${TH.version}`;
    if (fullKey !== this.cacheKey) {
      this.cache.width = v.canvas.width;
      this.cache.height = v.canvas.height;
      const c = themeContext(this.cache.getContext('2d'));
      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      c.fillStyle = COLORS.bg;
      c.fillRect(0, 0, v.width, v.height);
      this.frame(c);
      drawStatic(c);
      this.cacheKey = fullKey;
    }
    const ctx = v.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.cache, 0, 0);
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    if (drawDynamic) drawDynamic(ctx);
  }
}

};
__defs["src/render/gauge.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawGauge", { enumerable: true, get: () => drawGauge });
// Yuvarlak gösterge (devir saati, hız göstergesi, turbo basınç göstergesi).
const { fmt } = __require("src/core/format.js");
const { clamp } = __require("src/core/math.js");

// opts: { min, max, value, redFrom, majorStep, minorStep, label, unit, valueText, scaleDiv, color }
function drawGauge(ctx, cx, cy, rIn, opts) {
  const r = Math.max(12, rIn);
  const {
    min, max, value, redFrom = null, majorStep, minorStep = majorStep / 5,
    label = '', unit = '', valueText = null, scaleDiv = 1, color = '#4fb3ff', tickFormat = null,
  } = opts;
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  const ang = v => a0 + ((clamp(v, min, max) - min) / (max - min)) * (a1 - a0);
  ctx.save();
  // Gövde
  const grd = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#1c2633');
  grd.addColorStop(1, '#0d131b');
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a3544';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Kırmızı bölge
  if (redFrom !== null) {
    ctx.strokeStyle = 'rgba(255,92,92,0.85)';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, ang(redFrom), a1); ctx.stroke();
  }
  // Değer yayı
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, a0, ang(value)); ctx.stroke();
  ctx.globalAlpha = 1;
  // Çentikler
  ctx.strokeStyle = '#8b98a5';
  for (let v = min; v <= max + 1e-9; v += minorStep) {
    const a = ang(v);
    const major = Math.abs((v - min) / majorStep - Math.round((v - min) / majorStep)) < 1e-6;
    const r0 = major ? r * 0.72 : r * 0.78;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = redFrom !== null && v >= redFrom ? '#ff7b7b' : '#c9d4df';
      ctx.font = `600 ${Math.max(9, r * 0.13)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const t = tickFormat ? tickFormat(v) : fmt(v / scaleDiv, 0);
      ctx.fillText(t, cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58);
    }
  }
  // İbre
  const a = ang(value);
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = Math.max(2, r * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2); ctx.fill();
  // Yazılar
  ctx.fillStyle = '#e6edf3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(11, r * 0.2)}px system-ui, sans-serif`;
  ctx.fillText(valueText ?? fmt(value, 0), cx, cy + r * 0.42);
  ctx.fillStyle = '#8b98a5';
  ctx.font = `${Math.max(9, r * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(unit, cx, cy + r * 0.62);
  ctx.fillText(label, cx, cy - r * 0.3);
  ctx.restore();
}

};
__defs["src/engine/kinematics.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "engineGeometry", { enumerable: true, get: () => engineGeometry });
Object.defineProperty(__exports, "pistonPosition", { enumerable: true, get: () => pistonPosition });
Object.defineProperty(__exports, "pistonDxDTheta", { enumerable: true, get: () => pistonDxDTheta });
Object.defineProperty(__exports, "pistonD2xDTheta2", { enumerable: true, get: () => pistonD2xDTheta2 });
Object.defineProperty(__exports, "cylinderVolume", { enumerable: true, get: () => cylinderVolume });
Object.defineProperty(__exports, "conrodAngle", { enumerable: true, get: () => conrodAngle });
Object.defineProperty(__exports, "pistonVelocity", { enumerable: true, get: () => pistonVelocity });
Object.defineProperty(__exports, "meanPistonSpeed", { enumerable: true, get: () => meanPistonSpeed });
Object.defineProperty(__exports, "gasTorque", { enumerable: true, get: () => gasTorque });
Object.defineProperty(__exports, "inertiaTorque", { enumerable: true, get: () => inertiaTorque });
// Krank-biyel mekanizması kinematiği (DOM'suz).
// θ: krank açısı [rad], ÜÖN'den itibaren. r = strok/2 (krank yarıçapı), l = biyel boyu, λ = r/l.
//   Piston yolu (ÜÖN'den aşağı):  x(θ) = r(1 − cosθ) + l − √(l² − r²·sin²θ)
//   dx/dθ = r·sinθ + r²·sinθ·cosθ / √(l² − r²·sin²θ)
//   Hacim: V(θ) = Vc + A·x(θ),  Vc = Vd / (ε − 1)
//   Gaz kuvvetinden krank torku (sanal iş): T = F · dx/dθ

function engineGeometry(engine) {
  const bore = engine.bore / 1000;
  const stroke = engine.stroke / 1000;
  const l = engine.conrod / 1000;
  const r = stroke / 2;
  const area = (Math.PI * bore * bore) / 4;
  const vd = area * stroke; // tek silindir süpürme hacmi [m³]
  const vc = vd / (engine.compressionRatio - 1); // yanma odası (ölü) hacim [m³]
  // İleri-geri giden kütle (piston + pim + segman + biyelin ~1/3'ü) — çapın küpüyle ölçeklenen tahmin
  // Wankel'de ileri-geri giden kütle yoktur (rotor döner)
  const mRec = engine.type === 'wankel' ? 0 : 1.5e-6 * engine.bore ** 3 * (engine.type === 'diesel' ? 1.3 : 1);
  return {
    bore, stroke, r, l, lambda: r / l, area, vd, vc,
    // vdTotalEq: tork hesabı için 4 zamanlı eşdeğer hacim (Wankel'de 2 × rotor × odacık hacmi)
    vdTotal: engine.vdTotalEq ? engine.vdTotalEq * 1e-6 : vd * engine.cylinders,
    cylinders: engine.cylinders,
    mRec,
  };
}

function pistonPosition(g, theta) {
  const s = Math.sin(theta);
  return g.r * (1 - Math.cos(theta)) + g.l - Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

function pistonDxDTheta(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return g.r * s + (g.r * g.r * s * c) / Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

function pistonD2xDTheta2(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const S = Math.sqrt(g.l * g.l - g.r * g.r * s * s);
  const r2 = g.r * g.r;
  return g.r * c + (r2 * Math.cos(2 * theta)) / S + (r2 * r2 * s * s * c * c) / (S * S * S);
}

function cylinderVolume(g, theta) {
  return g.vc + g.area * pistonPosition(g, theta);
}

// Biyel açısı β (silindir eksenine göre): sinβ = λ·sinθ
function conrodAngle(g, theta) {
  return Math.asin(g.lambda * Math.sin(theta));
}

// Piston hızı [m/s] (ω sabitken): v = ω · dx/dθ
function pistonVelocity(g, theta, omega) {
  return omega * pistonDxDTheta(g, theta);
}

// Ortalama piston hızı [m/s] = 2 · strok · n/60
function meanPistonSpeed(g, rpm) {
  return (2 * g.stroke * rpm) / 60;
}

// Silindir basıncından (Pa) krank torku [Nm]. pCase: karter basıncı.
function gasTorque(g, theta, pressure, pCase = 101325) {
  return (pressure - pCase) * g.area * pistonDxDTheta(g, theta);
}

// İleri-geri giden kütlenin atalet torku [Nm] (ω sabit): F = −m·a, a = ω²·d²x/dθ²
function inertiaTorque(g, theta, omega) {
  return -g.mRec * omega * omega * pistonD2xDTheta2(g, theta) * pistonDxDTheta(g, theta);
}

};
__defs["src/engine/valves.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "valveLift", { enumerable: true, get: () => valveLift });
Object.defineProperty(__exports, "intakeLift", { enumerable: true, get: () => intakeLift });
Object.defineProperty(__exports, "exhaustLift", { enumerable: true, get: () => exhaustLift });
Object.defineProperty(__exports, "camRise", { enumerable: true, get: () => camRise });
// Supap zamanlaması ve kalkma eğrisi (DOM'suz).
// Açılar çevrim açısı α cinsinden: emme ivo→ivc, egzoz evo→evc (720'yi aşabilir, sarılır).
// Kalkma profili: L · sin²(π·t), t = (α − açılma) / süre  (yumuşak kam profili yaklaşımı)
const { wrap } = __require("src/core/math.js");

function valveLift(alpha, open, close, maxLift) {
  const dur = close - open;
  const t = wrap(alpha - open, 720) / dur;
  if (t < 0 || t > 1) return 0;
  const s = Math.sin(Math.PI * t);
  return maxLift * s * s;
}

function intakeLift(valves, alpha) {
  return valveLift(alpha, valves.ivo, valves.ivc, valves.intakeLift);
}

function exhaustLift(valves, alpha) {
  return valveLift(alpha, valves.evo, valves.evc, valves.exhaustLift);
}

// Kam profili: kam burnuna göre açı ψ (kam derecesi) için yarıçap artışı.
// Eksantrik krankın yarı hızında döndüğünden kam açısı = α/2 ve süre kam derecesinde dur/2'dir.
function camRise(psiDeg, durationCrankDeg, maxLift) {
  const half = durationCrankDeg / 4; // kam derecesinde yarım süre
  if (Math.abs(psiDeg) >= half) return 0;
  const c = Math.cos((Math.PI * psiDeg) / (2 * half));
  return maxLift * c * c;
}

};
__defs["src/engine/cycle.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "indicatedEfficiency", { enumerable: true, get: () => indicatedEfficiency });
Object.defineProperty(__exports, "trappedAirMass", { enumerable: true, get: () => trappedAirMass });
Object.defineProperty(__exports, "wiebe", { enumerable: true, get: () => wiebe });
Object.defineProperty(__exports, "wiebeRate", { enumerable: true, get: () => wiebeRate });
Object.defineProperty(__exports, "computeCycle", { enumerable: true, get: () => computeCycle });
Object.defineProperty(__exports, "pressureAt", { enumerable: true, get: () => pressureAt });
Object.defineProperty(__exports, "burnFraction", { enumerable: true, get: () => burnFraction });
Object.defineProperty(__exports, "N_COMPRESSION", { enumerable: true, get: () => N_COMPRESSION });
Object.defineProperty(__exports, "N_EXPANSION", { enumerable: true, get: () => N_EXPANSION });
Object.defineProperty(__exports, "R_AIR", { enumerable: true, get: () => R_AIR });
Object.defineProperty(__exports, "T_INTAKE", { enumerable: true, get: () => T_INTAKE });
Object.defineProperty(__exports, "LHV", { enumerable: true, get: () => LHV });
Object.defineProperty(__exports, "AFR_STOICH", { enumerable: true, get: () => AFR_STOICH });
// Tek bölgeli (single-zone) termodinamik çevrim modeli (DOM'suz).
// Bir silindirin 720°lik çevrimi boyunca basıncı hesaplar:
//  - Emme (0 → IVC): basınç = emme manifoldu basıncı (MAP)
//  - Sıkıştırma + yanma + genleşme (IVC → EVO): birinci yasa diferansiyel denklemi
//        dP/dα = −n·(P/V)·dV/dα + (n − 1)/V · dQ/dα
//    Isı salınımı yoksa bu, politropik P·Vⁿ = sabit eğrisini verir.
//    n: sıkıştırmada 1,33 → yanma ilerledikçe genleşmede 1,29 (yanmış gaz + ısı kaybı)
//  - Yanma: Wiebe fonksiyonu  xb = 1 − exp(−a·((α − α0)/Δα)^(m+1))
//  - Egzoz supabı açılınca (EVO → AÖN) üstel "boşalma" ile egzoz basıncına iner, egzoz zamanında sabit.
// Denklem P ve Q'ya göre doğrusal olduğundan çevrim işi W(Q) doğrusaldır; bu sayede istenen
// ortalama basınca (IMEP) ulaşmak için gereken ısı Q tek adımda bulunur (kalibrasyon).
const { degToRad } = __require("src/core/math.js");
const { cylinderVolume, pistonDxDTheta } = __require("src/engine/kinematics.js");

const N_COMPRESSION = 1.33;
const N_EXPANSION = 1.29;
const R_AIR = 287; // hava gaz sabiti [J/(kg·K)]
const T_INTAKE = 320; // supap kapanışında dolgu sıcaklığı [K] (ara soğutucu sonrası + artık gaz)
const LHV = { si: 43.0e6, diesel: 42.8e6 }; // alt ısıl değer [J/kg]
const AFR_STOICH = { si: 14.7, diesel: 14.5 }; // stokiyometrik hava/yakıt oranı

// İndike (brüt) verim varsayımı: yükle artar, düşük yükte ısı kayıpları baskın olduğundan düşer.
//   η = η_maks · IMEPg / (IMEPg + 0,8 bar)
function indicatedEfficiency(engine, imepGross) {
  if (imepGross <= 0) return 0;
  const etaMax = engine.type === 'diesel' ? 0.45 : 0.42;
  return (etaMax * imepGross) / (imepGross + 0.8e5);
}

// Supap kapanışında silindirde kalan hava kütlesi [kg] (ideal gaz).
function trappedAirMass(geo, engine, mapPa) {
  return (mapPa * cylinderVolume(geo, degToRad(engine.valves.ivc))) / (R_AIR * T_INTAKE);
}

function wiebe(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 1;
  return 1 - Math.exp(-a * t ** (m + 1));
}

function wiebeRate(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 0;
  return ((a * (m + 1)) / duration) * t ** m * Math.exp(-a * t ** (m + 1));
}

// Ham çevrim: verilen Q [J] için basınç dizisi. step: derece.
function rawCycle(geo, engine, { mapPa, exhPa, q }, step) {
  const { valves, combustion } = engine;
  const ivc = valves.ivc;
  const evo = valves.evo;
  const a0 = 360 + combustion.soc;
  const dur = combustion.duration;
  const wa = combustion.wiebeA;
  const wm = combustion.wiebeM;
  const n = Math.round(720 / step);
  const P = new Float64Array(n + 1);
  const V = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) V[i] = cylinderVolume(geo, degToRad(i * step));

  // dP/dα (α derece)
  const deriv = (alpha, p) => {
    const th = degToRad(alpha);
    const v = cylinderVolume(geo, th);
    const dv = geo.area * pistonDxDTheta(geo, th) * (Math.PI / 180);
    const xb = wiebe(alpha, a0, dur, wa, wm);
    const nn = N_COMPRESSION + (N_EXPANSION - N_COMPRESSION) * xb;
    const dq = q * wiebeRate(alpha, a0, dur, wa, wm);
    return (-nn * p * dv) / v + ((nn - 1) * dq) / v;
  };

  let pEvo = mapPa;
  let p = mapPa;
  for (let i = 0; i <= n; i++) {
    const alpha = i * step;
    if (alpha <= ivc) {
      P[i] = mapPa;
      p = mapPa;
    } else if (alpha <= evo) {
      // RK4 ile önceki noktadan bu noktaya
      const a = alpha - step;
      const k1 = deriv(a, p);
      const k2 = deriv(a + step / 2, p + (step / 2) * k1);
      const k3 = deriv(a + step / 2, p + (step / 2) * k2);
      const k4 = deriv(a + step, p + step * k3);
      p += (step / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      P[i] = p;
      pEvo = p;
    } else if (alpha <= 540) {
      const t = (alpha - evo) / (540 - evo);
      const k = 5;
      const f = (Math.exp(-k * t) - Math.exp(-k)) / (1 - Math.exp(-k));
      P[i] = exhPa + (pEvo - exhPa) * f;
    } else {
      P[i] = exhPa;
    }
  }
  P[n] = mapPa; // çevrim başa döner
  return { P, V };
}

// İş: W = ∮P·dV (yamuk kuralı); ayrıca brüt (180–540) ve pompalama (540–720–180) kısımları.
function cycleWork(P, V, step) {
  let w = 0;
  let wGross = 0;
  const n = P.length - 1;
  for (let i = 0; i < n; i++) {
    const dw = 0.5 * (P[i] + P[i + 1]) * (V[i + 1] - V[i]);
    w += dw;
    const a = (i + 0.5) * step;
    if (a >= 180 && a < 540) wGross += dw;
  }
  return { w, wGross, wPump: w - wGross };
}

// Hedef net IMEP'e [Pa] kalibre edilmiş çevrim.
function computeCycle(geo, engine, { mapPa, exhPa, targetImep, step = 1 }) {
  const qRef = 1000;
  const c0 = rawCycle(geo, engine, { mapPa, exhPa, q: 0 }, step);
  const c1 = rawCycle(geo, engine, { mapPa, exhPa, q: qRef }, step);
  const w0 = cycleWork(c0.P, c0.V, step).w;
  const w1 = cycleWork(c1.P, c1.V, step).w;
  const perJ = (w1 - w0) / qRef;
  const q = Math.max(0, (targetImep * geo.vd - w0) / perJ);
  const P = new Float64Array(c0.P.length);
  let pMax = 0;
  let aMax = 0;
  for (let i = 0; i < P.length; i++) {
    P[i] = c0.P[i] + (q / qRef) * (c1.P[i] - c0.P[i]);
    if (P[i] > pMax) { pMax = P[i]; aMax = i * step; }
  }
  const work = cycleWork(P, c0.V, step);
  // Kapalı çevrimdeki gaz kütlesi ve sıcaklık (ideal gaz: T = P·V / (m·R))
  const ivcIdx = Math.round(engine.valves.ivc / step);
  const evoIdx = Math.round(engine.valves.evo / step);
  const mass = trappedAirMass(geo, engine, mapPa);
  let tMax = 0;
  for (let i = ivcIdx; i <= evoIdx; i++) tMax = Math.max(tMax, (P[i] * c0.V[i]) / (mass * R_AIR));
  // Yakıt enerjisi: brüt iş / indike verim (aradaki fark duvar ve egzoz kayıplarıdır)
  const fuelKey = engine.type === 'diesel' ? 'diesel' : 'si';
  const eta = indicatedEfficiency(engine, work.wGross / geo.vd);
  const qFuel = eta > 0 ? work.wGross / eta : 0;
  const fuelMass = qFuel / LHV[fuelKey];
  return {
    step,
    P,
    V: c0.V,
    q,
    qFuel,
    fuelMass,
    airMass: mass,
    lambda: fuelMass > 0 ? mass / fuelMass / AFR_STOICH[fuelKey] : Infinity,
    w: work.w,
    wGross: work.wGross,
    wPump: work.wPump,
    imep: work.w / geo.vd,
    imepGross: work.wGross / geo.vd,
    pmep: -work.wPump / geo.vd,
    pMax,
    alphaPMax: aMax,
    tMax,
    efficiency: qFuel > 0 ? work.wGross / qFuel : 0,
    mapPa,
    exhPa,
  };
}

// Dizideki α'ya karşılık gelen basınç (doğrusal ara değerleme).
function pressureAt(cycle, alpha) {
  const x = alpha / cycle.step;
  const i = Math.floor(x);
  const n = cycle.P.length - 1;
  if (i >= n) return cycle.P[n];
  if (i < 0) return cycle.P[0];
  const f = x - i;
  return cycle.P[i] * (1 - f) + cycle.P[i + 1] * f;
}

function burnFraction(engine, alpha) {
  const c = engine.combustion;
  return wiebe(alpha, 360 + c.soc, c.duration, c.wiebeA, c.wiebeM);
}

};
__defs["src/engine/firing.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "cylinderOffsets", { enumerable: true, get: () => cylinderOffsets });
Object.defineProperty(__exports, "firingInterval", { enumerable: true, get: () => firingInterval });
Object.defineProperty(__exports, "cycleAngle", { enumerable: true, get: () => cycleAngle });
Object.defineProperty(__exports, "strokeIndex", { enumerable: true, get: () => strokeIndex });
Object.defineProperty(__exports, "firingStatus", { enumerable: true, get: () => firingStatus });
Object.defineProperty(__exports, "STROKES", { enumerable: true, get: () => STROKES });
// Ateşleme sırası ve silindir fazları (DOM'suz).
// Genel krank açısı θg [derece, 0–720). Silindir 1, θg = 0'da emme ÜÖN'ündedir ve θg = 360'ta ateşlenir.
// Çevrim açısı α [0–720): 0–180 emme, 180–360 sıkıştırma, 360–540 yanma (iş), 540–720 egzoz.
const { wrap } = __require("src/core/math.js");

const STROKES = [
  { key: 'emme', name: 'Emme', color: '#3b8bff' },
  { key: 'sikistirma', name: 'Sıkıştırma', color: '#f2c230' },
  { key: 'yanma', name: 'Yanma (İş)', color: '#ff5a3c' },
  { key: 'egzoz', name: 'Egzoz', color: '#9aa5b1' },
];

// Eşit aralıklı ateşleme: sıradaki k. silindir, θg = 360 + k·(720/N)'de ateşlenir.
// Dönen: { [silindirNo]: fazKaydırma(derece) }
function cylinderOffsets(engine) {
  const n = engine.firingOrder.length;
  const interval = 720 / n;
  const offsets = {};
  engine.firingOrder.forEach((cyl, k) => { offsets[cyl] = k * interval; });
  return offsets;
}

function firingInterval(engine) {
  return 720 / engine.firingOrder.length;
}

function cycleAngle(globalDeg, offsetDeg) {
  return wrap(globalDeg - offsetDeg, 720);
}

function strokeIndex(alpha) {
  return Math.min(3, Math.floor(wrap(alpha, 720) / 180));
}

// Şu an iş zamanının başındaki (en son ateşlenen) silindir ve sıradaki silindir.
function firingStatus(engine, globalDeg) {
  const offsets = cylinderOffsets(engine);
  const interval = firingInterval(engine);
  let lastIdx = 0;
  let best = Infinity;
  engine.firingOrder.forEach((cyl, k) => {
    const since = wrap(globalDeg - (360 + offsets[cyl]), 720); // ateşlemeden beri geçen açı
    if (since < best) { best = since; lastIdx = k; }
  });
  const n = engine.firingOrder.length;
  return {
    firing: engine.firingOrder[lastIdx],
    next: engine.firingOrder[(lastIdx + 1) % n],
    sinceFire: best,
    interval,
    index: lastIdx,
  };
}

};
__defs["src/render/engineSection.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEngineSection", { enumerable: true, get: () => drawEngineSection });
Object.defineProperty(__exports, "drawCycleDial", { enumerable: true, get: () => drawCycleDial });
// Tek silindirin kesit görünümü: piston, biyel, krank mili, supaplar, eksantrik milleri,
// buji / enjektör / kızdırma bujisi, yanma odasındaki gaz ve akış okları.
// Ölçüler motor verisinden (çap, strok, biyel) gelir; çizim gerçek oranlarla yapılır.
const { degToRad, clamp, wrap } = __require("src/core/math.js");
const { pistonPosition } = __require("src/engine/kinematics.js");
const { intakeLift, exhaustLift, camRise } = __require("src/engine/valves.js");
const { burnFraction, pressureAt } = __require("src/engine/cycle.js");
const { STROKES, strokeIndex } = __require("src/engine/firing.js");
const { fmt } = __require("src/core/format.js");

const C = {
  block: '#3a4656', blockEdge: '#56657a', head: '#465466', headEdge: '#62728a',
  metal: '#b9c3cf', metalDark: '#7d8a99', steel: '#9aa7b5', crank: '#8794a3',
  water: 'rgba(80,150,255,0.10)', text: '#e6edf3', muted: '#8b98a5', label: '#c9d4df',
  intake: [59, 139, 255], compression: [242, 194, 48], burn: [255, 90, 60], hot: [255, 140, 50], exhaust: [154, 140, 130],
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));

// Çizim geometrisi (mm cinsinden, y aşağı pozitif, y=0 silindir üst yüzeyi)
function layoutMm(engine) {
  const B = engine.bore;
  const S = engine.stroke;
  const r = S / 2;
  const l = engine.conrod;
  const diesel = engine.type === 'diesel';
  const hRoof = diesel ? 0.07 * B : 0.17 * B;
  const roofAng = Math.atan(hRoof / (B / 2));
  const compH = 0.42 * B;
  const skirt = 0.32 * B;
  const wall = 0.13 * B;
  const yCrank = 0.8 + compH + l + r;
  const seatT = 0.48;
  const seatX = B / 2 - seatT * (B / 2);
  const seatY = -seatT * hRoof;
  const stemLen = 0.78 * B;
  const tappetH = 0.12 * B;
  const camR = 0.17 * B;
  const camDist = stemLen + tappetH + camR + 0.02 * B;
  const yCam = seatY - camDist * Math.cos(roofAng);
  const camX = seatX + camDist * Math.sin(roofAng);
  return {
    B, S, r, l, diesel, hRoof, roofAng, compH, skirt, wall, yCrank, seatX, seatY, stemLen, tappetH, camR, camDist, yCam, camX,
    headTop: yCam - camR - 0.2 * B,
    headSide: B / 2 + wall + 0.55 * B,
    yLinerBot: S + 0.8 + compH + skirt + 4,
    caseBot: yCrank + 1.6 * r + 0.1 * B,
  };
}

function drawEngineSection(view, engine, geo, state) {
  const { alpha, cycle, showLabels = true, cylNo = 1, running = true } = state;
  const load = running ? (state.load ?? 1) : 0; // motor kapalıyken yakıt/ateşleme yok
  const ctx = view.begin('#0f151d');
  const L = layoutMm(engine);
  const W = view.width;
  const H = view.height;
  const labelSpace = showLabels ? Math.min(240, W * 0.36) : 20;
  const totalH = L.caseBot - L.headTop + 16;
  const totalW = 2 * L.headSide + 10;
  const s = Math.min((H - 70) / totalH, (W - labelSpace) / totalW);
  const ox = W / 2 + (showLabels ? 10 : 0);
  const oy = 46 + (-L.headTop + 4) * s;
  const X = x => ox + x * s;
  const Y = y => oy + y * s;

  const th = degToRad(alpha);
  const xPist = pistonPosition(geo, th) * 1000; // mm
  const yTop = xPist + 0.8;
  const yPin = yTop + L.compH;
  const pinX = L.r * Math.sin(th);
  const pinY = L.yCrank - L.r * Math.cos(th);
  const iLift = intakeLift(engine.valves, alpha);
  const eLift = exhaustLift(engine.valves, alpha);
  const xb = running ? burnFraction(engine, alpha) : 0;
  const stroke = strokeIndex(alpha);
  const P = pressureAt(cycle, alpha);
  const anchors = {};

  // ---------- Gaz rengi ----------
  const comb = engine.combustion;
  const socA = 360 + comb.soc;
  const eoc = socA + comb.duration;
  let gas;
  let gasA = 0.5;
  if (alpha < engine.valves.ivc && alpha < 200) gas = C.intake;
  else if (alpha < socA && alpha >= 180) gas = mix(C.intake, C.compression, clamp((alpha - 180) / (socA - 180), 0, 1));
  else if (alpha < 180) gas = C.intake;
  else if (alpha < eoc) gas = C.compression; // alev ayrıca çizilir
  else if (alpha < engine.valves.evo) gas = mix(C.burn, C.exhaust, clamp((alpha - eoc) / (engine.valves.evo - eoc), 0, 1) * 0.6);
  else gas = C.exhaust;
  gasA = clamp(0.28 + 0.12 * Math.log10(Math.max(P, 2e4) / 2e4) * 2, 0.25, 0.85);

  ctx.save();
  ctx.lineJoin = 'round';

  // ---------- Karter ve blok ----------
  const caseW = L.r + 1.75 * L.r;
  ctx.fillStyle = '#18202b';
  ctx.strokeStyle = C.blockEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-(L.B / 2 + L.wall)), Y(L.yLinerBot));
  ctx.lineTo(X(-caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(-caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.quadraticCurveTo(X(-caseW), Y(L.caseBot), X(-caseW + 0.15 * L.B), Y(L.caseBot));
  ctx.lineTo(X(caseW - 0.15 * L.B), Y(L.caseBot));
  ctx.quadraticCurveTo(X(caseW), Y(L.caseBot), X(caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.lineTo(X(caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(L.B / 2 + L.wall), Y(L.yLinerBot));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Yağ
  ctx.fillStyle = 'rgba(200,150,40,0.18)';
  ctx.fillRect(X(-caseW + 2), Y(L.caseBot - 0.12 * L.B), (2 * caseW - 4) * s, 0.12 * L.B * s - 2);
  anchors.karter = [X(-caseW + 0.1 * L.B), Y(L.caseBot - 0.2 * L.B)];

  // Silindir duvarları (blok)
  const bx = L.B / 2;
  for (const sg of [-1, 1]) {
    ctx.fillStyle = C.block;
    ctx.strokeStyle = C.blockEdge;
    ctx.beginPath();
    ctx.rect(X(sg > 0 ? bx : -bx - L.wall), Y(0), L.wall * s, L.yLinerBot * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.water; // su kanalı
    ctx.fillRect(X(sg > 0 ? bx + L.wall * 0.35 : -bx - L.wall * 0.65), Y(0.1 * L.B), L.wall * 0.3 * s, (L.S * 0.8) * s);
  }
  anchors.silindir = [X(-bx - L.wall / 2), Y(L.S * 0.55)];

  // ÜÖN / AÖN işaretleri
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(139,152,165,0.6)';
  ctx.lineWidth = 1;
  for (const [yy, t] of [[0.8, 'ÜÖN'], [L.S + 0.8, 'AÖN']]) {
    ctx.beginPath(); ctx.moveTo(X(bx + L.wall), Y(yy)); ctx.lineTo(X(L.headSide), Y(yy)); ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t, X(L.headSide) - 22, Y(yy) + 2);
  }
  ctx.setLineDash([]);

  // ---------- Yanma odası gazı ----------
  const chamber = () => {
    ctx.beginPath();
    ctx.moveTo(X(-bx), Y(yTop));
    ctx.lineTo(X(-bx), Y(0));
    ctx.lineTo(X(0), Y(-L.hRoof));
    ctx.lineTo(X(bx), Y(0));
    ctx.lineTo(X(bx), Y(yTop));
    ctx.closePath();
  };
  ctx.save();
  chamber();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();
  ctx.fillStyle = rgba(gas, gasA);
  ctx.fill();
  ctx.clip();
  // Alev cephesi (benzinli) veya püskürtme alevleri (dizel)
  const tipY = -L.hRoof + 2;
  if (xb > 0.001 && alpha < eoc + 10) {
    if (!L.diesel) {
      const maxR = Math.hypot(bx, yTop + L.hRoof) * 1.05;
      const rad = Math.sqrt(xb) * maxR;
      const g = ctx.createRadialGradient(X(0), Y(tipY), 0, X(0), Y(tipY), Math.max(1, rad * s));
      g.addColorStop(0, rgba([255, 230, 150], 0.95));
      g.addColorStop(0.55, rgba(C.burn, 0.85));
      g.addColorStop(0.93, rgba(C.hot, 0.75));
      g.addColorStop(1, rgba(C.hot, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(0), Y(tipY), Math.max(1, rad * s), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rgba(C.burn, 0.35 + 0.5 * xb);
      ctx.fillRect(X(-bx), Y(-L.hRoof), L.B * s, (yTop + L.hRoof) * s);
    }
  }
  ctx.restore();

  // ---------- Kanallar (emme solda, egzoz sağda) ----------
  const portColor = (lift, side) => {
    if (side === 'in') return rgba(C.intake, 0.45);
    return rgba(lift > 0 ? mix(C.hot, C.exhaust, 0.5) : C.exhaust, 0.45);
  };
  const portPath = sg => {
    const a = L.roofAng;
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const pxv = Math.cos(a);
    const pyv = sg * Math.sin(a);
    const w = 0.19 * L.B;
    const inner = [sx - sg * pxv * w, sy - sg * pyv * w]; // merkeze yakın kenar
    const outer = [sx + sg * pxv * w, sy + sg * pyv * w];
    const out = sg * L.headSide;
    const yC = sy - 0.5 * L.B; // kanal çıkış yüksekliği
    const hw = 0.13 * L.B;
    ctx.beginPath();
    ctx.moveTo(X(inner[0]), Y(inner[1]));
    ctx.bezierCurveTo(X(inner[0] + sg * 0.02 * L.B), Y(yC - 0.1 * L.B), X(sx + sg * 0.3 * L.B), Y(yC - hw), X(out), Y(yC - hw));
    ctx.lineTo(X(out), Y(yC + hw));
    ctx.bezierCurveTo(X(sx + sg * 0.45 * L.B), Y(yC + hw), X(outer[0] + sg * 0.05 * L.B), Y(sy - 0.1 * L.B), X(outer[0]), Y(outer[1]));
    ctx.closePath();
  };

  // ---------- Silindir kapağı ----------
  ctx.fillStyle = C.head;
  ctx.strokeStyle = C.headEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide), Y(0));
  ctx.lineTo(X(-bx), Y(0));
  ctx.lineTo(X(0), Y(-L.hRoof));
  ctx.lineTo(X(bx), Y(0));
  ctx.lineTo(X(L.headSide), Y(0));
  ctx.lineTo(X(L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Külbütör kapağı
  ctx.fillStyle = '#3b4859';
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide + 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide + 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Kanalların içi
  for (const [sg, lift, side] of [[-1, iLift, 'in'], [1, eLift, 'ex']]) {
    portPath(sg);
    ctx.fillStyle = '#0b0f14';
    ctx.fill();
    ctx.fillStyle = portColor(lift, side);
    ctx.fill();
  }
  anchors.emmekanali = [X(-L.headSide + 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.egzozkanali = [X(L.headSide - 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.yanmaodasi = [X(bx * 0.55), Y(Math.max(1, yTop * 0.5) - L.hRoof * 0.3)];

  // Akış okları
  const flowArrows = (sg, lift, inward) => {
    if (lift < 0.6) return;
    const sx = sg * L.seatX;
    const n = 3;
    ctx.save();
    ctx.strokeStyle = inward ? 'rgba(140,190,255,0.9)' : 'rgba(255,190,140,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = (inward ? -1 : 1) * alpha * 2;
    for (let k = 0; k < n; k++) {
      const off = (k - 1) * 0.1 * L.B;
      ctx.beginPath();
      ctx.moveTo(X(sg * L.headSide * 0.92), Y(L.seatY - 0.5 * L.B + off));
      ctx.quadraticCurveTo(X(sx + sg * 0.1 * L.B), Y(L.seatY - 0.45 * L.B + off), X(sx + off * 0.6), Y(L.seatY + 0.18 * L.B + lift * 0.8));
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- Supaplar, yaylar, iticiler ve eksantrikler ----------
  const drawValve = (sg, lift, dia, key, camKey, open, close) => {
    const ang = L.roofAng;
    const ux = sg * Math.sin(ang); // supap ekseni (yukarı yön) birim vektörü
    const uy = -Math.cos(ang);
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const hx = sx - ux * lift; // supap başı merkezi (açılınca odaya doğru iner)
    const hy = sy - uy * lift;
    const px = -uy; // eksene dik
    const py = ux;
    const r = dia / 2;
    // Gövde (sap)
    const topX = hx + ux * L.stemLen;
    const topY = hy + uy * L.stemLen;
    ctx.strokeStyle = C.metal;
    ctx.lineWidth = Math.max(2, 0.07 * L.B * s);
    ctx.beginPath(); ctx.moveTo(X(hx), Y(hy)); ctx.lineTo(X(topX), Y(topY)); ctx.stroke();
    // Yay (zikzak)
    const spBot = 0.38 * L.B;
    const spTop = L.stemLen - 0.02 * L.B;
    ctx.strokeStyle = '#7fbf7f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const coils = 7;
    for (let k = 0; k <= coils * 2; k++) {
      const t = k / (coils * 2);
      const d = (spBot + (spTop - spBot - lift) * t);
      const w = (k % 2 ? 1 : -1) * 0.13 * L.B;
      // yay alt ucu kapakta sabit, üst ucu supap sapıyla birlikte hareket eder
      const xx = sx + ux * d + px * w;
      const yy = sy + uy * d + py * w;
      if (k === 0) ctx.moveTo(X(xx), Y(yy)); else ctx.lineTo(X(xx), Y(yy));
    }
    ctx.stroke();
    // Supap başı (mantar)
    ctx.fillStyle = C.metal;
    ctx.strokeStyle = C.metalDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(hx + px * r), Y(hy + py * r));
    ctx.lineTo(X(hx - px * r), Y(hy - py * r));
    ctx.lineTo(X(hx - px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy - py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.lineTo(X(hx + px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy + py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    anchors[key] = [X(hx - px * r * sg * -0.2), Y(hy + 0.02 * L.B)];
    // Kova tipi itici
    const tw = 0.3 * L.B;
    const tcx = topX + ux * (L.tappetH / 2);
    const tcy = topY + uy * (L.tappetH / 2);
    ctx.save();
    ctx.translate(X(tcx), Y(tcy));
    ctx.rotate(sg * ang);
    ctx.fillStyle = C.steel;
    ctx.strokeStyle = C.metalDark;
    ctx.fillRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.strokeRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.restore();
    // Eksantrik (kam) — krankın yarı hızında döner
    const ccx = sx + ux * L.camDist;
    const ccy = sy + uy * L.camDist;
    const dur = close - open;
    const peak = (open + close) / 2;
    const toFollower = Math.atan2(-uy, -ux); // kam merkezinden iticiye yön (ekran açısı)
    const psiFollower = wrap((alpha - peak) / 2 + 180, 360) - 180; // iticinin gördüğü kam açısı
    ctx.save();
    ctx.translate(X(ccx), Y(ccy));
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const psi = -180 + (k * 360) / 120; // burna göre kam açısı
      const rr = L.camR + camRise(psi, dur, open === engine.valves.ivo ? engine.valves.intakeLift : engine.valves.exhaustLift);
      // kam saat yönünde döner: burun, iticiye göre psiFollower kadar geride/ileride
      const a = toFollower + degToRad(psi + psiFollower);
      const xx = Math.cos(a) * rr * s;
      const yy = Math.sin(a) * rr * s;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fillStyle = '#a7b2bf';
    ctx.strokeStyle = '#6c7887';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    // Mil
    ctx.fillStyle = '#56657a';
    ctx.beginPath(); ctx.arc(0, 0, L.camR * 0.45 * s, 0, Math.PI * 2); ctx.fill();
    // Dönüş işareti
    const mark = toFollower + degToRad(psiFollower);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mark) * L.camR * 0.9 * s, Math.sin(mark) * L.camR * 0.9 * s); ctx.stroke();
    ctx.restore();
    anchors[camKey] = [X(ccx), Y(ccy - L.camR)];
  };

  flowArrows(-1, iLift, true);
  flowArrows(1, eLift, false);
  drawValve(-1, iLift, 0.38 * L.B, 'emmesupabi', 'eksantrikemme', engine.valves.ivo, engine.valves.ivc);
  drawValve(1, eLift, 0.33 * L.B, 'egzozsupabi', 'eksantrikegzoz', engine.valves.evo, engine.valves.evc);

  // ---------- Buji / enjektör / kızdırma bujisi ----------
  const plugTop = L.headTop + 0.05 * L.B;
  if (!L.diesel) {
    // Buji (ortada)
    ctx.fillStyle = '#e8e3d8';
    ctx.fillRect(X(-0.06 * L.B), Y(plugTop), 0.12 * L.B * s, (-L.hRoof - 0.25 * L.B - plugTop) * s);
    ctx.fillStyle = '#9aa7b5';
    ctx.fillRect(X(-0.085 * L.B), Y(-L.hRoof - 0.25 * L.B), 0.17 * L.B * s, 0.23 * L.B * s);
    ctx.fillStyle = '#c9d4df';
    ctx.fillRect(X(-0.015 * L.B), Y(-L.hRoof - 0.02 * L.B), 0.03 * L.B * s, 0.05 * L.B * s);
    anchors.buji = [X(0.06 * L.B), Y(plugTop + 0.15 * L.B)];
    // Kıvılcım
    const sparkA = 360 - comb.sparkAdvance;
    const since = wrap(alpha - sparkA, 720);
    if (since < 10 && running) {
      ctx.strokeStyle = '#fff6a8';
      ctx.shadowColor = '#fff6a8';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = X(0);
      const cy = Y(-L.hRoof + 0.05 * L.B);
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 4, cy);
      ctx.lineTo(cx - 3, cy + 3);
      ctx.lineTo(cx + 2, cy + 8);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,246,168,0.35)';
      ctx.arc(cx, cy + 2, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Direkt enjektör (emme tarafında, yandan)
    const ix = -bx + 0.02 * L.B;
    const iy = -0.25 * L.hRoof - 0.02 * L.B;
    const ia = degToRad(28);
    ctx.save();
    ctx.translate(X(ix), Y(iy));
    ctx.rotate(ia);
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(-0.55 * L.B * s, -0.05 * L.B * s, 0.55 * L.B * s, 0.1 * L.B * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(-0.55 * L.B * s, -0.07 * L.B * s, 0.12 * L.B * s, 0.14 * L.B * s);
    ctx.restore();
    anchors.enjektor = [X(ix - 0.45 * L.B * Math.cos(ia)), Y(iy - 0.45 * L.B * Math.sin(ia))];
    // Püskürtme: emme zamanında (yükle uzar)
    const injStart = 60;
    const injEnd = 60 + 20 + 90 * load;
    if (load > 0.03 && alpha > injStart && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      ctx.translate(X(ix), Y(iy));
      ctx.rotate(ia);
      const len = 0.75 * L.B * s;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, 'rgba(230,255,200,0.9)');
      g.addColorStop(1, 'rgba(230,255,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * 0.3);
      ctx.lineTo(len, len * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Dizel enjektör (ortada, dikey)
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(X(-0.055 * L.B), Y(plugTop), 0.11 * L.B * s, (-L.hRoof - plugTop) * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(X(-0.08 * L.B), Y(plugTop), 0.16 * L.B * s, 0.12 * L.B * s);
    anchors.enjektor = [X(0.06 * L.B), Y(plugTop + 0.2 * L.B)];
    // Kızdırma bujisi (eğik)
    ctx.save();
    ctx.translate(X(0.2 * L.B), Y(-L.hRoof - 0.01 * L.B));
    ctx.rotate(degToRad(-25));
    ctx.fillStyle = '#c98f5a';
    ctx.fillRect(-0.025 * L.B * s, -0.55 * L.B * s, 0.05 * L.B * s, 0.57 * L.B * s);
    ctx.restore();
    anchors.kizdirma = [X(0.33 * L.B), Y(-L.hRoof - 0.4 * L.B)];
    // Püskürtme (yanma başlangıcından biraz önce, yükle uzar)
    const injA = 360 + comb.soc - comb.injectionAdvance;
    const injEnd = injA + 8 + 30 * load;
    if (load > 0.03 && alpha > injA && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      const tipx = X(0);
      const tipy = Y(-L.hRoof + 1);
      const len = (0.35 + 0.4 * clamp((alpha - injA) / 8, 0, 1)) * L.B * s;
      for (const a of [-60, -35, 35, 60]) {
        const aa = degToRad(90 + a);
        const g = ctx.createLinearGradient(tipx, tipy, tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(1, xb > 0.02 ? 'rgba(255,120,50,0.0)' : 'rgba(230,255,200,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(3, 0.06 * L.B * s);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Piston ----------
  const pw = L.B - 0.6;
  ctx.fillStyle = '#aeb8c4';
  ctx.strokeStyle = '#6c7887';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(-pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.quadraticCurveTo(X(pw / 2), Y(yTop + L.compH + L.skirt), X(pw / 2 - 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.lineTo(X(-pw / 2 + 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.quadraticCurveTo(X(-pw / 2), Y(yTop + L.compH + L.skirt), X(-pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dizel piston çanağı
  if (L.diesel) {
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.ellipse(X(0), Y(yTop), 0.28 * L.B * s, 0.12 * L.B * s, 0, 0, Math.PI);
    ctx.fill();
    if (xb > 0.001 && alpha < eoc + 10) {
      ctx.fillStyle = rgba(C.burn, 0.4 + 0.5 * xb);
      ctx.fill();
    }
  }
  // Segmanlar
  ctx.strokeStyle = '#59636f';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const yy = Y(yTop + 0.05 * L.B + k * 0.055 * L.B);
    ctx.beginPath(); ctx.moveTo(X(-pw / 2), yy); ctx.lineTo(X(-pw / 2 + 0.1 * L.B), yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(pw / 2 - 0.1 * L.B), yy); ctx.lineTo(X(pw / 2), yy); ctx.stroke();
  }
  anchors.piston = [X(pw / 2 - 0.05 * L.B), Y(yTop + 0.3 * L.B)];

  // ---------- Biyel ----------
  const rodW1 = 0.1 * L.B;
  const rodW2 = 0.16 * L.B;
  const dx = pinX - 0;
  const dy = pinY - yPin;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath();
  ctx.moveTo(X(nx * rodW1), Y(yPin + ny * rodW1));
  ctx.lineTo(X(pinX + nx * rodW2), Y(pinY + ny * rodW2));
  ctx.lineTo(X(pinX - nx * rodW2), Y(pinY - ny * rodW2));
  ctx.lineTo(X(-nx * rodW1), Y(yPin - ny * rodW1));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.14 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.08 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.biyel = [X(pinX * 0.5 + nx * rodW2), Y((yPin + pinY) / 2)];

  // ---------- Krank mili ----------
  const cw = 1.45 * L.r;
  ctx.save();
  ctx.translate(X(0), Y(L.yCrank));
  ctx.rotate(th);
  // karşı ağırlık + kol
  ctx.fillStyle = C.crank;
  ctx.strokeStyle = '#5d6977';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, cw * s, degToRad(35), degToRad(145));
  ctx.lineTo(-0.22 * L.B * s, -L.r * s);
  ctx.arc(0, -L.r * s, 0.22 * L.B * s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Biyel büyük başı + krank pimi
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.2 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d5dde6';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.12 * L.B * s, 0, Math.PI * 2); ctx.fill();
  // Ana muylu
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.16 * L.B * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.06 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.krank = [X(-cw * 0.7), Y(L.yCrank + cw * 0.5)];
  // Dönüş yönü oku
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  const ar = (cw + 0.12 * L.B) * s;
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), ar, degToRad(-60), degToRad(-15)); ctx.stroke();
  const ea = degToRad(-15);
  const ex = X(0) + Math.cos(ea) * ar;
  const ey = Y(L.yCrank) + Math.sin(ea) * ar;
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.beginPath(); ctx.moveTo(ex + 6, ey - 2); ctx.lineTo(ex - 3, ey - 6); ctx.lineTo(ex - 1, ey + 5); ctx.closePath(); ctx.fill();
  ctx.restore();

  // ---------- Etiketler ----------
  if (showLabels) {
    const items = [
      ['eksantrikemme', 'Eksantrik mili (emme)', 'L'],
      ['eksantrikegzoz', 'Eksantrik mili (egzoz)', 'R'],
      ['emmekanali', 'Emme kanalı', 'L'],
      ['egzozkanali', 'Egzoz kanalı', 'R'],
      ['emmesupabi', 'Emme supabı', 'L'],
      ['egzozsupabi', 'Egzoz supabı', 'R'],
      L.diesel ? ['enjektor', 'Enjektör (dizel)', 'L'] : ['buji', 'Buji', 'R'],
      L.diesel ? ['kizdirma', 'Kızdırma bujisi', 'R'] : ['enjektor', 'Enjektör (direkt)', 'L'],
      ['yanmaodasi', 'Yanma odası', 'R'],
      ['piston', 'Piston', 'R'],
      ['silindir', 'Silindir', 'L'],
      ['biyel', 'Biyel', 'R'],
      ['krank', 'Krank mili', 'L'],
    ];
    const leftX = 8;
    const rightX = W - 8;
    ctx.font = `${W < 520 ? 10 : 12}px system-ui, sans-serif`;
    ctx.lineWidth = 1;
    const placed = { L: [], R: [] };
    const sorted = items.filter(it => anchors[it[0]]).sort((a, b) => anchors[a[0]][1] - anchors[b[0]][1]);
    for (const [key, text, side] of sorted) {
      const [axp, ayp] = anchors[key];
      let ly = ayp;
      for (const py of placed[side]) if (Math.abs(ly - py) < 17) ly = py + 17;
      placed[side].push(ly);
      const tw = ctx.measureText(text).width;
      const tx = side === 'L' ? leftX : rightX - tw;
      const lx = side === 'L' ? leftX + tw + 4 : rightX - tw - 4;
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(axp, ayp); ctx.stroke();
      ctx.fillStyle = 'rgba(201,212,223,0.9)';
      ctx.beginPath(); ctx.arc(axp, ayp, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ly);
    }
  }

  // ---------- Üst bilgi şeridi ----------
  const st = STROKES[stroke];
  ctx.fillStyle = 'rgba(13,17,23,0.8)';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = st.color;
  ctx.fillRect(0, 36, W, 2);
  const narrow = W < 560;
  ctx.font = `700 ${narrow ? 13 : 15}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  const head = `Silindir ${cylNo}`;
  ctx.fillText(head, 10, 19);
  ctx.fillStyle = st.color;
  ctx.fillText(st.name.toLocaleUpperCase('tr'), 18 + ctx.measureText(head).width, 19);
  ctx.font = `${narrow ? 11 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.fillText(narrow ? `α ${fmt(alpha, 0)}° · ${fmt(P / 1e5, 1)} bar` : `Çevrim açısı ${fmt(alpha, 0)}° · Krank ${fmt(alpha % 360, 0)}° · P = ${fmt(P / 1e5, 1)} bar`, W - 10, 19);

  // Çevrim saati (720° → tek tur)
  drawCycleDial(ctx, W - 50, H - 50, 38, alpha);
}

function drawCycleDial(ctx, cx, cy, r, alpha) {
  ctx.save();
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = STROKES[k].color;
    ctx.lineWidth = 9;
    ctx.globalAlpha = strokeIndex(alpha) === k ? 1 : 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + (k * Math.PI) / 2 + 0.03, -Math.PI / 2 + ((k + 1) * Math.PI) / 2 - 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const a = -Math.PI / 2 + degToRad(alpha / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['E', 'S', 'İ', 'Eg'].forEach((t, k) => {
    const aa = -Math.PI / 2 + (k + 0.5) * (Math.PI / 2);
    ctx.fillText(t, cx + Math.cos(aa) * (r - 14), cy + Math.sin(aa) * (r - 14));
  });
  ctx.fillStyle = '#8b98a5';
  ctx.fillText('720° = 2 tur', cx, cy + r + 10);
  ctx.restore();
}

};
__defs["src/render/engineLayout.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEngineLayout", { enumerable: true, get: () => drawEngineLayout });
// Silindir dizilimi görünümü: her silindir sırası (bank) yandan görünüş olarak çizilir.
// Pistonların yüksekliği gerçek kinematikten, renkler o silindirin bulunduğu zamandan gelir.
// Sağ üstte önden görünüşte sıra açıları (sıra / V / W) gösterilir.
const { degToRad, wrap } = __require("src/core/math.js");
const { pistonPosition } = __require("src/engine/kinematics.js");
const { cylinderOffsets, cycleAngle, strokeIndex, STROKES } = __require("src/engine/firing.js");

// Dönen: tıklama tespiti için silindir kutuları [{cyl, x, y, w, h}]
function drawEngineLayout(view, engine, geo, { globalDeg, selected }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const offs = cylinderOffsets(engine);
  const rows = engine.rows;
  const nRows = rows.length;
  const maxPerRow = Math.max(...rows.map(r => r.cyl.length));
  const iconW = engine.layout === 'inline' ? 0 : 92;
  const left = 74;
  const top = 8;
  const bandH = (H - top - 6) / nRows;
  const areaW = W - left - 10 - iconW;
  const cellW = Math.max(12, Math.min(64, areaW / maxPerRow));
  const boxes = [];
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';

  rows.forEach((row, ri) => {
    const y0 = top + ri * bandH;
    const cylH = bandH * 0.72;
    const boreW = Math.max(6, Math.min(cellW * 0.7, cylH * 0.55));
    const strokePx = cylH * 0.38;
    const yDeck = y0 + bandH * 0.12;
    const scale = strokePx / geo.stroke;
    // Sıra adı
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lbl = row.label || 'Silindirler';
    wrapText(ctx, lbl, 6, y0 + bandH * 0.45, left - 10, 13);
    // Krank mili hattı
    const yCrank = yDeck + cylH * 0.86;
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left - 4, yCrank);
    ctx.lineTo(left + cellW * row.cyl.length + 4, yCrank);
    ctx.stroke();

    row.cyl.forEach((cyl, ci) => {
      const cx = left + cellW * (ci + 0.5);
      const alpha = cycleAngle(globalDeg, offs[cyl]);
      const st = strokeIndex(alpha);
      const th = degToRad(alpha);
      const xp = pistonPosition(geo, th) * scale;
      const yTop = yDeck + 3 + xp;
      // Silindir gömleği
      ctx.fillStyle = '#0b0f14';
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Gaz
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = STROKES[st].color;
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, yTop - yDeck);
      ctx.globalAlpha = 1;
      // Ateşleme parlaması
      const since = wrap(alpha - 360, 720);
      if (since < 40) {
        ctx.fillStyle = `rgba(255,240,170,${1 - since / 40})`;
        ctx.beginPath();
        ctx.arc(cx, yDeck + 4, boreW * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Piston
      ctx.fillStyle = '#aeb8c4';
      ctx.fillRect(cx - boreW / 2 + 1, yTop, boreW - 2, boreW * 0.55);
      // Biyel + krank kolu
      const crankR = strokePx / 2;
      const pinX = cx + crankR * Math.sin(th) * 0.35; // yandan bakıldığında hafif
      const pinY = yCrank - crankR * Math.cos(th);
      ctx.strokeStyle = '#8f9bab';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, yTop + boreW * 0.35); ctx.lineTo(pinX, pinY); ctx.stroke();
      ctx.strokeStyle = '#8794a3';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, yCrank); ctx.lineTo(pinX, pinY); ctx.stroke();
      // Gömlek kenarı
      const sel = cyl === selected;
      ctx.strokeStyle = sel ? '#4fb3ff' : '#56657a';
      ctx.lineWidth = sel ? 2.5 : 1.2;
      ctx.strokeRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Numara
      ctx.fillStyle = sel ? '#4fb3ff' : '#e6edf3';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(cyl), cx, yDeck - 1);
      boxes.push({ cyl, x: cx - cellW / 2, y: y0, w: cellW, h: bandH });
    });
  });

  // Önden görünüş simgesi (V / W açısı)
  if (iconW) {
    const cx = W - iconW / 2 - 4;
    const cy = 64;
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('Önden görünüş', cx, 4);
    ctx.lineCap = 'round';
    rows.forEach(row => {
      const a = degToRad(row.angle);
      ctx.strokeStyle = '#4fb3ff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * 10, cy - Math.cos(a) * 10);
      ctx.lineTo(cx + Math.sin(a) * 44, cy - Math.cos(a) * 44);
      ctx.stroke();
    });
    ctx.fillStyle = '#8794a3';
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    const txt = engine.layout === 'W' ? `2 × 15° + ${engine.bankAngle}°` : engine.layout === 'boxer' ? '180° boxer' : `${engine.bankAngle}° V`;
    ctx.fillText(txt, cx, cy + 14);
  }
  ctx.restore();
  return boxes;
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  lines.push(cur);
  const y0 = y - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, y0 + i * lh));
}

};
__defs["src/render/boost.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawBoost", { enumerable: true, get: () => drawBoost });
// Aşırı doldurma görseli: turbo (türbin + kompresör aynı milde) veya Roots tipi kompresör.
const { fmt } = __require("src/core/format.js");
const { clamp } = __require("src/core/math.js");

function wheel(ctx, cx, cy, r, angle, blades, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let k = 0; k < blades; k++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.18, r, -r * 0.05);
    ctx.lineTo(r, r * 0.12);
    ctx.quadraticCurveTo(r * 0.5, r * 0.05, 0, r * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// state: { angle, boostBar, maxBoost, turboRpm, aspiration, count }
function drawBoost(view, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { angle, boostBar, maxBoost, aspiration } = state;
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#8b98a5';
  if (aspiration === 'na') {
    ctx.textAlign = 'center';
    ctx.fillText('Atmosferik motor: turbo/kompresör yok.', W / 2, H / 2 - 16);
    ctx.fillText('Hava, pistonun emişiyle (≤ 1 bar) girer.', W / 2, H / 2);
    ctx.restore();
    return;
  }
  const frac = clamp(boostBar / Math.max(0.1, maxBoost), 0, 1);
  const r = Math.max(8, Math.min(H * 0.32, W * 0.13));
  const cy = H * 0.5;
  if (aspiration === 'supercharger') {
    // Roots kompresör: iki lob karşılıklı döner
    const cx1 = W * 0.38;
    const cx2 = cx1 + r * 1.62;
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx1 - r * 1.2, cy - r * 1.15, (cx2 - cx1) + r * 2.4, r * 2.3, r * 0.9);
    ctx.fill(); ctx.stroke();
    for (const [cx, dir] of [[cx1, 1], [cx2, -1]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dir * angle + (dir < 0 ? Math.PI / 4 : 0));
      ctx.fillStyle = '#a7b2bf';
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const rr = r * (0.6 + 0.38 * Math.abs(Math.cos(a * 2)) ** 1.5);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.fillText('Kayış → krank mili', 6, 6);
    ctx.fillText('Roots tipi kompresör', 6, H - 18);
  } else {
    // Turbo: solda kompresör (soğuk, mavi), sağda türbin (sıcak, turuncu), ortak mil
    const cxC = W * 0.3;
    const cxT = W * 0.7;
    ctx.strokeStyle = '#8794a3';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cxC, cy); ctx.lineTo(cxT, cy); ctx.stroke();
    for (const [cx, col, edge] of [[cxC, '#1b2d44', '#3b8bff'], [cxT, '#3a2418', '#ff8a3c']]) {
      ctx.fillStyle = col;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    wheel(ctx, cxC, cy, r, angle, 10, '#9fc6ff');
    wheel(ctx, cxT, cy, r, -angle, 9, `rgb(255,${Math.round(170 - 60 * frac)},${Math.round(90 - 50 * frac)})`);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fc6ff';
    ctx.fillText('Kompresör', cxC, 4);
    ctx.fillText('taze hava →', cxC, H - 16);
    ctx.fillStyle = '#ffb38a';
    ctx.fillText('Türbin', cxT, 4);
    ctx.fillText('← egzoz gazı', cxT, H - 16);
    if (state.count > 1) {
      ctx.fillStyle = '#8b98a5';
      ctx.fillText(`× ${state.count} turbo`, W / 2, H - 16);
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`+${fmt(Math.max(0, boostBar), 2)} bar`, W - 6, 6);
  if (state.turboRpm !== undefined) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`≈ ${fmt(state.turboRpm, 0)} d/dk`, W - 6, 24);
  }
  ctx.restore();
}

};
__defs["src/engine/wankel.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "housingPoint", { enumerable: true, get: () => housingPoint });
Object.defineProperty(__exports, "shaftAngleFromAlpha", { enumerable: true, get: () => shaftAngleFromAlpha });
Object.defineProperty(__exports, "faceAlpha", { enumerable: true, get: () => faceAlpha });
Object.defineProperty(__exports, "rotorState", { enumerable: true, get: () => rotorState });
Object.defineProperty(__exports, "flankControl", { enumerable: true, get: () => flankControl });
Object.defineProperty(__exports, "chamberPolygon", { enumerable: true, get: () => chamberPolygon });
Object.defineProperty(__exports, "polygonArea", { enumerable: true, get: () => polygonArea });
Object.defineProperty(__exports, "polygonCentroid", { enumerable: true, get: () => polygonCentroid });
Object.defineProperty(__exports, "WANKEL_K", { enumerable: true, get: () => WANKEL_K });
Object.defineProperty(__exports, "FLANK_BULGE", { enumerable: true, get: () => FLANK_BULGE });
// Wankel (döner) motor geometrisi (DOM'suz).
// Gövde: epitrokoid  x = e·cos3t + R·cos t,  y = e·sin3t + R·sin t
// Rotor merkezi eksantrik mil açısı φ ile e·(cosφ, sinφ) üzerinde döner; rotorun kendi dönüşü φ/3'tür.
// Böylece rotorun 3 köşesi (apeks) her an gövde üzerinde kalır.
// Çevrim açısı α (0–720) ile mil açısı: bir yüz bir 4 zamanlı çevrimi 1080° mil dönüşünde tamamlar → φ = 1,5·α + sabit.
// Yerleşim (matematik koordinatı): portlar ψ = 270° tarafında (α = 0, bindirme ÜÖN), bujiler ψ = 90° tarafında (α = 360).
const { wrap, degToRad } = __require("src/core/math.js");

const WANKEL_K = 6.7; // R/e oranı (gerçek motorlarda ≈ 6,5–7)

function housingPoint(t, R = 1, e = R / WANKEL_K) {
  return [e * Math.cos(3 * t) + R * Math.cos(t), e * Math.sin(3 * t) + R * Math.sin(t)];
}

// Yüz 0'ın çevrim açısından mil açısı [derece]
function shaftAngleFromAlpha(alpha0) {
  return wrap(1.5 * alpha0 + 630, 1080);
}

// Yüz j'nin çevrim açısı (mil açısı φ, derece)
function faceAlpha(phiDeg, j) {
  const psi = phiDeg / 3 + 120 * j + 60;
  return wrap(2 * psi - 540, 720);
}

// Rotor merkezi ve apeksler (radyan cinsinden açı)
function rotorState(phiDeg, R = 1, e = R / WANKEL_K) {
  const phi = degToRad(phiDeg);
  const center = [e * Math.cos(phi), e * Math.sin(phi)];
  const apexes = [0, 1, 2].map(j => {
    const t = phi / 3 + (2 * Math.PI * j) / 3;
    return [center[0] + R * Math.cos(t), center[1] + R * Math.sin(t)];
  });
  return { center, apexes, rot: phi / 3 };
}

// Rotor yüzü (kanat) eğrisi: iki apeks arasında dışa doğru şişkin ikinci derece eğri.
// bulge: kiriş ortasından şişkinlik (R biriminde)
const FLANK_BULGE = 0.17; // ölü noktada gövdeyle ≈0,03R boşluk; görsel sıkıştırma oranı ≈ 9
function flankControl(a, b, center, bulge = FLANK_BULGE) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  let nx = mx - center[0];
  let ny = my - center[1];
  const n = Math.hypot(nx, ny) || 1;
  nx /= n; ny /= n;
  // İkinci derece Bezier'in tepesi kontrol noktasının yarısı kadar şişer
  return [mx + nx * bulge * 2, my + ny * bulge * 2];
}

// Odacık j: gövde yayı (apeks j → j+1) + rotor kanadı. Çokgen noktaları döner.
function chamberPolygon(phiDeg, j, R = 1, e = R / WANKEL_K, n = 40) {
  const phi = degToRad(phiDeg);
  const t0 = phi / 3 + (2 * Math.PI * j) / 3;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(housingPoint(t0 + (i / n) * (2 * Math.PI / 3), R, e));
  const { center, apexes } = rotorState(phiDeg, R, e);
  const a = apexes[j];
  const b = apexes[(j + 1) % 3];
  const c = flankControl(a, b, center);
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    pts.push([
      (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0],
      (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1],
    ]);
  }
  return pts;
}

function polygonArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

function polygonCentroid(pts) {
  let x = 0;
  let y = 0;
  for (const p of pts) { x += p[0]; y += p[1]; }
  return [x / pts.length, y / pts.length];
}

};
__defs["src/render/wankelSection.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "rotorFaces", { enumerable: true, get: () => rotorFaces });
Object.defineProperty(__exports, "drawWankelSection", { enumerable: true, get: () => drawWankelSection });
Object.defineProperty(__exports, "drawWankelLayout", { enumerable: true, get: () => drawWankelLayout });
// Wankel (döner) motor kesiti: epitrokoid gövde, üçgen rotor, eksantrik mil, sabit dişli,
// emme/egzoz portları ve iki buji. Odacıklar o anki zamanın rengiyle boyanır.
// Matematik koordinatı (x büyük eksen) ekrana 90° döndürülerek çizilir: büyük eksen dikey,
// portlar solda, bujiler sağda.
const { wrap } = __require("src/core/math.js");
const { fmt } = __require("src/core/format.js");
const { STROKES, strokeIndex, cylinderOffsets, cycleAngle } = __require("src/engine/firing.js");
const { housingPoint, shaftAngleFromAlpha, rotorState, flankControl, chamberPolygon, polygonCentroid, WANKEL_K } = __require("src/engine/wankel.js");
const { intakeLift, exhaustLift } = __require("src/engine/valves.js");
const { drawCycleDial } = __require("src/render/engineSection.js");

const C = {
  block: '#3a4656', blockEdge: '#56657a', rotor: '#aeb8c4', rotorEdge: '#7d8a99', gear: '#8794a3',
  shaft: '#c9d4df', text: '#e6edf3', muted: '#8b98a5', label: '#c9d4df',
};

// Bir rotorun yüzlerini (odacıkları) ve çevrim açılarını bulur.
// Dönen: { phi, faces: [{cyl, alpha}] } — faces[j] rotor yüzü j
function rotorFaces(engine, row, globalDeg) {
  const offs = cylinderOffsets(engine);
  const a0 = cycleAngle(globalDeg, offs[row.cyl[0]]);
  const phi = shaftAngleFromAlpha(a0);
  const faces = [null, null, null];
  for (const c of row.cyl) {
    const a = cycleAngle(globalDeg, offs[c]);
    const j = Math.round(wrap(a - a0, 720) / 240) % 3;
    faces[j] = { cyl: c, alpha: a };
  }
  return { phi, faces };
}

// Tek rotor ünitesini (cx, cy) merkezli, R = rPx piksel ölçeğinde çizer.
// Dönen: odacık merkezleri [{cyl, x, y}] ve etiket bağlantı noktaları
function drawUnit(ctx, cx, cy, rPx, { phi, faces, selected, running, load, engine, detail = true }) {
  const e = 1 / WANKEL_K;
  const P = ([x, y]) => [cx + rPx * y, cy - rPx * x]; // döndürülmüş ekran eşlemesi
  const anchors = {};
  // Gövde bloğu
  const bw = rPx * (1 - e) + rPx * 0.34;
  const bh = rPx * (1 + e) + rPx * 0.3;
  ctx.fillStyle = C.block;
  ctx.strokeStyle = C.blockEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - bw, cy - bh, bw * 2, bh * 2, rPx * 0.22);
  ctx.fill();
  ctx.stroke();
  // Soğutma suyu kanalları (süsleme)
  if (detail) {
    ctx.fillStyle = 'rgba(80,150,255,0.12)';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sx * bw * 0.78, cy + sy * bh * 0.72, rPx * 0.08, rPx * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Portlar (sol): emme üstte, egzoz altta
  const portIn = P(housingPoint((290 * Math.PI) / 180, 1, e));
  const portEx = P(housingPoint((250 * Math.PI) / 180, 1, e));
  const fIn = faces.find(f => f && strokeIndex(f.alpha) === 0);
  const fEx = faces.find(f => f && strokeIndex(f.alpha) === 3);
  const inOpen = fIn ? intakeLift(engine.valves, fIn.alpha) / engine.valves.intakeLift : 0;
  const exOpen = fEx ? exhaustLift(engine.valves, fEx.alpha) / engine.valves.exhaustLift : 0;
  const portH = rPx * 0.14;
  ctx.fillStyle = `rgba(59,139,255,${0.25 + 0.6 * inOpen})`;
  ctx.fillRect(cx - bw - 2, portIn[1] - portH / 2, portIn[0] - (cx - bw) + 6, portH);
  ctx.fillStyle = `rgba(154,165,177,${0.25 + 0.6 * exOpen})`;
  ctx.fillRect(cx - bw - 2, portEx[1] - portH / 2, portEx[0] - (cx - bw) + 6, portH);
  anchors.emme = [cx - bw + 6, portIn[1]];
  anchors.egzoz = [cx - bw + 6, portEx[1]];

  // İç yüzey (epitrokoid)
  ctx.beginPath();
  for (let i = 0; i <= 180; i++) {
    const [x, y] = P(housingPoint((i / 180) * Math.PI * 2, 1, e));
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();
  ctx.strokeStyle = '#9aa7b5';
  ctx.lineWidth = 2;
  ctx.stroke();
  anchors.gövde = P(housingPoint(Math.PI * 0.18, 1, e));

  // Odacıklar
  const centers = [];
  faces.forEach((f, j) => {
    if (!f) return;
    const st = strokeIndex(f.alpha);
    const poly = chamberPolygon(phi, j, 1, e, 30).map(P);
    ctx.beginPath();
    poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    const since = wrap(f.alpha - 360, 720);
    let col = STROKES[st].color;
    ctx.globalAlpha = 0.7;
    if (running && st === 2 && since < 120) { col = '#ff7a3c'; ctx.globalAlpha = 0.9 - 0.4 * (since / 120) * (1 - load * 0.3); }
    if (!running && st === 2) ctx.globalAlpha = 0.35;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (f.cyl === selected) { ctx.strokeStyle = '#4fb3ff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    const [mx, my] = polygonCentroid(poly);
    centers.push({ cyl: f.cyl, x: mx, y: my });
  });

  // Bujiler (sağ, ψ = 90° ± 14°)
  for (const d of [76, 104]) {
    const [hx, hy] = P(housingPoint((d * Math.PI) / 180, 1, e));
    ctx.fillStyle = '#d8dee6';
    ctx.fillRect(hx + 2, hy - rPx * 0.025, rPx * 0.2, rPx * 0.05);
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(hx + rPx * 0.2, hy - rPx * 0.04, rPx * 0.1, rPx * 0.08);
  }
  anchors.buji = P(housingPoint((76 * Math.PI) / 180, 1, e)).map((v, i) => (i === 0 ? v + rPx * 0.2 : v));
  // Kıvılcım
  const firing = faces.find(f => f && wrap(f.alpha - 345, 720) < 25);
  if (running && firing && load > 0) {
    const [hx, hy] = P(housingPoint(Math.PI / 2, 1, e));
    const g = ctx.createRadialGradient(hx - rPx * 0.05, hy, 0, hx - rPx * 0.05, hy, rPx * 0.28);
    g.addColorStop(0, 'rgba(255,250,200,0.95)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hx - rPx * 0.05, hy, rPx * 0.28, 0, Math.PI * 2); ctx.fill();
  }

  // Rotor
  const { center, apexes } = rotorState(phi, 1, e);
  ctx.beginPath();
  const A0 = P(apexes[0]);
  ctx.moveTo(A0[0], A0[1]);
  for (let j = 0; j < 3; j++) {
    const a = apexes[j];
    const b = apexes[(j + 1) % 3];
    const c = P(flankControl(a, b, center));
    const B = P(b);
    ctx.quadraticCurveTo(c[0], c[1], B[0], B[1]);
  }
  ctx.closePath();
  const rc = P(center);
  const grd = ctx.createRadialGradient(rc[0], rc[1], rPx * 0.1, rc[0], rc[1], rPx);
  grd.addColorStop(0, '#c4ccd6');
  grd.addColorStop(1, '#8f9bab');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = C.rotorEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Yanma girintileri (her yüzde)
  for (let j = 0; j < 3; j++) {
    const a = apexes[j];
    const b = apexes[(j + 1) % 3];
    const c = flankControl(a, b, center);
    const m = [(a[0] + b[0]) / 4 + c[0] / 2, (a[1] + b[1]) / 4 + c[1] / 2];
    const q = P([center[0] + (m[0] - center[0]) * 0.93, center[1] + (m[1] - center[1]) * 0.93]);
    ctx.fillStyle = 'rgba(40,48,60,0.55)';
    ctx.beginPath(); ctx.ellipse(q[0], q[1], rPx * 0.1, rPx * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Apeks contaları
  apexes.forEach(a => {
    const [x, y] = P(a);
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, rPx * 0.03), 0, Math.PI * 2); ctx.fill();
  });
  anchors.apeks = P(apexes[0]);
  anchors.rotor = P([center[0] + (apexes[1][0] - center[0]) * 0.55, center[1] + (apexes[1][1] - center[1]) * 0.55]);
  // Rotor iç dişlisi (3e) ve sabit dişli (2e): dişli oranı 3:2
  ctx.strokeStyle = '#5d6b7c';
  ctx.lineWidth = Math.max(2, rPx * 0.03);
  ctx.beginPath(); ctx.arc(rc[0], rc[1], rPx * 3 * e, 0, Math.PI * 2); ctx.stroke();
  if (detail) gearTeeth(ctx, rc[0], rc[1], rPx * 3 * e, 30, -phi / 3, '#5d6b7c', -1);
  const o = P([0, 0]);
  ctx.fillStyle = C.gear;
  ctx.beginPath(); ctx.arc(o[0], o[1], rPx * 2 * e, 0, Math.PI * 2); ctx.fill();
  if (detail) gearTeeth(ctx, o[0], o[1], rPx * 2 * e, 20, 0, C.gear, 1);
  anchors.sabit = [o[0] - rPx * 2 * e * 0.7, o[1] + rPx * 2 * e * 0.7];
  // Eksantrik mil: ana mil + eksantrik lob
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(rc[0], rc[1], rPx * 1.55 * e, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.shaft;
  ctx.beginPath(); ctx.arc(o[0], o[1], rPx * 0.85 * e, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff9f43';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(rc[0], rc[1]); ctx.stroke();
  anchors.mil = [o[0], o[1]];
  return { centers, anchors };
}

function gearTeeth(ctx, x, y, r, n, rot, color, dir) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rot * (Math.PI / 180) + (i / n) * Math.PI * 2;
    const ix = x + Math.cos(a) * r;
    const iy = y + Math.sin(a) * r;
    ctx.beginPath();
    ctx.arc(ix + Math.cos(a) * dir * 1.5, iy + Math.sin(a) * dir * 1.5, Math.max(1, r * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Ana kesit: seçili odacığın bulunduğu rotor büyük çizilir
function drawWankelSection(view, engine, { globalDeg, cylNo, cycle, showLabels = true, running = true, load = 1 }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const row = engine.rows.find(r => r.cyl.includes(cylNo)) || engine.rows[0];
  const { phi, faces } = rotorFaces(engine, row, globalDeg);
  const sel = faces.find(f => f && f.cyl === cylNo) || faces[0];
  const labelSpace = showLabels ? Math.min(240, W * 0.36) : 20;
  const rPx = Math.min((H - 120) / 2 / 1.45, (W - labelSpace) / 2 / 1.25);
  const cx = W / 2 + (showLabels ? 10 : 0);
  const cy = 46 + (H - 46) / 2;
  const ld = running ? load : 0;
  const { anchors } = drawUnit(ctx, cx, cy, rPx, { phi, faces, selected: cylNo, running, load: ld, engine });

  if (showLabels) {
    const items = [
      ['emme', 'Emme portu', 'L'], ['egzoz', 'Egzoz portu', 'L'], ['mil', 'Eksantrik mil', 'L'], ['sabit', 'Sabit dişli', 'L'],
      ['gövde', 'Epitrokoid gövde', 'R'], ['buji', 'Bujiler (2)', 'R'], ['rotor', 'Rotor', 'R'], ['apeks', 'Apeks contası', 'R'],
    ];
    ctx.font = `${W < 520 ? 10 : 12}px system-ui, sans-serif`;
    ctx.lineWidth = 1;
    const placed = { L: [], R: [] };
    const sorted = items.filter(it => anchors[it[0]]).sort((a, b) => anchors[a[0]][1] - anchors[b[0]][1]);
    for (const [key, text, side] of sorted) {
      const [ax, ay] = anchors[key];
      let ly = Math.max(52, ay);
      for (const py of placed[side]) if (Math.abs(ly - py) < 17) ly = py + 17;
      placed[side].push(ly);
      const tw = ctx.measureText(text).width;
      const tx = side === 'L' ? 8 : W - 8 - tw;
      const lx = side === 'L' ? 8 + tw + 4 : W - 8 - tw - 4;
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = 'rgba(201,212,223,0.9)';
      ctx.beginPath(); ctx.arc(ax, ay, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ly);
    }
  }

  // Üst bilgi şeridi
  const st = STROKES[strokeIndex(sel.alpha)];
  ctx.fillStyle = 'rgba(13,17,23,0.8)';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = st.color;
  ctx.fillRect(0, 36, W, 2);
  const narrow = W < 560;
  ctx.font = `700 ${narrow ? 13 : 15}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  const head = `${row.label || 'Rotor'} · odacık ${cylNo}`;
  ctx.fillText(head, 10, 19);
  ctx.fillStyle = st.color;
  ctx.fillText(st.name.toLocaleUpperCase('tr'), 18 + ctx.measureText(head).width, 19);
  ctx.font = `${narrow ? 11 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  const Pbar = cycle ? cycle.P[Math.floor(sel.alpha) % 720] / 1e5 : 1;
  ctx.fillText(narrow ? `α ${fmt(sel.alpha, 0)}° · ${fmt(Pbar, 1)} bar` : `Çevrim açısı ${fmt(sel.alpha, 0)}° · Mil ${fmt(phi % 360, 0)}° · P = ${fmt(Pbar, 1)} bar`, W - 10, 19);
  drawCycleDial(ctx, W - 50, H - 50, 38, sel.alpha);
  ctx.save();
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Rotor 1 tur = eksantrik mil 3 tur · her yüz 1 çevrim', 8, H - 6);
  ctx.restore();
}

// Dizilim görünümü: iki rotor yan yana. Dönen: tıklama kutuları [{cyl, x, y, w, h}]
function drawWankelLayout(view, engine, { globalDeg, selected }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const n = engine.rows.length;
  const cellW = W / n;
  const rPx = Math.min((H - 30) / 2 / 1.35, cellW / 2 / 1.3);
  const boxes = [];
  engine.rows.forEach((row, i) => {
    const cx = cellW * (i + 0.5);
    const cy = H / 2 + 8;
    const { phi, faces } = rotorFaces(engine, row, globalDeg);
    const { centers } = drawUnit(ctx, cx, cy, rPx, { phi, faces, selected, running: true, load: 1, engine, detail: false });
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.muted;
    ctx.fillText(`${row.label} — mil ${fmt(phi % 360, 0)}°`, cx, 2);
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    centers.forEach(c => {
      ctx.fillStyle = c.cyl === selected ? '#4fb3ff' : '#fff';
      ctx.fillText(String(c.cyl), c.x, c.y);
      boxes.push({ cyl: c.cyl, x: c.x - rPx * 0.35, y: c.y - rPx * 0.35, w: rPx * 0.7, h: rPx * 0.7 });
    });
  });
  return boxes;
}

};
__defs["src/engine/torqueModel.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "geometryOf", { enumerable: true, get: () => geometryOf });
Object.defineProperty(__exports, "fullLoadTorque", { enumerable: true, get: () => fullLoadTorque });
Object.defineProperty(__exports, "peakTorque", { enumerable: true, get: () => peakTorque });
Object.defineProperty(__exports, "frictionMep", { enumerable: true, get: () => frictionMep });
Object.defineProperty(__exports, "frictionTorque", { enumerable: true, get: () => frictionTorque });
Object.defineProperty(__exports, "mepToTorque", { enumerable: true, get: () => mepToTorque });
Object.defineProperty(__exports, "torqueToMep", { enumerable: true, get: () => torqueToMep });
Object.defineProperty(__exports, "powerKw", { enumerable: true, get: () => powerKw });
Object.defineProperty(__exports, "maxManifoldPressure", { enumerable: true, get: () => maxManifoldPressure });
Object.defineProperty(__exports, "fullLoadMap", { enumerable: true, get: () => fullLoadMap });
Object.defineProperty(__exports, "manifoldPressure", { enumerable: true, get: () => manifoldPressure });
Object.defineProperty(__exports, "exhaustPressure", { enumerable: true, get: () => exhaustPressure });
Object.defineProperty(__exports, "minTorque", { enumerable: true, get: () => minTorque });
Object.defineProperty(__exports, "brakeTorque", { enumerable: true, get: () => brakeTorque });
Object.defineProperty(__exports, "engineOperatingPoint", { enumerable: true, get: () => engineOperatingPoint });
Object.defineProperty(__exports, "fastManifoldPressure", { enumerable: true, get: () => fastManifoldPressure });
Object.defineProperty(__exports, "loadForManifoldPressure", { enumerable: true, get: () => loadForManifoldPressure });
Object.defineProperty(__exports, "MAP_CLOSED_THROTTLE", { enumerable: true, get: () => MAP_CLOSED_THROTTLE });
// Motor tork / güç modeli (DOM'suz).
//  - Tam yük torku: veri noktalarından ara değerleme (temsili üretici eğrisi).
//  - Sürtünme: FMEP = c0 + c1·Sp + c2·Sp²  (Sp: ortalama piston hızı) → T_sürt = FMEP·Vd / (4π)
//  - Kısmi yük: gaz pedalı tork isteği gibi çalışır:
//        T(n, a) = a·T_tam(n) + (1 − a)·T_min(n),  T_min = −(sürtünme + pompalama) (motor freni)
//  - Güç: P = T·ω,  ω = 2π·n/60
//  - Ortalama basınçlar (4 zamanlı): BMEP = 4π·T / Vd,  IMEP = BMEP + FMEP
const { interp1, clamp, rpmToRadS, P_ATM } = __require("src/core/math.js");
const { engineGeometry, meanPistonSpeed } = __require("src/engine/kinematics.js");
const { indicatedEfficiency, trappedAirMass, LHV, AFR_STOICH } = __require("src/engine/cycle.js");

const geoCache = new WeakMap();
function geometryOf(engine) {
  let g = geoCache.get(engine);
  if (!g) { g = engineGeometry(engine); geoCache.set(engine, g); }
  return g;
}

function fullLoadTorque(engine, rpm) {
  return interp1(engine.torqueCurve, rpm);
}

function peakTorque(engine) {
  return Math.max(...engine.torqueCurve.map(p => p[1]));
}

// Sürtünme ortalama efektif basıncı [Pa]
function frictionMep(engine, rpm) {
  const sp = meanPistonSpeed(geometryOf(engine), rpm);
  const bar = 0.55 + 0.045 * sp + 0.0035 * sp * sp + (engine.type === 'diesel' ? 0.3 : 0);
  return bar * 1e5;
}

function frictionTorque(engine, rpm) {
  return (frictionMep(engine, rpm) * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

function mepToTorque(engine, mep) {
  return (mep * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

function torqueToMep(engine, torque) {
  return (4 * Math.PI * torque) / geometryOf(engine).vdTotal;
}

function powerKw(torque, rpm) {
  return (torque * rpmToRadS(rpm)) / 1000;
}

// Emme manifoldu (MAP) ve egzoz basınçları [Pa], kararlı durumda.
//  Benzinli: λ = 1 (stokiyometrik) çalışır. İstenen işten gereken yakıt, yakıttan gereken hava,
//    havadan da manifold basıncı bulunur:  m_hava = 14,7 · W_brüt / (η · H_u),  MAP = m_hava·R·T / V_ivc
//    Kelebek kapalıyken en az ~0,3 bar; üst sınır turbo/kompresör basıncı (atmosferikte ~0,98 bar).
//  Dizel: kelebek yok; basınç turbo ile 1 barın üstüne çıkar, yük yakıt miktarıyla ayarlanır.
const MAP_CLOSED_THROTTLE = 0.3 * P_ATM;

function maxManifoldPressure(engine) {
  return engine.aspiration === 'na' ? 0.98 * P_ATM : P_ATM * (1 + engine.boostBar);
}

function fullLoadMap(engine, rpm) {
  return manifoldPressure(engine, rpm, 1);
}

function manifoldPressure(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  if (engine.type === 'diesel') {
    if (engine.aspiration === 'na') return 0.98 * P_ATM;
    const frac = fullLoadTorque(engine, rpm) / peakTorque(engine);
    const full = Math.max(P_ATM, P_ATM * (1 + engine.boostBar) * frac);
    return P_ATM + (full - P_ATM) * (0.15 + 0.85 * a);
  }
  const g = geometryOf(engine);
  const imepNet = torqueToMep(engine, brakeTorque(engine, rpm, a)) + frictionMep(engine, rpm);
  const airPerPa = trappedAirMass(g, engine, 1); // 1 Pa başına hava kütlesi
  const maxMap = maxManifoldPressure(engine);
  let map = MAP_CLOSED_THROTTLE;
  for (let k = 0; k < 8; k++) {
    const imepGross = imepNet + (exhaustPressure(engine, map) - map);
    const eta = indicatedEfficiency(engine, imepGross);
    const fuelEnergy = eta > 0 ? (imepGross * g.vd) / eta : 0;
    const air = (fuelEnergy / LHV.si) * AFR_STOICH.si;
    map = clamp(air / airPerPa, MAP_CLOSED_THROTTLE, maxMap);
  }
  return map;
}

function exhaustPressure(engine, map) {
  const back = engine.aspiration === 'turbo' ? 0.9 * Math.max(0, map - P_ATM) : 0;
  return 1.05 * P_ATM + back;
}

// Kapalı gazda (yakıt kesik) motorun frenleme torku (negatif).
function minTorque(engine, rpm) {
  let t = -frictionTorque(engine, rpm);
  if (engine.type !== 'diesel') {
    const map = MAP_CLOSED_THROTTLE;
    t -= mepToTorque(engine, exhaustPressure(engine, map) - map); // pompalama kaybı
  }
  return t;
}

function brakeTorque(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  return a * fullLoadTorque(engine, rpm) + (1 - a) * minTorque(engine, rpm);
}

// Kararlı durum özet: verilen devir ve yükte motor.
function engineOperatingPoint(engine, rpm, load) {
  const torque = brakeTorque(engine, rpm, load);
  const fmep = frictionMep(engine, rpm);
  const bmep = torqueToMep(engine, torque);
  const map = manifoldPressure(engine, rpm, load);
  return {
    rpm,
    load,
    torque,
    power: powerKw(torque, rpm),
    bmep,
    fmep,
    imep: bmep + fmep,
    map,
    exh: exhaustPressure(engine, map),
    boostBar: (map - P_ATM) / 1e5,
    frictionTorque: frictionTorque(engine, rpm),
  };
}

// Hızlı arama için (devir × yük) emme basıncı tablosu (motor başına bir kez hesaplanır).
const mapCache = new WeakMap();
function mapGrid(engine) {
  let t = mapCache.get(engine);
  if (!t) {
    const rpms = [];
    for (let n = 400; n <= engine.maxRpm + 500; n += 200) rpms.push(n);
    const loads = Array.from({ length: 21 }, (_, i) => i / 20);
    const grid = rpms.map(n => loads.map(a => manifoldPressure(engine, n, a)));
    t = { rpms, loads, grid };
    mapCache.set(engine, t);
  }
  return t;
}

function mapRow(engine, rpm) {
  const t = mapGrid(engine);
  const x = clamp((rpm - t.rpms[0]) / 200, 0, t.rpms.length - 1.0001);
  const i = Math.floor(x);
  const f = x - i;
  return t.grid[i].map((v, k) => v * (1 - f) + t.grid[i + 1][k] * f);
}

function fastManifoldPressure(engine, rpm, load) {
  const row = mapRow(engine, rpm);
  const x = clamp(load, 0, 1) * 20;
  const k = Math.min(19, Math.floor(x));
  return row[k] + (row[k + 1] - row[k]) * (x - k);
}

// Verilen emme basıncında ulaşılabilecek en yüksek yük (ters arama).
function loadForManifoldPressure(engine, rpm, map) {
  const row = mapRow(engine, rpm);
  if (map >= row[20]) return 1;
  if (map <= row[0]) return 0;
  for (let k = 0; k < 20; k++) {
    if (map <= row[k + 1]) return (k + (map - row[k]) / Math.max(1e-9, row[k + 1] - row[k])) / 20;
  }
  return 1;
}

};
__defs["src/engine/electric.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "baseSpeedRpm", { enumerable: true, get: () => baseSpeedRpm });
Object.defineProperty(__exports, "motorTorqueLimit", { enumerable: true, get: () => motorTorqueLimit });
Object.defineProperty(__exports, "regenTorqueLimit", { enumerable: true, get: () => regenTorqueLimit });
Object.defineProperty(__exports, "commandedTorque", { enumerable: true, get: () => commandedTorque });
Object.defineProperty(__exports, "motorLosses", { enumerable: true, get: () => motorLosses });
Object.defineProperty(__exports, "motorOperatingPoint", { enumerable: true, get: () => motorOperatingPoint });
Object.defineProperty(__exports, "phaseCurrents", { enumerable: true, get: () => phaseCurrents });
Object.defineProperty(__exports, "statorFieldVector", { enumerable: true, get: () => statorFieldVector });
Object.defineProperty(__exports, "K_COPPER", { enumerable: true, get: () => K_COPPER });
Object.defineProperty(__exports, "K_IRON", { enumerable: true, get: () => K_IRON });
Object.defineProperty(__exports, "K_FRICTION", { enumerable: true, get: () => K_FRICTION });
Object.defineProperty(__exports, "TORQUE_CONSTANT", { enumerable: true, get: () => TORQUE_CONSTANT });
// Elektrik motoru (kalıcı mıknatıslı senkron motor, PMSM) modeli (DOM'suz).
//  - Temel devir: ω_b = P_maks / T_maks
//  - Sabit tork bölgesi (ω ≤ ω_b): T_sınır = T_maks  (akım sınırı)
//  - Sabit güç bölgesi (ω > ω_b): T_sınır = P_maks / ω  (gerilim sınırı, alan zayıflatma)
//  - Rejeneratif fren: T_rejen = min(T_rejen_maks, P_rejen_maks / ω), çok düşük devirde azalır
//  - Kayıplar: bakır k_c·T² + demir k_i·ω^1,5 + sürtünme k_f·ω + inverter (%1·|P| + 200 W)
//  - Elektriksel frekans: f_e = p · n / 60 (p: kutup çifti sayısı)
//  - 3 faz akım: i_a = I·cos(θ_e), i_b = I·cos(θ_e − 120°), i_c = I·cos(θ_e − 240°)
const { rpmToRadS, clamp, TAU } = __require("src/core/math.js");

const K_COPPER = 0.052; // W/(Nm)²
const K_IRON = 0.141; // W/(rad/s)^1,5
const K_FRICTION = 1.0; // W/(rad/s)
const TORQUE_CONSTANT = 0.69; // Nm/A (faz akımı tepe değeri başına, temsili)

function baseSpeedRpm(m) {
  return (m.peakPowerKw * 1000) / rpmToRadS(1) / m.peakTorque;
}

function motorTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  if (w < 1e-6) return m.peakTorque;
  return Math.min(m.peakTorque, (m.peakPowerKw * 1000) / w);
}

function regenTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const fade = clamp(Math.abs(rpm) / 300, 0, 1); // çok düşük devirde rejenerasyon söner
  if (w < 1e-6) return 0;
  return Math.min(m.regenTorque, (m.regenPowerKw * 1000) / w) * fade;
}

// pedal: −1 (tam rejeneratif fren) … +1 (tam gaz)
function commandedTorque(m, rpm, pedal) {
  const u = clamp(pedal, -1, 1);
  return u >= 0 ? u * motorTorqueLimit(m, rpm) : u * regenTorqueLimit(m, rpm);
}

function motorLosses(m, torque, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const copper = K_COPPER * torque * torque;
  const iron = K_IRON * w ** 1.5;
  const friction = K_FRICTION * w;
  const pMech = torque * w;
  const inverter = Math.abs(torque) > 0.5 || w > 1 ? 0.01 * Math.abs(pMech) + 200 : 0;
  return { copper, iron, friction, inverter, total: copper + iron + friction + inverter };
}

// Çalışma noktası: mekanik güç, batarya gücü, verim, akımlar.
function motorOperatingPoint(m, rpm, pedal) {
  const torque = commandedTorque(m, rpm, pedal);
  const w = rpmToRadS(rpm);
  const pMech = torque * w; // + motor, − jeneratör
  const loss = motorLosses(m, torque, rpm);
  const pBattery = pMech + loss.total; // bataryadan çekilen (+) / bataryaya giden (−)
  let efficiency = 0;
  if (pMech > 1) efficiency = pMech / pBattery;
  else if (pMech < -1) efficiency = pBattery < 0 ? -pBattery / -pMech : 0;
  const base = baseSpeedRpm(m);
  return {
    rpm,
    torque,
    pMech,
    pBattery,
    loss,
    efficiency,
    batteryCurrent: pBattery / m.batteryV,
    phaseCurrent: Math.abs(torque) / TORQUE_CONSTANT,
    elecFreq: (m.polePairs * Math.abs(rpm)) / 60,
    region: Math.abs(rpm) <= base ? 'sabittork' : 'sabitguc',
    regen: pMech < -1,
  };
}

// Faz akımları. thetaMech: rotor mekanik açısı [rad]. Motor modunda akım vektörü rotor akısının
// 90° (elektriksel) önündedir; rejeneratif modda 90° gerisindedir.
function phaseCurrents(m, thetaMech, current, regen = false) {
  const thetaE = m.polePairs * thetaMech + (regen ? -Math.PI / 2 : Math.PI / 2);
  return {
    thetaE,
    a: current * Math.cos(thetaE),
    b: current * Math.cos(thetaE - TAU / 3),
    c: current * Math.cos(thetaE - (2 * TAU) / 3),
  };
}

// Üç bobinin manyetik alan vektörlerinin toplamı (elektriksel açı düzleminde).
// Bobin eksenleri 0°, 120°, 240°. Sonuç: büyüklük 1,5·I, açı θ_e → dönen alan.
function statorFieldVector(ia, ib, ic) {
  const x = ia + ib * Math.cos(TAU / 3) + ic * Math.cos((2 * TAU) / 3);
  const y = ib * Math.sin(TAU / 3) + ic * Math.sin((2 * TAU) / 3);
  return { x, y, mag: Math.hypot(x, y), angle: Math.atan2(y, x) };
}

};
__defs["src/engine/hybrid.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "assistTorque", { enumerable: true, get: () => assistTorque });
Object.defineProperty(__exports, "regenTorque", { enumerable: true, get: () => regenTorque });
Object.defineProperty(__exports, "electricPower", { enumerable: true, get: () => electricPower });
Object.defineProperty(__exports, "updateSoc", { enumerable: true, get: () => updateSoc });
Object.defineProperty(__exports, "HYBRID_EFF", { enumerable: true, get: () => HYBRID_EFF });
Object.defineProperty(__exports, "SOC_MIN", { enumerable: true, get: () => SOC_MIN });
Object.defineProperty(__exports, "SOC_MAX", { enumerable: true, get: () => SOC_MAX });
// Paralel hibrit: krank miline bağlı elektrik motoru (DOM'suz).
//  - Gaz pedalıyla destek torku: T_EM = gaz · T_sınır(n) · f(SOC)   (SOC düşükse destek azalır)
//  - Yavaşlarken/frende rejeneratif tork: T_rejen = −oran · T_rejen_sınır(n)
//  - Batarya: dE/dt = −P_elektrik;  motor modunda P_elek = T·ω/η, jeneratör modunda P_elek = T·ω·η
const { clamp, rpmToRadS } = __require("src/core/math.js");
const { motorTorqueLimit, regenTorqueLimit } = __require("src/engine/electric.js");

const HYBRID_EFF = 0.9; // motor + inverter + batarya toplam verimi (temsili, tek yön)
const SOC_MIN = 0.2; // bu doluluk altında destek kademeli kesilir
const SOC_MAX = 0.9; // bu doluluk üstünde rejenerasyon kesilir

function assistTorque(h, rpm, throttle, soc = 0.6) {
  if (rpm > h.maxRpm) return 0;
  const f = clamp((soc - SOC_MIN * 0.5) / (SOC_MIN * 0.5), 0, 1);
  return clamp(throttle, 0, 1) * motorTorqueLimit(h, rpm) * f;
}

// demand: 0…1 (motor freni/fren pedalı isteği) → negatif tork
function regenTorque(h, rpm, demand, soc = 0.6) {
  const f = clamp((SOC_MAX + 0.05 - soc) / 0.05, 0, 1);
  return -clamp(demand, 0, 1) * regenTorqueLimit(h, rpm) * f;
}

// Elektriksel güç [W] (pozitif: bataryadan çekilen)
function electricPower(torque, rpm) {
  const pm = torque * rpmToRadS(rpm);
  return pm >= 0 ? pm / HYBRID_EFF : pm * HYBRID_EFF;
}

// Yeni doluluk oranı
function updateSoc(h, soc, torque, rpm, dt) {
  const eJ = h.batteryKwh * 3.6e6;
  return clamp(soc - (electricPower(torque, rpm) * dt) / eJ, 0, 1);
}

};
__defs["src/ui/pages/enginePage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createEnginePage", { enumerable: true, get: () => createEnginePage });
// MOTOR sayfası (içten yanmalı motorlar): kesit, silindir dizilimi, ateşleme sırası,
// göstergeler ve grafikler (P-V, P-α, tork/güç, anlık tork). Motor bir dinamometrede
// çalışıyormuş gibi düşünülür: devri kullanıcı seçer, gaz pedalı yükü (torku) belirler.
const { feedSound } = __require("src/ui/soundControl.js");
const { h, setText } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { degToRad, wrap, rpmToRadS, P_ATM, clamp } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { pageHeader, card, slider, segmented, statRow, timeControls, infoBox, legend, shouldIgnoreKey } = __require("src/ui/components.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawEngineSection } = __require("src/render/engineSection.js");
const { drawEngineLayout } = __require("src/render/engineLayout.js");
const { drawBoost } = __require("src/render/boost.js");
const { drawWankelSection, drawWankelLayout } = __require("src/render/wankelSection.js");
const { geometryOf, engineOperatingPoint, fullLoadTorque, brakeTorque, powerKw, maxManifoldPressure } = __require("src/engine/torqueModel.js");
const { computeCycle, pressureAt, R_AIR } = __require("src/engine/cycle.js");
const { gasTorque, inertiaTorque, meanPistonSpeed, cylinderVolume } = __require("src/engine/kinematics.js");
const { cylinderOffsets, cycleAngle, strokeIndex, firingStatus, firingInterval, STROKES } = __require("src/engine/firing.js");
const { intakeLift, exhaustLift } = __require("src/engine/valves.js");
const { assistTorque } = __require("src/engine/hybrid.js");

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.1, label: '×1/10' },
  { value: 0.02, label: '×1/50' },
  { value: 0.005, label: '×1/200' },
];

const LAYOUT_NAME = { inline: 'Sıra ([[sira]])', V: 'V ([[vmotor]])', W: 'W ([[wmotor]])', boxer: '[[boxer|Boxer]] (karşılıklı)', wankel: '[[wankel|Wankel]] (döner, pistonsuz)' };
const ASP_NAME = {
  turbo: 'Turbo ([[turbo]])', supercharger: 'Mekanik kompresör ([[kompresor]])', na: 'Yok — [[atmosferik]]',
};

function createEnginePage(engine) {
  const geo = geometryOf(engine);
  const offsets = cylinderOffsets(engine);
  const isW = engine.type === 'wankel';
  const csr = engine.cycleShaftRatio || 1; // Wankel: mil açısı = 1,5 × çevrim açısı
  const unitName = isW ? 'odacık' : 'silindir';
  const S = {
    rpm: Math.max(engine.idleRpm, 1500),
    load: 0.6,
    deg: 0, // genel krank açısı (0–720)
    speed: 0.02,
    paused: false,
    cyl: engine.firingOrder[0],
    labels: true,
    inertia: false,
    logPV: false,
    turboAngle: 0,
    eng: 'off', // kontak: 'off' | 'crank' | 'run'
    rpmNow: 0, // anlık (animasyon) devri
    crankT: 0,
  };
  let cycle = null;
  let op = null;
  let torqueSum = null; // anlık toplam tork (720 eleman)
  let torqueSingle = null;
  let dirty = true;
  let views = [];
  let charts = {};
  let ui = {};
  let keyHandler = null;
  let layoutBoxes = [];

  function recompute() {
    op = engineOperatingPoint(engine, S.rpm, S.load);
    cycle = computeCycle(geo, engine, { mapPa: op.map, exhPa: op.exh, targetImep: op.imep, step: 1 });
    const omega = rpmToRadS(S.rpm);
    const single = new Float64Array(720);
    for (let a = 0; a < 720; a++) {
      const th = degToRad(a);
      // Wankel: çevrim açısındaki tork × dα/dφ (= 1/1,5) → eksantrik mil torku
      single[a] = (gasTorque(geo, th, cycle.P[a]) + (S.inertia ? inertiaTorque(geo, th, omega) : 0)) / csr;
    }
    const sum = new Float64Array(720);
    for (let g = 0; g < 720; g++) {
      let t = 0;
      for (const c of engine.firingOrder) t += single[Math.round(wrap(g - offsets[c], 720)) % 720];
      sum[g] = t;
    }
    torqueSingle = single;
    torqueSum = sum;
    dirty = false;
  }

  function selAlpha() {
    return cycleAngle(S.deg, offsets[S.cyl]);
  }

  function stepTo(delta) {
    S.deg = wrap(S.deg + delta, 720);
    ui.time.setPaused(true);
    S.paused = true;
  }

  function nextStroke() {
    const a = selAlpha();
    const rest = 180 - (a % 180);
    stepTo(rest < 0.5 ? 180 : rest);
  }

  function mount(root) {
    root.appendChild(pageHeader({ crumbs: 'Motor', title: engine.fullName, desc: engine.description }));

    // ---------- Kontroller ----------
    const loadSl = slider({
      label: 'Gaz pedalı (yük)', min: 0, max: 100, step: 1, value: S.load * 100, format: v => `%${fmt(v, 0)}`,
      onInput: v => { S.load = v / 100; dirty = true; },
    });
    const rpmSl = slider({
      label: '[[devir|Devir]] (dinamometre)', min: engine.idleRpm, max: engine.maxRpm, step: 50, value: S.rpm, format: v => `${fmt(v, 0)} d/dk`,
      onInput: v => { S.rpm = v; dirty = true; },
    });
    ui.time = timeControls({
      speeds: SPEEDS, speed: S.speed, onSpeed: v => { S.speed = v; }, onPause: p => { S.paused = p; },
      steps: [
        { label: '◀ 5°', onClick: () => stepTo(-5) },
        { label: '5° ▶', onClick: () => stepTo(5) },
        { label: 'Sonraki zaman ⏭', onClick: nextStroke },
      ],
    });
    ui.ignBtn = h('button', { type: 'button', class: 'btn primary', title: 'Kontak (K)' }, '▶ Motoru çalıştır');
    ui.ignBtn.addEventListener('click', toggleEngine);
    const cylOpts = [...engine.firingOrder].sort((a, b) => a - b).map(c => ({ value: c, label: String(c) }));
    ui.cylSel = segmented({ options: cylOpts, value: S.cyl, onChange: v => { S.cyl = v; }, label: isW ? 'Kesitte gösterilen odacık (rotor yüzü)' : 'Kesitte gösterilen silindir' });
    const toggles = h('div', { class: 'ctrl', style: { flex: '1 1 260px' } },
      h('span', { class: 'lbl' }, 'Görünüm'),
      h('div', { class: 'btn-row' },
        checkbox('Etiketler', S.labels, v => { S.labels = v; }),
        checkbox('Atalet kuvvetleri', S.inertia, v => { S.inertia = v; dirty = true; }, 'Anlık tork grafiğine piston/biyel kütlesinin atalet torkunu ekler'),
        checkbox('P-V log-log', S.logPV, v => { S.logPV = v; charts.pv.cacheKey = null; }, 'Logaritmik eksende politropik eğriler düz çizgi olur')));
    root.appendChild(card({ cls: 'controls-card' },
      h('div', { class: 'controls' }, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Kontak'), ui.ignBtn), loadSl.el, rpmSl.el, ui.time.el),
      h('div', { class: 'controls', style: { marginTop: '10px' } }, ui.cylSel.el, toggles),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'İpucu: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>Boşluk</kbd> duraklat/devam, <kbd>←</kbd>/<kbd>→</kbd> 5° adım. Motor bir [[dinamometre]] üzerindeymiş gibi: devri sen seçersin, gaz pedalı torku belirler.') })));

    // ---------- Kesit + sağ sütun ----------
    const secCard = card({ title: 'Kesit görünümü', hint: isW ? 'Rotor, [[epitrokoid]] gövde içinde döner' : 'Gerçek ölçülerle (çap, strok, biyel)' });
    const sectionView = createCanvas(secCard, { aspect: 0.72, minHeight: 440, maxHeight: 900 });
    secCard.appendChild(legend(STROKES.map(s => [s.color, s.name])));

    const gaugeCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gaugeCard, { height: 190 });
    ui.stats = statRow([
      { key: 'tq', label: '[[tork|Tork]]', unit: 'Nm' },
      { key: 'pw', label: '[[guc|Güç]]', unit: 'kW' },
      { key: 'ps', label: 'Güç', unit: 'PS' },
      { key: 'imep', label: '[[imep|IMEP]]', unit: 'bar' },
      { key: 'bmep', label: '[[bmep|BMEP]]', unit: 'bar' },
      { key: 'fmep', label: '[[surtunme|Sürtünme]]', unit: 'bar' },
      { key: 'pmax', label: 'Tepe basınç', unit: 'bar' },
      { key: 'tgas', label: 'Gaz sıcaklığı', unit: '°C' },
      { key: 'eta', label: 'İndike verim', unit: '%' },
      { key: 'lam', label: 'λ (hava/yakıt)', unit: '' },
      { key: 'fuel', label: 'Yakıt / çevrim', unit: 'mg' },
      { key: 'sp', label: 'Ort. piston hızı', unit: 'm/s' },
    ]);
    gaugeCard.appendChild(ui.stats.el);

    const boostCard = card({ title: 'Aşırı doldurma', hint: engine.aspiration === 'na' ? '' : '[[sarjbasinci|Şarj basıncı]]' });
    const boostView = createCanvas(boostCard, { height: 120 });

    const fireCard = card({ title: '[[atesleme|Ateşleme sırası]]' });
    ui.chips = h('div', { class: 'chips' });
    ui.chipEls = {};
    engine.firingOrder.forEach((c, i) => {
      const el = h('span', { class: 'chip' }, String(c));
      ui.chipEls[c] = el;
      ui.chips.appendChild(el);
      if (i < engine.firingOrder.length - 1) ui.chips.appendChild(h('span', { class: 'arrow' }, '→'));
    });
    ui.fireText = h('p', { style: { margin: '6px 0 0', fontSize: '13px' } });
    fireCard.appendChild(ui.chips);
    fireCard.appendChild(ui.fireText);
    const layoutView = createCanvas(fireCard, { height: isW ? 220 : Math.min(330, 70 + engine.rows.length * 85), minWidth: 340 });
    layoutView.canvas.style.cursor = 'pointer';
    layoutView.canvas.title = `Kesitte göstermek için bir ${unitName}a tıkla`;
    layoutView.canvas.addEventListener('click', e => {
      const r = layoutView.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const hit = layoutBoxes.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) { S.cyl = hit.cyl; ui.cylSel.set(hit.cyl); }
    });
    fireCard.appendChild(h('p', { style: { margin: '6px 0 0', fontSize: '12px', color: 'var(--muted)' } },
      isW ? 'Her rotorun 3 yüzü 3 ayrı odacıktır; renkler o anki zamanı gösterir. Bir odacığa tıklayarak kesitte göster.'
        : 'Renkler her silindirin o anki zamanını gösterir. Bir silindire tıklayarak kesitte göster.'));

    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } },
      secCard,
      h('div', { class: 'grid' }, gaugeCard, fireCard, boostCard)));

    // ---------- Ne oluyor? ----------
    ui.whatBox = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?', cls: 'what-card' }, ui.whatBox));

    // ---------- Grafikler ----------
    const pvCard = card({ title: '[[pv|P-V diyagramı]]', hint: 'Döngünün alanı = bir çevrimdeki iş' });
    const pvView = createCanvas(pvCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    pvCard.appendChild(legend([...STROKES.map(s => [s.color, s.name])]));
    const paCard = card({ title: isW ? 'Odacık basıncı – çevrim açısı' : 'Silindir basıncı – krank açısı', hint: isW ? 'Taralı: port açıklığı' : 'Taralı: supap kalkması' });
    const paView = createCanvas(paCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    paCard.appendChild(legend([['#ff8a5c', 'Basınç'], ['#3b8bff', isW ? 'Emme portu açıklığı' : 'Emme supabı'], ['#9aa5b1', isW ? 'Egzoz portu açıklığı' : 'Egzoz supabı'], ['#fff6a8', engine.type === 'diesel' ? 'Püskürtme' : 'Kıvılcım']]));
    const tqCard = card({ title: '[[tork|Tork]] ve [[guc|güç]] eğrisi', hint: 'Düz: tam gaz · kesikli: şu anki gaz' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    tqCard.appendChild(legend([['#4fb3ff', 'Tork (sol eksen)'], ['#ff9f43', 'Güç (sağ eksen)'], ['#ffffff', 'Çalışma noktası']]));
    const itCard = card({ title: isW ? '[[anliktork|Anlık eksantrik mil torku]]' : '[[anliktork|Anlık krank torku]]', hint: isW ? 'Tüm odacıkların toplamı' : 'Tüm silindirlerin toplamı' });
    const itView = createCanvas(itCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    itCard.appendChild(legend([['#7ee0c3', 'Toplam'], ['rgba(255,138,92,0.7)', `Tek silindir (${S.cyl})`], ['#e6edf3', 'Ortalama']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, pvCard, paCard, tqCard, itCard));

    // ---------- Hibrit ----------
    let hyView = null;
    if (engine.hybrid) {
      const hy = engine.hybrid;
      const hyCard = card({ title: '[[hibrit|Hibrit]]: benzinli motor + elektrik motoru', hint: 'İki tork aynı milde toplanır' });
      hyView = createCanvas(hyCard, { aspect: 2.4, minHeight: 220, maxHeight: 360 });
      hyCard.appendChild(legend([['#4fb3ff', 'Benzinli motor (tam gaz)'], ['#7ee0c3', 'Elektrik motoru (en çok)'], ['#ffd36b', 'Toplam'], ['#ffffff', 'Şu anki gazda toplam']]));
      hyCard.appendChild(h('p', { class: 'info', style: { marginTop: '8px' }, html: rich(
        `Elektrik motoru (${hy.peakPowerKw} kW, ${hy.peakTorque} Nm) sıfır devirden itibaren tam tork verir; benzinli motorun zayıf olduğu düşük devirde ` +
        `toplam torku neredeyse ikiye katlar. Frenlerken ve yavaşlarken elektrik motoru jeneratör olur ve en çok ${hy.regenPowerKw} kW ile ` +
        `${fmt(hy.batteryKwh, 1)} kWh'lik bataryayı şarj eder ([[rejen|rejeneratif fren]]). BİRLİKTE sayfasında bataryanın dolup boşalmasını görebilirsin.`) }));
      root.appendChild(h('div', { class: 'grid', style: { marginTop: '14px' } }, hyCard));
      charts.hy = new Chart(hyView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]' });
    }

    // ---------- Bilgi ----------
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
      card({ title: 'Teknik özellikler' }, specTable(engine, geo)),
      card({ title: 'Bu sayfada neler var?' }, infoBox(
        '<b>Kesit:</b> Pistonun konumu krank-biyel formülüyle hesaplanır: x = r(1−cosθ) + l − √(l² − r²sin²θ). ' +
        '[[eksantrik|Eksantrik mili]] krankın yarı hızında döner ve [[supap|supapları]] iter.<br>' +
        '<b>P-V diyagramı:</b> Sıkıştırma ve genleşme [[politropik]] (P·Vⁿ = sabit), yanma [[wiebe]] eğrisiyle hesaplanır. ' +
        'Büyük döngünün alanı iş, altta kalan küçük döngü [[pompalama]] kaybıdır (gazı azaltınca büyür).<br>' +
        '<b>Tork-güç:</b> P = T·ω. Tork eğrisi temsili üretici verisidir; çevrim modeli bu torku verecek şekilde ayarlanır.<br>' +
        '<b>Anlık tork:</b> Her silindirin gaz kuvveti × dx/dθ toplamı. Silindir sayısı arttıkça dalgalanma azalır.' +
        (isW ? '<br><b>Wankel modeli:</b> Her rotor yüzü ayrı bir odacıktır (2 rotor × 3 = 6 odacık). Bir odacığın 4 zamanı eksantrik milin 3 turunda (1080°) tamamlanır; ' +
          'bu yüzden grafikler "çevrim açısı" (0–720°) ile çizilir ve mil torku = odacık torku × 2/3 olur.' : '')))));

    // Grafik nesneleri
    charts.pv = new Chart(pvView, { xLabel: 'Hacim V [cm³]', yLabel: 'Basınç P [bar]', yTickFormat: v => fmt(v, v < 1 ? 1 : 0) });
    charts.pa = new Chart(paView, {
      xLabel: 'Çevrim açısı α [°]  (0 = emme ÜÖN, 360 = ateşleme ÜÖN)', yLabel: 'Basınç [bar]', xMin: 0, xMax: 720,
      xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720], y2Min: 0, y2Max: 40, y2Label: 'Supap kalkması [mm]',
      y2TickFormat: v => (v <= 12 ? fmt(v, 0) : ''),
    });
    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', y2Label: 'Güç [kW]', y2Min: 0, y2Max: 1 });
    charts.it = new Chart(itView, { xLabel: isW ? 'Çevrim açısı α [°]  (mil açısı = 1,5·α)' : 'Krank açısı [°]', yLabel: 'Tork [Nm]', xMin: 0, xMax: 720, xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720] });

    views = [sectionView, gaugeView, boostView, layoutView, pvView, paView, tqView, itView];
    if (hyView) views.push(hyView);
    ui.views = { sectionView, gaugeView, boostView, layoutView };

    keyHandler = e => {
      if (shouldIgnoreKey(e)) return;
      if (e.code === 'Space') { e.preventDefault(); S.paused = !S.paused; ui.time.setPaused(S.paused); }
      if (e.key.toLowerCase() === 'k') toggleEngine();
      if (e.code === 'ArrowRight') { e.preventDefault(); stepTo(5); }
      if (e.code === 'ArrowLeft') { e.preventDefault(); stepTo(-5); }
    };
    window.addEventListener('keydown', keyHandler);
  }

  function toggleEngine() {
    if (S.eng === 'off') { S.eng = 'crank'; S.crankT = 0; } else { S.eng = 'off'; }
  }

  function update(dt) {
    if (dirty) recompute();
    // Kontak: marşta ~200 d/dk, sonra dinamometre devrine çıkış; kapalıyken yavaşça durur
    if (S.eng === 'crank') {
      S.crankT += dt;
      S.rpmNow += (200 - S.rpmNow) * Math.min(1, dt / 0.12);
      if (S.crankT > (engine.type === 'diesel' ? 1.4 : 0.8)) S.eng = 'run';
    } else if (S.eng === 'run') S.rpmNow += (S.rpm - S.rpmNow) * Math.min(1, dt / 0.4);
    else S.rpmNow = Math.max(0, S.rpmNow - dt * Math.max(300, S.rpmNow * 1.5));
    feedSound(engine, { rpm: S.rpmNow, load: S.eng === 'run' ? S.load : 0, throttle: S.load, state: S.eng, boost: engine.boostBar && op ? op.boostBar / engine.boostBar : 0 });
    if (ui.ignBtn) {
      const t = S.eng === 'run' ? '■ Motoru durdur' : S.eng === 'crank' ? '… Marş çeviriyor' : '▶ Motoru çalıştır';
      if (ui.ignBtn.textContent !== t) { ui.ignBtn.textContent = t; ui.ignBtn.classList.toggle('danger', S.eng === 'run'); ui.ignBtn.classList.toggle('primary', S.eng !== 'run'); }
    }
    if (!S.paused) {
      S.deg = wrap(S.deg + ((S.rpmNow / 60) * 360 * dt * S.speed) / csr, 720);
      const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
      const spin = S.eng !== 'run' ? S.rpmNow * 2.5 : engine.aspiration === 'supercharger' ? S.rpmNow * 2.5 : 30000 + 170000 * Math.sqrt(boostFrac);
      S.turboAngle += (spin / 60) * Math.PI * 2 * dt * S.speed * (engine.aspiration === 'supercharger' || S.eng !== 'run' ? 1 : 0.05);
    }
  }

  function draw() {
    if (!cycle) return;
    const alpha = selAlpha();
    if (isW) {
      drawWankelSection(ui.views.sectionView, engine, { globalDeg: S.deg, cylNo: S.cyl, cycle, load: S.load, showLabels: S.labels, running: S.eng === 'run' });
      layoutBoxes = drawWankelLayout(ui.views.layoutView, engine, { globalDeg: S.deg, selected: S.cyl });
    } else {
      drawEngineSection(ui.views.sectionView, engine, geo, { alpha, cycle, load: S.load, showLabels: S.labels, cylNo: S.cyl, running: S.eng === 'run' });
      layoutBoxes = drawEngineLayout(ui.views.layoutView, engine, geo, { globalDeg: S.deg, selected: S.cyl });
    }
    drawGauges(alpha);
    drawBoostPanel();
    updateTexts(alpha);
    drawPV(alpha);
    drawPA(alpha);
    drawTorque();
    drawInstant();
    if (charts.hy) drawHybrid();
  }

  function drawHybrid() {
    const ch = charts.hy;
    const hy = engine.hybrid;
    const rpms = [];
    for (let n = 0; n <= engine.maxRpm; n += 50) rpms.push(n);
    const ice = rpms.map(n => (n < engine.idleRpm ? NaN : fullLoadTorque(engine, n)));
    const em = rpms.map(n => assistTorque(hy, n, 1));
    const tot = rpms.map((n, i) => (Number.isNaN(ice[i]) ? em[i] : ice[i] + em[i]));
    const now = rpms.map(n => (n < engine.idleRpm ? assistTorque(hy, n, S.load) : brakeTorque(engine, n, S.load) + assistTorque(hy, n, S.load)));
    ch.set({ xMin: 0, xMax: engine.maxRpm, yMin: Math.min(0, ...now) * 1.1, yMax: Math.max(...tot) * 1.15 });
    ch.render(`${S.load}`, ctx => {
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, rpms, em, { color: '#7ee0c3', width: 2, fill: 'rgba(126,224,195,0.12)' });
      ch.line(ctx, rpms.filter((n, i) => !Number.isNaN(ice[i])), ice.filter(v => !Number.isNaN(v)), { color: '#4fb3ff', width: 2 });
      ch.line(ctx, rpms, tot, { color: '#ffd36b', width: 2.4 });
      ch.line(ctx, rpms, now, { color: '#ffffff', width: 1.4, dash: [6, 4] });
    }, ctx => {
      const t = brakeTorque(engine, S.rpm, S.load) + assistTorque(hy, S.rpm, S.load);
      ch.marker(ctx, S.rpm, t, { color: '#ffd36b', label: `${fmt(t, 0)} Nm (EM ${fmt(assistTorque(hy, S.rpm, S.load), 0)})` });
    });
  }

  function drawGauges() {
    const v = ui.views.gaugeView;
    const ctx = v.begin('#151b23');
    const r = Math.min(v.height / 2 - 6, v.width / 4 - 8);
    const maxK = Math.ceil(engine.maxRpm / 1000);
    drawGauge(ctx, v.width * 0.27, v.height / 2 + 4, r, {
      min: 0, max: maxK * 1000, value: S.rpmNow, redFrom: engine.redline, majorStep: 1000, minorStep: 250,
      scaleDiv: 1000, label: '× 1000', unit: S.eng === 'off' ? 'MOTOR KAPALI' : S.eng === 'crank' ? 'marş' : 'd/dk', valueText: fmt(S.rpmNow, 0),
    });
    const maxMap = Math.max(2, Math.ceil(maxManifoldPressure(engine) / 1e5 + 0.4));
    drawGauge(ctx, v.width * 0.73, v.height / 2 + 4, r, {
      min: 0, max: maxMap, value: op.map / 1e5, majorStep: 0.5, minorStep: 0.1, label: 'Emme basıncı',
      unit: 'bar (mutlak)', valueText: fmt(op.map / 1e5, 2), tickFormat: t => fmt(t, Number.isInteger(t) ? 0 : 1), color: '#7ee0c3',
    });
  }

  function drawBoostPanel() {
    const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
    drawBoost(ui.views.boostView, {
      angle: S.turboAngle,
      boostBar: op.boostBar,
      maxBoost: engine.boostBar,
      aspiration: engine.aspiration,
      count: engine.turboCount,
      turboRpm: engine.aspiration === 'turbo' ? 30000 + 170000 * Math.sqrt(boostFrac) : engine.aspiration === 'supercharger' ? S.rpm * 2.5 : undefined,
    });
  }

  function updateTexts(alpha) {
    const P = pressureAt(cycle, alpha);
    const V = cylinderVolume(geo, degToRad(alpha));
    const inClosed = alpha >= engine.valves.ivc && alpha <= engine.valves.evo;
    const T = inClosed ? (P * V) / (cycle.airMass * R_AIR) : null;
    ui.stats.set('tq', fmt(op.torque, 0));
    ui.stats.set('pw', fmt(op.power, 1));
    ui.stats.set('ps', fmt(op.power * 1.35962, 0));
    ui.stats.set('imep', fmt(cycle.imep / 1e5, 1));
    ui.stats.set('bmep', fmt(op.bmep / 1e5, 1));
    ui.stats.set('fmep', fmt(op.fmep / 1e5, 2));
    ui.stats.set('pmax', fmt(cycle.pMax / 1e5, 0));
    ui.stats.set('tgas', T ? fmt(T - 273, 0) : '—');
    ui.stats.set('eta', fmt(cycle.efficiency * 100, 1));
    ui.stats.set('lam', Number.isFinite(cycle.lambda) && cycle.lambda < 20 ? fmt(cycle.lambda, 2) : '∞ (yakıt kesik)');
    ui.stats.set('fuel', fmt(cycle.fuelMass * 1e6, 1));
    ui.stats.set('sp', isW ? '—' : fmt(meanPistonSpeed(geo, S.rpm), 1));

    const fs = firingStatus(engine, S.deg);
    for (const [c, el] of Object.entries(ui.chipEls)) {
      el.classList.toggle('fire', Number(c) === fs.firing);
      el.classList.toggle('next', Number(c) === fs.next);
    }
    setText(ui.fireText, `Şu an iş yapan (en son ateşlenen) ${unitName}: ${fs.firing} · sıradaki: ${fs.next}. ` +
      (isW ? `Ateşleme aralığı: 720° / ${engine.cylinders} = ${fmt(firingInterval(engine), 0)}° çevrim açısı = ${fmt(firingInterval(engine) * csr, 0)}° eksantrik mil açısı (mil her turda 2 ateşleme).`
        : `Ateşleme aralığı: 720° / ${engine.cylinders} = ${fmt(firingInterval(engine), 0)}° krank açısı.`));

    const st = strokeIndex(alpha);
    const key = `${st}|${S.cyl}|${Math.round(op.map / 2e3)}|${Math.round(cycle.pMax / 1e5)}|${S.eng}`;
    if (ui.whatKey !== key) {
      ui.whatKey = key;
      const pre = S.eng === 'off' ? '<b>Motor kapalı:</b> "Motoru çalıştır" düğmesine (veya <kbd>K</kbd>) bas. Aşağıdaki grafikler motor çalışınca seçilen devir ve gazda olacak durumu gösterir.<br>'
        : S.eng === 'crank' ? `<b>Marş:</b> Elektrikli marş motoru ${isW ? 'eksantrik mili' : 'volanı'} yaklaşık 200 d/dk ile çeviriyor; ${engine.type === 'diesel' ? 'dizelde sıkıştırma sıcaklığı yakıtı tutuşturacak kadar artınca' : 'buji ateşlemeye başlayınca'} motor kendi kendine çalışır.<br>` : '';
      ui.whatBox.innerHTML = rich(pre + (isW ? wankelStrokeText(engine, st, S.cyl, op, cycle) : strokeText(engine, st, S.cyl, op, cycle)));
      ui.whatBox.style.borderLeftColor = STROKES[st].color;
    }
  }

  function drawPV(alpha) {
    const ch = charts.pv;
    const vMin = geo.vc * 1e6;
    const vMax = (geo.vc + geo.vd) * 1e6;
    const pMaxBar = Math.max(10, cycle.pMax / 1e5);
    if (S.logPV) ch.set({ logX: true, logY: true, xMin: vMin * 0.85, xMax: vMax * 1.15, yMin: 0.2, yMax: pMaxBar * 1.6, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, v < 1 ? 1 : 0) });
    else ch.set({ logX: false, logY: false, xMin: 0, xMax: vMax * 1.05, yMin: 0, yMax: pMaxBar * 1.1, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, 0) });
    const key = `${S.rpm}|${S.load}|${S.logPV}`;
    ch.render(key, ctx => {
      for (let k = 0; k < 4; k++) {
        const xs = [];
        const ys = [];
        for (let a = k * 180; a <= (k + 1) * 180; a++) { xs.push(cycle.V[a] * 1e6); ys.push(Math.max(0.21, cycle.P[a] / 1e5)); }
        ch.line(ctx, xs, ys, { color: STROKES[k].color, width: 2.2 });
      }
      ch.hline(ctx, P_ATM / 1e5, { color: 'rgba(126,224,195,0.6)', label: 'Atmosfer (1 bar)' });
      ch.text(ctx, `IMEP ${fmt(cycle.imep / 1e5, 1)} bar · İş ${fmt(cycle.w, 0)} J/çevrim`, ch.plot.x + ch.plot.w - 4, ch.plot.y + 18, { align: 'right', color: '#c9d4df' });
    }, ctx => {
      const V = cylinderVolume(geo, degToRad(alpha)) * 1e6;
      const P = Math.max(0.21, pressureAt(cycle, alpha) / 1e5);
      ch.marker(ctx, V, P, { color: STROKES[strokeIndex(alpha)].color, label: `${fmt(P, 1)} bar` });
    });
  }

  function drawPA(alpha) {
    const ch = charts.pa;
    const pMaxBar = Math.max(10, cycle.pMax / 1e5);
    ch.set({ yMin: 0, yMax: pMaxBar * 1.1 });
    ch.render(`${S.rpm}|${S.load}`, ctx => {
      STROKES.forEach((s, k) => ch.band(ctx, k * 180, (k + 1) * 180, `${s.color}14`));
      const xs = [];
      const yi = [];
      const ye = [];
      for (let a = 0; a <= 720; a += 2) { xs.push(a); yi.push(intakeLift(engine.valves, a)); ye.push(exhaustLift(engine.valves, a)); }
      ch.line(ctx, xs, yi, { color: '#3b8bff', width: 1.5, axis2: true, fill: 'rgba(59,139,255,0.15)' });
      ch.line(ctx, xs, ye, { color: '#9aa5b1', width: 1.5, axis2: true, fill: 'rgba(154,165,177,0.15)' });
      const xa = [];
      const pa = [];
      for (let a = 0; a <= 720; a++) { xa.push(a); pa.push(cycle.P[a] / 1e5); }
      ch.line(ctx, xa, pa, { color: '#ff8a5c', width: 2.2 });
      const c = engine.combustion;
      const ign = engine.type === 'diesel' ? 360 + c.soc - c.injectionAdvance : 360 - c.sparkAdvance;
      ch.vline(ctx, ign, { color: '#fff6a8', dash: [2, 3], label: engine.type === 'diesel' ? 'püskürtme' : 'kıvılcım' });
      STROKES.forEach((s, k) => ch.text(ctx, s.name, ch.tx(k * 180 + 90), ch.plot.y + 4, { align: 'center', color: s.color }));
    }, ctx => {
      ch.vline(ctx, alpha, { color: '#ffffff', dash: null, width: 1.5 });
      ch.marker(ctx, alpha, pressureAt(cycle, alpha) / 1e5, { color: '#ff8a5c', r: 4 });
    });
  }

  function drawTorque() {
    const ch = charts.tq;
    const rpms = [];
    for (let n = engine.idleRpm; n <= engine.maxRpm; n += 50) rpms.push(n);
    const full = rpms.map(n => fullLoadTorque(engine, n));
    const part = rpms.map(n => brakeTorque(engine, n, S.load));
    const pFull = rpms.map((n, i) => powerKw(full[i], n));
    const pPart = rpms.map((n, i) => powerKw(part[i], n));
    const tMax = Math.max(...full);
    const tMin = Math.min(0, ...part);
    const pMax = Math.max(...pFull);
    ch.set({ xMin: engine.idleRpm, xMax: engine.maxRpm, yMin: tMin * 1.15, yMax: tMax * 1.2, y2Min: (tMin * 1.15 / (tMax * 1.2)) * pMax * 1.2, y2Max: pMax * 1.2 });
    ch.render(`${S.load}`, ctx => {
      ch.band(ctx, engine.redline, engine.maxRpm, 'rgba(255,92,92,0.10)');
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, rpms, full, { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, rpms, pFull, { color: '#ff9f43', width: 2.4, axis2: true });
      ch.line(ctx, rpms, part, { color: '#4fb3ff', width: 1.6, dash: [6, 4] });
      ch.line(ctx, rpms, pPart, { color: '#ff9f43', width: 1.6, dash: [6, 4], axis2: true });
      ch.text(ctx, 'kırmızı çizgi', ch.tx(engine.redline) + 3, ch.plot.y + ch.plot.h - 16, { color: '#ff7b7b' });
    }, ctx => {
      ch.vline(ctx, S.rpm, { color: 'rgba(255,255,255,0.35)' });
      ch.marker(ctx, S.rpm, op.power, { color: '#ff9f43', axis2: true, label: `${fmt(op.power, 0)} kW` });
      ch.marker(ctx, S.rpm, op.torque, { color: '#4fb3ff', label: `${fmt(op.torque, 0)} Nm` });
    });
  }

  function drawInstant() {
    const ch = charts.it;
    let lo = Infinity;
    let hi = -Infinity;
    let mean = 0;
    for (let g = 0; g < 720; g++) {
      lo = Math.min(lo, torqueSum[g], torqueSingle[g]);
      hi = Math.max(hi, torqueSum[g], torqueSingle[g]);
      mean += torqueSum[g];
    }
    mean /= 720;
    const span = Math.max(50, hi - lo);
    ch.set({ yMin: lo - span * 0.08, yMax: hi + span * 0.12 });
    ch.render(`${S.rpm}|${S.load}|${S.inertia}|${S.cyl}`, ctx => {
      const xs = Array.from({ length: 721 }, (_, i) => i);
      const off = offsets[S.cyl];
      const single = xs.map(g => torqueSingle[Math.round(wrap(g - off, 720)) % 720]);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, single, { color: 'rgba(255,138,92,0.55)', width: 1.2 });
      ch.line(ctx, xs, xs.map(g => torqueSum[g % 720]), { color: '#7ee0c3', width: 2.2 });
      ch.hline(ctx, mean, { color: '#e6edf3', label: `ortalama ${fmt(mean, 0)} Nm (indike)` });
      ch.text(ctx, `Dalgalanma: ${fmt(Math.min(...torqueSum), 0)} … ${fmt(Math.max(...torqueSum), 0)} Nm`, ch.plot.x + 6, ch.plot.y + 4, { color: '#c9d4df' });
    }, ctx => {
      ch.vline(ctx, S.deg, { color: '#ffffff', dash: null, width: 1.5 });
      ch.marker(ctx, S.deg, torqueSum[Math.floor(S.deg) % 720], { color: '#7ee0c3', r: 4 });
    });
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyHandler);
  }

  return { title: engine.name, mount, update, draw, unmount, state: S };
}

function checkbox(label, value, onChange, title = '') {
  const input = h('input', { type: 'checkbox' });
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'btn', title, style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, input, label);
}

function specTable(engine, geo) {
  if (engine.type === 'wankel') return wankelSpecTable(engine);
  const rows = [
    ['Silindir dizilimi', LAYOUT_NAME[engine.layout] + (engine.bankAngle ? ` — ${engine.bankAngle}°` : '')],
    ...(engine.hybrid ? [['[[hibrit|Hibrit]] elektrik motoru', `${fmt(engine.hybrid.peakPowerKw, 0)} kW / ${fmt(engine.hybrid.peakTorque, 0)} Nm, batarya ${fmt(engine.hybrid.batteryKwh, 1)} kWh (${engine.hybrid.batteryV} V)`]] : []),
    ['Silindir sayısı', String(engine.cylinders)],
    ['[[hacim|Motor hacmi]]', `${fmt(geo.vdTotal * 1e6, 0)} cm³`],
    ['[[cap|Çap]] × [[strok|strok]]', `${fmt(engine.bore, 1)} × ${fmt(engine.stroke, 1)} mm ${engine.bore > engine.stroke ? '(kısa strok)' : engine.bore < engine.stroke ? '(uzun strok)' : '(kare)'}`],
    ['[[biyel|Biyel]] boyu / λ = r/l', `${fmt(engine.conrod, 0)} mm / ${fmt(geo.lambda, 3)}`],
    ['[[sikistirma|Sıkıştırma oranı]]', `${fmt(engine.compressionRatio, 1)} : 1`],
    ['[[atesleme|Ateşleme sırası]]', engine.firingOrder.join('-')],
    ['Aşırı doldurma', ASP_NAME[engine.aspiration] + (engine.turboCount > 1 ? ` × ${engine.turboCount}` : '') + (engine.boostBar ? ` (en çok ≈ +${fmt(engine.boostBar, 1)} bar)` : '')],
    ['Yakıt sistemi', engine.injection],
    ['Supap', `${engine.valvesPerCyl} supap/silindir, çift üstten eksantrik`],
    ['En yüksek tork', `${fmt(engine.ratedTorque.nm, 0)} Nm @ ${engine.ratedTorque.rpm} d/dk`],
    ['En yüksek güç', `${fmt(engine.ratedPower.kw, 0)} kW (${fmt(engine.ratedPower.kw * 1.35962, 0)} PS) @ ${engine.ratedPower.rpm} d/dk`],
    ['[[rolanti|Rölanti]] / [[redline|kırmızı çizgi]]', `${fmt(engine.idleRpm, 0)} / ${fmt(engine.redline, 0)} d/dk`],
    ['Supap zamanlaması', `Emme açılır ${fmt(-engine.valves.ivo, 0)}° ÜÖN önce, kapanır ${fmt(engine.valves.ivc - 180, 0)}° AÖN sonra; egzoz açılır ${fmt(540 - engine.valves.evo, 0)}° AÖN önce, kapanır ${fmt(engine.valves.evc - 720, 0)}° ÜÖN sonra`],
  ];
  const t = h('table', { class: 'spec' });
  rows.forEach(([k, v]) => t.appendChild(h('tr', null, h('td', { html: rich(k) }), h('td', { html: rich(v) }))));
  return h('div', null, t, h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--warn)' } },
    '≈ Değerler gerçeğe yakın, temsili değerlerdir; belirli bir motorun resmi verisi değildir.'));
}

function strokeText(engine, st, cyl, op, cycle) {
  const diesel = engine.type === 'diesel';
  const mapBar = fmt(op.map / 1e5, 2);
  const cr = fmt(engine.compressionRatio, 1);
  const c = engine.combustion;
  const head = `<b>Silindir ${cyl} — ${STROKES[st].name}:</b> `;
  if (st === 0) {
    return head + 'Piston [[uon|ÜÖN]]\'den [[aon|AÖN]]\'ye iniyor, [[supap|emme supabı]] açık. Silindir taze hava ile doluyor ' +
      `(emme basıncı ${mapBar} bar${op.map > 1.02e5 ? ' — atmosferin üstünde, çünkü havayı ' + (engine.aspiration === 'supercharger' ? '[[kompresor]]' : '[[turbo]]') + ' sıkıştırıyor' : op.map < 0.95e5 && !diesel ? ' — [[kelebek|gaz kelebeği]] kısık olduğu için vakum var' : ''}). ` +
      (diesel ? 'Dizelde sadece hava emilir; yakıt daha sonra püskürtülecek.' : 'Direkt enjeksiyonda [[enjektor]] benzini bu sırada doğrudan silindire püskürtür.') +
      ` Emme supabı AÖN'den ${fmt(engine.valves.ivc - 180, 0)}° sonra kapanır: hava ataleti sayesinde biraz daha dolgu girer.`;
  }
  if (st === 1) {
    return head + 'İki supap da kapalı, piston yukarı çıkıyor. Gaz yaklaşık ' + cr + ' kat sıkışıyor ([[sikistirma]]); ' +
      '[[politropik]] sıkıştırmada basınç da sıcaklık da artar. ' +
      (diesel
        ? `Hava 600 °C'nin üstüne ısınır. ÜÖN'den ≈${fmt(c.injectionAdvance - c.soc, 0)}° önce [[enjektor]] yakıtı çok yüksek basınçla püskürtür; yakıt kendiliğinden tutuşur (buji yok).`
        : `ÜÖN'den ${fmt(c.sparkAdvance, 0)}° önce [[buji]] kıvılcım çakar (ateşleme avansı): alevin yayılması zaman aldığından erken ateşlenir.`);
  }
  if (st === 2) {
    return head + `Yanan gazın basıncı (en çok ≈${fmt(cycle.pMax / 1e5, 0)} bar, ÜÖN'den ${fmt(cycle.alphaPMax - 360, 0)}° sonra) pistonu aşağı itiyor. ` +
      'Motor <b>yalnızca bu zamanda</b> iş üretir; [[biyel]] bu itmeyi [[krank]] milinde [[tork|torka]] çevirir. ' +
      `Diğer üç zamanı ${engine.cylinders > 1 ? 'diğer silindirlerin iş zamanları ve ' : ''}[[volan]]ın ataleti taşır.`;
  }
  return head + `[[supap|Egzoz supabı]] AÖN'den ${fmt(540 - engine.valves.evo, 0)}° önce açıldı; basınç hızla düştü. Piston yukarı çıkarak yanmış gazları dışarı itiyor. ` +
    (engine.aspiration === 'turbo' ? 'Bu sıcak gaz [[turbo]] türbinini döndürür; türbin de kompresörle emme havasını sıkıştırır.' : 'Gazlar egzoz manifoldu ve katalizörden geçerek dışarı atılır.') +
    ' ÜÖN civarında emme ve egzoz supabı kısa bir süre birlikte açıktır (supap bindirmesi).';
}

function wankelSpecTable(engine) {
  const rows = [
    ['Motor tipi', LAYOUT_NAME.wankel],
    ['Rotor sayısı', `${engine.rotors} (her rotorda 3 yüz = 3 odacık)`],
    ['[[hacim|Motor hacmi]]', `${fmt(engine.rotors * engine.chamberCc, 0)} cm³ (odacık başına ${engine.chamberCc} cm³; 4 zamanlı eşdeğeri ≈ ${fmt(engine.vdTotalEq / 1000, 1)} L)`],
    ['[[sikistirma|Sıkıştırma oranı]]', `${fmt(engine.compressionRatio, 1)} : 1`],
    ['Ateşleme', `Her rotor eksantrik milin her turunda 1 kez ateşler; iki rotor 180° faz farklı (odacık sırası ${engine.firingOrder.join('-')})`],
    ['Gaz yolları', 'Supap yok — gövdedeki emme/egzoz portları rotor köşeleri geçtikçe açılır/kapanır'],
    ['Yakıt sistemi', engine.injection],
    ['Dişli oranı', 'Rotor iç dişlisi : sabit dişli = 3 : 2 → rotor 1 tur döner, eksantrik mil 3 tur'],
    ['En yüksek tork', `${fmt(engine.ratedTorque.nm, 0)} Nm @ ${engine.ratedTorque.rpm} d/dk`],
    ['En yüksek güç', `${fmt(engine.ratedPower.kw, 0)} kW (${fmt(engine.ratedPower.kw * 1.35962, 0)} PS) @ ${engine.ratedPower.rpm} d/dk`],
    ['[[rolanti|Rölanti]] / [[redline|kırmızı çizgi]]', `${fmt(engine.idleRpm, 0)} / ${fmt(engine.redline, 0)} d/dk`],
    ['Model notu', 'Odacık hacmi, aynı hacim değişimini veren sanal bir pistonla hesaplanır (sinüs biçimli hacim eğrisi).'],
  ];
  const t = h('table', { class: 'spec' });
  rows.forEach(([k, v]) => t.appendChild(h('tr', null, h('td', { html: rich(k) }), h('td', { html: rich(v) }))));
  return h('div', null, t, h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--warn)' } },
    '≈ Değerler gerçeğe yakın, temsili değerlerdir; belirli bir motorun resmi verisi değildir.'));
}

function wankelStrokeText(engine, st, cyl, op, cycle) {
  const head = `<b>Odacık ${cyl} — ${STROKES[st].name}:</b> `;
  if (st === 0) {
    return head + 'Rotor dönerken bu yüzün önündeki odacık büyüyor ve <b>emme portu</b> önünden geçiyor; taze hava-yakıt karışımı dolar ' +
      `(emme basıncı ${fmt(op.map / 1e5, 2)} bar). Supap yoktur: portu rotorun köşesi (apeks) açıp kapatır.`;
  }
  if (st === 1) {
    return head + `Odacık gövdenin dar bölgesine (bujiler tarafına) taşınırken küçülüyor: karışım yaklaşık ${fmt(engine.compressionRatio, 1)} kat sıkışır. ` +
      `Ölü noktadan ${fmt(engine.combustion.sparkAdvance, 0)}° (çevrim açısı) önce iki [[buji]] sırayla çakar.`;
  }
  if (st === 2) {
    return head + `Yanan gazın basıncı (en çok ≈${fmt(cycle.pMax / 1e5, 0)} bar) rotor yüzünü iter. Rotor merkezi milin dışında (eksantrik) olduğu için ` +
      'bu kuvvet eksantrik mil üzerinde [[tork]] oluşturur. Diğer iki yüz aynı anda emme ve egzoz yapar — bu yüzden Wankel çok düzgün çalışır.';
  }
  return head + 'Odacık tekrar küçülürken <b>egzoz portu</b> açık; yanmış gazlar dışarı itilir. Ardından aynı yüz yeniden emme yapar. ' +
    'Rotor bir tam tur attığında her yüzü 1 çevrim tamamlar; eksantrik mil ise 3 tur döner.';
}

};
__defs["src/render/evMotor.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEvMotor", { enumerable: true, get: () => drawEvMotor });
Object.defineProperty(__exports, "drawEnergyFlow", { enumerable: true, get: () => drawEnergyFlow });
Object.defineProperty(__exports, "PHASE_COLORS", { enumerable: true, get: () => PHASE_COLORS });
// Elektrik motoru önden kesit: stator dişleri + bobinler (3 faz), rotor mıknatısları (N/S),
// hava aralığındaki manyetik alan ve faz vektör (fazör) diyagramı.
const { TAU, clamp } = __require("src/core/math.js");
const { statorFieldVector } = __require("src/engine/electric.js");
const { fmt } = __require("src/core/format.js");

const PHASE_COLORS = ['#ff5a5f', '#4ade80', '#60a5fa']; // A, B, C
const N_COL = [255, 90, 70];
const S_COL = [70, 140, 255];

// state: { thetaMech, currents:{a,b,c,thetaE}, iMax, showLabels }
function drawEvMotor(view, motor, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { thetaMech, currents, iMax, showLabels = true } = state;
  const insetW = Math.min(170, W * 0.3);
  const cx = (W - insetW) / 2 + 10;
  const cy = H / 2 + 8;
  const R = Math.max(40, Math.min((W - insetW) / 2 - 20, H / 2 - 26));
  const slots = motor.statorSlots;
  const p = motor.polePairs;
  const pitch = TAU / slots;
  const phaseI = [currents.a, currents.b, currents.c];
  const norm = v => clamp(v / Math.max(1, iMax), -1, 1);

  ctx.save();
  // Gövde ve stator boyunduruğu
  ctx.fillStyle = '#2a3442';
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a5768';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, R * 0.86, 0, TAU, true); ctx.fill();

  // Dişler + bobinler
  for (let k = 0; k < slots; k++) {
    const a = -Math.PI / 2 + k * pitch;
    const ph = k % 3;
    const iv = norm(phaseI[ph]);
    // Diş
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const toothW = R * 0.15;
    ctx.fillStyle = '#4a5768';
    ctx.fillRect(R * 0.6, -toothW / 2, R * 0.27, toothW);
    // Diş ucu (pabuç) — manyetik kutup rengi
    const col = iv >= 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.25 + 0.75 * Math.abs(iv)})`;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, -pitch * 0.42, pitch * 0.42);
    ctx.arc(0, 0, R * 0.58, pitch * 0.42, -pitch * 0.42, true);
    ctx.closePath();
    ctx.fill();
    // Bobin sargısı (dişin iki yanında)
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(iv);
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.fillRect(R * 0.64, -toothW / 2 - R * 0.07, R * 0.2, R * 0.065);
    ctx.fillRect(R * 0.64, toothW / 2 + R * 0.005, R * 0.2, R * 0.065);
    ctx.globalAlpha = 1;
    // Akım yönü: ⊙ (dışa) / ⊗ (içe)
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1.2;
    for (const [yy, sgn] of [[-toothW / 2 - R * 0.037, 1], [toothW / 2 + R * 0.037, -1]]) {
      const xx = R * 0.74;
      const rr = R * 0.022;
      const out = iv * sgn > 0;
      if (Math.abs(iv) < 0.05) continue;
      if (out) { ctx.beginPath(); ctx.arc(xx, yy, rr * 0.45, 0, TAU); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(xx - rr, yy - rr); ctx.lineTo(xx + rr, yy + rr); ctx.moveTo(xx + rr, yy - rr); ctx.lineTo(xx - rr, yy + rr); ctx.stroke();
      }
    }
    ctx.restore();
    // Faz harfi
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.font = `700 ${Math.max(10, R * 0.07)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[ph], cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93);
  }

  // Hava aralığındaki stator alanı (dalga): B(φ) ∝ cos(θ_e − p·φ)
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k <= 180; k++) {
    const phi = (k / 180) * TAU;
    const b = Math.cos(currents.thetaE - p * phi) * clamp(Math.hypot(currents.a, currents.b, currents.c) / Math.max(1, iMax) / 1.2247, 0, 1);
    const rr = R * (0.565 + 0.012 * b);
    const x = cx + Math.cos(phi - Math.PI / 2) * rr;
    const y = cy + Math.sin(phi - Math.PI / 2) * rr;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,214,102,0.7)';
  ctx.stroke();

  // Rotor
  const Rr = R * 0.535;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(thetaMech);
  ctx.fillStyle = '#3c4757';
  ctx.beginPath(); ctx.arc(0, 0, Rr, 0, TAU); ctx.fill();
  const nMag = 2 * p;
  for (let j = 0; j < nMag; j++) {
    const a0 = -Math.PI / 2 + (j / nMag) * TAU - (TAU / nMag) * 0.42;
    const a1 = -Math.PI / 2 + (j / nMag) * TAU + (TAU / nMag) * 0.42;
    const col = j % 2 === 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    ctx.beginPath();
    ctx.arc(0, 0, Rr, a0, a1);
    ctx.arc(0, 0, Rr * 0.82, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    const am = (a0 + a1) / 2;
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(9, R * 0.06)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(j % 2 === 0 ? 'N' : 'S', Math.cos(am) * Rr * 0.91, Math.sin(am) * Rr * 0.91);
  }
  // Rotor sacı ve mil
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9aa7b5';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.16, 0, TAU); ctx.fill();
  // Referans işareti
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -Rr * 0.3); ctx.lineTo(0, -Rr * 0.7); ctx.stroke();
  ctx.restore();

  // Etiketler
  if (showLabels) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lab = (text, ax, ay, tx, ty) => {
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillText(text, tx + 3, ty);
    };
    lab('Stator (sabit)', cx + R * 0.7, cy - R * 0.72, cx + R * 0.85, cy - R * 1.02);
    lab('Rotor + mıknatıslar', cx + Rr * 0.6, cy + Rr * 0.6, cx + R * 0.82, cy + R * 0.98);
    lab('Hava aralığı alanı', cx - R * 0.4, cy - R * 0.41, cx - R * 1.0, cy - R * 0.95);
    lab('Bobin', cx - R * 0.74, cy + R * 0.1, cx - R * 1.05, cy + R * 0.85);
  }

  // Fazör diyagramı (sağda)
  const px0 = W - insetW / 2 - 6;
  const py0 = 30 + insetW * 0.42;
  const pr = insetW * 0.36;
  ctx.fillStyle = '#8b98a5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Faz akımları (fazör)', px0, 6);
  ctx.strokeStyle = 'rgba(139,152,165,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px0, py0, pr, 0, TAU); ctx.stroke();
  const field = statorFieldVector(currents.a, currents.b, currents.c);
  const arrow = (ang, len, color, w) => {
    const x1 = px0 + Math.cos(-ang) * len;
    const y1 = py0 + Math.sin(-ang) * len;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(x1, y1); ctx.stroke();
    const ha = Math.atan2(y1 - py0, x1 - px0);
    if (Math.abs(len) > 4) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - Math.cos(ha - 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha - 0.4) * 7 * Math.sign(len));
      ctx.lineTo(x1 - Math.cos(ha + 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha + 0.4) * 7 * Math.sign(len));
      ctx.closePath();
      ctx.fill();
    }
  };
  const sc = pr / Math.max(1, iMax * 1.5);
  [currents.a, currents.b, currents.c].forEach((iv, k) => {
    const ang = (k * TAU) / 3;
    ctx.strokeStyle = 'rgba(139,152,165,0.35)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(px0 - Math.cos(-ang) * pr, py0 - Math.sin(-ang) * pr); ctx.lineTo(px0 + Math.cos(-ang) * pr, py0 + Math.sin(-ang) * pr); ctx.stroke();
    ctx.setLineDash([]);
    arrow(ang, iv * sc, PHASE_COLORS[k], 2.5);
    ctx.fillStyle = PHASE_COLORS[k];
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[k], px0 + Math.cos(-ang) * (pr + 9), py0 + Math.sin(-ang) * (pr + 9));
  });
  arrow(field.angle, field.mag * sc, '#ffd166', 3.5);
  ctx.fillStyle = '#ffd166';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Toplam alan', px0, py0 + pr + 18);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`θe = ${fmt(((currents.thetaE * 180) / Math.PI % 360 + 360) % 360, 0)}°`, px0, py0 + pr + 34);
  ctx.fillText(`${p} kutup çifti:`, px0, py0 + pr + 50);
  ctx.fillText(`θe = ${p}·θ + 90°`, px0, py0 + pr + 64);
  ctx.restore();
}

// Enerji akışı: Batarya → İnverter → Motor → Redüktör/tekerlek (rejende ters yön)
function drawEnergyFlow(view, { pBattery, pMech, loss, t, soc }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const boxes = [['Batarya', 'DC'], ['İnverter', 'DC ↔ AC'], ['Motor', '3 faz AC'], ['Tekerlek', 'redüktör']];
  const bw = Math.min(110, (W - 60) / 4 - 18);
  const gap = (W - 20 - bw * 4) / 3;
  const y = H * 0.32;
  const bh = H * 0.36;
  ctx.save();
  const regen = pMech < -1;
  boxes.forEach(([t1, t2], i) => {
    const x = 10 + i * (bw + gap);
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = i === 0 ? (regen ? '#3fcf6e' : '#4fb3ff') : '#2a3544';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t1, x + bw / 2, y + bh * 0.38);
    ctx.fillStyle = '#8b98a5';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(t2, x + bw / 2, y + bh * 0.68);
    if (i === 0) {
      ctx.fillStyle = regen ? '#3fcf6e' : '#4fb3ff';
      ctx.fillRect(x + 6, y + bh - 7, (bw - 12) * soc, 3);
    }
    if (i < 3) {
      const x0 = x + bw + 4;
      const x1 = x + bw + gap - 4;
      const pw = Math.abs(i === 0 ? pBattery : pMech);
      const active = pw > 50;
      ctx.strokeStyle = active ? (regen ? '#3fcf6e' : '#ffb020') : '#2a3544';
      ctx.lineWidth = active ? 2 + Math.min(6, pw / 25000) : 2;
      ctx.setLineDash(active ? [8, 6] : []);
      ctx.lineDashOffset = regen ? t * 40 : -t * 40;
      const ym = y + bh / 2;
      ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke();
      ctx.setLineDash([]);
      if (active) {
        ctx.fillStyle = ctx.strokeStyle;
        const tip = regen ? x0 : x1;
        const d = regen ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(tip, ym); ctx.lineTo(tip + d * 9, ym - 6); ctx.lineTo(tip + d * 9, ym + 6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#c9d4df';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textBaseline = 'bottom';
      const val = i === 0 ? pBattery : pMech;
      ctx.fillText(`${fmt(val / 1000, 1)} kW`, (x0 + x1) / 2, ym - 8);
    }
  });
  ctx.fillStyle = regen ? '#3fcf6e' : '#8b98a5';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const msg = regen
    ? 'Rejeneratif fren: motor jeneratör gibi çalışıyor, enerji bataryaya geri dönüyor'
    : pMech > 1 ? 'Motor modu: batarya enerjisi harekete çevriliyor' : 'Boşta';
  ctx.fillText(msg, W / 2, y + bh + 10);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`Kayıplar (ısı): ${fmt(loss / 1000, 2)} kW`, W / 2, 6);
  ctx.restore();
}

};
__defs["src/ui/pages/electricPage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createElectricPage", { enumerable: true, get: () => createElectricPage });
// MOTOR → Elektrik motoru sayfası: rotor/stator, dönen manyetik alan, 3 faz akımlar,
// sabit tork / sabit güç bölgeleri, rejeneratif frenleme ve verim haritası.
const { feedSound } = __require("src/ui/soundControl.js");
const { h } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { rpmToRadS, wrap, TAU, clamp } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { pageHeader, card, slider, statRow, timeControls, infoBox, legend, shouldIgnoreKey } = __require("src/ui/components.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawEvMotor, drawEnergyFlow, PHASE_COLORS } = __require("src/render/evMotor.js");
const { baseSpeedRpm, motorTorqueLimit, regenTorqueLimit, motorOperatingPoint, phaseCurrents, TORQUE_CONSTANT } = __require("src/engine/electric.js");

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.01, label: '×1/100' },
  { value: 0.002, label: '×1/500' },
  { value: 0.0005, label: '×1/2000' },
];

function createElectricPage(motor) {
  const S = { ready: false, rpmNow: 0, rpm: 3000, pedal: 0.5, speed: 0.002, paused: false, theta: 0, labels: true, t: 0 };
  let op = null;
  let views = [];
  const ui = {};
  const charts = {};
  const iMax = motor.peakTorque / TORQUE_CONSTANT;
  const nBase = baseSpeedRpm(motor);

  function mount(root) {
    root.appendChild(pageHeader({ crumbs: 'Motor', title: motor.fullName, desc: motor.description }));
    const pedalSl = slider({
      label: 'Pedal: gaz (+) / [[rejen|rejeneratif fren]] (−)', min: -100, max: 100, step: 1, value: S.pedal * 100,
      format: v => (v >= 0 ? `gaz %${fmt(v, 0)}` : `rejen %${fmt(-v, 0)}`), onInput: v => { S.pedal = v / 100; },
    });
    const rpmSl = slider({
      label: '[[devir|Devir]] (dinamometre)', min: 0, max: motor.maxRpm, step: 100, value: S.rpm, format: v => `${fmt(v, 0)} d/dk`,
      onInput: v => { S.rpm = v; },
    });
    ui.time = timeControls({ speeds: SPEEDS, speed: S.speed, onSpeed: v => { S.speed = v; }, onPause: p => { S.paused = p; } });
    ui.readyBtn = h('button', { type: 'button', class: 'btn primary', title: 'Elektrikli araçta marş yok: sistem "Hazır" olur (K)' }, '⏻ Hazır konumuna al');
    ui.readyBtn.addEventListener('click', toggleReady);
    root.appendChild(card({}, h('div', { class: 'controls' }, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Sistem'), ui.readyBtn), pedalSl.el, rpmSl.el, ui.time.el),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Pedalı sola (eksiye) çekince motor [[rejen|jeneratör]] olur ve bataryayı şarj eder. ' +
        'Devir kaydırıcısı motoru bir [[dinamometre]] üzerinde istenen devirde tutar.') })));

    const motorCard = card({ title: 'Motor kesiti (önden)', hint: '[[stator]] · [[rotor]] · [[donenalan|dönen alan]]' });
    const motorView = createCanvas(motorCard, { aspect: 1.25, minHeight: 360, maxHeight: 640 });
    motorCard.appendChild(legend([[PHASE_COLORS[0], 'A fazı'], [PHASE_COLORS[1], 'B fazı'], [PHASE_COLORS[2], 'C fazı'],
      ['rgb(255,90,70)', 'N kutbu'], ['rgb(70,140,255)', 'S kutbu'], ['#ffd166', 'Manyetik alan']]));

    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'tq', label: '[[tork|Tork]]', unit: 'Nm' },
      { key: 'pm', label: 'Mekanik güç', unit: 'kW' },
      { key: 'pb', label: 'Batarya gücü', unit: 'kW' },
      { key: 'ib', label: 'Batarya akımı', unit: 'A' },
      { key: 'ip', label: 'Faz akımı (tepe)', unit: 'A' },
      { key: 'fe', label: 'Elektriksel frekans', unit: 'Hz' },
      { key: 'eta', label: 'Verim', unit: '%' },
      { key: 'reg', label: 'Bölge', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    const flowCard = card({ title: 'Enerji akışı', hint: `[[inverter]] · ${fmt(motor.batteryV, 0)} V batarya` });
    const flowView = createCanvas(flowCard, { height: 150 });
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, motorCard, h('div', { class: 'grid' }, gCard, flowCard)));

    ui.what = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?' }, ui.what));

    const tqCard = card({ title: 'Tork ve güç – devir', hint: '[[sabittork]] → [[sabitguc]]' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    tqCard.appendChild(legend([['#4fb3ff', 'En yüksek tork'], ['#ff9f43', 'En yüksek güç'], ['#3fcf6e', 'Rejen sınırı'], ['#fff', 'Çalışma noktası']]));
    const phCard = card({ title: '[[ucfaz|3 fazlı akım]]', hint: 'Bir elektriksel tur = 360°' });
    const phView = createCanvas(phCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    phCard.appendChild(legend([[PHASE_COLORS[0], 'i_A'], [PHASE_COLORS[1], 'i_B'], [PHASE_COLORS[2], 'i_C']]));
    const effCard = card({ title: 'Verim haritası', hint: 'Renk: verim (%)' });
    const effView = createCanvas(effCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    const infoCard = card({ title: 'Elektrik motoru nasıl çalışır?' }, infoBox(
      '<b>1)</b> [[inverter|İnverter]], bataryanın doğru akımını üç fazlı alternatif akıma çevirir.<br>' +
      '<b>2)</b> 120° aralıklı A, B, C bobinlerinden 120° faz farklı akım geçince toplam alan döner ([[donenalan]]). ' +
      'Sağdaki fazör çiziminde sarı ok bu toplamdır ve boyu hep 1,5·I kalır.<br>' +
      `<b>3)</b> [[rotor|Rotordaki]] mıknatıslar dönen alanı takip eder (senkron motor). Bu motorda ${motor.polePairs} kutup çifti var: ` +
      `alan elektriksel olarak bir tur atarken rotor 1/${motor.polePairs} tur döner. f = p·n/60.<br>` +
      `<b>4)</b> ${fmt(nBase, 0)} d/dk'ya ([[temeldevir]]) kadar tork sabittir (akım sınırı); sonra güç sabit kalır ve tork T = P/ω ile düşer.<br>` +
      '<b>5)</b> Sıfır devirde bile tam tork verdiği ve devir aralığı çok geniş olduğu için elektrikli araçlar genellikle ' +
      'tek oranlı bir redüktörle (vites kutusu olmadan) çalışır.'));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, tqCard, phCard, effCard, infoCard));

    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', y2Label: 'Güç [kW]', xMin: 0, xMax: motor.maxRpm, y2Min: -1, y2Max: 1 });
    charts.ph = new Chart(phView, { xLabel: 'Elektriksel açı θe [°]', yLabel: 'Faz akımı [A]', xMin: 0, xMax: 720, xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720] });
    charts.eff = new Chart(effView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', xMin: 0, xMax: motor.maxRpm, yMin: -motor.regenTorque * 1.1, yMax: motor.peakTorque * 1.1 });
    views = [motorView, gaugeView, flowView, tqView, phView, effView];
    Object.assign(ui, { motorView, gaugeView, flowView });
    ui.key = e => { if (!shouldIgnoreKey(e) && e.key.toLowerCase() === 'k') toggleReady(); };
    window.addEventListener('keydown', ui.key);
  }

  function toggleReady() {
    S.ready = !S.ready;
    ui.readyBtn.textContent = S.ready ? '■ Kapat (Hazır)' : '⏻ Hazır konumuna al';
    ui.readyBtn.classList.toggle('danger', S.ready);
    ui.readyBtn.classList.toggle('primary', !S.ready);
  }

  function update(dt) {
    // Hazır değilken inverter akım vermez ve dinamometre de motoru döndürmez
    S.rpmNow += ((S.ready ? S.rpm : 0) - S.rpmNow) * Math.min(1, dt / 0.5);
    op = motorOperatingPoint(motor, S.rpmNow, S.ready ? S.pedal : 0);
    feedSound(motor, { rpm: S.rpmNow, load: Math.abs(S.ready ? S.pedal : 0), state: S.ready ? 'run' : 'off' });
    if (!S.paused) {
      S.theta = wrap(S.theta + rpmToRadS(S.rpmNow) * dt * S.speed, TAU);
      S.t += dt;
    }
  }

  function draw() {
    if (!op) return;
    const cur = phaseCurrents(motor, S.theta, op.phaseCurrent, op.regen);
    drawEvMotor(ui.motorView, motor, { thetaMech: S.theta, currents: cur, iMax, showLabels: S.labels });
    drawEnergyFlow(ui.flowView, { pBattery: op.pBattery, pMech: op.pMech, loss: op.loss.total, t: S.t, soc: 0.72 });
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: motor.maxRpm, value: S.rpmNow, majorStep: 2000, minorStep: 500, scaleDiv: 1000, label: '× 1000', unit: S.ready ? 'd/dk' : 'KAPALI', valueText: fmt(S.rpmNow, 0),
    });
    const pMaxKw = motor.peakPowerKw;
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, {
      min: -motor.regenPowerKw, max: pMaxKw, value: op.pMech / 1000, majorStep: 50, minorStep: 10, label: 'Güç',
      unit: 'kW (− = şarj)', valueText: fmt(op.pMech / 1000, 0), color: op.regen ? '#3fcf6e' : '#ff9f43',
    });
    ui.stats.set('tq', fmt(op.torque, 0));
    ui.stats.set('pm', fmt(op.pMech / 1000, 1));
    ui.stats.set('pb', fmt(op.pBattery / 1000, 1));
    ui.stats.set('ib', fmt(op.batteryCurrent, 0));
    ui.stats.set('ip', fmt(op.phaseCurrent, 0));
    ui.stats.set('fe', fmt(op.elecFreq, 0));
    ui.stats.set('eta', op.efficiency > 0 ? fmt(op.efficiency * 100, 1) : '—');
    ui.stats.set('reg', op.region === 'sabittork' ? 'Sabit tork' : 'Sabit güç');
    const key = `${op.region}|${op.regen}|${S.pedal > 0.01}|${S.rpm < 300}|${S.ready}`;
    if (key !== ui.whatKey) {
      ui.whatKey = key;
      let txt;
      if (!S.ready) {
        txt = '<b>Sistem kapalı:</b> Elektrikli araçta marş motoru yoktur. "Hazır konumuna al" (<kbd>K</kbd>) ile inverter ve batarya devreye girer; motor sıfır devirden hemen tork verebilir.';
      } else if (op.regen) {
        txt = '<b>Rejeneratif frenleme:</b> Akım vektörü rotor alanının 90° <i>gerisine</i> alındı; motor tekerleği frenliyor ve ' +
          'bir jeneratör gibi elektrik üretiyor. Enerji akışı ters döndü: tekerlek → motor → inverter → batarya. ' +
          (S.rpm < 300 ? 'Çok düşük devirde üretilecek enerji az olduğu için rejen söner; aracı mekanik fren durdurur.' : '');
      } else if (S.pedal <= 0.01) {
        txt = 'Pedal bırakıldı: motora akım verilmiyor, rotor sadece dönüyor (küçük demir ve sürtünme kayıpları var).';
      } else if (op.region === 'sabittork') {
        txt = `<b>[[sabittork|Sabit tork bölgesi]]:</b> Devir ${fmt(nBase, 0)} d/dk'nın altında. İnverter akımı sınırına kadar artırabilir, ` +
          'bu yüzden en yüksek tork sıfır devirden itibaren hazırdır. Güç devirle doğru orantılı artar (P = T·ω).';
      } else {
        txt = '<b>[[sabitguc|Sabit güç bölgesi]]:</b> Yüksek devirde mıknatısların ürettiği karşı gerilim batarya gerilimine yaklaştı. ' +
          'İnverter "alan zayıflatma" yapar; güç sabit kalır ve tork T = P/ω ile azalır.';
      }
      ui.what.innerHTML = rich(txt);
      ui.what.style.borderLeftColor = op.regen ? 'var(--ok)' : 'var(--accent)';
    }
    drawTorqueChart();
    drawPhaseChart(cur);
    drawEffMap();
  }

  function drawTorqueChart() {
    const ch = charts.tq;
    const yMin = -motor.regenTorque * 1.2;
    const yMax = motor.peakTorque * 1.25;
    const pMax = motor.peakPowerKw * 1.25;
    ch.set({ yMin, yMax, y2Min: (yMin / yMax) * pMax, y2Max: pMax });
    ch.render('static', ctx => {
      ch.band(ctx, 0, nBase, 'rgba(79,179,255,0.07)');
      ch.band(ctx, nBase, motor.maxRpm, 'rgba(255,159,67,0.06)');
      const xs = [];
      for (let n = 0; n <= motor.maxRpm; n += 100) xs.push(n);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, xs.map(n => motorTorqueLimit(motor, n)), { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, xs, xs.map(n => (motorTorqueLimit(motor, n) * rpmToRadS(n)) / 1000), { color: '#ff9f43', width: 2.4, axis2: true });
      ch.line(ctx, xs, xs.map(n => -regenTorqueLimit(motor, n)), { color: '#3fcf6e', width: 2, dash: [6, 4] });
      ch.vline(ctx, nBase, { color: '#c9d4df', label: `temel devir ${fmt(nBase, 0)}` });
      ch.text(ctx, 'Sabit tork', ch.tx(nBase / 2), ch.plot.y + 18, { align: 'center', color: '#4fb3ff' });
      ch.text(ctx, 'Sabit güç', ch.tx((nBase + motor.maxRpm) / 2), ch.plot.y + 18, { align: 'center', color: '#ff9f43' });
    }, ctx => {
      ch.marker(ctx, S.rpmNow, op.pMech / 1000, { color: '#ff9f43', axis2: true, r: 4 });
      ch.marker(ctx, S.rpmNow, op.torque, { color: '#fff', label: `${fmt(op.torque, 0)} Nm` });
    });
  }

  function drawPhaseChart(cur) {
    const ch = charts.ph;
    const I = Math.max(10, op.phaseCurrent);
    const lim = Math.max(50, iMax * 1.1);
    ch.set({ yMin: -lim, yMax: lim });
    ch.render(`${Math.round(I)}|${op.regen}`, ctx => {
      const xs = [];
      for (let a = 0; a <= 720; a += 3) xs.push(a);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      [0, 120, 240].forEach((sh, k) => {
        ch.line(ctx, xs, xs.map(a => op.phaseCurrent * Math.cos(((a - sh) * Math.PI) / 180)), { color: PHASE_COLORS[k], width: 2 });
      });
    }, ctx => {
      const ae = wrap((cur.thetaE * 180) / Math.PI, 360);
      for (const base of [0, 360]) ch.vline(ctx, ae + base, { color: '#fff', dash: base ? [3, 3] : null, width: 1.2 });
      [cur.a, cur.b, cur.c].forEach((v, k) => ch.marker(ctx, ae, v, { color: PHASE_COLORS[k], r: 4 }));
    });
  }

  function drawEffMap() {
    const ch = charts.eff;
    ch.render('static', ctx => {
      const p = ch.plot;
      const nx = 80;
      const ny = 50;
      const cw = p.w / nx;
      const chh = p.h / ny;
      for (let i = 0; i < nx; i++) {
        const n = ((i + 0.5) / nx) * motor.maxRpm;
        for (let j = 0; j < ny; j++) {
          const T = ch.o.yMax - ((j + 0.5) / ny) * (ch.o.yMax - ch.o.yMin);
          const lim = T >= 0 ? motorTorqueLimit(motor, n) : -regenTorqueLimit(motor, n);
          if ((T >= 0 && T > lim) || (T < 0 && T < lim)) continue;
          const pedal = T >= 0 ? T / motorTorqueLimit(motor, n) : T / Math.max(1e-6, regenTorqueLimit(motor, n));
          const o = motorOperatingPoint(motor, n, pedal);
          const e = clamp((o.efficiency - 0.7) / 0.27, 0, 1);
          ctx.fillStyle = `hsl(${220 - 200 * e}, 70%, ${28 + 30 * e}%)`;
          ctx.fillRect(p.x + i * cw, p.y + j * chh, cw + 0.6, chh + 0.6);
        }
      }
      ch.hline(ctx, 0, { color: 'rgba(230,237,243,0.5)', dash: [] });
      ch.text(ctx, 'motor', p.x + p.w - 6, p.y + 6, { align: 'right', color: '#e6edf3' });
      ch.text(ctx, 'jeneratör (rejen)', p.x + p.w - 6, p.y + p.h - 18, { align: 'right', color: '#e6edf3' });
      ch.text(ctx, 'mavi ≤ %70 · kırmızı ≈ %97', p.x + 6, p.y + 6, { color: '#e6edf3' });
    }, ctx => {
      ch.marker(ctx, S.rpmNow, op.torque, { color: '#fff', label: op.efficiency > 0 ? `%${fmt(op.efficiency * 100, 1)}` : '' });
    });
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', ui.key);
  }

  return { title: motor.name, mount, update, draw, unmount, state: S };
}

};
__defs["data/gearboxes.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "MANUAL_5", { enumerable: true, get: () => MANUAL_5 });
Object.defineProperty(__exports, "AUTO_4", { enumerable: true, get: () => AUTO_4 });
Object.defineProperty(__exports, "EV_REDUCTION", { enumerable: true, get: () => EV_REDUCTION });
Object.defineProperty(__exports, "AUTO_5", { enumerable: true, get: () => AUTO_5 });
Object.defineProperty(__exports, "AUTO_9", { enumerable: true, get: () => AUTO_9 });
Object.defineProperty(__exports, "AUTOMATICS", { enumerable: true, get: () => AUTOMATICS });
// Şanzıman verileri — gerçeğe yakın TEMSİLİ değerler.
// Oranlar diş sayılarından hesaplanır: oran = sürülen diş / süren diş.

const MANUAL_5 = {
  id: 'manuel5',
  type: 'manual',
  name: '5 ileri manuel (iki milli, önden çekiş tipi)',
  // z1: giriş milindeki (süren) dişli, z2: çıkış milindeki (sürülen, boşta dönen) dişli
  gears: [
    { name: '1', z1: 11, z2: 38, synchro: 'S1' },
    { name: '2', z1: 19, z2: 36, synchro: 'S1' },
    { name: '3', z1: 28, z2: 36, synchro: 'S2' },
    { name: '4', z1: 34, z2: 33, synchro: 'S2' },
    { name: '5', z1: 39, z2: 30, synchro: 'S3' },
  ],
  // Geri vites: araya ara dişli girer (yön değişir, oran değişmez); senkromeç yok
  reverse: { name: 'R', z1: 12, zIdler: 20, z2: 43, synchro: 'SR' },
  finalDrive: { z1: 16, z2: 61 },
  clutchCapacityFactor: 1.5, // debriyaj kapasitesi = 1,5 × motorun en yüksek torku
  efficiency: 0.95, // şanzıman + diferansiyel verimi
  inputInertia: 0.012, // giriş mili + debriyaj diski ataleti [kg·m²]
  syncTorque: 18, // senkromeç sürtünme torku [Nm] (giriş miline indirgenmiş)
};

// 4 ileri otomatik — Ravigneaux planet seti (VW 01M benzeri)
// Elemanlar: K1 (giriş → küçük güneş), K2 (giriş → büyük güneş), K3 (giriş → taşıyıcı),
// B1 (taşıyıcı freni), B2 (büyük güneş freni), F (taşıyıcı tek yönlü kavrama). Çıkış: çember dişli.
// Ön Ravigneaux setinin eleman tanımları (4, 5 ve 9 ileri ortak)
const RAVIGNEAUX_SETS = [
  { type: 'simple', s: 'S1', c: 'C', r: 'R', zs: 36, zr: 76, name: 'Ravigneaux: büyük güneş – uzun planet – çember' },
  { type: 'double', s: 'S2', c: 'C', r: 'R', zs: 28, zr: 76, name: 'Ravigneaux: küçük güneş – kısa + uzun planet – çember' },
];
const RAVIGNEAUX_ELEMENTS = {
  K1: { type: 'clutch', a: 'IN', b: 'S2', desc: 'Giriş → küçük güneş' },
  K2: { type: 'clutch', a: 'IN', b: 'S1', desc: 'Giriş → büyük güneş' },
  K3: { type: 'clutch', a: 'IN', b: 'C', desc: 'Giriş → taşıyıcı' },
  B1: { type: 'brake', m: 'C', desc: 'Taşıyıcı freni' },
  B2: { type: 'brake', m: 'S1', desc: 'Büyük güneş freni' },
  F: { type: 'brake', m: 'C', oneWay: true, desc: 'Tek yönlü kavrama (taşıyıcı)' },
};

const AUTO_4 = {
  id: 'otomatik4',
  type: 'automatic',
  speeds: 4,
  name: '4 ileri otomatik (tork konvertörlü, Ravigneaux planet setli)',
  teeth: { sunSmall: 28, sunLarge: 36, ring: 76, pinionShort: 16, pinionLong: 20 },
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R'],
    sets: RAVIGNEAUX_SETS,
    links: [],
    elements: RAVIGNEAUX_ELEMENTS,
    input: 'IN', output: 'R',
  },
  // Her vites için devrede olan elemanlar
  shiftTable: {
    P: [], R: ['K2', 'B1'], N: [],
    1: ['K1', 'F'], 2: ['K1', 'B2'], 3: ['K1', 'K3'], 4: ['K3', 'B2'],
  },
  forwardGears: [1, 2, 3, 4],
  finalDrive: { z1: 19, z2: 77 },
  converter: { stallRpm: 2300, stallTorqueRatio: 2.0, couplingSR: 0.86, lockupFromGear: 3, lockupMinKmh: 60 },
  // Vites geçiş haritası (motora göre ölçeklenir): büyütme türbin devri
  //   n_büyüt = rölanti × 2,0  (gaz kapalı)  …  kırmızı çizgi × 0,92 (tam gaz)
  // Küçültme: bir alt vitesteki devir n_büyüt × 0,72'nin altına düşerse (histerezis + gazla kickdown)
  shiftMap: { lowIdleFactor: 2.0, highRedlineFraction: 0.92, downFraction: 0.72 },
  shiftTime: 0.45, // vites geçiş süresi [s]
  efficiency: 0.92,
};

// Elektrikli araç: tek oranlı redüktör
const EV_REDUCTION = {
  id: 'redüktör',
  type: 'single',
  name: 'Tek oranlı redüktör (elektrikli araç)',
  ratio: 11.5,
  efficiency: 0.97,
};

// 5 ileri: Ravigneaux 4 ileri + arkada basit planet seti (azaltma 1,4 veya direkt 1:1)
// Arka set: çember ön setin çemberine bağlı (giriş), taşıyıcı çıkış; B3 güneşi tutar (azaltma),
// K4 güneşi taşıyıcıya kilitler (direkt).
const AUTO_5 = {
  ...AUTO_4,
  id: 'otomatik5',
  speeds: 5,
  name: '5 ileri otomatik (Ravigneaux + arka planet seti)',
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R', 'S3', 'C3', 'R3'],
    sets: [...RAVIGNEAUX_SETS, { type: 'simple', s: 'S3', c: 'C3', r: 'R3', zs: 28, zr: 70, zp: 21, name: 'Arka set: güneş 28 – planet 21 – çember 70' }],
    links: [['R', 'R3']],
    elements: {
      ...RAVIGNEAUX_ELEMENTS,
      B3: { type: 'brake', m: 'S3', desc: 'Arka güneş freni (azaltma)' },
      K4: { type: 'clutch', a: 'S3', b: 'C3', desc: 'Arka seti kilitler (1:1)' },
    },
    input: 'IN', output: 'C3',
  },
  rearSets: [{ name: 'Arka set', s: 'S3', c: 'C3', r: 'R3', brake: 'B3', lock: 'K4', zs: 28, zr: 70, zp: 21 }],
  shiftTable: {
    P: [], R: ['K2', 'B1', 'B3'], N: [],
    1: ['K1', 'F', 'B3'], 2: ['K1', 'B2', 'B3'], 3: ['K1', 'K3', 'B3'], 4: ['K1', 'K3', 'K4'], 5: ['K3', 'B2', 'K4'],
  },
  forwardGears: [1, 2, 3, 4, 5],
  finalDrive: { z1: 17, z2: 62 },
  converter: { ...AUTO_4.converter, lockupFromGear: 3 },
  shiftTime: 0.4,
};

// 9 ileri (yakın oranlı spor/yarış tipi): Ravigneaux + iki arka basit planet seti seri bağlı.
// Arka set C: azaltma 1,25 (güneş 18 / çember 72) veya 1:1; arka set D: azaltma 1,6 (33 / 55) veya 1:1.
// Toplam oran = ön oran × C × D → 9 ileri vites seçilmiştir. Temsili tasarımdır.
const AUTO_9 = {
  ...AUTO_4,
  id: 'otomatik9',
  speeds: 9,
  name: '9 ileri spor otomatik (üç planet grubu, yakın oranlı)',
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R', 'S3', 'C3', 'R3', 'S4', 'C4', 'R4'],
    sets: [
      ...RAVIGNEAUX_SETS,
      { type: 'simple', s: 'S3', c: 'C3', r: 'R3', zs: 18, zr: 72, zp: 27, name: 'Arka set C: güneş 18 – planet 27 – çember 72' },
      { type: 'simple', s: 'S4', c: 'C4', r: 'R4', zs: 33, zr: 55, zp: 11, name: 'Arka set D: güneş 33 – planet 11 – çember 55' },
    ],
    links: [['R', 'R3'], ['C3', 'R4']],
    elements: {
      ...RAVIGNEAUX_ELEMENTS,
      B3: { type: 'brake', m: 'S3', desc: 'Set C güneş freni (×1,25)' },
      K4: { type: 'clutch', a: 'S3', b: 'C3', desc: 'Set C kilit (1:1)' },
      B4: { type: 'brake', m: 'S4', desc: 'Set D güneş freni (×1,6)' },
      K5: { type: 'clutch', a: 'S4', b: 'C4', desc: 'Set D kilit (1:1)' },
    },
    input: 'IN', output: 'C4',
  },
  rearSets: [
    { name: 'Arka set C', s: 'S3', c: 'C3', r: 'R3', brake: 'B3', lock: 'K4', zs: 18, zr: 72, zp: 27 },
    { name: 'Arka set D', s: 'S4', c: 'C4', r: 'R4', brake: 'B4', lock: 'K5', zs: 33, zr: 55, zp: 11 },
  ],
  shiftTable: {
    P: [], R: ['K2', 'B1', 'K4', 'B4'], N: [],
    1: ['K1', 'F', 'K4', 'B4'], 2: ['K1', 'B2', 'B3', 'B4'], 3: ['K1', 'B2', 'K4', 'B4'],
    4: ['K1', 'K3', 'B3', 'B4'], 5: ['K1', 'K3', 'K4', 'B4'], 6: ['K1', 'K3', 'B3', 'K5'],
    7: ['K1', 'K3', 'K4', 'K5'], 8: ['K3', 'B2', 'B3', 'K5'], 9: ['K3', 'B2', 'K4', 'K5'],
  },
  forwardGears: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  finalDrive: { z1: 16, z2: 51 },
  converter: { ...AUTO_4.converter, lockupFromGear: 4, lockupMinKmh: 50 },
  shiftTime: 0.3,
};

const AUTOMATICS = { 4: AUTO_4, 5: AUTO_5, 9: AUTO_9 };

};
__defs["data/vehicles.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "getVehicle", { enumerable: true, get: () => getVehicle });
Object.defineProperty(__exports, "tireRadius", { enumerable: true, get: () => tireRadius });
Object.defineProperty(__exports, "VEHICLES", { enumerable: true, get: () => VEHICLES });
Object.defineProperty(__exports, "SURFACES", { enumerable: true, get: () => SURFACES });
// Araç verileri — gerçeğe yakın TEMSİLİ değerler.
// tire: [genişlik mm, yanak oranı %, jant inç]. weightFront: ön aksa düşen ağırlık oranı.

const VEHICLES = [
  { id: 'kompakt', name: 'Kompakt hatchback', mass: 1350, cd: 0.30, area: 2.2, crr: 0.011, tire: [225, 45, 17], wheelbase: 2.63, cgHeight: 0.55, weightFront: 0.61, drive: 'FWD', wheelInertia: 1.0 },
  { id: 'sedan', name: 'Orta sınıf sedan', mass: 1550, cd: 0.29, area: 2.3, crr: 0.011, tire: [235, 45, 18], wheelbase: 2.79, cgHeight: 0.56, weightFront: 0.59, drive: 'FWD', wheelInertia: 1.1 },
  { id: 'suv', name: 'SUV (dört çeker)', mass: 1850, cd: 0.35, area: 2.65, crr: 0.012, tire: [255, 45, 19], wheelbase: 2.84, cgHeight: 0.68, weightFront: 0.57, drive: 'AWD', wheelInertia: 1.4 },
  { id: 'spor', name: 'Süper spor (dört çeker)', mass: 1650, cd: 0.33, area: 1.95, crr: 0.012, tire: [285, 30, 20], wheelbase: 2.70, cgHeight: 0.45, weightFront: 0.43, drive: 'AWD', wheelInertia: 1.3 },
  { id: 'hiper', name: 'Hiper otomobil (dört çeker)', mass: 1990, cd: 0.36, area: 2.07, crr: 0.012, tire: [365, 31, 20], wheelbase: 2.71, cgHeight: 0.45, weightFront: 0.43, drive: 'AWD', wheelInertia: 1.8 },
  { id: 'elektrikli', name: 'Elektrikli kompakt (arkadan itiş)', mass: 1850, cd: 0.27, area: 2.36, crr: 0.010, tire: [215, 55, 18], wheelbase: 2.77, cgHeight: 0.52, weightFront: 0.47, drive: 'RWD', wheelInertia: 1.1 },
  { id: 'coupe', name: 'Hafif spor coupe (arkadan itiş)', mass: 1400, cd: 0.31, area: 1.95, crr: 0.011, tire: [255, 35, 19], wheelbase: 2.45, cgHeight: 0.47, weightFront: 0.45, drive: 'RWD', wheelInertia: 1.1 },
];

const SURFACES = [
  { id: 'kuru', name: 'Kuru asfalt', mu: 1.0 },
  { id: 'islak', name: 'Islak asfalt', mu: 0.7 },
  { id: 'kar', name: 'Kar', mu: 0.3 },
  { id: 'buz', name: 'Buz', mu: 0.1 },
];

function getVehicle(id) {
  return VEHICLES.find(v => v.id === id) || VEHICLES[0];
}

// Lastik yarıçapı [m]: jant yarıçapı + yanak yüksekliği; dinamik yarıçap ≈ %97'si
function tireRadius(tire) {
  const [w, ar, rim] = tire;
  return (0.97 * ((rim * 25.4) / 2 + (w * ar) / 100)) / 1000;
}

};
__defs["src/ui/shifter.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "hShifter", { enumerable: true, get: () => hShifter });
// H düzenli vites kolu (5 ileri + R). Düğmelere tıklanarak veya klavyeden (1–5, R, N) vites seçilir.
const { h } = __require("src/core/dom.js");

const LAYOUT = [
  ['1', 1, 1], ['3', 2, 1], ['5', 3, 1],
  ['N', 1, 2, 3],
  ['2', 1, 3], ['4', 2, 3], ['R', 3, 3],
];

function hShifter({ onSelect }) {
  const buttons = {};
  const grid = h('div', { class: 'hshift', role: 'group', 'aria-label': 'Vites kolu' });
  for (const [name, col, row, span] of LAYOUT) {
    const b = h('button', {
      type: 'button', class: `gear-btn${name === 'N' ? ' n' : ''}`,
      style: { gridColumn: span ? `${col} / span ${span}` : String(col), gridRow: String(row) },
      title: name === 'N' ? 'Boş (N)' : name === 'R' ? 'Geri vites (R)' : `${name}. vites`,
    }, name === 'N' ? 'N (boş)' : name);
    b.addEventListener('click', () => onSelect(name));
    buttons[name] = b;
    grid.appendChild(b);
  }
  return {
    el: grid,
    set(current, pending) {
      for (const [n, b] of Object.entries(buttons)) {
        b.classList.toggle('on', n === current);
        b.classList.toggle('pending', n === pending);
      }
    },
  };
}

};
__defs["src/render/gearboxSchematic.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawGearboxSchematic", { enumerable: true, get: () => drawGearboxSchematic });
// İki milli manuel şanzıman şeması (yandan kesit): motor → volan → debriyaj → giriş mili →
// dişli çiftleri → senkromeçler → çıkış mili → son tahrik → diferansiyel → akslar → tekerlekler.
// Dişliler yandan dikdörtgen olarak görünür; üzerlerindeki çizgiler dönüş hızıyla kayar.
const { fmt } = __require("src/core/format.js");
const { clamp } = __require("src/core/math.js");

const COL = {
  shaft: '#8794a3', input: '#5aa9ff', output: '#7ee0c3', idle: '#56657a', locked: '#ffd166',
  flow: 'rgba(255,160,60,0.9)', text: '#c9d4df', muted: '#8b98a5', body: '#1a222d',
};

// Dikdörtgen dişli (yandan görünüş) — hareketli diş çizgileriyle
function sideGear(ctx, x, yc, halfH, w, angle, color, edge, toothPx = 7) {
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, yc - halfH, w, halfH * 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w / 2, yc - halfH, w, halfH * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(13,17,23,0.45)';
  ctx.lineWidth = 2;
  const travel = (angle * halfH) % toothPx;
  for (let y = yc - halfH - toothPx + travel; y < yc + halfH + toothPx; y += toothPx) {
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y + 3); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - w / 2, yc - halfH, w, halfH * 2);
}

function drawGearboxSchematic(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const Hh = view.height;
  const gb = s.gb;
  const yIn = Hh * 0.24;
  const D = Hh * 0.25; // miller arası mesafe
  const yOut = yIn + D;
  const yDiff = yOut + Hh * 0.22;
  const xEng = 14;
  const xFly = 92;
  const xShaft0 = 128;
  const xEnd = W - 18;
  const gw = Math.max(10, Math.min(18, W / 60));
  const flowOn = s.flow;

  // Dişli yerleşimi: [1 S1 2] [3 S2 4] [5 S3] [R SR]
  const order = [['1', 'S1', '2'], ['3', 'S2', '4'], ['5', 'S3', null], ['R', 'SR', null]];
  const gStart = xShaft0 + 150;
  const groupW = (xEnd - gStart - 20) / 4;
  const pos = {};
  order.forEach((grp, gi) => {
    const x0 = gStart + gi * groupW + groupW * 0.18;
    const step = groupW * 0.3;
    grp.forEach((n, k) => { if (n) pos[n] = x0 + k * step; });
  });
  const allPairs = [...gb.gears, gb.reverse];
  const engagedName = s.gear !== 'N' ? s.gear : null;

  ctx.save();
  ctx.font = '11px system-ui, sans-serif';

  // Gövde (şanzıman kutusu)
  ctx.fillStyle = COL.body;
  ctx.strokeStyle = '#2a3544';
  ctx.beginPath();
  ctx.roundRect(xShaft0 + 40, yIn - D * 0.85, xEnd - xShaft0 - 30, yDiff - yIn + D * 1.45, 12);
  ctx.fill();
  ctx.stroke();

  // Motor
  ctx.fillStyle = '#2a3442';
  ctx.strokeStyle = '#56657a';
  ctx.beginPath(); ctx.roundRect(xEng, yIn - 46, 62, 92, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.fillText('MOTOR', xEng + 31, yIn - 8);
  ctx.fillStyle = s.running ? '#7ee0c3' : '#ff5c5c';
  ctx.fillText(`${fmt(s.engineRpm, 0)} d/dk`, xEng + 31, yIn + 10);

  // Volan + debriyaj
  const e = clamp(s.engagement, 0, 1);
  const gap = (1 - e) * 7;
  const fwH = D * 0.62;
  ctx.fillStyle = '#6b7889';
  ctx.fillRect(xFly - 7, yIn - fwH, 10, fwH * 2); // volan
  const slipGlow = s.slipping ? 'rgba(255,150,60,0.85)' : '#c98f5a';
  ctx.fillStyle = slipGlow;
  ctx.fillRect(xFly + 3 + gap * 0.5, yIn - fwH * 0.82, 5, fwH * 1.64); // disk balatası
  ctx.fillStyle = '#8794a3';
  ctx.fillRect(xFly + 8 + gap, yIn - fwH * 0.8, 6, fwH * 1.6); // baskı plakası
  if (s.slipping) {
    ctx.shadowColor = 'rgba(255,140,40,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(255,150,60,0.35)';
    ctx.fillRect(xFly - 2, yIn - fwH, 22, fwH * 2);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = COL.muted;
  ctx.fillText('Volan', xFly - 2, yIn - fwH - 16);
  ctx.fillText('Debriyaj', xFly + 18, yIn - fwH - 4);
  ctx.fillStyle = s.slipping ? '#ffb070' : e > 0.99 ? '#7ee0c3' : e < 0.01 ? '#ff7b7b' : '#f5b041';
  ctx.fillText(s.slipping ? 'KAYIYOR' : e > 0.99 ? 'BAĞLI' : e < 0.01 ? 'AYRIK' : 'KISMEN', xFly + 10, yIn + fwH + 14);

  // Güç akışı (arka plan parıltısı)
  if (flowOn && engagedName) {
    ctx.strokeStyle = 'rgba(255,160,60,0.35)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    const xg = pos[engagedName];
    ctx.beginPath();
    ctx.moveTo(xEng + 62, yIn); ctx.lineTo(xg, yIn); ctx.lineTo(xg, yOut);
    ctx.lineTo(xShaft0 + 52, yOut); ctx.lineTo(xShaft0 + 52, yDiff);
    ctx.moveTo(30, yDiff); ctx.lineTo(W - 30, yDiff);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  }

  // Giriş mili
  ctx.strokeStyle = COL.input;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(xFly + 14, yIn); ctx.lineTo(xEnd - 30, yIn); ctx.stroke();
  // Çıkış mili
  ctx.strokeStyle = COL.output;
  ctx.beginPath(); ctx.moveTo(xShaft0 + 30, yOut); ctx.lineTo(xEnd - 30, yOut); ctx.stroke();
  ctx.lineWidth = 1;

  // Dişli çiftleri
  for (const g of allPairs) {
    const x = pos[g.name];
    const isR = g.name === 'R';
    const sum = g.z1 + g.z2;
    const r1 = (D * g.z1) / sum;
    let r2 = (D * g.z2) / sum;
    const engaged = engagedName === g.name;
    const ang = s.angles.gears[g.name] || 0;
    if (isR) r2 *= 0.8; // geri vites: doğrudan kavramaz, ara dişli köprü olur
    sideGear(ctx, x, yIn, r1, gw, s.angles.input, COL.input, '#2b5f99');
    sideGear(ctx, x, yOut, r2, gw, ang, engaged ? COL.locked : '#6c7a8c', engaged ? '#ffe7a3' : '#3a4656');
    if (isR) {
      const rI = D * 0.22;
      sideGear(ctx, x + gw * 0.9, yIn + r1 + rI * 0.95, rI, gw * 0.8, s.angles.idler, '#b48cff', '#6d4fb3');
      ctx.fillStyle = '#b48cff';
      ctx.textAlign = 'left';
      ctx.fillText('ara dişli', x + gw * 1.6, yIn + r1 + rI);
    }
    ctx.fillStyle = engaged ? COL.locked : COL.text;
    ctx.textAlign = 'center';
    ctx.font = engaged ? '700 13px system-ui, sans-serif' : '600 12px system-ui, sans-serif';
    ctx.fillText(g.name, x, yIn - r1 - 8);
    ctx.font = '11px system-ui, sans-serif';
  }

  // Senkromeçler (göbek + kayan kovan)
  const syncs = { S1: ['1', '2'], S2: ['3', '4'], S3: ['5', null], SR: ['R', null] };
  for (const [name, [left, right]] of Object.entries(syncs)) {
    const x = pos[name];
    const hubH = D * 0.16;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(x - gw * 0.5, yOut - hubH, gw, hubH * 2);
    // Kovan konumu f: −1 sol dişliye kilitli, +1 sağ dişliye, 0 boşta; eşitleme sırasında arada
    const target = s.shift ? s.shift.target : null;
    const dist = Math.abs(pos[left] - x);
    let f = 0;
    if (engagedName === left) f = -1;
    else if (right && engagedName === right) f = 1;
    else if (target && (target === left || target === right)) f = (target === left ? -1 : 1) * (0.25 + 0.45 * (s.shift.progress || 0));
    const sleeveX = x + f * dist * 0.55;
    const active = f !== 0;
    ctx.fillStyle = active ? '#ffd166' : '#9aa7b5';
    ctx.fillRect(sleeveX - gw * 0.75, yOut - hubH - 6, gw * 1.5, hubH * 2 + 12);
    ctx.strokeStyle = '#0d1117';
    ctx.strokeRect(sleeveX - gw * 0.75, yOut - hubH - 6, gw * 1.5, hubH * 2 + 12);
    ctx.fillStyle = COL.muted;
    ctx.textAlign = 'center';
    ctx.fillText(name === 'SR' ? 'kavrama' : name, x, yOut - hubH - 12);
  }

  // Son tahrik pinyonu + diferansiyel çember dişlisi
  const xFd = xShaft0 + 52;
  const fd = gb.finalDrive;
  const dFd = yDiff - yOut;
  const rp = (dFd * fd.z1) / (fd.z1 + fd.z2);
  const rr = (dFd * fd.z2) / (fd.z1 + fd.z2);
  sideGear(ctx, xFd, yOut, rp, gw, s.angles.output, COL.output, '#3c8f78');
  sideGear(ctx, xFd, yDiff, rr, gw * 1.2, s.angles.ring, '#e0a458', '#8a6230');
  // Akslar ve tekerlekler
  ctx.strokeStyle = '#a0a9b5';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(40, yDiff); ctx.lineTo(W - 40, yDiff); ctx.stroke();
  ctx.lineWidth = 1;
  for (const xw of [22, W - 22]) {
    ctx.fillStyle = '#1f252d';
    ctx.strokeStyle = '#56657a';
    ctx.beginPath(); ctx.roundRect(xw - 12, yDiff - 34, 24, 68, 6); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(xw - 12, yDiff - 34, 24, 68); ctx.clip();
    ctx.strokeStyle = 'rgba(160,170,180,0.5)';
    const tr = (s.angles.wheel * 34) % 9;
    for (let y = yDiff - 43 + tr; y < yDiff + 43; y += 9) { ctx.beginPath(); ctx.moveTo(xw - 12, y); ctx.lineTo(xw + 12, y); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = COL.muted;
  ctx.textAlign = 'center';
  ctx.fillText('Sol tekerlek', 40, yDiff + 48);
  ctx.fillText('Sağ tekerlek', W - 46, yDiff + 48);
  ctx.textAlign = 'left';
  ctx.fillText(`Diferansiyel (son tahrik ${fd.z1}:${fd.z2})`, xFd + gw, yDiff + rr * 0.6);

  // Devir etiketleri
  ctx.textAlign = 'left';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = COL.input;
  ctx.fillText('Giriş mili', xFly + 26, yIn - 22);
  ctx.fillText(`${fmt(Math.abs(s.inputRpm), 0)} d/dk`, xFly + 26, yIn - 8);
  ctx.fillStyle = COL.output;
  ctx.fillText('Çıkış mili', xFd + gw * 0.8, yOut + 18);
  ctx.fillText(`${fmt(Math.abs(s.outputRpm), 0)} d/dk${s.outputRpm < -1 ? ' (geri)' : ''}`, xFd + gw * 0.8, yOut + 32);
  ctx.fillStyle = '#e0a458';
  ctx.fillText(`Tekerlek: ${fmt(Math.abs(s.wheelRpm), 0)} d/dk · ${fmt(Math.abs(s.kmh), 0)} km/h`, xFd + 54, yDiff + 22);
  ctx.restore();
}

};
__defs["src/render/gearDraw.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawGear", { enumerable: true, get: () => drawGear });
Object.defineProperty(__exports, "meshAngle", { enumerable: true, get: () => meshAngle });
Object.defineProperty(__exports, "rotationArrow", { enumerable: true, get: () => rotationArrow });
Object.defineProperty(__exports, "rpmLabel", { enumerable: true, get: () => rpmLabel });
// Dişli çizim yardımcıları (önden görünüş). Diş sayısı oranında yarıçap kullanılır.
const { TAU } = __require("src/core/math.js");
const { fmt } = __require("src/core/format.js");

// Dişli çiz: (cx, cy) merkez, rp: hatve (bölüm) dairesi yarıçapı, z: diş sayısı, angle: dönüş açısı [rad]
function drawGear(ctx, cx, cy, rp, z, angle, { fill = '#8794a3', edge = '#56657a', hub = '#3a4656', highlight = false, label = null } = {}) {
  const m = (2 * rp) / z; // modül (piksel)
  const ra = rp + m; // diş üstü
  const rf = Math.max(rp * 0.4, rp - 1.25 * m); // diş dibi
  const pitchA = TAU / z;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let k = 0; k < z; k++) {
    const a = k * pitchA;
    // Yamuk diş: dipte geniş, üstte dar
    const a0 = a - pitchA * 0.5;
    const a1 = a - pitchA * 0.27;
    const a2 = a - pitchA * 0.14;
    const a3 = a + pitchA * 0.14;
    const a4 = a + pitchA * 0.27;
    if (k === 0) ctx.moveTo(Math.cos(a0) * rf, Math.sin(a0) * rf);
    ctx.lineTo(Math.cos(a1) * rf, Math.sin(a1) * rf);
    ctx.lineTo(Math.cos(a2) * ra, Math.sin(a2) * ra);
    ctx.lineTo(Math.cos(a3) * ra, Math.sin(a3) * ra);
    ctx.lineTo(Math.cos(a4) * rf, Math.sin(a4) * rf);
    ctx.lineTo(Math.cos(a + pitchA * 0.5) * rf, Math.sin(a + pitchA * 0.5) * rf);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = highlight ? '#ffd166' : edge;
  ctx.lineWidth = highlight ? 2 : 1;
  ctx.stroke();
  // Göbek ve hafifletme delikleri
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.arc(0, 0, rp * 0.28, 0, TAU); ctx.fill();
  if (rp > 30) {
    ctx.fillStyle = 'rgba(13,17,23,0.55)';
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rp * 0.58, Math.sin(a) * rp * 0.58, rp * 0.13, 0, TAU); ctx.fill();
    }
  }
  // Dönüşü görmek için işaret
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rp * 0.3, 0); ctx.lineTo(rf * 0.95, 0); ctx.stroke();
  ctx.restore();
  if (label) {
    ctx.save();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx, cy + ra + 6);
    ctx.restore();
  }
}

// İki dişlinin dişlerinin birbirine geçmesi için ikinci dişlinin açısı.
// dir12: 1. dişliden 2.ye yön açısı. a1: 1. dişli açısı.
function meshAngle(a1, z1, z2, dir12) {
  return -(a1 - dir12) * (z1 / z2) + dir12 + Math.PI + Math.PI / z2;
}

// Dönüş yönü oku
function rotationArrow(ctx, cx, cy, r, ccw, color = '#7ee0c3') {
  if (ccw === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  const a0 = -Math.PI * 0.75;
  const a1 = -Math.PI * 0.25;
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  const tipA = ccw > 0 ? a0 : a1;
  const tx = cx + Math.cos(tipA) * r;
  const ty = cy + Math.sin(tipA) * r;
  const tang = tipA + (ccw > 0 ? -Math.PI / 2 : Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(tang) * 7, ty + Math.sin(tang) * 7);
  ctx.lineTo(tx + Math.cos(tang + 2.5) * 6, ty + Math.sin(tang + 2.5) * 6);
  ctx.lineTo(tx + Math.cos(tang - 2.5) * 6, ty + Math.sin(tang - 2.5) * 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function rpmLabel(rpm) {
  return `${fmt(Math.abs(rpm), 0)} d/dk`;
}

};
__defs["src/render/manualDetails.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawGearMesh", { enumerable: true, get: () => drawGearMesh });
Object.defineProperty(__exports, "drawSynchro", { enumerable: true, get: () => drawSynchro });
Object.defineProperty(__exports, "drawDifferential", { enumerable: true, get: () => drawDifferential });
// Manuel şanzıman ayrıntı çizimleri: dişli kavraması (önden), senkromeç kesiti, diferansiyel.
const { fmt } = __require("src/core/format.js");
const { clamp, TAU } = __require("src/core/math.js");
const { drawGear, meshAngle, rotationArrow } = __require("src/render/gearDraw.js");

// ---------- Dişli kavraması: kim kimi sürüyor ----------
function drawGearMesh(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const gb = s.gb;
  const name = s.showGear;
  const pair = name === 'R' ? gb.reverse : gb.gears.find(g => g.name === name);
  const fd = gb.finalDrive;
  ctx.save();
  ctx.font = '12px system-ui, sans-serif';
  const leftW = W * 0.6;
  const top = 26;
  const availH = Math.max(80, H - top - 36 - 56);
  const cy = top + availH / 2 + 4;
  const zBig = pair ? Math.max(pair.z2, pair.zIdler || 0) : 40;
  const zSum = pair ? pair.z1 + pair.z2 : 60;
  const Dp = Math.max(40, Math.min(leftW * 0.42, ((availH / 2) * 0.86 * zSum) / zBig));
  const a1 = s.angles.input;
  const inRpm = s.inputRpm;
  const T = s.engineTorque;
  let lines = [];
  if (pair) {
    const sum = pair.z1 + pair.z2;
    const r1 = (Dp * pair.z1) / sum;
    const r2 = (Dp * pair.z2) / sum;
    const x1 = leftW * 0.5 - (r1 + r2) / 2 + r1 * 0.2;
    if (name !== 'R') {
      const x2 = x1 + r1 + r2;
      const a2 = meshAngle(a1, pair.z1, pair.z2, 0);
      drawGear(ctx, x1, cy, r1, pair.z1, a1, { fill: '#5aa9ff', edge: '#2b5f99' });
      drawGear(ctx, x2, cy, r2, pair.z2, a2, { fill: s.engaged ? '#ffd166' : '#6c7a8c', edge: s.engaged ? '#b38f2e' : '#3a4656' });
      rotationArrow(ctx, x1, cy, r1 + 12, inRpm >= 0 ? -1 : 1);
      rotationArrow(ctx, x2, cy, r2 + 12, inRpm >= 0 ? 1 : -1);
      const outRpm = (inRpm * pair.z1) / pair.z2;
      label(ctx, x1, cy + r1 + 22, `Süren (giriş mili): ${pair.z1} diş`, `${fmt(Math.abs(inRpm), 0)} d/dk`, '#5aa9ff');
      label(ctx, x2, cy + r2 + 22, `Sürülen: ${pair.z2} diş`, `${fmt(Math.abs(outRpm), 0)} d/dk`, s.engaged ? '#ffd166' : '#c9d4df');
      lines = [
        `Oran = ${pair.z2} / ${pair.z1} = ${fmt(pair.z2 / pair.z1, 3)}`,
        `Devir: ${fmt(Math.abs(inRpm), 0)} × ${pair.z1}/${pair.z2} = ${fmt(Math.abs(outRpm), 0)} d/dk (yavaşlar, ters döner)`,
        `Tork: ${fmt(T, 0)} Nm × ${fmt(pair.z2 / pair.z1, 3)} ≈ ${fmt(T * pair.z2 / pair.z1, 0)} Nm (artar)`,
      ];
    } else {
      // Geri: süren → ara dişli → sürülen (yön düzelir → çıkış ters döner)
      const rI = (Dp * pair.zIdler) / (pair.z1 + pair.z2) * 0.9;
      const rD = (Dp * pair.z2) / (pair.z1 + pair.z2) * 0.8;
      const dirI = -0.5;
      const xIc = x1 + Math.cos(dirI) * (r1 + rI);
      const yIc = cy + Math.sin(dirI) * (r1 + rI);
      const dir2 = 0.6;
      const x2 = xIc + Math.cos(dir2) * (rI + rD);
      const y2 = yIc + Math.sin(dir2) * (rI + rD);
      const aI = meshAngle(a1, pair.z1, pair.zIdler, dirI);
      const a2 = meshAngle(aI, pair.zIdler, pair.z2, dir2);
      drawGear(ctx, x1, cy, r1, pair.z1, a1, { fill: '#5aa9ff', edge: '#2b5f99' });
      drawGear(ctx, xIc, yIc, rI, pair.zIdler, aI, { fill: '#b48cff', edge: '#6d4fb3' });
      drawGear(ctx, x2, y2, rD, pair.z2, a2, { fill: s.engaged ? '#ffd166' : '#6c7a8c', edge: '#3a4656' });
      rotationArrow(ctx, x1, cy, r1 + 10, inRpm >= 0 ? -1 : 1);
      rotationArrow(ctx, xIc, yIc, rI + 10, inRpm >= 0 ? 1 : -1, '#b48cff');
      rotationArrow(ctx, x2, y2, rD + 10, inRpm >= 0 ? -1 : 1);
      label(ctx, x1, cy + r1 + 20, `Süren: ${pair.z1} diş`, `${fmt(Math.abs(inRpm), 0)} d/dk`, '#5aa9ff');
      label(ctx, xIc, yIc - rI - 34, `Ara dişli: ${pair.zIdler} diş`, 'yönü çevirir', '#b48cff');
      label(ctx, x2, y2 + rD + 16, `Sürülen: ${pair.z2} diş`, `${fmt(Math.abs((inRpm * pair.z1) / pair.z2), 0)} d/dk`, '#ffd166');
      lines = [
        `Oran = ${pair.z2} / ${pair.z1} = ${fmt(pair.z2 / pair.z1, 3)} (ara dişli oranı değiştirmez)`,
        'Ara dişli dönüş yönünü bir kez daha çevirir → araç geri gider.',
      ];
    }
  }
  // Son tahrik
  const rightW = W - leftW;
  const fdx = leftW + rightW * 0.5;
  const rr = Math.max(20, Math.min(availH * 0.4, rightW * 0.34));
  const rp = (rr * fd.z1) / fd.z2;
  const ang = -2.2; // pinyon, çember dişlinin sol üstünde
  const yr = H - 56 - rr - 6;
  const xp = fdx + Math.cos(ang) * (rp + rr);
  const ypp = yr + Math.sin(ang) * (rp + rr);
  const aP = s.angles.output;
  const aR = meshAngle(aP, fd.z1, fd.z2, ang + Math.PI);
  drawGear(ctx, fdx, yr, rr, fd.z2, aR, { fill: '#e0a458', edge: '#8a6230' });
  drawGear(ctx, xp, ypp, rp, fd.z1, aP, { fill: '#7ee0c3', edge: '#3c8f78' });
  ctx.fillStyle = '#c9d4df';
  ctx.textAlign = 'right';
  ctx.fillText(`Son tahrik: ${fd.z1} → ${fd.z2} diş`, W - 8, 16);
  ctx.fillStyle = '#7ee0c3';
  ctx.fillText(`Pinyon (çıkış mili) ${fmt(Math.abs(s.outputRpm), 0)} d/dk`, W - 8, 32);
  ctx.fillStyle = '#e0a458';
  ctx.fillText(`Çember dişli ${fmt(Math.abs(s.wheelRpm), 0)} d/dk`, W - 8, 48);
  // Formül satırları
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d4df';
  ctx.font = '12px system-ui, sans-serif';
  const title = !pair ? '' : s.engaged ? `${name}. vites: güç bu dişli çiftinden geçiyor` : `${name}. vites çifti (kilitli değil — boşta dönüyor)`;
  ctx.fillStyle = s.engaged ? '#ffd166' : '#8b98a5';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(name === 'R' && s.engaged ? 'Geri vites: güç ara dişli üzerinden geçiyor' : title, 10, 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4df';
  lines.forEach((l, k) => ctx.fillText(l, 10, H - 12 - (lines.length - 1 - k) * 16));
  ctx.restore();
}

function label(ctx, x, y, t1, t2, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(t1, x, y);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  ctx.fillText(t2, x, y + 15);
}

// ---------- Senkromeç kesiti ----------
// s: { leftName, rightName, f (kovan: −1…1), leftRpm, rightRpm, shaftRpm, phase, dRpm }
function drawSynchro(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W / 2;
  const yAxis = H * 0.78;
  const u = Math.min(W / 16, H / 6.5);
  ctx.save();
  // Mil
  ctx.fillStyle = '#7ee0c3';
  ctx.fillRect(20, yAxis - u * 0.3, W - 40, u * 0.6);
  ctx.fillStyle = '#0f151d';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('çıkış mili', 26, yAxis + 4);
  // Göbek (mile kamalı)
  ctx.fillStyle = '#56657a';
  ctx.fillRect(cx - u * 0.9, yAxis - u * 2.0, u * 1.8, u * 1.7);
  // Dişliler (sol ve sağ)
  for (const side of [-1, 1]) {
    const gx = cx + side * u * 4.2;
    const name = side < 0 ? s.leftName : s.rightName;
    if (!name) continue;
    const engaged = (side < 0 && s.f <= -0.99) || (side > 0 && s.f >= 0.99);
    ctx.fillStyle = engaged ? '#ffd166' : '#6c7a8c';
    ctx.fillRect(gx - u * 1.1, yAxis - u * 4.2, u * 2.2, u * 3.9); // dişli gövdesi
    // Köpek dişleri (kavrama dişleri)
    ctx.fillStyle = engaged ? '#ffe7a3' : '#9aa7b5';
    const dogX = gx - side * u * 1.1;
    for (let k = 0; k < 4; k++) ctx.fillRect(dogX - (side > 0 ? u * 0.35 : 0), yAxis - u * 2.4 + k * u * 0.25, u * 0.35, u * 0.14);
    // Konik yüzey
    ctx.fillStyle = '#a7b2bf';
    ctx.beginPath();
    ctx.moveTo(dogX - side * u * 0.35, yAxis - u * 1.4);
    ctx.lineTo(dogX - side * u * 1.0, yAxis - u * 1.15);
    ctx.lineTo(dogX - side * u * 1.0, yAxis - u * 0.4);
    ctx.lineTo(dogX - side * u * 0.35, yAxis - u * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${name}. dişli`, gx, yAxis - u * 4.45);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`${fmt(Math.abs(side < 0 ? s.leftRpm : s.rightRpm), 0)} d/dk`, gx, yAxis - u * 2.3);
    // Senkron halkası (pirinç)
    const ringTouch = (side < 0 && s.f < -0.15) || (side > 0 && s.f > 0.15);
    const rx = cx + side * u * (ringTouch ? 2.35 : 1.75);
    ctx.fillStyle = ringTouch && !engaged ? '#ffb347' : '#c9a227';
    ctx.beginPath();
    ctx.moveTo(rx - u * 0.3, yAxis - u * 1.5);
    ctx.lineTo(rx + u * 0.3, yAxis - u * 1.5);
    ctx.lineTo(rx + side * u * 0.5, yAxis - u * 0.45);
    ctx.lineTo(rx - side * u * 0.1, yAxis - u * 0.45);
    ctx.closePath();
    ctx.fill();
    if (ringTouch && !engaged && Math.abs(s.dRpm) > 5) {
      ctx.fillStyle = 'rgba(255,170,60,0.6)';
      ctx.beginPath(); ctx.arc(rx + side * u * 0.3, yAxis - u * 0.95, u * 0.45, 0, TAU); ctx.fill();
    }
  }
  // Kayan kovan
  const sx = cx + clamp(s.f, -1, 1) * u * 2.6;
  ctx.fillStyle = Math.abs(s.f) > 0.01 ? '#ffd166' : '#b8c2cc';
  ctx.fillRect(sx - u * 1.0, yAxis - u * 2.65, u * 2.0, u * 0.7);
  ctx.strokeStyle = '#0d1117';
  ctx.strokeRect(sx - u * 1.0, yAxis - u * 2.65, u * 2.0, u * 0.7);
  // Vites çatalı
  ctx.strokeStyle = '#c9d4df';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx, yAxis - u * 2.65); ctx.lineTo(sx, yAxis - u * 3.9); ctx.lineTo(sx + u * 0.9, yAxis - u * 3.9); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#c9d4df';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('vites çatalı', sx + u, yAxis - u * 3.8);
  ctx.textAlign = 'center';
  ctx.fillText('kovan', sx, yAxis - u * 2.8);
  ctx.fillText('göbek', cx, yAxis - u * 0.15);
  // Aşama metni
  ctx.textAlign = 'left';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = s.phaseColor || '#e6edf3';
  ctx.fillText(s.phase, 10, 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  if (s.dRpm !== null && s.dRpm !== undefined) ctx.fillText(`Hız farkı (dişli − mil): ${fmt(s.dRpm, 0)} d/dk`, 10, 34);
  ctx.restore();
}

// ---------- Diferansiyel (üstten) ----------
// s: { carrierRpm, left, right, spider, angle, spiderAngle }
function drawDifferential(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W / 2;
  const cy = H * 0.5;
  const u = Math.min(W / 12, H / 6);
  ctx.save();
  // Akslar
  ctx.fillStyle = '#a0a9b5';
  ctx.fillRect(30, cy - u * 0.18, W - 60, u * 0.36);
  // Tekerlekler
  for (const [x, rpm] of [[22, s.left], [W - 22, s.right]]) {
    ctx.fillStyle = '#1f252d';
    ctx.strokeStyle = '#56657a';
    ctx.beginPath(); ctx.roundRect(x - 14, cy - u * 1.4, 28, u * 2.8, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${fmt(rpm, 0)} d/dk`, x < cx ? x + 50 : x - 50, cy - u * 1.2);
  }
  // Çember dişli ve kutu (taşıyıcı)
  ctx.fillStyle = '#e0a458';
  ctx.fillRect(cx - u * 2.1, cy - u * 2.2, u * 0.5, u * 4.4);
  ctx.strokeStyle = '#8a6230';
  ctx.strokeRect(cx - u * 2.1, cy - u * 2.2, u * 0.5, u * 4.4);
  ctx.strokeStyle = '#8794a3';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - u * 1.6, cy - u * 1.6, u * 3.2, u * 3.2);
  ctx.lineWidth = 1;
  // Aks (yan) dişlileri
  ctx.fillStyle = '#7ee0c3';
  for (const side of [-1, 1]) ctx.fillRect(cx + side * u * 1.0 - u * 0.25, cy - u * 0.9, u * 0.5, u * 1.8);
  // Örümcek (planet) dişliler: kendi eksenlerinde dönüş = fark
  for (const side of [-1, 1]) {
    const y = cy + side * u * 1.05;
    ctx.save();
    ctx.translate(cx, y);
    ctx.fillStyle = '#b48cff';
    ctx.beginPath(); ctx.arc(0, 0, u * 0.45, 0, TAU); ctx.fill();
    ctx.rotate(s.spiderAngle * side);
    ctx.strokeStyle = '#2a1f45';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-u * 0.4, 0); ctx.lineTo(u * 0.4, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#c9d4df';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('çember dişli', cx - u * 1.85, cy - u * 2.35);
  ctx.fillText('örümcek dişliler', cx + u * 0.2, cy + u * 1.95);
  ctx.fillText(`Ortalama: (${fmt(s.left, 0)} + ${fmt(s.right, 0)}) / 2 = ${fmt(s.carrierRpm, 0)} d/dk`, cx, H - 10);
  ctx.fillStyle = Math.abs(s.spider) > 1 ? '#b48cff' : '#8b98a5';
  ctx.fillText(Math.abs(s.spider) > 1 ? 'Virajda örümcek dişliler kendi ekseninde döner → tekerlekler farklı hızda' : 'Düz yolda örümcek dişliler dönmez, her şey birlikte döner', cx, 14);
  ctx.restore();
}

};
__defs["src/engine/turbo.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "turboTimeConstant", { enumerable: true, get: () => turboTimeConstant });
Object.defineProperty(__exports, "TurboState", { enumerable: true, get: () => TurboState });
// Turbo gecikmesi modeli (DOM'suz).
// Türbin hızlanması zaman aldığından şarj basıncı hedefe birinci dereceden gecikmeyle ulaşır:
//   τ_yükselme = 0,15 + 1,2·(1000/n)^1,5 s   (düşük devirde egzoz enerjisi az → daha yavaş)
//   τ_düşme   = 0,15 s (boşaltma valfi)
// Atmosfer basıncına kadar olan kısım (kelebek) anında gelir; sadece 1 barın üstü gecikir.
const { P_ATM, approach } = __require("src/core/math.js");
const { fastManifoldPressure, loadForManifoldPressure, fullLoadTorque, minTorque, mepToTorque } = __require("src/engine/torqueModel.js");

function turboTimeConstant(rpm) {
  return 0.15 + 1.2 * (1000 / Math.max(rpm, 600)) ** 1.5;
}

class TurboState {
  constructor(engine) {
    this.engine = engine;
    this.boost = 0; // gerçek şarj basıncı (atmosfer üstü) [Pa]
    this.target = 0;
  }

  // Dönen: bu andaki şarj basıncıyla ulaşılabilecek en yüksek yük (0–1)
  update(rpm, load, dt) {
    const e = this.engine;
    if (e.aspiration !== 'turbo') {
      this.boost = Math.max(0, fastManifoldPressure(e, rpm, load) - P_ATM);
      this.target = this.boost;
      return 1;
    }
    const mapTarget = fastManifoldPressure(e, rpm, load);
    this.target = Math.max(0, mapTarget - P_ATM);
    const tau = this.target > this.boost ? turboTimeConstant(rpm) : 0.15;
    this.boost = approach(this.boost, this.target, tau, dt);
    const mapActual = Math.min(mapTarget, P_ATM) + this.boost;
    let aMax = loadForManifoldPressure(e, rpm, Math.max(mapActual, Math.min(mapTarget, 0.98 * P_ATM)));
    if (e.type === 'diesel') {
      // Turbo basıncı olmadan da dizel, atmosferik dizel kadar (≈ 8 bar BMEP) tork verebilir
      const tNA = Math.min(fullLoadTorque(e, rpm), mepToTorque(e, 8e5));
      const tMin = minTorque(e, rpm);
      aMax = Math.max(aMax, (tNA - tMin) / (fullLoadTorque(e, rpm) - tMin));
    }
    return Math.max(aMax, 0);
  }

  get boostBar() {
    return this.boost / 1e5;
  }
}

};
__defs["src/gearbox/manual.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "gearRatio", { enumerable: true, get: () => gearRatio });
Object.defineProperty(__exports, "finalDriveRatio", { enumerable: true, get: () => finalDriveRatio });
Object.defineProperty(__exports, "selectedRatio", { enumerable: true, get: () => selectedRatio });
Object.defineProperty(__exports, "totalRatio", { enumerable: true, get: () => totalRatio });
Object.defineProperty(__exports, "speedFromRpm", { enumerable: true, get: () => speedFromRpm });
Object.defineProperty(__exports, "rpmFromSpeed", { enumerable: true, get: () => rpmFromSpeed });
Object.defineProperty(__exports, "gearSpeeds", { enumerable: true, get: () => gearSpeeds });
Object.defineProperty(__exports, "syncTime", { enumerable: true, get: () => syncTime });
Object.defineProperty(__exports, "gearList", { enumerable: true, get: () => gearList });
// Manuel şanzıman hesapları (DOM'suz).
//  - Dişli oranı: i = z_sürülen / z_süren. Hız oranı azalır, tork oranı aynı oranda artar.
//  - Toplam oran: i_toplam = i_vites · i_son
//  - Tekerlek devri: n_tekerlek = n_motor / i_toplam,  araç hızı v = ω_tekerlek · r
//  - İki milli şanzımanda tüm dişli çiftleri sürekli birbirine geçmiş halde döner;
//    senkromeç yalnızca seçilen dişliyi çıkış miline kilitler.
const { TAU } = __require("src/core/math.js");

function gearRatio(g) {
  return g.z2 / g.z1;
}

function finalDriveRatio(gb) {
  return gb.finalDrive.z2 / gb.finalDrive.z1;
}

// Vites adı → işaretli oran (geri viteste negatif). 'N' → 0
function selectedRatio(gb, gear) {
  if (gear === 'N' || gear === 0 || gear == null) return 0;
  if (gear === 'R') return -gearRatio(gb.reverse);
  const g = gb.gears.find(x => x.name === String(gear));
  return g ? gearRatio(g) : 0;
}

function totalRatio(gb, gear) {
  return selectedRatio(gb, gear) * finalDriveRatio(gb);
}

// Motor devrinden araç hızı [km/h]
function speedFromRpm(gb, gear, rpm, wheelRadius) {
  const i = totalRatio(gb, gear);
  if (!i) return 0;
  const wWheel = (rpm * TAU) / 60 / i;
  return wWheel * wheelRadius * 3.6;
}

// Araç hızından [km/h] motor devri
function rpmFromSpeed(gb, gear, kmh, wheelRadius) {
  const wWheel = kmh / 3.6 / wheelRadius;
  return (wWheel * totalRatio(gb, gear) * 60) / TAU;
}

// Belirli giriş devrinde (çıkış milinin dönüşüyle) her dişlinin devri.
// Giriş milindeki dişliler giriş devriyle, çıkış milindeki boşta dönen dişliler
// giriş_devri · z1/z2 ile döner (hepsi sürekli kavrama halindedir).
function gearSpeeds(gb, inputRpm, outputRpm) {
  const pairs = gb.gears.map(g => ({
    name: g.name, z1: g.z1, z2: g.z2, ratio: gearRatio(g),
    driveRpm: inputRpm,
    drivenRpm: (inputRpm * g.z1) / g.z2,
    shaftRpm: outputRpm,
  }));
  const r = gb.reverse;
  pairs.push({
    name: 'R', z1: r.z1, z2: r.z2, zIdler: r.zIdler, ratio: gearRatio(r),
    driveRpm: inputRpm,
    idlerRpm: -(inputRpm * r.z1) / r.zIdler,
    drivenRpm: (inputRpm * r.z1) / r.z2, // ara dişli sayesinde aynı yönde değil, ters yönde döner (işaret çizimde)
    shaftRpm: outputRpm,
  });
  return pairs;
}

// Senkromeç eşitleme süresi [s]: giriş mili ataleti × hız farkı / senkron torku
function syncTime(gb, deltaRadS) {
  return (gb.inputInertia * Math.abs(deltaRadS)) / gb.syncTorque;
}

// Vites listesi (gösterim için)
function gearList(gb) {
  return [...gb.gears.map(g => g.name), 'R'];
}

};
__defs["src/gearbox/planetary.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "simplePlanetRatio", { enumerable: true, get: () => simplePlanetRatio });
Object.defineProperty(__exports, "simplePlanetSpin", { enumerable: true, get: () => simplePlanetSpin });
Object.defineProperty(__exports, "solveRavigneaux", { enumerable: true, get: () => solveRavigneaux });
Object.defineProperty(__exports, "ravigneauxRatio", { enumerable: true, get: () => ravigneauxRatio });
Object.defineProperty(__exports, "ravigneauxPlanetSpins", { enumerable: true, get: () => ravigneauxPlanetSpins });
Object.defineProperty(__exports, "solveGearset", { enumerable: true, get: () => solveGearset });
Object.defineProperty(__exports, "gearsetRatio", { enumerable: true, get: () => gearsetRatio });
Object.defineProperty(__exports, "gearsetDof", { enumerable: true, get: () => gearsetDof });
Object.defineProperty(__exports, "ELEMENTS", { enumerable: true, get: () => ELEMENTS });
// Planet dişli setleri (DOM'suz).
// Basit planet seti için Willis denklemi:   Zs·ωs + Zr·ωr − (Zs + Zr)·ωc = 0
//   (s: güneş, r: çember, c: taşıyıcı). Planetin taşıyıcıya göre dönüşü: ωp − ωc = −(ωs − ωc)·Zs/Zp
// Ravigneaux seti (iki güneş, kısa + uzun planetler, tek çember, ortak taşıyıcı):
//   Büyük güneş S1 – uzun planet – çember (tek planetli yol):  Zs1·ωs1 + Zr·ωr − (Zs1 + Zr)·ωc = 0
//   Küçük güneş S2 – kısa – uzun – çember (çift planetli yol): Zs2·ωs2 − Zr·ωr − (Zs2 − Zr)·ωc = 0
// Kavrama (iki eleman birlikte döner) ve fren (eleman sabit) kısıtları eklenip doğrusal sistem çözülür.
const { solveLinear } = __require("src/core/math.js");

// Basit planet seti: giriş ve sabit eleman verilince çıkış oranı (ω_giriş / ω_çıkış).
// members: 's' | 'c' | 'r'
function simplePlanetRatio(zs, zr, input, held) {
  const out = ['s', 'c', 'r'].find(m => m !== input && m !== held);
  if (!out || input === held) return null;
  const idx = { s: 0, r: 1, c: 2 };
  // Bilinmeyenler [ωs, ωr, ωc]; giriş = 1, sabit = 0
  const A = [[zs, zr, -(zs + zr)], [0, 0, 0], [0, 0, 0]];
  const b = [0, 1, 0];
  A[1][idx[input]] = 1;
  A[2][idx[held]] = 1;
  const x = solveLinear(A, b);
  if (!x) return null;
  const wOut = x[idx[out]];
  return { output: out, ratio: 1 / wOut, speeds: { s: x[0], r: x[1], c: x[2] } };
}

function simplePlanetSpin(zs, zp, ws, wc) {
  return wc - ((ws - wc) * zs) / zp;
}

// Ravigneaux + elemanlar. Bilinmeyenler: [IN, S1, S2, C, R]
const IDX = { IN: 0, S1: 1, S2: 2, C: 3, R: 4 };
const ELEMENTS = {
  K1: { type: 'clutch', a: 'IN', b: 'S2', name: 'K1', desc: 'Giriş → küçük güneş' },
  K2: { type: 'clutch', a: 'IN', b: 'S1', name: 'K2', desc: 'Giriş → büyük güneş' },
  K3: { type: 'clutch', a: 'IN', b: 'C', name: 'K3', desc: 'Giriş → taşıyıcı' },
  B1: { type: 'brake', m: 'C', name: 'B1', desc: 'Taşıyıcı freni' },
  B2: { type: 'brake', m: 'S1', name: 'B2', desc: 'Büyük güneş freni' },
  F: { type: 'brake', m: 'C', name: 'F', desc: 'Tek yönlü kavrama (taşıyıcı)' },
};

// Devredeki elemanlar ve bilinen bir hız ile tüm eleman hızlarını çözer.
// known: { member: 'R' | 'IN', value }
function solveRavigneaux(teeth, engaged, known) {
  const { sunSmall: zs2, sunLarge: zs1, ring: zr } = teeth;
  const rows = [];
  const rhs = [];
  const row = () => [0, 0, 0, 0, 0];
  let r1 = row(); r1[IDX.S1] = zs1; r1[IDX.R] = zr; r1[IDX.C] = -(zs1 + zr); rows.push(r1); rhs.push(0);
  let r2 = row(); r2[IDX.S2] = zs2; r2[IDX.R] = -zr; r2[IDX.C] = -(zs2 - zr); rows.push(r2); rhs.push(0);
  const seen = new Set();
  for (const name of engaged) {
    const el = ELEMENTS[name];
    if (!el) continue;
    const key = el.type === 'brake' ? `b${el.m}` : `c${el.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const r = row();
    if (el.type === 'brake') r[IDX[el.m]] = 1;
    else { r[IDX[el.a]] = 1; r[IDX[el.b]] = -1; }
    rows.push(r);
    rhs.push(0);
  }
  const rk = row(); rk[IDX[known.member]] = 1; rows.push(rk); rhs.push(known.value);
  if (rows.length !== 5) return null;
  const x = solveLinear(rows, rhs);
  if (!x) return null;
  return { IN: x[0], S1: x[1], S2: x[2], C: x[3], R: x[4] };
}

// Vites oranı (giriş / çıkış) — çıkış: çember dişli
function ravigneauxRatio(teeth, engaged) {
  const sol = solveRavigneaux(teeth, engaged, { member: 'R', value: 1 });
  return sol ? sol.IN : null;
}

// Planetlerin kendi eksenleri etrafındaki dönüşleri (görsel için)
function ravigneauxPlanetSpins(teeth, sp) {
  const { sunSmall: zs2, ring: zr, pinionShort: zps, pinionLong: zpl } = teeth;
  const wLong = sp.C + ((sp.R - sp.C) * zr) / zpl; // uzun planet çembere içten geçer (aynı yön)
  const wShort = sp.C - ((sp.S2 - sp.C) * zs2) / zps; // kısa planet küçük güneşe dıştan geçer
  return { long: wLong, short: wShort };
}

// ---------- Genel planet dişli takımı çözücüsü ----------
// def = {
//   members: ['IN', 'S1', ...],                       // dönen elemanlar (bilinmeyen hızlar)
//   sets: [{ type: 'simple'|'double', s, c, r, zs, zr, zp?, name }],  // her set bir Willis denklemi
//   links: [['R', 'R3'], ...],                        // kalıcı mil bağlantıları (eşit hız)
//   elements: { K1: { type: 'clutch', a, b }, B1: { type: 'brake', m }, F: { type: 'brake', m, oneWay: true } },
//   input: 'IN', output: 'R',
// }
//  simple (tek planetli):  Zs·ωs + Zr·ωr − (Zs + Zr)·ωc = 0
//  double (çift planetli): Zs·ωs − Zr·ωr − (Zs − Zr)·ωc = 0
function solveGearset(def, engaged, known) {
  const idx = Object.fromEntries(def.members.map((m, i) => [m, i]));
  const n = def.members.length;
  const rows = [];
  const rhs = [];
  const add = (coef, b = 0) => {
    const r = new Array(n).fill(0);
    for (const [m, v] of Object.entries(coef)) r[idx[m]] += v;
    rows.push(r);
    rhs.push(b);
  };
  for (const st of def.sets) {
    if (st.type === 'double') add({ [st.s]: st.zs, [st.r]: -st.zr, [st.c]: -(st.zs - st.zr) });
    else add({ [st.s]: st.zs, [st.r]: st.zr, [st.c]: -(st.zs + st.zr) });
  }
  for (const [a, b] of def.links || []) add({ [a]: 1, [b]: -1 });
  const seen = new Set();
  for (const name of engaged) {
    const el = def.elements[name];
    if (!el) continue;
    const key = el.type === 'brake' ? `b:${el.m}` : `c:${[el.a, el.b].sort().join('-')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (el.type === 'brake') add({ [el.m]: 1 });
    else add({ [el.a]: 1, [el.b]: -1 });
  }
  add({ [known.member]: 1 }, known.value);
  if (rows.length !== n) return null;
  const x = solveLinear(rows, rhs);
  if (!x) return null;
  return Object.fromEntries(def.members.map((m, i) => [m, x[i]]));
}

// Toplam oran = ω_giriş / ω_çıkış
function gearsetRatio(def, engaged) {
  const sol = solveGearset(def, engaged, { member: def.output, value: 1 });
  return sol ? sol[def.input] : null;
}

// Kontrol: belirli bir eleman listesiyle sistem tam belirli mi?
function gearsetDof(def) {
  return def.members.length - def.sets.length - (def.links || []).length;
}

};
__defs["src/gearbox/automatic.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "elementNames", { enumerable: true, get: () => elementNames });
Object.defineProperty(__exports, "autoGearRatios", { enumerable: true, get: () => autoGearRatios });
Object.defineProperty(__exports, "autoFinalDrive", { enumerable: true, get: () => autoFinalDrive });
Object.defineProperty(__exports, "upshiftRpm", { enumerable: true, get: () => upshiftRpm });
Object.defineProperty(__exports, "downshiftRpmInLower", { enumerable: true, get: () => downshiftRpmInLower });
Object.defineProperty(__exports, "shiftSpeedKmh", { enumerable: true, get: () => shiftSpeedKmh });
Object.defineProperty(__exports, "topGear", { enumerable: true, get: () => topGear });
Object.defineProperty(__exports, "AutomaticController", { enumerable: true, get: () => AutomaticController });
Object.defineProperty(__exports, "ELEMENT_NAMES", { enumerable: true, get: () => ELEMENT_NAMES });
Object.defineProperty(__exports, "SOLENOIDS", { enumerable: true, get: () => SOLENOIDS });
// Otomatik şanzıman kontrol mantığı (DOM'suz): vites seçici (P R N D M), vites geçiş haritası,
// geçiş evreleri (doldurma → tork fazı → atalet fazı), kilitleme kavraması ve sadeleştirilmiş hidrolik.
const { clamp, lerp } = __require("src/core/math.js");
const { gearsetRatio, solveGearset } = __require("src/gearbox/planetary.js");

const ELEMENT_NAMES = ['K1', 'K2', 'K3', 'B1', 'B2', 'F'];

// Şanzımandaki tüm kavrama/fren adları (4 ileride ELEMENT_NAMES ile aynı)
function elementNames(gb) {
  return Object.keys(gb.gearset.elements);
}

function autoGearRatios(gb) {
  const out = {};
  for (const g of [...gb.forwardGears, 'R']) out[g] = gearsetRatio(gb.gearset, gb.shiftTable[g]);
  return out;
}

function autoFinalDrive(gb) {
  return gb.finalDrive.z2 / gb.finalDrive.z1;
}

// Vites büyütme devri [d/dk] (türbin): gaz arttıkça daha yüksek devirde büyütülür
function upshiftRpm(gb, engine, thr) {
  const m = gb.shiftMap;
  const t = clamp(thr, 0, 1) ** 1.2;
  return lerp(engine.idleRpm * m.lowIdleFactor, engine.redline * m.highRedlineFraction, t);
}

// Küçültme: bir alt vitese geçince devir, büyütme devrinin %72'sinin altında kalacaksa
function downshiftRpmInLower(gb, engine, thr) {
  return upshiftRpm(gb, engine, thr) * gb.shiftMap.downFraction;
}

// Harita çizimi için: vites geçiş hızı [km/h]
function shiftSpeedKmh(rpm, ratio, fd, wheelRadius) {
  return ((rpm / (ratio * fd)) * 2 * Math.PI * wheelRadius * 3.6) / 60;
}

// Solenoid tablosu (TCU'nun açıp kapattığı vites solenoidleri) — temsili
const SOLENOIDS = { 1: [1, 0], 2: [1, 1], 3: [0, 1], 4: [0, 0], R: [0, 0], P: [0, 0], N: [0, 0] };

function topGear(gb) {
  return gb.forwardGears[gb.forwardGears.length - 1];
}

class AutomaticController {
  constructor(gb) {
    this.gb = gb;
    this.ratios = autoGearRatios(gb);
    this.fd = autoFinalDrive(gb);
    this.reset();
  }

  reset() {
    this.selector = 'P';
    this.gear = 1;
    this.shift = null; // { from, to, t, dur }
    this.lastShiftT = -10;
    this.time = 0;
    this.tccCmd = false;
    this.thrFilt = 0;
    this.manualMode = false;
    this.messages = [];
  }

  // Seçici kolu. state: { v (m/s), brake }
  requestSelector(pos, state) {
    const v = state.v;
    if (pos === this.selector) return { ok: true };
    if (this.selector === 'P' && state.brake < 0.1 && pos !== 'P') {
      return { ok: false, message: 'P konumundan çıkmak için frene bas (vites kilidi).' };
    }
    if (pos === 'P' && Math.abs(v) > 1) return { ok: false, message: 'Araç hareket halindeyken P\'ye alınamaz (park mandalı kırılır).' };
    if (pos === 'R' && v > 1.5) return { ok: false, message: 'İleri giderken R\'ye alınamaz. Önce dur.' };
    if ((pos === 'D' || pos === 'M') && v < -1.5) return { ok: false, message: 'Geri giderken D\'ye almak için önce dur.' };
    this.selector = pos;
    this.manualMode = pos === 'M';
    if (pos === 'D' || pos === 'M') {
      const wheelRpm = state.wheelRpm || 0;
      this.gear = this.bestGear(Math.abs(wheelRpm) * this.ratios[1] * this.fd);
      this.shift = null;
    }
    return { ok: true };
  }

  // Mevcut hızda uygun vites (D'ye alınırken)
  bestGear(turbineRpmInFirst) {
    let g = 1;
    while (g < topGear(this.gb) && turbineRpmInFirst * (this.ratios[g] / this.ratios[1]) > (this.engine ? upshiftRpm(this.gb, this.engine, this.thrFilt) : 2500)) g++;
    return g;
  }

  // M modunda + / −
  manualShift(dir, rpmNow, redline = 6000) {
    if (this.selector !== 'M' || this.shift) return { ok: false };
    const to = this.gear + dir;
    if (to < 1 || to > topGear(this.gb)) return { ok: false };
    if (dir < 0 && rpmNow * (this.ratios[to] / this.ratios[this.gear]) > redline) {
      return { ok: false, message: 'Küçültme reddedildi: motor aşırı devre çıkardı.' };
    }
    this.startShift(to);
    return { ok: true };
  }

  startShift(to) {
    this.shift = { from: this.gear, to, t: 0, dur: this.gb.shiftTime };
    this.lastShiftT = this.time;
  }

  // Her karede çağrılır. s: { kmh, throttle, rpm, redline }
  update(dt, s) {
    this.time += dt;
    this.thrFilt += (s.throttle - this.thrFilt) * Math.min(1, dt / 0.3);
    if (this.shift) {
      this.shift.t += dt;
      if (this.shift.t >= this.shift.dur) {
        this.gear = this.shift.to;
        this.shift = null;
      }
    } else if (this.selector === 'D' && this.time - this.lastShiftT > 0.8 && this.engine) {
      // Gaz hızlı basılınca (kickdown) filtre beklenmez
      const thr = Math.max(this.thrFilt, s.throttle > 0.9 ? s.throttle : 0);
      const nT = Math.abs(s.rpmTurbine);
      const nUp = upshiftRpm(this.gb, this.engine, thr);
      const nLower = this.gear > 1 ? nT * (this.ratios[this.gear - 1] / this.ratios[this.gear]) : Infinity;
      if (this.gear < topGear(this.gb) && nT > nUp) this.startShift(this.gear + 1);
      else if (this.gear > 1 && nLower < downshiftRpmInLower(this.gb, this.engine, thr)) this.startShift(this.gear - 1);
    } else if (this.selector === 'M' && !this.shift) {
      // Manuel modda: kırmızı çizgide otomatik büyütme yok; çok düşük devirde otomatik küçültme
      if (this.gear > 1 && s.rpmTurbine < 1000) this.startShift(this.gear - 1);
    }
    // Kilitleme kavraması: 3. vitesten itibaren, yeterli hızda, vites geçişi yokken ve tam gaz değilken
    const conv = this.gb.converter;
    this.tccCmd = (this.selector === 'D' || this.selector === 'M') && !this.shift && this.gear >= conv.lockupFromGear &&
      Math.abs(s.kmh) >= conv.lockupMinKmh && s.throttle < 0.85;
  }

  get drive() {
    return this.selector === 'D' || this.selector === 'M' || this.selector === 'R';
  }

  // Etkin toplam oran (işaretli, son tahrik dahil). Geçişin atalet fazında eski → yeni oran.
  effectiveRatio() {
    if (this.selector === 'P' || this.selector === 'N') return 0;
    if (this.selector === 'R') return this.ratios.R * this.fd; // ratios.R zaten negatif (ters yön)
    if (!this.shift) return this.ratios[this.gear] * this.fd;
    const p = this.shiftPhase();
    const x = p.name === 'atalet' ? p.progress : p.name === 'bitti' ? 1 : 0;
    return lerp(this.ratios[this.shift.from], this.ratios[this.shift.to], x) * this.fd;
  }

  shiftPhase() {
    if (!this.shift) return { name: 'yok', progress: 0 };
    const f = this.shift.t / this.shift.dur;
    if (f < 0.3) return { name: 'doldurma', progress: f / 0.3 };
    if (f < 0.5) return { name: 'tork', progress: (f - 0.3) / 0.2 };
    if (f < 1) return { name: 'atalet', progress: (f - 0.5) / 0.5 };
    return { name: 'bitti', progress: 1 };
  }

  // Vites geçişinde motor torku azaltma (yumuşak geçiş için)
  torqueFactor() {
    const p = this.shiftPhase();
    if (p.name === 'atalet' && this.shift.to > this.shift.from) return 0.55;
    return 1;
  }

  currentGearLabel() {
    if (this.selector === 'P' || this.selector === 'N' || this.selector === 'R') return this.selector;
    return this.shift ? `${this.shift.from}→${this.shift.to}` : String(this.gear);
  }

  // Elemanların doluluk/basınç oranı (0–1) — görsel ve hidrolik şema için
  elementPressures() {
    const table = this.gb.shiftTable;
    const p = {};
    elementNames(this.gb).forEach(e => { p[e] = 0; });
    const key = this.selector === 'D' || this.selector === 'M' ? this.gear : this.selector;
    if (!this.shift) {
      (table[key] || []).forEach(e => { p[e] = 1; });
      return p;
    }
    const from = table[this.shift.from];
    const to = table[this.shift.to];
    const f = this.shift.t / this.shift.dur;
    const onRamp = clamp(f / 0.5, 0, 1); // dolum + tork fazında yükselir
    const offRamp = 1 - clamp((f - 0.3) / 0.25, 0, 1);
    elementNames(this.gb).forEach(e => {
      const inF = from.includes(e);
      const inT = to.includes(e);
      if (inF && inT) p[e] = 1;
      else if (inF) p[e] = offRamp;
      else if (inT) p[e] = onRamp;
    });
    return p;
  }

  // Hat basıncı [bar]: tork ihtiyacına göre artar
  linePressure(throttle) {
    if (this.selector === 'P' || this.selector === 'N') return 4;
    return 5 + 11 * clamp(throttle, 0, 1) + (this.selector === 'R' ? 3 : 0);
  }

  // Solenoid durumları: 4 ileride iki vites solenoidi (ikili kod tablosu); 5/9 ileride
  // her kavrama/fren için doğrudan basınç kontrol solenoidi (modern şanzımanlarda olduğu gibi).
  solenoids() {
    if (this.gb.speeds === 4 || !this.gb.speeds) {
      const k = this.selector === 'D' || this.selector === 'M' ? (this.shift ? this.shift.to : this.gear) : this.selector;
      const v = SOLENOIDS[k] || [0, 0];
      return [{ name: 'S1', on: !!v[0] }, { name: 'S2', on: !!v[1] }];
    }
    const p = this.elementPressures();
    return elementNames(this.gb).filter(e => e !== 'F').map(e => ({ name: e, on: p[e] > 0.5 }));
  }

  // Planet elemanlarının hızları (giriş = türbin devri)
  memberSpeeds(turbineRpm, outputRpm) {
    const key = this.selector === 'D' || this.selector === 'M' ? this.gear : this.selector;
    const els = this.gb.shiftTable[key] || [];
    const def = this.gb.gearset;
    const sol = els.length ? solveGearset(def, els, { member: def.output, value: outputRpm }) : null;
    if (sol) return sol;
    // Boşta: elemanlar serbest; gösterim için giriş türbinle, çıkış araçla döner, diğerleri 0 kabul edilir
    const z = Object.fromEntries(def.members.map(m => [m, 0]));
    z[def.input] = turbineRpm;
    z[def.output] = outputRpm;
    return z;
  }
}

};
__defs["src/gearbox/torqueConverter.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "makeConverter", { enumerable: true, get: () => makeConverter });
Object.defineProperty(__exports, "torqueRatio", { enumerable: true, get: () => torqueRatio });
Object.defineProperty(__exports, "capacity", { enumerable: true, get: () => capacity });
Object.defineProperty(__exports, "converterTorques", { enumerable: true, get: () => converterTorques });
// Tork konvertörü modeli (DOM'suz).
//  Hız oranı:      SR = n_türbin / n_pompa
//  Pompa torku:    T_p = C(SR) · n_p²     (C = 1/K², K: kapasite faktörü [d/dk/√Nm])
//                  C(SR) = C0 · (1 − SR⁸)  → SR = 1'de tork iletilmez
//  Tork oranı:     TR = TR0 − (TR0 − 1)·SR/SR_k   (SR < SR_k, tork artırma bölgesi)
//                  TR = 1                          (SR ≥ SR_k, hidrolik kavrama bölgesi)
//  Türbin torku:   T_t = TR · T_p,   verim η = TR · SR
//  Geri akış (motor freni, SR > 1): T_p = −0,5·C0·(n_t² − n_p²)
//  C0, durma (stall) devrinde motorun tam yük torkuna eşitlenerek bulunur: C0 = T_tam(n_stall) / n_stall²

function makeConverter(spec, stallTorque) {
  const nS = spec.stallRpm;
  return {
    C0: stallTorque / (nS * nS),
    TR0: spec.stallTorqueRatio,
    SRc: spec.couplingSR,
    stallRpm: nS,
  };
}

function torqueRatio(conv, sr) {
  if (sr >= conv.SRc) return 1;
  return conv.TR0 - ((conv.TR0 - 1) * Math.max(0, sr)) / conv.SRc;
}

function capacity(conv, sr) {
  const x = Math.min(Math.max(sr, 0), 1);
  return conv.C0 * (1 - x ** 8);
}

// n_p, n_t [d/dk] → { pump, turbine (Nm), sr, tr, eff, K }
function converterTorques(conv, np, nt) {
  if (np <= 1) return { pump: 0, turbine: 0, sr: 0, tr: torqueRatio(conv, 0), eff: 0, K: Infinity };
  const sr = nt / np;
  if (sr <= 1) {
    const C = capacity(conv, sr);
    const tp = C * np * np;
    const tr = torqueRatio(conv, sr);
    return { pump: tp, turbine: tp * tr, sr, tr, eff: tr * Math.max(sr, 0), K: C > 0 ? 1 / Math.sqrt(C) : Infinity };
  }
  const tp = -0.5 * conv.C0 * (nt * nt - np * np);
  return { pump: tp, turbine: tp, sr, tr: 1, eff: 0, K: Infinity };
}

};
__defs["src/vehicle/vehicle.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "aeroDrag", { enumerable: true, get: () => aeroDrag });
Object.defineProperty(__exports, "rollingResistance", { enumerable: true, get: () => rollingResistance });
Object.defineProperty(__exports, "gradeForce", { enumerable: true, get: () => gradeForce });
Object.defineProperty(__exports, "tireForceFactor", { enumerable: true, get: () => tireForceFactor });
Object.defineProperty(__exports, "tireForceSlope", { enumerable: true, get: () => tireForceSlope });
Object.defineProperty(__exports, "slipRatio", { enumerable: true, get: () => slipRatio });
Object.defineProperty(__exports, "axleLoads", { enumerable: true, get: () => axleLoads });
Object.defineProperty(__exports, "wheelRadiusOf", { enumerable: true, get: () => wheelRadiusOf });
Object.defineProperty(__exports, "driveWheelInertia", { enumerable: true, get: () => driveWheelInertia });
Object.defineProperty(__exports, "brakeShareDrive", { enumerable: true, get: () => brakeShareDrive });
Object.defineProperty(__exports, "roadLoad", { enumerable: true, get: () => roadLoad });
Object.defineProperty(__exports, "RHO_AIR", { enumerable: true, get: () => RHO_AIR });
Object.defineProperty(__exports, "TIRE_B", { enumerable: true, get: () => TIRE_B });
Object.defineProperty(__exports, "TIRE_C", { enumerable: true, get: () => TIRE_C });
// Araç boyuna dinamiği yardımcıları (DOM'suz).
//  Aerodinamik direnç: F_a = ½·ρ·Cd·A·v²   (ρ = 1,2 kg/m³)
//  Yuvarlanma direnci: F_r = Crr·m·g·cosθ
//  Eğim direnci:       F_e = m·g·sinθ
//  Lastik çekişi (sadeleştirilmiş Pacejka "sihirli formül"):
//        F_x = μ·N·sin(C·atan(B·s)),  B = 12, C = 1,5  →  tepe ≈ %14 kaymada, tam patinajda ≈ %79
//  Ağırlık transferi: ΔN = m·a·h / L (hızlanırken arka aksa)
const { G, clamp } = __require("src/core/math.js");
const { tireRadius } = __require("data/vehicles.js");

const RHO_AIR = 1.2;
const TIRE_B = 12;
const TIRE_C = 1.5;

function aeroDrag(veh, v) {
  return 0.5 * RHO_AIR * veh.cd * veh.area * v * Math.abs(v);
}

function rollingResistance(veh, v, gradeRad = 0) {
  return veh.crr * veh.mass * G * Math.cos(gradeRad) * Math.tanh(v / 0.3);
}

function gradeForce(veh, gradeRad) {
  return veh.mass * G * Math.sin(gradeRad);
}

function tireForceFactor(slip) {
  return Math.sin(TIRE_C * Math.atan(TIRE_B * slip));
}

// d(faktör)/d(kayma)
function tireForceSlope(slip) {
  const x = TIRE_B * slip;
  return (Math.cos(TIRE_C * Math.atan(x)) * TIRE_C * TIRE_B) / (1 + x * x);
}

function slipRatio(wheelSpeed, v) {
  const den = Math.max(Math.abs(v), Math.abs(wheelSpeed), 1.0);
  return (wheelSpeed - v) / den;
}

// Tahrik aksı (ve tahriksiz aks) normal yükleri [N]
function axleLoads(veh, accel, gradeRad = 0) {
  const W = veh.mass * G * Math.cos(gradeRad);
  const transfer = (veh.mass * accel * veh.cgHeight) / veh.wheelbase;
  const front = clamp(W * veh.weightFront - transfer, 0.05 * W, W);
  const rear = W - front;
  if (veh.drive === 'AWD') return { drive: W, other: 0, front, rear };
  if (veh.drive === 'RWD') return { drive: rear, other: front, front, rear };
  return { drive: front, other: rear, front, rear };
}

function wheelRadiusOf(veh) {
  return tireRadius(veh.tire);
}

// Tahrik eden tekerleklerin toplam ataleti
function driveWheelInertia(veh) {
  return veh.wheelInertia * (veh.drive === 'AWD' ? 4 : 2);
}

// Fren kuvvetinin tahrik aksına düşen payı (ön %65 / arka %35)
function brakeShareDrive(veh) {
  if (veh.drive === 'AWD') return 1;
  return veh.drive === 'RWD' ? 0.35 : 0.65;
}

// Sabit hızda gereken çekiş kuvveti (düz yol)
function roadLoad(veh, v, gradeRad = 0) {
  return aeroDrag(veh, v) + rollingResistance(veh, v, gradeRad) + gradeForce(veh, gradeRad);
}

};
__defs["src/vehicle/powertrain.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "revLimitFactor", { enumerable: true, get: () => revLimitFactor });
Object.defineProperty(__exports, "clutchEngagement", { enumerable: true, get: () => clutchEngagement });
Object.defineProperty(__exports, "Powertrain", { enumerable: true, get: () => Powertrain });
Object.defineProperty(__exports, "LIMITER_BAND", { enumerable: true, get: () => LIMITER_BAND });
// Güç aktarma organları + araç boyuna dinamiği simülasyonu (DOM'suz).
// Manuel (debriyajlı), otomatik (tork konvertörlü) ve elektrikli (tek oranlı) aktarma desteklenir.
// Sayısal yöntem: 1 ms alt adımlı açık Euler; sert lastik kuvveti için tekerlek hızı yarı-örtük
// (doğrusallaştırılmış) çözülür; frenler ve kavramalar Coulomb sürtünmesi (yapışma/kayma) ile modellenir.
//
// Temel denklemler:
//  Motor:      J_m · dω_m/dt = T_motor − T_debriyaj
//  Tekerlek:   J_t · dω_t/dt = T_debriyaj · i · η − r · F_x − T_fren
//  Debriyaj kilitliyken ω_m = i · ω_t ve iki denklem tek eşdeğer ataletle birleşir:
//              (J_t + J_m · i²) · dω_t/dt = T_motor · i · η − r · F_x − T_fren
//  Araç:       m · dv/dt = F_x − F_aero − F_yuvarlanma − F_eğim − F_fren(tahriksiz aks)
//  Lastik:     F_x = μ · N · sin(C · atan(B · s)),  s = (ω_t·r − v) / max(|v|, |ω_t·r|, 1 m/s)
const { G, clamp, rpmToRadS, radSToRpm, approach } = __require("src/core/math.js");
const { brakeTorque, minTorque, peakTorque, powerKw } = __require("src/engine/torqueModel.js");
const { TurboState } = __require("src/engine/turbo.js");
const { commandedTorque, regenTorqueLimit, motorLosses } = __require("src/engine/electric.js");
const { assistTorque, regenTorque, electricPower, updateSoc } = __require("src/engine/hybrid.js");
const { selectedRatio, finalDriveRatio } = __require("src/gearbox/manual.js");
const { AutomaticController } = __require("src/gearbox/automatic.js");
const { makeConverter, converterTorques } = __require("src/gearbox/torqueConverter.js");
const { fullLoadTorque } = __require("src/engine/torqueModel.js");
const { aeroDrag, rollingResistance, gradeForce, tireForceFactor, tireForceSlope, slipRatio, axleLoads, wheelRadiusOf, driveWheelInertia, brakeShareDrive } = __require("src/vehicle/vehicle.js");

const H = 0.001; // alt adım [s]
const STALL_RPM = 380;
const BRAKE_MAX_G = 1.1;

// Yumuşak devir sınırlayıcı katsayısı: kırmızı çizgiden 120 d/dk önce 1'den başlayıp
// kırmızı çizgi + 20 d/dk'da 0'a inen yumuşak (smoothstep) eğri. Sürekli olduğu için devir salınmaz.
const LIMITER_BAND = { before: 120, after: 20 };
function revLimitFactor(rpm, limitRpm) {
  const a = limitRpm - LIMITER_BAND.before;
  const b = limitRpm + LIMITER_BAND.after;
  if (rpm <= a) return 1;
  if (rpm >= b) return 0;
  const x = (rpm - a) / (b - a);
  return 1 - x * x * (3 - 2 * x);
}

function clutchEngagement(pedal) {
  // Pedal %0–30: tam bağlı, %30–80: kavrama bölgesi, %80+: tamamen ayrık
  return clamp((0.8 - pedal) / 0.5, 0, 1);
}

class Powertrain {
  // engineOn: true → motor çalışır halde başlar (testler için); varsayılan: kapalı (kontak kapalı)
  constructor({ engine, gearbox, vehicle, mu = 1, engineOn = false }) {
    this.engineOn = engineOn;
    this.engine = engine;
    this.gb = gearbox;
    this.veh = vehicle;
    this.mu = mu;
    this.rw = wheelRadiusOf(vehicle);
    this.Jw = driveWheelInertia(vehicle);
    this.isEV = engine.type === 'electric';
    this.turbo = this.isEV ? null : new TurboState(engine);
    this.clutchCap = this.isEV ? 0 : (gearbox.clutchCapacityFactor || 1.5) * peakTorque(engine);
    this.isAuto = gearbox.type === 'automatic' && !this.isEV;
    if (this.isAuto) {
      this.auto = new AutomaticController(gearbox);
      this.auto.engine = engine;
      this.conv = makeConverter(gearbox.converter, fullLoadTorque(engine, gearbox.converter.stallRpm));
      this.tccMax = 1.3 * peakTorque(engine);
      this.Jt = 0.06; // türbin + planet seti ataleti (girişe indirgenmiş)
    }
    // Girdiler
    this.throttle = 0;
    this.brake = 0;
    this.clutch = 0; // pedal (1 = tam basılı)
    this.grade = 0; // [rad]
    this.onePedal = true; // EV: gaz bırakılınca hafif rejen
    this.tcs = true; // çekiş kontrolü (ASR): patinajda motor torkunu kısar
    this.reset();
  }

  reset() {
    const e = this.engine;
    this.time = 0;
    this.v = 0;
    this.ww = 0;
    this.we = this.engineOn && !this.isEV ? rpmToRadS(e.idleRpm) : 0;
    this.win = this.we;
    this.running = this.engineOn; // elektrikli araçta: "Hazır" durumu
    this.crank = null; // marş motoru çeviriyor: { t, dur }
    this.igniteGrace = 0;
    this.gear = this.isEV ? 'D' : 'N';
    this.locked = false;
    this.shift = null;
    this.idleI = 0.1;
    this.limiting = false;
    this.limiterHold = 0;
    this.limiterShown = false;
    this.aFilt = 0;
    this.accel = 0;
    this.distance = 0;
    this.messages = [];
    this.timer = { state: 'idle', t0: 0, result: null };
    this.out = {};
    this.energyWh = 0;
    this.soc = this.engine.hybrid ? 0.6 : 0.8;
    this.emTorque = 0;
    this.overRev = false;
    this.tcsFactor = 1;
    this.tcsActive = false;
    if (this.isAuto) {
      this.auto.reset();
      this.wt = 0;
      this.tccLocked = false;
      this.tccCap = 0;
      this.gear = 'P';
    }
  }

  message(text, level = 'warn') {
    this.messages.push({ text, level, t: this.time });
    if (this.messages.length > 6) this.messages.shift();
  }

  get rpm() {
    return radSToRpm(Math.abs(this.we));
  }

  // Manuel vites isteği. Dönen: { ok, message }
  requestGear(target) {
    target = String(target);
    if (this.isEV) return { ok: false };
    if (target === this.gear && !this.shift) return { ok: true };
    const e = clutchEngagement(this.clutch);
    if (e > 0.1) {
      const msg = 'Vites değiştirmek için önce debriyaja tam bas!';
      this.message(msg);
      return { ok: false, message: msg };
    }
    if (target === 'R' && this.v > 1.0) {
      const msg = 'Araç ileri giderken geri vites takılamaz (geri viteste senkromeç yok, dişliler çatırdar).';
      this.message(msg);
      return { ok: false, message: msg };
    }
    if (target !== 'R' && target !== 'N' && this.v < -1.0) {
      const msg = 'Araç geri giderken ileri vites takmak için önce dur.';
      this.message(msg);
      return { ok: false, message: msg };
    }
    // Kovan boşa alınır; hedef vites için senkromeç eşitlemesi başlar
    this.gear = 'N';
    this.locked = false;
    if (target === 'N') { this.shift = null; return { ok: true }; }
    this.shift = { target, start: this.time, dw0: null, progress: 0 };
    return { ok: true };
  }

  // Otomatik şanzıman seçici kolu: P, R, N, D, M
  requestSelector(pos) {
    if (!this.isAuto) return { ok: false };
    const r = this.auto.requestSelector(pos, { v: this.v, brake: this.brake, wheelRpm: radSToRpm(this.ww) });
    if (!r.ok && r.message) this.message(r.message);
    this.gear = this.auto.currentGearLabel();
    return r;
  }

  // Elektrikli araç seçici kolu: P, R, N, D
  requestEVSelector(pos) {
    if (!this.isEV) return { ok: false };
    if (pos === 'P' && Math.abs(this.v) > 1) { this.message('Araç hareket halindeyken P\'ye alınamaz.'); return { ok: false }; }
    if (pos === 'R' && this.v > 1.5) { this.message('İleri giderken R\'ye alınamaz. Önce dur.'); return { ok: false }; }
    if (pos === 'D' && this.v < -1.5) { this.message('Geri giderken D\'ye almak için önce dur.'); return { ok: false }; }
    this.gear = pos;
    return { ok: true };
  }

  manualShift(dir) {
    if (!this.isAuto) return { ok: false };
    const r = this.auto.manualShift(dir, radSToRpm(Math.abs(this.wt || 0)), this.engine.redline);
    if (!r.ok && r.message) this.message(r.message);
    return r;
  }

  currentTotalRatio() {
    if (this.isEV) return this.gb.ratio * (this.gear === 'R' ? -1 : 1);
    if (this.isAuto) return this.auto.effectiveRatio();
    return selectedRatio(this.gb, this.gear) * finalDriveRatio(this.gb);
  }

  // Kontak: motoru çalıştır. İçten yanmalıda önce marş motoru ~200 d/dk çevirir (dizelde daha uzun), sonra ateşleme.
  startEngine() {
    if (this.running || this.crank) return;
    if (this.isEV) {
      this.running = true;
      this.message('Hazır: elektrikli araçta marş yok, sistem sürüşe hazır.', 'ok');
      return;
    }
    if (this.isAuto) {
      if (!['P', 'N'].includes(this.auto.selector)) { this.message('Marş için vites kolunu P veya N konumuna al.'); return; }
    } else if (this.gear !== 'N' && clutchEngagement(this.clutch) > 0.1) {
      this.message('Marş için debriyaja bas veya boşa al.');
      return;
    }
    this.crank = { t: 0, dur: this.engine.type === 'diesel' ? 1.4 : 0.8 };
    this.message('Marş motoru çeviriyor…', 'ok');
  }

  stopEngine() {
    if (this.crank) this.crank = null;
    if (!this.running) return;
    this.running = false;
    this.message(this.isEV ? 'Sistem kapatıldı.' : 'Motor durduruldu (kontak kapalı).', 'ok');
  }

  toggleEngine() {
    if (this.running || this.crank) this.stopEngine();
    else this.startEngine();
  }

  get engineState() {
    return this.crank ? 'crank' : this.running ? 'run' : 'off';
  }

  // İçten yanmalı motor torku (yük komutu, rölanti ve devir sınırlayıcı dahil)
  engineTorque(we, aMax) {
    const e = this.engine;
    const n = radSToRpm(we);
    this.emTorque = 0;
    if (!this.running) {
      const fr = Math.abs(we) < 1 ? 0 : Math.sign(we) * -Math.abs(minTorque(e, Math.max(100, Math.abs(n))));
      if (this.crank) {
        // Marş motoru: motoru ~200 d/dk'ya çevirir (sürtünme + sıkıştırmayı yener)
        const target = rpmToRadS(200);
        return Math.max(0, (e.inertia * (target - we)) / 0.12);
      }
      return fr;
    }
    const fLim = revLimitFactor(n, e.redline);
    const err = e.idleRpm - n;
    const aIdleP = clamp(err / 300, -0.3, 0.6);
    let aIdle = clamp(aIdleP + this.idleI, 0, 0.6);
    const thr = Math.min(this.throttle, aMax);
    if (thr < aIdle) this.idleI = clamp(this.idleI + (err / 600) * H, 0, 0.4);
    else aIdle = 0;
    // Yumuşak devir sınırlayıcı: kırmızı çizgiye yaklaşırken tork isteği sürekli azalır (aç-kapa yok)
    const a = Math.max(thr, aIdle) * fLim;
    this.limiting = fLim < 0.97 && thr > 0.05;
    this.loadCmd = a;
    // Paralel hibrit: krank milindeki elektrik motoru gazla destek verir, gaz kesilince/frende şarj eder
    const hy = e.hybrid;
    if (hy) {
      let Tem = 0;
      if (thr > 0.02) Tem = assistTorque(hy, n, thr * fLim, this.soc);
      else if (n > e.idleRpm + 500) Tem = regenTorque(hy, n, 0.25 + 0.75 * this.brake, this.soc) * clamp((n - e.idleRpm - 500) / 500, 0, 1);
      this.emTorque = Tem;
      this.pBattery = electricPower(Tem, n);
      this.soc = updateSoc(hy, this.soc, Tem, n, H);
      return brakeTorque(e, Math.max(n, 300), a) + Tem;
    }
    return brakeTorque(e, Math.max(n, 300), a);
  }

  step(dt) {
    if (this.crank) {
      this.crank.t += dt;
      if (this.crank.t >= this.crank.dur) {
        this.crank = null;
        this.running = true;
        this.igniteGrace = 0.8; // rölantiye çıkarken stop sayılmaz
        this.idleI = 0.3;
        this.message('Motor çalıştı.', 'ok');
      }
    }
    this.igniteGrace = Math.max(0, this.igniteGrace - dt);
    // Çekiş kontrolü: tahrik tekerleği %12'den fazla patinaj yaparsa tork isteği kısılır
    const slip = this.lastSlip || 0;
    if (this.tcs && slip > 0.12 && this.throttle > 0.05) this.tcsFactor = Math.max(0.05, this.tcsFactor - dt * 4 * (slip - 0.08) * 5);
    else this.tcsFactor = Math.min(1, this.tcsFactor + dt * 1.5);
    this.tcsActive = this.tcsFactor < 0.98;
    const aMax0 = this.turbo ? this.turbo.update(Math.max(this.rpm, 500), this.throttle, dt) : 1;
    let aMax = Math.min(aMax0, this.tcs ? this.tcsFactor : 1);
    if (this.isAuto) {
      this.auto.update(dt, { kmh: this.v * 3.6, throttle: this.throttle, rpmTurbine: radSToRpm(Math.abs(this.wt)), redline: this.engine.redline });
      aMax *= this.auto.torqueFactor();
      this.tccCap = approach(this.tccCap, this.auto.tccCmd ? this.tccMax : 0, this.auto.tccCmd ? 0.4 : 0.05, dt);
      if (!this.auto.tccCmd && this.tccCap < 1) this.tccLocked = false;
      this.gear = this.auto.currentGearLabel();
    }
    const nSub = Math.max(1, Math.round(dt / H));
    for (let k = 0; k < nSub; k++) this.substep(aMax);
    this.postStep(dt);
  }

  substep(aMax) {
    const veh = this.veh;
    const r = this.rw;
    const mu = this.mu;
    const m = veh.mass;
    const loads = axleLoads(veh, this.aFilt, this.grade);
    // Lastik
    const s = slipRatio(this.ww * r, this.v);
    const Fx = mu * loads.drive * tireForceFactor(s);
    const den = Math.max(Math.abs(this.v), Math.abs(this.ww * r), 1.0);
    const dFdw = (mu * loads.drive * Math.max(0, tireForceSlope(s)) * r) / den;
    // Fren
    const Fb = this.brake * BRAKE_MAX_G * m * G;
    const share = brakeShareDrive(veh);
    let Tbw = Fb * share * r;
    if (s < -0.12) Tbw *= 0.3; // basit ABS: tekerlek kilitlenmek üzereyse basıncı düşür
    let FbBody = Math.min(Fb * (1 - share), mu * loads.other);

    let res;
    if (this.isEV) res = this.substepEV(Fx, dFdw, Tbw, aMax);
    else if (this.gb.type === 'automatic') res = this.substepAuto(Fx, dFdw, Tbw, aMax);
    else res = this.substepManual(Fx, dFdw, Tbw, aMax);
    if (res && res.extraBodyBrake) FbBody += res.extraBodyBrake;

    // Araç gövdesi
    const Fres = aeroDrag(veh, this.v) + rollingResistance(veh, this.v, this.grade) + gradeForce(veh, this.grade);
    // Tekerlek tamamen durmuş ve araç neredeyse duruyorsa: lastik statik sürtünmeyle tutar (sünme olmaz)
    if (this.ww === 0 && Math.abs(this.v) < 0.05) {
      const need = Fres; // aracı yerinde tutmak için gereken kuvvet
      if (Math.abs(need) <= mu * loads.drive + FbBody) {
        this.accel = 0;
        this.v = 0;
        this.time += H;
        this.lastFx = Math.max(-mu * loads.drive, Math.min(mu * loads.drive, need));
        this.lastSlip = 0;
        this.lastLoads = loads;
        this.lastFres = Fres;
        return;
      }
    }
    let vNew = this.v + (H * (Fx - Fres)) / m;
    const dvB = (H * FbBody) / m;
    if (Math.abs(vNew) <= dvB) vNew = 0;
    else vNew -= Math.sign(vNew) * dvB;
    this.accel = (vNew - this.v) / H;
    this.v = vNew;
    this.distance += this.v * H;
    this.time += H;
    this.lastFx = Fx;
    this.lastSlip = s;
    this.lastLoads = loads;
    this.lastFres = Fres;
  }

  // Tekerleğe fren torku uygula (Coulomb: hız sıfırı geçmez, durunca tutar)
  applyWheelBrake(wwNew, Tb, J) {
    const d = (H * Tb) / J;
    if (Math.abs(wwNew) <= d) return 0;
    return wwNew - Math.sign(wwNew) * d;
  }

  substepManual(Fx, dFdw, Tbw, aMax) {
    const gb = this.gb;
    const r = this.rw;
    const Je = this.engine.inertia;
    const Jin = gb.inputInertia;
    const eClutch = clutchEngagement(this.clutch);
    const Tcap = this.clutchCap * eClutch ** 1.5;
    const Te = this.engineTorque(this.we, aMax);
    this.Te = Te;
    const inGear = this.gear !== 'N' && !this.shift;
    let Tcl = 0;
    if (inGear) {
      const i = selectedRatio(gb, this.gear) * finalDriveRatio(gb);
      const eta = gb.efficiency;
      if (this.locked) {
        const Jeq = this.Jw + (Je + Jin) * i * i;
        const Tw = Te * i * (Te * i * this.ww >= 0 ? eta : 1 / eta);
        let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
        wwNew = this.applyWheelBrake(wwNew, Tbw, Jeq);
        const dww = (wwNew - this.ww) / H;
        Tcl = Te - Je * i * dww;
        this.ww = wwNew;
        this.we = wwNew * i;
        this.win = this.we;
        if (Math.abs(Tcl) > Tcap * 1.0001) this.locked = false;
      } else {
        const win = this.ww * i;
        const dw = this.we - win;
        Tcl = Tcap * Math.sign(dw);
        const weNew = this.we + (H * (Te - Tcl)) / Je;
        const Jside = this.Jw + Jin * i * i;
        const Tw = Tcl * i * (Tcl * i * this.ww >= 0 ? eta : 1 / eta);
        let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jside + H * r * dFdw);
        wwNew = this.applyWheelBrake(wwNew, Tbw, Jside);
        const dwNew = weNew - wwNew * i;
        if (Tcap > 0 && (Math.sign(dwNew) !== Math.sign(dw) || Math.abs(dwNew) < 0.5)) {
          // Hızlar eşitlendi → kilitlen (açısal momentum korunarak)
          const Jref = Jside / (i * i);
          const wm = (Je * weNew + Jref * wwNew * i) / (Je + Jref);
          this.we = wm;
          this.ww = wm / i;
          this.locked = true;
        } else {
          this.we = weNew;
          this.ww = wwNew;
        }
        this.win = this.ww * i;
      }
    } else {
      // Boşta veya senkromeç eşitlemesi sırasında: tekerlek şanzımandan ayrık
      let wwNew = this.ww + (H * (-r * Fx)) / (this.Jw + H * r * dFdw);
      this.ww = this.applyWheelBrake(wwNew, Tbw, this.Jw);
      if (Tcap > 0.5) {
        const dw = this.we - this.win;
        if (Math.abs(dw) < 3) {
          this.we += (H * Te) / (Je + Jin);
          this.win = this.we;
          Tcl = 0;
        } else {
          Tcl = Tcap * Math.sign(dw);
          this.we += (H * (Te - Tcl)) / Je;
          this.win += (H * Tcl) / Jin;
        }
      } else {
        this.we += (H * Te) / Je;
        const drag = (H * 0.3) / Jin;
        this.win = Math.abs(this.win) <= drag ? 0 : this.win - Math.sign(this.win) * drag;
      }
      if (this.shift) this.updateSynchro(Tcap);
    }
    this.clutchTorque = Tcl;
    this.clutchCapNow = Tcap;
    if (!this.running && !this.crank && Math.abs(this.we) < 1) { this.we = 0; if (this.gear === 'N' || !this.locked) this.win = Math.abs(this.win) < 1 ? 0 : this.win; }
    if (this.running && this.igniteGrace <= 0 && radSToRpm(this.we) < STALL_RPM) {
      this.running = false;
      this.locked = this.locked && this.gear !== 'N';
      this.message('Motor stop etti! Devir çok düştü. Debriyaja basıp "Marş" düğmesine tıkla.', 'danger');
    }
    const maxW = rpmToRadS(this.engine.maxRpm + 400);
    if (this.we > maxW) {
      this.we = maxW;
      if (this.locked) this.ww = this.we / (selectedRatio(gb, this.gear) * finalDriveRatio(gb));
      if (!this.overRev) this.message('Aşırı devir! Bu hızda bu kadar küçük vites motoru zorlar.', 'danger');
      this.overRev = true;
    } else if (this.we < maxW * 0.9) this.overRev = false;
  }

  updateSynchro(Tcap) {
    const gb = this.gb;
    const sh = this.shift;
    const i = selectedRatio(gb, sh.target) * finalDriveRatio(gb);
    const wt = this.ww * i; // hedef dişlinin (dolayısıyla giriş milinin olması gereken) hızı
    const dw = this.win - wt;
    if (sh.dw0 === null) sh.dw0 = Math.abs(dw) || 1e-6;
    if (Tcap > gb.syncTorque * 0.6) {
      this.message('Cızırtı! Debriyaja tam basmadan senkromeç hızları eşitleyemez.', 'danger');
      this.shift = null;
      return;
    }
    const step = (H * gb.syncTorque) / gb.inputInertia;
    if (Math.abs(dw) <= step * 1.5 || (sh.target === 'R' && Math.abs(this.v) < 1)) {
      this.win = wt;
      this.gear = sh.target;
      this.locked = false;
      this.shift = null;
      return;
    }
    this.win -= Math.sign(dw) * step;
    sh.progress = clamp(1 - Math.abs(this.win - wt) / sh.dw0, 0, 1);
    sh.dw = this.win - wt;
  }

  substepEV(Fx, dFdw, Tbw) {
    const m = this.engine;
    const gb = this.gb;
    const r = this.rw;
    const dir = this.gear === 'R' ? -1 : 1;
    const i = gb.ratio * dir; // işaretli toplam oran
    const eta = gb.efficiency;
    const nMotor = Math.abs(radSToRpm(this.ww * i));
    // Pedal → motor torku. Fren pedalı önce rejeneratif freni kullanır, yetmeyen kısmı sürtünme freni karşılar.
    let Tm;
    let brakeLeft = Tbw;
    this.limiting = false;
    if (this.gear === 'P' || this.gear === 'N' || !this.running) {
      Tm = 0;
      if (this.gear === 'P') brakeLeft += 20000; // park kilidi
    } else if (this.throttle > 0.001) {
      // yön, i'nin işaretinde; en yüksek devirde yumuşak sınırlama
      const fLim = revLimitFactor(nMotor, m.maxRpm);
      Tm = commandedTorque(m, nMotor, Math.min(this.throttle, this.tcs ? this.tcsFactor : 1)) * fLim;
      this.limiting = fLim < 0.97;
    }
    else {
      const regenLim = regenTorqueLimit(m, nMotor);
      let want = 0;
      if (this.brake > 0) want = (this.brake * BRAKE_MAX_G * this.veh.mass * G * r * brakeShareDrive(this.veh)) / Math.abs(i);
      else if (this.onePedal) want = 0.35 * regenLim;
      const Treg = Math.min(regenLim, want);
      Tm = Math.abs(this.ww) > 0.05 ? -Math.sign(this.ww * i) * Treg : 0;
      if (this.brake > 0) brakeLeft = Math.max(0, Tbw - Treg * Math.abs(i));
    }
    this.Te = Tm;
    const Jeq = this.Jw + m.inertia * i * i;
    const Tw = Tm * i * (Tm * i * this.ww >= 0 ? eta : 1 / eta);
    let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
    wwNew = this.applyWheelBrake(wwNew, brakeLeft, Jeq);
    this.ww = wwNew;
    this.we = wwNew * i;
    this.win = this.we;
    const wm = Math.abs(this.we);
    const active = Math.abs(Tm) > 0.5 || wm > 1;
    const pMech = Tm * this.we;
    this.pBattery = pMech + (active ? motorLosses(m, Tm, radSToRpm(wm)).total : 0);
    this.energyWh += (this.pBattery * H) / 3600;
    this.locked = true;
    this.clutchTorque = Tm;
  }

  // Otomatik şanzıman: motor → tork konvertörü (+ kilitleme kavraması) → planet seti → son tahrik
  substepAuto(Fx, dFdw, Tbw, aMax) {
    const r = this.rw;
    const Je = this.engine.inertia;
    const Jt = this.Jt;
    const eta = this.gb.efficiency;
    const Te = this.engineTorque(this.we, aMax);
    this.Te = Te;
    const i = this.auto.effectiveRatio();
    let Tcl = 0;
    if (i === 0) {
      // P veya N: tekerlek şanzımandan ayrık (P'de park mandalı çıkışı kilitler)
      const Tpark = this.auto.selector === 'P' ? 20000 : 0;
      let wwNew = this.ww + (H * (-r * Fx)) / (this.Jw + H * r * dFdw);
      this.ww = this.applyWheelBrake(wwNew, Tbw + Tpark, this.Jw);
      const ct = converterTorques(this.conv, radSToRpm(this.we), radSToRpm(this.wt));
      this.we += (H * (Te - ct.pump)) / Je;
      const drag = 0.8 * Math.sign(this.wt);
      this.wt += (H * (ct.turbine - drag)) / Jt;
      this.tccLocked = false;
      this.convState = ct;
    } else if (this.tccLocked) {
      const Jeq = this.Jw + (Je + Jt) * i * i;
      const Tw = Te * i * (Te * i * this.ww >= 0 ? eta : 1 / eta);
      let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
      wwNew = this.applyWheelBrake(wwNew, Tbw, Jeq);
      const dww = (wwNew - this.ww) / H;
      Tcl = Te - Je * i * dww;
      this.ww = wwNew;
      this.we = wwNew * i;
      this.wt = this.we;
      if (Math.abs(Tcl) > this.tccCap) this.tccLocked = false;
      this.convState = { pump: 0, turbine: 0, sr: 1, tr: 1, eff: 1, locked: true };
    } else {
      this.wt = this.ww * i;
      const ct = converterTorques(this.conv, radSToRpm(this.we), radSToRpm(this.wt));
      const dw = this.we - this.wt;
      const Ttcc = this.tccCap > 1 ? this.tccCap * Math.sign(dw) : 0;
      const Tp = ct.pump + Ttcc;
      const Tt = ct.turbine + Ttcc;
      const weNew = this.we + (H * (Te - Tp)) / Je;
      const Jside = this.Jw + Jt * i * i;
      const Tw = Tt * i * (Tt * i * this.ww >= 0 ? eta : 1 / eta);
      let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jside + H * r * dFdw);
      wwNew = this.applyWheelBrake(wwNew, Tbw, Jside);
      const dwNew = weNew - wwNew * i;
      if (this.tccCap > 1 && (Math.sign(dwNew) !== Math.sign(dw) || Math.abs(dwNew) < 1)) {
        const Jref = Jside / (i * i);
        const wm = (Je * weNew + Jref * wwNew * i) / (Je + Jref);
        this.we = wm;
        this.ww = wm / i;
        this.tccLocked = true;
      } else {
        this.we = weNew;
        this.ww = wwNew;
      }
      this.wt = this.ww * i;
      Tcl = Tt;
      this.convState = ct;
    }
    this.win = this.wt;
    this.clutchTorque = Tcl;
    this.locked = this.tccLocked;
    if (!this.running && !this.crank && Math.abs(this.we) < 1) { this.we = 0; if (this.gear === 'N' || !this.locked) this.win = Math.abs(this.win) < 1 ? 0 : this.win; }
    if (this.running && this.igniteGrace <= 0 && radSToRpm(this.we) < STALL_RPM) {
      this.running = false;
      this.message('Motor stop etti!', 'danger');
    }
  }

  postStep(dt) {
    // Uyarı göstergesi titremesin: sınırlayıcı devreye girince en az 1,2 s görünür kalır
    if (this.limiting) this.limiterHold = 1.2;
    else this.limiterHold = Math.max(0, (this.limiterHold || 0) - dt);
    this.limiterShown = this.limiterHold > 0;
    this.aFilt = approach(this.aFilt, this.accel, 0.15, dt);
    const kmh = this.v * 3.6;
    const t = this.timer;
    if (t.state === 'idle' && Math.abs(kmh) < 0.5 && this.throttle > 0.05) { t.state = 'armed'; }
    if (t.state === 'armed' && kmh >= 0.5) { t.state = 'run'; t.t0 = this.time; }
    if (t.state === 'armed' && this.throttle <= 0.05 && Math.abs(kmh) < 0.5) t.state = 'idle';
    if (t.state === 'run' && kmh >= 100) { t.state = 'done'; t.result = this.time - t.t0; }
    if (t.state === 'run' && kmh < 0.3) t.state = 'idle';
    if (t.state === 'done' && Math.abs(kmh) < 0.5) t.state = 'idle';
    if (this.isEV) this.soc = clamp(0.8 - this.energyWh / 1000 / this.engine.batteryKwh, 0, 1);
  }

  // Ekran için özet
  snapshot() {
    const veh = this.veh;
    const loads = this.lastLoads || axleLoads(veh, 0, this.grade);
    const iTot = this.gear === 'N' || this.gear === 'P' ? 0 : this.currentTotalRatio();
    const Te = this.Te || 0;
    const rpm = this.rpm;
    return {
      time: this.time,
      kmh: this.v * 3.6,
      v: this.v,
      rpm,
      running: this.running,
      gear: this.gear,
      shift: this.shift,
      locked: this.locked,
      clutchEngagement: this.isEV ? 1 : clutchEngagement(this.clutch),
      clutchTorque: this.clutchTorque || 0,
      clutchCap: this.clutchCapNow || 0,
      inputRpm: radSToRpm(this.win),
      wheelRpm: radSToRpm(this.ww),
      outputRpm: radSToRpm(this.ww * (this.isEV ? 1 : this.isAuto ? this.auto.fd : finalDriveRatio(this.gb))),
      engineTorque: Te,
      enginePower: powerKw(Te, rpm),
      totalRatio: iTot,
      wheelTorque: (this.lastFx || 0) * this.rw,
      tractionForce: this.lastFx || 0,
      tractionLimit: this.mu * loads.drive,
      slip: this.lastSlip || 0,
      accel: this.aFilt,
      resistance: this.lastFres || 0,
      aero: aeroDrag(veh, this.v),
      rolling: rollingResistance(veh, this.v, this.grade),
      gradeF: gradeForce(veh, this.grade),
      loads,
      boostBar: this.turbo ? this.turbo.boostBar : 0,
      boostTargetBar: this.turbo ? this.turbo.target / 1e5 : 0,
      load: this.loadCmd || 0,
      cut: this.limiterShown,
      limiting: !!this.limiting,
      distance: this.distance,
      timer: this.timer,
      messages: this.messages,
      pBattery: this.pBattery || 0,
      soc: this.soc,
      emTorque: this.emTorque || 0,
      hybrid: !!this.engine.hybrid,
      tcsActive: this.tcsActive,
      engineState: this.engineState,
      turbineRpm: this.isAuto ? radSToRpm(this.wt) : 0,
      conv: this.convState || null,
      tccLocked: !!this.tccLocked,
      tccCap: this.tccCap || 0,
    };
  }
}

};
__defs["src/gearbox/differential.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "differentialSpeeds", { enumerable: true, get: () => differentialSpeeds });
// Açık diferansiyel kinematiği (DOM'suz).
//  Çember (halka) dişli devri = sol ve sağ aks devirlerinin ortalaması:  n_c = (n_sol + n_sağ) / 2
//  Virajda: n_sol / n_sağ = (R − iz/2) / (R + iz/2)   (R: viraj yarıçapı, iz: tekerlek iz genişliği)
//  Planet (örümcek) dişliler, aks dişlilerinin farkı kadar kendi ekseninde döner.

function differentialSpeeds(carrierRpm, turnRadius, track = 1.55) {
  if (!turnRadius || !Number.isFinite(turnRadius)) return { left: carrierRpm, right: carrierRpm, spider: 0 };
  // turnRadius > 0: sağa dönüş (sağ tekerlek içte, yavaş); < 0: sola dönüş
  const R = Math.abs(turnRadius);
  const outer = (carrierRpm * (R + track / 2)) / R;
  const inner = (carrierRpm * (R - track / 2)) / R;
  const left = turnRadius > 0 ? outer : inner;
  const right = turnRadius > 0 ? inner : outer;
  return { left, right, spider: (left - right) / 2 };
}

};
__defs["src/ui/pages/manualPage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createManualPage", { enumerable: true, get: () => createManualPage });
// ŞANZIMAN → Manuel: debriyaj, giriş/çıkış milleri, dişliler, senkromeç, vites kolu, diferansiyel.
// Altta gerçek zamanlı güç aktarma simülasyonu çalışır (motor + debriyaj + şanzıman + araç).
const { feedPowertrain } = __require("src/ui/soundControl.js");
const { h } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { rpmToRadS } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { ENGINES, getEngine } = __require("data/engines.js");
const { MANUAL_5 } = __require("data/gearboxes.js");
const { getVehicle } = __require("data/vehicles.js");
const { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } = __require("src/ui/components.js");
const { hShifter } = __require("src/ui/shifter.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawGearboxSchematic } = __require("src/render/gearboxSchematic.js");
const { drawGearMesh, drawSynchro, drawDifferential } = __require("src/render/manualDetails.js");
const { Powertrain, clutchEngagement } = __require("src/vehicle/powertrain.js");
const { gearRatio, finalDriveRatio, speedFromRpm } = __require("src/gearbox/manual.js");
const { differentialSpeeds } = __require("src/gearbox/differential.js");
const { peakTorque } = __require("src/engine/torqueModel.js");

const VIS = 1 / 40; // dönüş görselinin yavaşlatma katsayısı
const SYNC_OF = { 1: 'S1', 2: 'S1', 3: 'S2', 4: 'S2', 5: 'S3', R: 'SR' };
const SYNC_PAIR = { S1: ['1', '2'], S2: ['3', '4'], S3: ['5', null], SR: ['R', null] };

function createManualPage() {
  const gb = MANUAL_5;
  const veh = getVehicle('kompakt');
  const S = {
    engineId: '14tsi', speed: 1, paused: false, throttle: 0, clutchRest: 0, brake: 0, clutchHold: false, clutchRamp: 0,
    gasKey: false, brakeKey: false, turn: 0, lastSync: 'S1', lastGear: '1',
    angles: { input: 0, output: 0, ring: 0, idler: 0, wheel: 0, spider: 0, gears: {} },
  };
  let pt = makePt();
  let snap = pt.snapshot();
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function makePt() {
    const p = new Powertrain({ engine: getEngine(S.engineId), gearbox: gb, vehicle: veh });
    p.tcs = true;
    return p;
  }

  function selectGear(g) {
    if (g === pt.gear && !pt.shift) return;
    pt.requestGear(g);
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Şanzıman', title: 'Manuel şanzıman (5 ileri + geri)',
      desc: 'Motorun devrini ve torkunu tekerleklere uygun oranda ileten dişli kutusu. [[debriyaj|Debriyaja]] bas, ' +
        'vitesi seç, [[senkromec]] hızları eşitlesin, debriyajı bırak. Her dişlinin devri gerçek oranlarla hesaplanır.',
    }));
    // ---------- Kontroller ----------
    const thrSl = slider({ label: 'Gaz pedalı', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const clSl = slider({ label: '[[debriyaj|Debriyaj]] pedalı (basılı %)', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.clutchRest = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    ui.holdBtn = h('button', { type: 'button', class: 'btn hold-btn', title: 'Basılı tut: debriyaj tam basılır. Bırakınca yavaşça kalkar.' }, 'Debriyaja bas (C)');
    const hold = on => { S.clutchHold = on; ui.holdBtn.classList.toggle('on', on); };
    ui.holdBtn.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ui.holdBtn.addEventListener(ev, () => hold(false)));
    ui.shifter = hShifter({ onSelect: selectGear });
    const engSel = h('select', { 'aria-label': 'Motor' }, ENGINES.filter(e => e.type !== 'electric').map(e => h('option', { value: e.id }, e.name)));
    engSel.value = S.engineId;
    engSel.addEventListener('change', () => { S.engineId = engSel.value; pt = makePt(); ui.tableKey = null; charts.sr.cacheKey = null; });
    const startBtn = (ui.ign = ignitionButton(() => pt)).el;
    const resetBtn = button('↺ Sıfırla', () => { pt.reset(); });
    ui.speedSeg = segmented({
      label: 'Zaman', value: 1, onChange: v => { S.speed = v; },
      options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }, { value: 0.05, label: '×1/20' }],
    });
    ui.msg = h('div', { class: 'msg-bar' });
    root.appendChild(card({},
      h('div', { class: 'controls' },
        h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (1–5, R, N)'), ui.shifter.el),
        h('div', { class: 'grid', style: { flex: '3 1 420px', gap: '6px' } },
          h('div', { class: 'controls' }, thrSl.el, clSl.el, brSl.el),
          h('div', { class: 'btn-row' }, ui.holdBtn, startBtn, resetBtn,
            h('label', { class: 'lbl', style: { marginLeft: '8px', color: 'var(--muted)', fontSize: '12px' } }, 'Motor: '), engSel, ui.speedSeg.el))),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>W</kbd>/<kbd>↑</kbd> tam gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> basılı tut = debriyaj, ' +
        '<kbd>1</kbd>–<kbd>5</kbd>, <kbd>R</kbd>, <kbd>N</kbd> vites. Kalkış: <kbd>K</kbd> ile motoru çalıştır, C basılıyken 1\'e tak, gazı biraz aç, C\'yi bırak.') }),
      ui.msg));

    // ---------- Şema + göstergeler ----------
    const schCard = card({ title: 'Şanzıman şeması (yandan kesit)', hint: 'Turuncu: güç akışı · sarı: kilitli dişli' });
    const schView = createCanvas(schCard, { aspect: 1.75, minHeight: 330, maxHeight: 520, minWidth: 700 });
    schCard.appendChild(legend([['#5aa9ff', 'Giriş mili ve sabit dişliler'], ['#6c7a8c', 'Boşta dönen dişliler'], ['#ffd166', 'Kilitli dişli / kovan'], ['#7ee0c3', 'Çıkış mili'], ['#e0a458', 'Diferansiyel']]));
    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'ratio', label: 'Toplam oran', unit: '' },
      { key: 'in', label: '[[girismili|Giriş mili]]', unit: 'd/dk' },
      { key: 'out', label: '[[cikismili|Çıkış mili]]', unit: 'd/dk' },
      { key: 'wheel', label: 'Tekerlek', unit: 'd/dk' },
      { key: 'cl', label: 'Debriyaj', unit: '' },
      { key: 'ctq', label: 'Debriyaj torku', unit: 'Nm' },
      { key: 'slip', label: 'Debriyaj kayması', unit: 'd/dk' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'm/s²' },
    ]);
    gCard.appendChild(ui.stats.el);
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, schCard, gCard));

    // ---------- Ayrıntılar ----------
    const meshCard = card({ title: 'Kim kimi sürüyor? (dişliler önden)', hint: '[[disliorani|Oran]] = sürülen / süren · dönüş görseli yavaşlatıldı' });
    const meshView = createCanvas(meshCard, { aspect: 1.55, minHeight: 300, maxHeight: 460, minWidth: 560 });
    const syncCard = card({ title: '[[senkromec|Senkromeç]] (kesit)', hint: 'Vites değiştirirken izle' });
    const syncView = createCanvas(syncCard, { aspect: 1.55, minHeight: 300, maxHeight: 460, minWidth: 480 });
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, meshCard, syncCard));

    const srCard = card({ title: 'Hız – devir diyagramı', hint: 'Her vites bir doğru: n = v · i_toplam / (2π·r) · 60' });
    const srView = createCanvas(srCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    ui.table = h('div');
    const tblCard = card({ title: 'Vites oranları ve hesaplar', hint: `Lastik ${veh.tire[0]}/${veh.tire[1]} R${veh.tire[2]}` }, ui.table);
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, srCard, tblCard));

    const difCard = card({ title: '[[diferansiyel|Diferansiyel]] (üstten)', hint: 'Virajda iç ve dış tekerlek' });
    const turnSl = slider({ label: 'Direksiyon (viraj)', min: -100, max: 100, value: 0, format: v => (v === 0 ? 'düz' : v < 0 ? `sola %${fmt(-v, 0)}` : `sağa %${fmt(v, 0)}`), onInput: v => { S.turn = v / 100; } });
    difCard.appendChild(turnSl.el);
    const difView = createCanvas(difCard, { aspect: 2.2, minHeight: 200, maxHeight: 320 });
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, difCard,
      card({ title: 'Manuel şanzıman nasıl çalışır?' }, infoBox(
        '<b>Debriyaj:</b> Yay baskısıyla diski [[volan|volana]] bastırır. Pedala basınca disk serbest kalır, motor ile şanzıman ayrılır. ' +
        'Yarım basılıyken disk <i>kayar</i>: motor ve giriş mili farklı hızlarda dönerken tork iletilir (ısı oluşur).<br>' +
        '<b>Dişliler:</b> Giriş milindeki dişliler mile sabittir; çıkış milindekiler rulmanlar üzerinde <i>boşta</i> döner. ' +
        'Tüm çiftler sürekli birbirine geçmiş haldedir.<br>' +
        '<b>Senkromeç:</b> Vites kolu [[kavramakovani|kovanı]] iter. Önce pirinç halka dişlinin konisine sürtünerek dişliyi mil hızına getirir, ' +
        'hızlar eşitlenince kovan dişlinin köpek dişlerine geçer ve dişliyi mile kilitler.<br>' +
        '<b>Oranlar:</b> 1. viteste küçük dişli büyüğü çevirir: devir azalır, [[tork]] artar (kalkış için). 6. viteste tersi: yüksek hız, düşük devir.<br>' +
        '<b>[[sontahrik|Son tahrik]]:</b> Çıkış milindeki küçük pinyon diferansiyelin büyük çember dişlisini çevirir; ' +
        'toplam oran = vites oranı × son tahrik oranı.'))));

    charts.sr = new Chart(srView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Motor devri [d/dk]' });
    views = [schView, gaugeView, meshView, syncView, srView, difView];
    Object.assign(ui, { schView, gaugeView, meshView, syncView, srView, difView });

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (['1', '2', '3', '4', '5'].includes(k)) selectGear(k);
      else if (k === 'r') selectGear('R');
      else if (k === 'n' || k === '0') selectGear('N');
      else if (k === 'c') hold(true);
      else if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); }
      else if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); }
      else if (e.code === 'Space') { S.paused = !S.paused; e.preventDefault(); }
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'c') hold(false);
      else if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    // Debriyaj: basılı tutulunca hızla basılır, bırakılınca ~1,7 s'de yavaşça kalkar
    S.clutchRamp = S.clutchHold ? Math.min(1, S.clutchRamp + dt * 8) : Math.max(0, S.clutchRamp - dt * 0.6);
    pt.clutch = Math.max(S.clutchRest, S.clutchRamp);
    pt.throttle = S.gasKey ? 1 : S.throttle;
    pt.brake = S.brakeKey ? 1 : S.brake;
    if (!S.paused) pt.step(dt * S.speed);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    if (pt.gear !== 'N') S.lastGear = pt.gear;
    // Görsel dönüş açıları (yavaşlatılmış)
    const k = dt * S.speed * VIS;
    const a = S.angles;
    const wIn = rpmToRadS(snap.inputRpm);
    a.input += wIn * k;
    for (const g of [...gb.gears, gb.reverse]) a.gears[g.name] = (a.gears[g.name] || 0) - wIn * (g.z1 / g.z2) * k;
    a.idler -= wIn * (gb.reverse.z1 / gb.reverse.zIdler) * k;
    a.output += rpmToRadS(snap.outputRpm) * k;
    a.ring += rpmToRadS(snap.wheelRpm) * k;
    a.wheel += rpmToRadS(snap.wheelRpm) * k;
  }

  function draw() {
    if (ui.ign) ui.ign.update();
    const s = snap;
    const e = clutchEngagement(pt.clutch);
    const slipRpm = s.rpm - Math.abs(s.inputRpm);
    const slipping = e > 0.02 && e < 0.999 && Math.abs(slipRpm) > 30 && pt.gear !== 'N' && !s.locked;
    drawGearboxSchematic(ui.schView, {
      gb, engagement: e, slipping, gear: pt.gear, shift: pt.shift, inputRpm: s.inputRpm, outputRpm: s.outputRpm,
      wheelRpm: s.wheelRpm, engineRpm: s.rpm, running: s.running, kmh: s.kmh, angles: S.angles,
      flow: pt.gear !== 'N' && e > 0.05,
    });
    // Göstergeler
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    const eng = pt.engine;
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: Math.ceil(eng.maxRpm / 1000) * 1000, value: s.rpm, redFrom: eng.redline, majorStep: 1000, minorStep: 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: s.running ? 'motor' : 'MOTOR DURDU', valueText: fmt(s.rpm, 0),
    });
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, {
      min: 0, max: 260, value: Math.abs(s.kmh), majorStep: 40, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3',
    });
    ui.stats.set('gear', pt.shift ? `N→${pt.shift.target}` : pt.gear);
    ui.stats.set('ratio', s.totalRatio ? fmt(Math.abs(s.totalRatio), 2) : '—');
    ui.stats.set('in', fmt(Math.abs(s.inputRpm), 0));
    ui.stats.set('out', fmt(Math.abs(s.outputRpm), 0));
    ui.stats.set('wheel', fmt(Math.abs(s.wheelRpm), 0));
    ui.stats.set('cl', e > 0.999 ? (s.locked || pt.gear === 'N' ? 'bağlı' : 'kayıyor') : e < 0.001 ? 'ayrık' : slipping ? 'kayıyor' : 'kısmen');
    ui.stats.set('ctq', fmt(s.clutchTorque, 0));
    ui.stats.set('slip', pt.gear === 'N' ? '—' : fmt(slipRpm, 0));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('acc', fmt(s.accel, 2));
    ui.shifter.set(pt.gear, pt.shift ? pt.shift.target : null);
    renderMessages();
    // Dişli kavraması
    const showGear = pt.shift ? pt.shift.target : pt.gear !== 'N' ? pt.gear : S.lastGear;
    drawGearMesh(ui.meshView, {
      gb, showGear, inputRpm: s.inputRpm, outputRpm: s.outputRpm, wheelRpm: s.wheelRpm, angles: S.angles,
      engaged: pt.gear === showGear, engineTorque: s.engineTorque,
    });
    drawSynchroView();
    drawSpeedRpm();
    renderTable();
    // Diferansiyel
    const R = S.turn === 0 ? Infinity : Math.sign(S.turn) * (5 + 45 * (1 - Math.abs(S.turn)));
    const d = differentialSpeeds(Math.abs(s.wheelRpm), R);
    S.angles.spider += rpmToRadS(d.spider) * 3 * VIS * (S.paused ? 0 : 1 / 60) * S.speed;
    drawDifferential(ui.difView, { carrierRpm: Math.abs(s.wheelRpm), left: d.left, right: d.right, spider: d.spider, spiderAngle: S.angles.spider });
  }

  function drawSynchroView() {
    const s = snap;
    const tgt = pt.shift ? pt.shift.target : pt.gear !== 'N' ? pt.gear : null;
    const sync = tgt ? SYNC_OF[tgt] : S.lastSync;
    S.lastSync = sync;
    const [left, right] = SYNC_PAIR[sync];
    const pairRpm = n => {
      if (!n) return 0;
      const g = n === 'R' ? gb.reverse : gb.gears.find(x => x.name === n);
      return (Math.abs(s.inputRpm) * g.z1) / g.z2;
    };
    let f = 0;
    let phase = '1) Boşta: dişliler çıkış mili üzerinde serbest dönüyor. Kovan ortada.';
    let color = '#8b98a5';
    if (pt.gear === left) f = -1;
    else if (right && pt.gear === right) f = 1;
    if (f !== 0) { phase = '3) Vites takılı: kovan köpek dişlerine geçti, dişli mile kilitli.'; color = '#3fcf6e'; }
    if (pt.shift && (pt.shift.target === left || pt.shift.target === right)) {
      f = (pt.shift.target === left ? -1 : 1) * (0.3 + 0.45 * (pt.shift.progress || 0));
      phase = '2) Eşitleme: pirinç halka koniye sürtünüyor, dişli mil hızına getiriliyor…';
      color = '#ffb347';
    }
    const tName = tgt || left;
    const dRpm = sync === 'SR' ? null : pairRpm(tName) - Math.abs(s.outputRpm);
    drawSynchro(ui.syncView, {
      leftName: left, rightName: right, f, leftRpm: pairRpm(left), rightRpm: pairRpm(right), shaftRpm: s.outputRpm,
      phase: sync === 'SR' ? (f ? 'Geri vites: senkromeç yok — araç dururken takılır.' : 'Geri vites kavraması (senkromeçsiz)') : phase,
      phaseColor: color, dRpm: f === -1 || f === 1 ? 0 : dRpm,
    });
  }

  function drawSpeedRpm() {
    const ch = charts.sr;
    const eng = pt.engine;
    const r = pt.rw;
    const vMax = Math.ceil(speedFromRpm(gb, '5', eng.redline, r) / 20) * 20;
    ch.set({ xMin: 0, xMax: vMax, yMin: 0, yMax: Math.ceil(eng.maxRpm / 1000) * 1000 });
    ch.render(`${S.engineId}`, ctx => {
      ch.band(ctx, 0, vMax, 'rgba(0,0,0,0)');
      const p = ch.plot;
      ctx.fillStyle = 'rgba(255,92,92,0.10)';
      ctx.fillRect(p.x, ch.ty(ch.o.yMax), p.w, ch.ty(eng.redline) - ch.ty(ch.o.yMax));
      ch.hline(ctx, eng.idleRpm, { color: 'rgba(139,152,165,0.6)', label: 'rölanti' });
      const cols = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
      gb.gears.forEach((g, k) => {
        const v1 = speedFromRpm(gb, g.name, eng.redline, r);
        ch.line(ctx, [0, v1], [0, eng.redline], { color: cols[k], width: 2 });
        ch.text(ctx, g.name, ch.tx(v1) + 3, ch.ty(eng.redline) - 14, { color: cols[k], font: '700 12px system-ui, sans-serif' });
      });
    }, ctx => {
      if (snap.totalRatio) ch.marker(ctx, Math.abs(snap.kmh), snap.rpm, { color: '#fff', label: `${fmt(snap.rpm, 0)} d/dk · ${fmt(Math.abs(snap.kmh), 0)} km/h` });
      else ch.marker(ctx, Math.abs(snap.kmh), snap.rpm, { color: '#8b98a5', r: 4, label: 'boşta' });
    });
  }

  function renderTable() {
    const key = `${S.engineId}|${pt.gear}`;
    if (ui.tableKey === key) return;
    ui.tableKey = key;
    const eng = pt.engine;
    const r = pt.rw;
    const fd = finalDriveRatio(gb);
    const tPk = peakTorque(eng);
    const rows = [...gb.gears, gb.reverse].map(g => {
      const i = gearRatio(g);
      const it = i * fd;
      const v1000 = speedFromRpm(gb, g.name, 1000, r);
      const vMax = Math.abs(speedFromRpm(gb, g.name, eng.redline, r));
      const tw = tPk * it * gb.efficiency;
      return h('tr', { class: pt.gear === g.name ? 'on' : '' },
        h('td', null, g.name), h('td', null, g.name === 'R' ? `${g.z1}→${g.zIdler}→${g.z2}` : `${g.z1}→${g.z2}`),
        h('td', null, fmt(i, 3)), h('td', null, fmt(it, 2)), h('td', null, fmt(Math.abs(v1000), 1)), h('td', null, fmt(vMax, 0)),
        h('td', null, fmt(tw, 0)), h('td', null, fmt(tw / r / 1000, 1)));
    });
    const t = h('table', { class: 'gears' },
      h('tr', null, ...['Vites', 'Dişler', 'Oran', 'Toplam', 'km/h @1000', `km/h @${fmt(eng.redline, 0)}`, 'Tekerlek torku* [Nm]', 'Çekiş* [kN]'].map(x => h('th', null, x))),
      ...rows);
    ui.table.innerHTML = '';
    ui.table.appendChild(h('div', { class: 'hscroll' }, t));
    ui.table.appendChild(h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
      `Son tahrik: ${gb.finalDrive.z2}/${gb.finalDrive.z1} = ${fmt(fd, 3)}. *Motorun en yüksek torkunda (${fmt(tPk, 0)} Nm), ` +
      `%${fmt(gb.efficiency * 100, 0)} verimle. Çekiş = tekerlek torku / lastik yarıçapı (${fmt(r * 1000, 0)} mm). ` +
      'Hız = devir × 2π × r / (60 × toplam oran).') }));
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const key = recent.map(m => m.t).join(',') + pt.engineState + (snap.tcsActive ? 'tcs' : '') + (snap.cut ? 'cut' : '');
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (pt.engineState === 'off') ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Motor kapalı — debriyaja basıp (veya boşa alıp) "Motoru çalıştır" düğmesine tıkla (K).'));
    if (snap.cut) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Devir sınırında: tork yumuşakça azaltılıyor.'));
    if (snap.tcsActive) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Çekiş kontrolü devrede: tekerlek patinajı engelleniyor.'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Manuel şanzıman', mount, update, draw, unmount, state: S, get pt() { return pt; } };
}

};
__defs["src/render/autoDetails.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawTorqueConverter", { enumerable: true, get: () => drawTorqueConverter });
Object.defineProperty(__exports, "drawAutoElements", { enumerable: true, get: () => drawAutoElements });
Object.defineProperty(__exports, "drawRavigneaux", { enumerable: true, get: () => drawRavigneaux });
Object.defineProperty(__exports, "drawHydraulics", { enumerable: true, get: () => drawHydraulics });
Object.defineProperty(__exports, "drawSimplePlanet", { enumerable: true, get: () => drawSimplePlanet });
Object.defineProperty(__exports, "drawRearSets", { enumerable: true, get: () => drawRearSets });
Object.defineProperty(__exports, "MEMBER_COLORS", { enumerable: true, get: () => MEMBER_COLORS });
// Otomatik şanzıman çizimleri: tork konvertörü kesiti, eleman (kavrama/fren) blok şeması,
// Ravigneaux planet seti (önden, iki katman), sadeleştirilmiş hidrolik şema ve basit planet laboratuvarı.
const { fmt } = __require("src/core/format.js");
const { clamp, TAU } = __require("src/core/math.js");
const { drawGear } = __require("src/render/gearDraw.js");

const MEMBER_COLORS = { S1: '#b48cff', S2: '#4fd1e8', C: '#7ee0c3', R: '#e0a458', IN: '#5aa9ff' };

// ---------- Tork konvertörü (yarım kesit) ----------
// s: { pumpRpm, turbineRpm, sr, tr, eff, locked, tccCap, tccMax, flow (0–1), phase(anim), SRc }
function drawTorqueConverter(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W * 0.5;
  const axisY = H * 0.88;
  const rt = Math.min(H * 0.22, W * 0.15); // torus kesit yarıçapı
  const cy = axisY - rt * 2.0; // torus merkezi
  ctx.save();
  // Mil ve gövde
  ctx.fillStyle = '#56657a';
  ctx.fillRect(18, axisY - 4, W - 36, 8);
  ctx.strokeStyle = '#6b7889';
  ctx.lineWidth = 3;
  // Ön kapak (motora bağlı) torusun üstünden geçip pompaya kaynaklıdır
  ctx.beginPath();
  ctx.moveTo(cx - rt * 2.9, axisY - 6);
  ctx.lineTo(cx - rt * 2.9, cy - rt * 1.2);
  ctx.quadraticCurveTo(cx - rt * 2.9, cy - rt * 1.45, cx - rt * 2.5, cy - rt * 1.45);
  ctx.lineTo(cx + rt * 0.5, cy - rt * 1.45);
  ctx.quadraticCurveTo(cx + rt * 1.25, cy - rt * 1.45, cx + rt * 1.0, cy - rt * 0.6);
  ctx.stroke();
  // Kilitleme kavraması (ön kapak ile türbin arası)
  const tccF = clamp(s.tccCap / Math.max(1, s.tccMax), 0, 1);
  ctx.fillStyle = s.locked ? '#ffd166' : tccF > 0.05 ? '#f5b041' : '#3a4656';
  ctx.fillRect(cx - rt * 2.75 + (1 - tccF) * 4, cy - rt * 1.2, rt * 0.22, rt * 1.6);
  ctx.fillStyle = '#c98f5a';
  ctx.fillRect(cx - rt * 2.83, cy - rt * 1.2, 4, rt * 1.6);
  // Türbin (sol yarım torus) ve pompa (sağ yarım torus)
  const half = (dir, fill, edge) => {
    ctx.beginPath();
    ctx.arc(cx + dir * rt * 0.06, cy, rt, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  half(-1, '#1b3550', '#5aa9ff');
  half(1, '#3a2a1a', '#ff9f43');
  // Kanat çizgileri (dönüşü göstermek için kayar)
  const blades = (dir, rpm, color) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + dir * rt * 0.06, cy, rt * 0.96, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const off = ((s.anim * rpm) / 60) % 1;
    for (let k = -1; k < 9; k++) {
      const y = cy - rt + ((k + off) / 8) * 2 * rt;
      ctx.beginPath(); ctx.moveTo(cx - rt * 1.1, y); ctx.lineTo(cx + rt * 1.1, y); ctx.stroke();
    }
    ctx.restore();
  };
  blades(-1, s.turbineRpm, 'rgba(90,169,255,0.45)');
  blades(1, s.pumpRpm, 'rgba(255,159,67,0.45)');
  // Stator (iç yarıçapta, ortada)
  const statorLocked = !s.locked && s.sr < s.SRc;
  ctx.fillStyle = statorLocked ? '#7ee0c3' : '#56657a';
  ctx.beginPath();
  ctx.ellipse(cx, cy + rt * 0.78, rt * 0.22, rt * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#0d1117';
  ctx.beginPath(); ctx.moveTo(cx, cy + rt * 1.08); ctx.lineTo(cx, axisY - 4); ctx.stroke();
  // Yağ akışı (torus içinde döngü): pompa dışa atar → türbine çarpar → içten stator → pompa
  if (!s.locked && s.flow > 0.02) {
    ctx.strokeStyle = `rgba(255,214,102,${0.35 + 0.6 * s.flow})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -s.anim * 120 * s.flow;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rt * 0.62, rt * 0.62, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // yön okları
    ctx.fillStyle = 'rgba(255,214,102,0.95)';
    for (const [a, rot] of [[-Math.PI / 2, Math.PI], [Math.PI / 2, 0]]) {
      const x = cx + Math.cos(a) * rt * 0.62;
      const y = cy + Math.sin(a) * rt * 0.62;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // Etiketler
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5aa9ff';
  ctx.fillText('Türbin', cx - rt * 0.6, cy - rt * 1.12);
  ctx.fillStyle = '#ff9f43';
  ctx.fillText('Pompa (çark)', cx + rt * 0.7, cy - rt * 1.12);
  // Devirler renkli çarkların üstünde: iki temada da açık renk yazı
  ctx.fillStyle = '#f4f8fc';
  ctx.fillText(`${fmt(s.turbineRpm, 0)} d/dk`, cx - rt * 0.6, cy + 4);
  ctx.fillText(`${fmt(s.pumpRpm, 0)} d/dk`, cx + rt * 0.6, cy + 4);
  ctx.fillStyle = statorLocked ? '#7ee0c3' : '#8b98a5';
  ctx.fillText(statorLocked ? 'Stator: kilitli (tork artırıyor)' : 'Stator: serbest dönüyor', cx, axisY + 2 - 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = s.locked ? '#ffd166' : '#8b98a5';
  ctx.fillText(s.locked ? 'Kilitleme kavraması: KİLİTLİ' : tccF > 0.05 ? 'Kilitleme kavraması: kapanıyor…' : 'Kilitleme kavraması: açık', 10, 16);
  ctx.fillStyle = '#c9d4df';
  ctx.fillText('← motor (ön kapak)', 10, axisY - 12);
  ctx.textAlign = 'right';
  ctx.fillText('şanzımana (türbin mili) →', W - 10, axisY - 12);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  ctx.fillText(`SR = ${fmt(s.sr, 2)} · TR = ${fmt(s.tr, 2)} · verim %${fmt(s.eff * 100, 0)}`, W - 10, 16);
  ctx.restore();
}

// ---------- Eleman blok şeması (kavramalar / frenler) ----------
// s: { pressures {K1..F}, speeds {IN,S1,S2,C,R}, flowOn, gearLabel }
function drawAutoElements(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const rear = s.rear || [];
  const rowH = 74;
  const H = view.height - rear.length * rowH; // ön (Ravigneaux) bölümün yüksekliği
  const xIn = 14;
  const xCl = W * 0.27;
  const xM = W * 0.55;
  const xBr = W * 0.84;
  const rows = { S2: H * 0.18, S1: H * 0.4, C: H * 0.62, R: H * 0.85 };
  ctx.save();
  ctx.font = '12px system-ui, sans-serif';
  // Giriş mili (türbin)
  ctx.fillStyle = MEMBER_COLORS.IN;
  ctx.fillRect(xIn, rows.S2 - 14, 64, rows.C - rows.S2 + 28);
  ctx.fillStyle = '#0d1117';
  ctx.textAlign = 'center';
  ctx.fillText('GİRİŞ', xIn + 32, (rows.S2 + rows.C) / 2 - 6);
  ctx.fillText('(türbin)', xIn + 32, (rows.S2 + rows.C) / 2 + 9);
  const member = (key, label) => {
    const y = rows[key];
    ctx.fillStyle = MEMBER_COLORS[key];
    ctx.beginPath(); ctx.roundRect(xM - 70, y - 15, 140, 30, 8); ctx.fill();
    ctx.fillStyle = '#0d1117';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(label, xM, y - 2);
    ctx.font = '11px system-ui, sans-serif';
    const sp = s.speeds ? s.speeds[key] : 0;
    ctx.fillText(Math.abs(sp) < 1 ? 'duruyor' : `${fmt(sp, 0)} d/dk`, xM, y + 11);
  };
  const clutch = (name, y, target) => {
    const p = clamp(s.pressures[name] || 0, 0, 1);
    const on = p > 0.95;
    // hat
    ctx.strokeStyle = on ? '#ffb347' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xIn + 64, y); ctx.lineTo(xCl - 22, y); ctx.moveTo(xCl + 22, y); ctx.lineTo(xM - 70, rows[target]); ctx.stroke();
    // plaka paketi
    const gap = (1 - p) * 6;
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#c98f5a' : '#9aa7b5';
      const x = xCl - 14 + k * 8 + (k % 2 ? gap * 0.5 : -gap * 0.5) * (k < 2 ? 1 : -1);
      ctx.fillRect(x, y - 14, 5, 28);
    }
    ctx.fillStyle = on ? '#ffd166' : p > 0.02 ? '#f5b041' : '#8b98a5';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(name, xCl, y - 20);
    ctx.font = '10px system-ui, sans-serif';
    if (p > 0.02 && p < 0.98) ctx.fillText(`%${fmt(p * 100, 0)}`, xCl, y + 26);
  };
  const brake = (name, y, label) => {
    const p = clamp(s.pressures[name] || 0, 0, 1);
    const on = p > 0.95;
    ctx.strokeStyle = on ? '#ff6b6b' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xM + 70, y); ctx.lineTo(xBr - 20, y); ctx.stroke();
    ctx.fillStyle = on ? '#ff6b6b' : p > 0.02 ? '#f5b041' : '#3a4656';
    ctx.fillRect(xBr - 20, y - 13, 40, 26);
    // gövdeye bağlantı (taralı)
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(xBr + 24 + k * 5, y + 14); ctx.lineTo(xBr + 30 + k * 5, y - 14); ctx.stroke(); }
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(name, xBr, y + 4);
    ctx.fillStyle = '#8b98a5';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, xBr, y - 18);
  };
  clutch('K1', rows.S2, 'S2');
  clutch('K2', rows.S1, 'S1');
  clutch('K3', rows.C, 'C');
  member('S2', 'Küçük güneş');
  member('S1', 'Büyük güneş');
  member('C', 'Planet taşıyıcı');
  member('R', 'Çember → ÇIKIŞ');
  brake('B2', rows.S1, 'fren');
  brake('B1', rows.C - 14, 'fren');
  // Tek yönlü kavrama
  const pf = s.pressures.F || 0;
  ctx.fillStyle = pf > 0.5 ? '#ff6b6b' : '#3a4656';
  ctx.beginPath(); ctx.arc(xBr, rows.C + 20, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('F', xBr, rows.C + 24);
  ctx.strokeStyle = pf > 0.5 ? '#ff6b6b' : 'rgba(139,152,165,0.4)';
  ctx.beginPath(); ctx.moveTo(xM + 70, rows.C + 6); ctx.lineTo(xBr - 11, rows.C + 20); ctx.stroke();
  ctx.fillStyle = '#8b98a5';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('tek yönlü', xBr + 38, rows.C + 24);
  // Çıkış
  ctx.strokeStyle = MEMBER_COLORS.R;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(xM + 70, rows.R); ctx.lineTo(W - 14, rows.R); ctx.stroke();
  ctx.fillStyle = '#e0a458';
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(rear.length ? '→ arka sete' : '→ son tahrik', W - 14, rows.R - 8);
  // Arka basit planet setleri: çember giriş, taşıyıcı çıkış; fren güneşi tutar (azaltma), kavrama seti kilitler (1:1)
  rear.forEach((rs, k) => {
    const y0 = H + k * rowH;
    const yc = y0 + rowH / 2 - 2;
    ctx.strokeStyle = '#2a3544';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(10, y0 + 2); ctx.lineTo(W - 10, y0 + 2); ctx.stroke();
    ctx.setLineDash([]);
    const sp = s.speeds || {};
    const box = (x, label, val, col) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(x - 58, yc - 15, 116, 30, 8); ctx.fill();
      ctx.fillStyle = '#0d1117';
      ctx.textAlign = 'center';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(label, x, yc - 3);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(Math.abs(val) < 1 ? 'duruyor' : `${fmt(val, 0)} d/dk`, x, yc + 10);
    };
    const xR = W * 0.2;
    const xS = W * 0.5;
    const xC = W * 0.8;
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'left';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`${rs.name} (çember ${rs.zr} · güneş ${rs.zs})`, 12, y0 + 14);
    box(xR, 'Çember (giriş)', sp[rs.r] || 0, MEMBER_COLORS.R);
    box(xS, 'Güneş', sp[rs.s] || 0, MEMBER_COLORS.S1);
    box(xC, k === rear.length - 1 ? 'Taşıyıcı → ÇIKIŞ' : 'Taşıyıcı → sonraki', sp[rs.c] || 0, MEMBER_COLORS.C);
    const pB = clamp(s.pressures[rs.brake] || 0, 0, 1);
    const pK = clamp(s.pressures[rs.lock] || 0, 0, 1);
    ctx.font = '700 11px system-ui, sans-serif';
    // Fren (güneşi gövdeye tutar)
    ctx.fillStyle = pB > 0.95 ? '#ff6b6b' : pB > 0.02 ? '#f5b041' : '#3a4656';
    ctx.fillRect(xS - 22, yc + 19, 44, 14);
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.fillText(`${rs.brake} fren`, xS, yc + 30);
    // Kilit kavraması (güneş ↔ taşıyıcı)
    ctx.strokeStyle = pK > 0.95 ? '#ffb347' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = pK > 0.95 ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xS + 58, yc); ctx.lineTo(xC - 58, yc); ctx.stroke();
    ctx.fillStyle = pK > 0.95 ? '#ffd166' : pK > 0.02 ? '#f5b041' : '#8b98a5';
    ctx.fillText(`${rs.lock} kilit`, (xS + xC) / 2, yc - 8);
    ctx.fillStyle = pK > 0.5 ? '#ffd166' : pB > 0.5 ? '#ff8a8a' : '#8b98a5';
    ctx.font = '600 11px system-ui, sans-serif';
    const mode = pK > 0.5 ? 'şu an: 1:1 (direkt)' : pB > 0.5 ? `şu an: azaltma ×${fmt(1 + rs.zs / rs.zr, 2)}` : 'şu an: serbest';
    ctx.textAlign = 'right';
    ctx.fillText(mode, W - 12, y0 + 14);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Vites: ${s.gearLabel}`, 10, 16);
  ctx.restore();
}

// ---------- Ravigneaux planet seti (önden, iki katman) ----------
// s: { teeth, angles {S1,S2,C,R,long,short}, held: [members], inputs: [members], speeds }
function drawRavigneaux(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const t = s.teeth;
  const cw = W / 2;
  const Rmax = Math.min(cw * 0.42, H * 0.34);
  const m = (2 * Rmax) / (t.ring + 6); // modül (px/diş)
  const rS1 = (t.sunLarge * m) / 2;
  const rS2 = (t.sunSmall * m) / 2;
  const rR = (t.ring * m) / 2;
  const rPL = (t.pinionLong * m) / 2;
  const rPS = (t.pinionShort * m) / 2;
  const dLong = rS1 + rPL;
  const dShort = rS2 + rPS;
  const dPP = rPS + rPL;
  const phi = Math.acos((dShort * dShort + dLong * dLong - dPP * dPP) / (2 * dShort * dLong));
  const tag = (x, y, key) => {
    const held = s.held.includes(key);
    const inp = s.inputs.includes(key);
    if (!held && !inp) return;
    ctx.save();
    ctx.font = '700 10px system-ui, sans-serif';
    const txt = held ? 'SABİT' : 'GİRİŞ';
    const w = ctx.measureText(txt).width + 8;
    ctx.fillStyle = held ? '#ff6b6b' : '#5aa9ff';
    ctx.fillRect(x - w / 2, y - 7, w, 14);
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y);
    ctx.restore();
  };
  const ringDraw = (cx, cy) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.angles.R);
    ctx.fillStyle = MEMBER_COLORS.R;
    ctx.beginPath();
    ctx.arc(0, 0, rR + m * 3.2, 0, TAU);
    ctx.arc(0, 0, rR + m * 0.6, 0, TAU, true);
    ctx.fill();
    ctx.strokeStyle = MEMBER_COLORS.R;
    ctx.lineWidth = Math.max(1.5, m * 0.9);
    for (let k = 0; k < t.ring; k++) {
      const a = (k / t.ring) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rR + m * 0.7), Math.sin(a) * (rR + m * 0.7)); ctx.lineTo(Math.cos(a) * (rR - m * 0.7), Math.sin(a) * (rR - m * 0.7)); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rR + m * 0.8, 0); ctx.lineTo(rR + m * 3, 0); ctx.stroke();
    ctx.restore();
  };
  const carrierDraw = (cx, cy, pos) => {
    ctx.strokeStyle = MEMBER_COLORS.C;
    ctx.lineWidth = Math.max(3, m * 1.6);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    pos.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  ctx.save();
  // Sol katman: büyük güneş + uzun planetler + çember
  for (const layer of [0, 1]) {
    const cx = cw * (layer + 0.5);
    const cy = H * 0.5 + 10;
    ringDraw(cx, cy);
    const longPos = [0, 1, 2].map(k => {
      const a = s.angles.C + (k * TAU) / 3;
      return [cx + Math.cos(a) * dLong, cy + Math.sin(a) * dLong, a];
    });
    if (layer === 0) {
      carrierDraw(cx, cy, longPos);
      drawGear(ctx, cx, cy, rS1, t.sunLarge, s.angles.S1, { fill: MEMBER_COLORS.S1, edge: '#6d4fb3' });
      longPos.forEach(([x, y]) => drawGear(ctx, x, y, rPL, t.pinionLong, s.angles.long, { fill: '#9aa7b5', edge: '#56657a' }));
      tag(cx, cy, 'S1');
    } else {
      const shortPos = [0, 1, 2].map(k => {
        const a = s.angles.C + (k * TAU) / 3 - phi;
        return [cx + Math.cos(a) * dShort, cy + Math.sin(a) * dShort];
      });
      carrierDraw(cx, cy, longPos);
      drawGear(ctx, cx, cy, rS2, t.sunSmall, s.angles.S2, { fill: MEMBER_COLORS.S2, edge: '#1d7f8f' });
      longPos.forEach(([x, y]) => drawGear(ctx, x, y, rPL, t.pinionLong, s.angles.long, { fill: '#9aa7b5', edge: '#56657a' }));
      shortPos.forEach(([x, y]) => drawGear(ctx, x, y, rPS, t.pinionShort, s.angles.short, { fill: '#c9d4df', edge: '#6c7887' }));
      tag(cx, cy, 'S2');
    }
    tag(cx, cy - rR - m * 5.2, 'R');
    tag(longPos[0][0], longPos[0][1] - rPL - 10, 'C');
    ctx.fillStyle = '#c9d4df';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(layer === 0 ? 'Büyük güneş katmanı' : 'Küçük güneş katmanı', cx, 14);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(layer === 0 ? 'S1 + uzun planetler + çember' : 'S2 + kısa + uzun planetler + çember', cx, 28);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    const sp = s.speeds || {};
    const sun = layer === 0 ? 'S1' : 'S2';
    ctx.fillText(`güneş ${fmt(sp[sun] || 0, 0)} · taşıyıcı ${fmt(sp.C || 0, 0)} · çember ${fmt(sp.R || 0, 0)} d/dk`, cx, H - 8);
  }
  ctx.restore();
}

// ---------- Hidrolik şema ----------
// s: { selector, linePressure, pressures, elements:[...], solenoids:[{name,on}], tcc, throttle, kmh, flowAnim }
function drawHydraulics(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';
  const box = (x, y, w, h, title, sub, active, color = '#4fb3ff') => {
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = active ? color : '#2a3544';
    ctx.lineWidth = active ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.stroke();
    const lines = title.split('\n');
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.font = '600 11px system-ui, sans-serif';
    const top = y + h / 2 - ((lines.length - 1) * 12 + (sub ? 12 : 0)) / 2 + 4;
    lines.forEach((l, k) => ctx.fillText(l, x + w / 2, top + k * 12));
    if (sub) {
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#8b98a5';
      ctx.fillText(sub, x + w / 2, top + lines.length * 12);
    }
  };
  const pipe = (pts, p, color = '#ffb347') => {
    ctx.strokeStyle = p > 0.05 ? color : 'rgba(139,152,165,0.25)';
    ctx.lineWidth = p > 0.05 ? 1.5 + 3 * p : 1.5;
    ctx.setLineDash(p > 0.05 ? [6, 5] : []);
    ctx.lineDashOffset = -s.flowAnim * 30;
    ctx.beginPath();
    pts.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const bw = W * 0.17;
  const bh = 46;
  const y0 = 24;
  const xP = W * 0.02;
  const xRg = W * 0.215;
  const xMv = W * 0.41;
  const xT = W * 0.81;
  // Pompa → regülatör → manuel valf
  box(xP, y0, bw, bh, 'Yağ\npompası', 'motorla döner', true, '#ff9f43');
  box(xRg, y0, bw, bh, 'Basınç\nregülatörü', `${fmt(s.linePressure, 1)} bar`, true);
  box(xMv, y0, bw, bh, 'Manuel\nvalf', `konum ${s.selector}`, true);
  pipe([[xP + bw, y0 + bh / 2], [xRg, y0 + bh / 2]], 1);
  pipe([[xRg + bw, y0 + bh / 2], [xMv, y0 + bh / 2]], 1);
  // TCU + solenoidler
  box(xT, y0, bw, bh, 'TCU', `${fmt(s.kmh, 0)} km/h · %${fmt(s.throttle * 100, 0)}`, true, '#7ee0c3');
  const yS = y0 + bh + 34;
  const sol = (x, label, on) => {
    ctx.strokeStyle = 'rgba(126,224,195,0.6)';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xT + bw / 2, y0 + bh); ctx.lineTo(x, yS - 9); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = on ? '#3fcf6e' : '#3a4656';
    ctx.beginPath(); ctx.arc(x, yS, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'center';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, x, yS + 22);
  };
  const xV = xMv;
  box(xV, yS - bh / 2, bw, bh, 'Vites\nvalfleri', '', true);
  pipe([[xMv + bw / 2, y0 + bh], [xV + bw / 2, yS - bh / 2]], s.selector === 'P' || s.selector === 'N' ? 0 : 1);
  // Solenoidler: [{ name, on }] — 4 ileride iki vites solenoidi (ikili kod), diğerlerinde eleman başına bir solenoid
  const sols = [...(s.solenoids || []), { name: 'TCC', on: s.tcc }];
  const sx0 = W * 0.64;
  const sx1 = W * 0.93;
  const solX = sols.map((_, k) => (sols.length === 1 ? sx0 : sx0 + ((sx1 - sx0) * k) / (sols.length - 1)));
  sols.forEach((so, k) => sol(solX[k], so.name, so.on));
  const xTcc = solX[solX.length - 1];
  ctx.strokeStyle = 'rgba(126,224,195,0.35)';
  ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.moveTo(solX[0] - 9, yS); ctx.lineTo(xV + bw, yS); ctx.stroke();
  ctx.setLineDash([]);
  const bwOld = bw;
  // Elemanlar
  const els = s.elements || ['K1', 'K2', 'K3', 'B1', 'B2'];
  const nBox = els.length + 1;
  const yE = H - 52;
  const ew = Math.min(70, (W - 40) / (nBox * 1.08));
  const gapE = (W - 40 - ew * nBox) / (nBox - 1);
  els.forEach((e, k) => {
    const x = 20 + k * (ew + gapE);
    const p = clamp(s.pressures[e] || 0, 0, 1);
    pipe([[xV + bwOld * 0.5, yS + bh / 2], [xV + bwOld * 0.5, yE - 24], [x + ew / 2, yE - 24], [x + ew / 2, yE]], p);
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = p > 0.95 ? '#ffb347' : '#2a3544';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, yE, ew, 40, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p > 0.95 ? '#ffb347' : '#f5b041';
    ctx.fillRect(x + 3, yE + 40 - 3 - 34 * p, 6, 34 * p);
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.font = `700 ${ew < 50 ? 11 : 12}px system-ui, sans-serif`;
    ctx.fillText(e, x + ew / 2 + 4, yE + 18);
    ctx.font = `${ew < 52 ? 9 : 10}px system-ui, sans-serif`;
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(ew < 52 ? fmt(p * s.linePressure, 1) : `${fmt(p * s.linePressure, 1)} bar`, x + ew / 2 + 4, yE + 32);
  });
  // TCC elemanı
  const xc = 20 + els.length * (ew + gapE);
  const pt = s.tcc ? 1 : 0;
  pipe([[xTcc, yS + 9], [xTcc, yE - 10], [xc + ew / 2, yE - 10], [xc + ew / 2, yE]], pt, '#ffd166');
  ctx.fillStyle = '#1c2430';
  ctx.strokeStyle = pt ? '#ffd166' : '#2a3544';
  ctx.beginPath(); ctx.roundRect(xc, yE, ew, 40, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('Kilitleme', xc + ew / 2, yE + 17);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(pt ? 'açık (basınçlı)' : 'kapalı', xc + ew / 2, yE + 31);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8b98a5';
  ctx.fillText('Basınçlı hat: turuncu · kalınlık ≈ basınç', 10, 14);
  ctx.restore();
}

// ---------- Basit planet laboratuvarı ----------
// s: { zs, zp, zr, angles {s,c,r,p}, input, held, output, ratio }
function drawSimplePlanet(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W * 0.36;
  const cy = H * 0.52;
  const Rr = Math.min(W * 0.3, H * 0.42);
  const m = (2 * Rr) / (s.zr + 6);
  const rs = (s.zs * m) / 2;
  const rp = (s.zp * m) / 2;
  const rr = (s.zr * m) / 2;
  const d = rs + rp;
  const role = k => (k === s.input ? 'GİRİŞ' : k === s.held ? 'SABİT' : k === s.output ? 'ÇIKIŞ' : '');
  const roleColor = k => (k === s.input ? '#5aa9ff' : k === s.held ? '#ff6b6b' : '#3fcf6e');
  ctx.save();
  // Çember
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.angles.r);
  ctx.fillStyle = '#e0a458';
  ctx.beginPath(); ctx.arc(0, 0, rr + m * 3, 0, TAU); ctx.arc(0, 0, rr + m * 0.6, 0, TAU, true); ctx.fill();
  ctx.strokeStyle = '#e0a458';
  ctx.lineWidth = Math.max(1.5, m * 0.9);
  for (let k = 0; k < s.zr; k++) {
    const a = (k / s.zr) * TAU;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rr + m * 0.7), Math.sin(a) * (rr + m * 0.7)); ctx.lineTo(Math.cos(a) * (rr - m * 0.7), Math.sin(a) * (rr - m * 0.7)); ctx.stroke();
  }
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rr + m, 0); ctx.lineTo(rr + m * 2.8, 0); ctx.stroke();
  ctx.restore();
  // Taşıyıcı kolları
  const pos = [0, 1, 2].map(k => [cx + Math.cos(s.angles.c + (k * TAU) / 3) * d, cy + Math.sin(s.angles.c + (k * TAU) / 3) * d]);
  ctx.strokeStyle = '#7ee0c3';
  ctx.lineWidth = Math.max(4, m * 2);
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); pos.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.closePath(); ctx.stroke();
  ctx.globalAlpha = 1;
  drawGear(ctx, cx, cy, rs, s.zs, s.angles.s, { fill: '#b48cff', edge: '#6d4fb3' });
  pos.forEach(([x, y]) => drawGear(ctx, x, y, rp, s.zp, s.angles.p, { fill: '#9aa7b5', edge: '#56657a' }));
  // Roller
  const legendX = W * 0.72;
  const items = [['s', 'Güneş dişli', '#b48cff', s.zs], ['c', 'Planet taşıyıcı', '#7ee0c3', null], ['r', 'Çember dişli', '#e0a458', s.zr]];
  items.forEach(([k, name, col, z], i) => {
    const y = 30 + i * 46;
    ctx.fillStyle = col;
    ctx.fillRect(legendX, y - 10, 14, 14);
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${name}${z ? ` (${z} diş)` : ''}`, legendX + 22, y + 2);
    const r = role(k);
    if (r) {
      ctx.fillStyle = roleColor(k);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(r, legendX + 22, y + 19);
    }
  });
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  const ry = 30 + 3 * 46;
  if (s.ratio) {
    ctx.fillText(`Oran = ${fmt(s.ratio, 3)}`, legendX, ry);
    ctx.fillStyle = '#8b98a5';
    const kind = s.ratio < 0 ? 'Ters yön (geri vites)' : Math.abs(s.ratio) > 1 ? 'Hız azalır, tork artar' : 'Hız artar (overdrive)';
    ctx.fillText(kind, legendX, ry + 20);
    ctx.fillText(s.formula, legendX, ry + 40);
  } else {
    ctx.fillStyle = '#ff8a8a';
    ctx.fillText('Giriş ve sabit eleman farklı olmalı', legendX, ry);
  }
  ctx.restore();
}

// ---------- Arka basit planet setleri (önden) ----------
// s: { sets: gb.rearSets, angles: { [üye]: açı, ['p:'+üye]: planet açısı }, speeds, pressures }
function drawRearSets(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const n = s.sets.length;
  const cw = W / n;
  ctx.save();
  s.sets.forEach((rs, k) => {
    const cx = cw * (k + 0.5);
    const cy = H * 0.52;
    const R = Math.min(cw * 0.36, H * 0.36);
    const m = (2 * R) / (rs.zr + 6);
    const rS = (rs.zs * m) / 2;
    const rP = (rs.zp * m) / 2;
    const rR = (rs.zr * m) / 2;
    const d = rS + rP;
    const ang = s.angles || {};
    // Çember
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang[rs.r] || 0);
    ctx.fillStyle = MEMBER_COLORS.R;
    ctx.beginPath(); ctx.arc(0, 0, rR + m * 3, 0, TAU); ctx.arc(0, 0, rR + m * 0.6, 0, TAU, true); ctx.fill();
    ctx.strokeStyle = MEMBER_COLORS.R;
    ctx.lineWidth = Math.max(1.2, m * 0.9);
    for (let j = 0; j < rs.zr; j++) {
      const a = (j / rs.zr) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rR + m * 0.7), Math.sin(a) * (rR + m * 0.7)); ctx.lineTo(Math.cos(a) * (rR - m * 0.7), Math.sin(a) * (rR - m * 0.7)); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rR + m, 0); ctx.lineTo(rR + m * 2.8, 0); ctx.stroke();
    ctx.restore();
    // Taşıyıcı + planetler
    const pos = [0, 1, 2].map(j => [cx + Math.cos((ang[rs.c] || 0) + (j * TAU) / 3) * d, cy + Math.sin((ang[rs.c] || 0) + (j * TAU) / 3) * d]);
    ctx.strokeStyle = MEMBER_COLORS.C;
    ctx.lineWidth = Math.max(3, m * 1.6);
    ctx.beginPath(); pos.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
    drawGear(ctx, cx, cy, rS, rs.zs, ang[rs.s] || 0, { fill: MEMBER_COLORS.S1, edge: '#6d4fb3' });
    pos.forEach(([x, y]) => drawGear(ctx, x, y, rP, rs.zp, ang[`p:${rs.c}`] || 0, { fill: '#9aa7b5', edge: '#56657a' }));
    const pB = (s.pressures || {})[rs.brake] || 0;
    const pK = (s.pressures || {})[rs.lock] || 0;
    const tag = pK > 0.5 ? ['KİLİTLİ 1:1', '#ffd166'] : pB > 0.5 ? ['GÜNEŞ SABİT', '#ff6b6b'] : ['serbest', '#8b98a5'];
    ctx.font = '700 10px system-ui, sans-serif';
    const tw = ctx.measureText(tag[0]).width + 8;
    ctx.fillStyle = tag[1];
    ctx.fillRect(cx - tw / 2, cy - 7, tw, 14);
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag[0], cx, cy);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c9d4df';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`${rs.name}`, cx, 16);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`diş ${rs.zs}/${rs.zp}/${rs.zr} · ×${fmt(1 + rs.zs / rs.zr, 2)} veya 1:1`, cx, 30);
    const sp = s.speeds || {};
    ctx.fillText(`çember ${fmt(sp[rs.r] || 0, 0)} → taşıyıcı ${fmt(sp[rs.c] || 0, 0)} d/dk`, cx, H - 8);
  });
  ctx.restore();
}

};
__defs["src/ui/pages/automaticPage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createAutomaticPage", { enumerable: true, get: () => createAutomaticPage });
// ŞANZIMAN → Otomatik: tork konvertörü, Ravigneaux planet seti, kavramalar/frenler, hidrolik mantık,
// vites geçiş haritası ve evreleri; ayrıca tek planet seti laboratuvarı.
const { feedPowertrain } = __require("src/ui/soundControl.js");
const { h } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { rpmToRadS } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { ENGINES, getEngine } = __require("data/engines.js");
const { AUTO_4, AUTOMATICS } = __require("data/gearboxes.js");
const { getVehicle } = __require("data/vehicles.js");
const { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } = __require("src/ui/components.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawTorqueConverter, drawAutoElements, drawRavigneaux, drawHydraulics, drawSimplePlanet, drawRearSets, MEMBER_COLORS } = __require("src/render/autoDetails.js");
const { Powertrain } = __require("src/vehicle/powertrain.js");
const { elementNames, upshiftRpm, downshiftRpmInLower, shiftSpeedKmh, topGear } = __require("src/gearbox/automatic.js");
const { navigate } = __require("src/core/router.js");
const { ravigneauxPlanetSpins, simplePlanetRatio, simplePlanetSpin } = __require("src/gearbox/planetary.js");

const MAP_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#a9e34b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa'];
const { torqueRatio } = __require("src/gearbox/torqueConverter.js");

const VIS = 1 / 40;
const LAB = { zs: 30, zp: 21, zr: 72 };
const LAB_NAMES = { s: 'güneş', c: 'taşıyıcı', r: 'çember' };

function createAutomaticPage(speeds = 4) {
  const gb = AUTOMATICS[speeds] || AUTO_4;
  const veh = getVehicle('kompakt');
  const S = {
    engineId: '20tdi', speed: 1, paused: false, throttle: 0, brake: 0, gasKey: false, brakeKey: false, anim: 0,
    ang: { S1: 0, S2: 0, C: 0, R: 0, long: 0, short: 0 },
    lab: { input: 's', held: 'r', ang: { s: 0, c: 0, r: 0, p: 0 } },
  };
  let pt = makePt();
  let snap = pt.snapshot();
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function makePt() {
    return new Powertrain({ engine: getEngine(S.engineId), gearbox: gb, vehicle: veh });
  }

  function selector(pos) {
    pt.requestSelector(pos);
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Şanzıman', title: `Otomatik şanzıman (${gb.speeds} ileri, tork konvertörlü)`,
      desc: 'Debriyaj yerine yağla çalışan bir [[torkkonvertoru|tork konvertörü]], dişliler yerine bir [[ravigneaux|Ravigneaux planet seti]] ' +
        've hangi parçanın döneceğine/duracağına karar veren [[kavramaok|kavramalar]] ile [[fren|frenler]]. ' +
        'Vitesleri [[tcu]] ve [[valfgovdesi|hidrolik valf gövdesi]] değiştirir.',
    }));
    const thrSl = slider({ label: 'Gaz pedalı', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    ui.sel = segmented({
      value: 'P', onChange: v => selector(v),
      options: ['P', 'R', 'N', 'D', 'M'].map(p => ({ value: p, label: p, title: { P: 'Park', R: 'Geri', N: 'Boş', D: 'Sürüş (otomatik)', M: 'Manuel mod (+/−)' }[p] })),
    });
    const minus = button('− (küçült)', () => pt.manualShift(-1));
    const plus = button('+ (büyüt)', () => pt.manualShift(1));
    const engSel = h('select', { 'aria-label': 'Motor' }, ENGINES.filter(e => e.type !== 'electric').map(e => h('option', { value: e.id }, e.name)));
    engSel.value = S.engineId;
    engSel.addEventListener('change', () => { S.engineId = engSel.value; pt = makePt(); charts.map.cacheKey = null; charts.conv.cacheKey = null; });
    ui.speedSeg = segmented({ label: 'Zaman', value: 1, onChange: v => { S.speed = v; }, options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }, { value: 0.05, label: '×1/20' }] });
    ui.msg = h('div', { class: 'msg-bar' });
    const variant = segmented({
      label: 'Şanzıman tipi', value: gb.speeds, onChange: v => navigate(`sanziman/otomatik/${v}`),
      options: [{ value: 4, label: '4 ileri' }, { value: 5, label: '5 ileri' }, { value: 9, label: '9 ileri (spor)' }],
    });
    root.appendChild(card({},
      h('div', { class: 'controls' }, variant.el, thrSl.el, brSl.el,
        h('div', { class: 'ctrl', style: { flex: '0 1 auto' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D M)'),
          h('div', { class: 'btn-row' }, ui.sel.el, minus, plus))),
      h('div', { class: 'btn-row', style: { marginTop: '10px' } }, (ui.ign = ignitionButton(() => pt)).el, button('↺ Sıfırla', () => pt.reset()),
        h('span', { class: 'lbl', style: { marginLeft: '8px', color: 'var(--muted)', fontSize: '12px' } }, 'Motor:'), engSel, ui.speedSeg.el),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> vites kolu, ' +
        'M modunda <kbd>+</kbd>/<kbd>−</kbd>. Başlamak için: <kbd>K</kbd> ile motoru çalıştır, frene bas (S), D\'ye al, freni bırak — araç sürünür; gaz ver.') }),
      ui.msg));

    // Tork konvertörü + göstergeler
    const tcCard = card({ title: '[[torkkonvertoru|Tork konvertörü]] (yarım kesit)', hint: '[[pompa|pompa]] · [[turbin|türbin]] · [[statortk|stator]]' });
    const tcView = createCanvas(tcCard, { aspect: 1.7, minHeight: 300, maxHeight: 460, minWidth: 460 });
    tcCard.appendChild(legend([['#ff9f43', 'Pompa (motora bağlı)'], ['#5aa9ff', 'Türbin (şanzımana)'], ['#7ee0c3', 'Stator'], ['#ffd166', 'Yağ akışı / kilitleme']]));
    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'sel', label: 'Vites kolu', unit: '' },
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'turb', label: '[[turbin|Türbin]] devri', unit: 'd/dk' },
      { key: 'sr', label: '[[kayma|Hız oranı]] SR', unit: '' },
      { key: 'tr', label: 'Tork oranı TR', unit: '' },
      { key: 'tcc', label: '[[kilitleme|Kilitleme]]', unit: '' },
      { key: 'lp', label: 'Hat basıncı', unit: 'bar' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'm/s²' },
      { key: 'ratio', label: 'Toplam oran', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, tcCard, gCard));

    // Elemanlar + planet seti
    const elCard = card({ title: 'Kavramalar ve frenler', hint: 'Hangi eleman neyi bağlıyor/tutuyor?' });
    const nRear = (gb.rearSets || []).length;
    const elView = createCanvas(elCard, { height: 320 + nRear * 74, minWidth: 480 });
    const rvCard = card({ title: '[[ravigneaux|Ravigneaux planet seti]] (önden)', hint: 'Dönüş görseli yavaşlatıldı' });
    const rvView = createCanvas(rvCard, { aspect: 1.9, minHeight: 260, maxHeight: 400, minWidth: 460 });
    rvCard.appendChild(legend([[MEMBER_COLORS.S1, 'Büyük güneş S1'], [MEMBER_COLORS.S2, 'Küçük güneş S2'], [MEMBER_COLORS.C, 'Taşıyıcı C'], [MEMBER_COLORS.R, 'Çember R (çıkış)'], ['#5aa9ff', 'GİRİŞ'], ['#ff6b6b', 'SABİT']]));
    let rsView = null;
    if (nRear) {
      const rsCard = card({ title: 'Arka planet setleri (önden)', hint: 'Seri bağlı: önceki setin çıkışı → sonraki setin çemberi' });
      rsView = createCanvas(rsCard, { aspect: nRear > 1 ? 2.4 : 1.6, minHeight: 220, maxHeight: 340, minWidth: 420 });
      rsCard.appendChild(legend([[MEMBER_COLORS.R, 'Çember (giriş)'], [MEMBER_COLORS.S1, 'Güneş'], [MEMBER_COLORS.C, 'Taşıyıcı (çıkış)']]));
      rvCard.appendChild(h('div', { style: { marginTop: '10px' } }, rsCard));
    }
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, elCard, rvCard));

    // Hidrolik + tablo
    const hyCard = card({ title: 'Sadeleştirilmiş hidrolik', hint: '[[solenoid|Solenoidler]] · [[valfgovdesi|valf gövdesi]]' });
    const hyView = createCanvas(hyCard, { aspect: 1.8, minHeight: 260, maxHeight: 380, minWidth: 560 });
    ui.table = h('div');
    ui.phase = h('div', { class: 'info', style: { marginTop: '10px' } });
    const tbCard = card({ title: 'Eleman tablosu (hangi viteste ne devrede?)', hint: '● devrede' }, ui.table, ui.phase);
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, hyCard, tbCard));

    // Grafikler
    const mapCard = card({ title: '[[vitesharitasi|Vites geçiş haritası]]', hint: 'Düz: büyütme · kesikli: küçültme' });
    const mapView = createCanvas(mapCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    const cvCard = card({ title: 'Tork konvertörü karakteristiği', hint: 'Durma (SR=0) → kavrama noktası' });
    const cvView = createCanvas(cvCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    cvCard.appendChild(legend([['#ff9f43', 'Tork oranı TR'], ['#7ee0c3', 'Verim η = TR·SR'], ['#fff', 'Çalışma noktası']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, mapCard, cvCard));

    // Planet laboratuvarı + bilgi
    const labCard = card({ title: 'Planet dişli laboratuvarı (tek set)', hint: 'Bir elemanı giriş yap, birini tut' });
    const labIn = segmented({ label: 'Giriş', value: 's', onChange: v => { S.lab.input = v; }, options: [{ value: 's', label: 'Güneş' }, { value: 'c', label: 'Taşıyıcı' }, { value: 'r', label: 'Çember' }] });
    const labHeld = segmented({ label: 'Sabit tutulan', value: 'r', onChange: v => { S.lab.held = v; }, options: [{ value: 's', label: 'Güneş' }, { value: 'c', label: 'Taşıyıcı' }, { value: 'r', label: 'Çember' }] });
    labCard.appendChild(h('div', { class: 'controls' }, labIn.el, labHeld.el));
    const labView = createCanvas(labCard, { aspect: 1.7, minHeight: 260, maxHeight: 380 });
    labCard.appendChild(h('p', { style: { margin: '6px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
      'Willis denklemi: Zs·ωs + Zr·ωr = (Zs + Zr)·ωc. Bir eleman tutulup (ω=0) biri döndürülünce üçüncüsünün hızı bu denklemden bulunur. ' +
      'İki eleman birbirine bağlanırsa set kilitlenir ve oran 1:1 olur.') }));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, labCard,
      card({ title: 'Otomatik şanzıman nasıl çalışır?' }, infoBox(
        '<b>Tork konvertörü:</b> Motora bağlı [[pompa]] yağı fırlatır, yağ [[turbin|türbini]] çevirir. Araç dururken türbin durabilir, motor çalışmaya devam eder ' +
        '(debriyaja gerek yok). Kalkışta [[statortk|stator]] yağı yönlendirerek torku ~2 katına çıkarır. Hızlar yaklaşınca ' +
        '[[kilitleme|kilitleme kavraması]] kapanır ve kayıp ortadan kalkar.<br>' +
        '<b>Planet seti:</b> Dişliler hep birbirine geçiktir. Farklı oranlar, hangi elemanın girişe bağlandığı ([[kavramaok|kavrama]]) ve hangisinin ' +
        'tutulduğu ([[fren]]) değiştirilerek elde edilir.<br>' +
        '<b>Vites geçişi:</b> Bir eleman bırakılırken diğeri uygulanır (kavramadan kavramaya). 1→2\'de [[tekyon|tek yönlü kavrama]] kendiliğinden boşa çıkar.<br>' +
        '<b>Hidrolik:</b> Pompa basınçlı yağ üretir; [[tcu]] solenoidlerle hangi kanala yağ gideceğini seçer; basınç kavrama pistonlarını iter.'))));

    charts.map = new Chart(mapView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Gaz pedalı [%]', yMin: 0, yMax: 100 });
    charts.conv = new Chart(cvView, { xLabel: 'Hız oranı SR = n_türbin / n_pompa', yLabel: 'TR ve η', xMin: 0, xMax: 1.02, yMin: 0, yMax: 2.2, yTickFormat: v => fmt(v, 1), xTickFormat: v => fmt(v, 1) });
    views = [tcView, gaugeView, elView, rvView, hyView, mapView, cvView, labView];
    Object.assign(ui, { tcView, gaugeView, elView, rvView, hyView, labView, rsView });
    if (rsView) views.push(rsView);

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (['p', 'r', 'n', 'd', 'm'].includes(k)) selector(k.toUpperCase());
      else if (e.key === '+' || k === 'e') pt.manualShift(1);
      else if (e.key === '-' || k === 'q') pt.manualShift(-1);
      else if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); }
      else if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); }
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    pt.throttle = S.gasKey ? 1 : S.throttle;
    pt.brake = S.brakeKey ? 1 : S.brake;
    if (!S.paused) pt.step(dt * S.speed);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    S.anim += dt * S.speed;
    // Planet elemanlarının görsel açıları
    const sp = pt.auto.memberSpeeds(snap.turbineRpm, snap.outputRpm);
    S.speeds = sp;
    const k = dt * S.speed * VIS;
    for (const m of ['S1', 'S2', 'C', 'R']) S.ang[m] += rpmToRadS(sp[m] || 0) * k;
    for (const rs of gb.rearSets || []) {
      for (const m of [rs.s, rs.c, rs.r]) S.ang[m] = (S.ang[m] || 0) + rpmToRadS(sp[m] || 0) * k;
      S.ang[`p:${rs.c}`] = (S.ang[`p:${rs.c}`] || 0) + rpmToRadS(simplePlanetSpin(rs.zs, rs.zp, sp[rs.s] || 0, sp[rs.c] || 0)) * k;
    }
    const spins = ravigneauxPlanetSpins(gb.teeth, sp);
    S.ang.long += rpmToRadS(spins.long) * k;
    S.ang.short += rpmToRadS(spins.short) * k;
    // Laboratuvar
    const res = simplePlanetRatio(LAB.zs, LAB.zr, S.lab.input, S.lab.held);
    S.lab.res = res;
    if (res) {
      const w = 0.6 * dt; // görsel giriş hızı
      S.lab.ang.s += res.speeds.s * w;
      S.lab.ang.c += res.speeds.c * w;
      S.lab.ang.r += res.speeds.r * w;
      S.lab.ang.p += simplePlanetSpin(LAB.zs, LAB.zp, res.speeds.s, res.speeds.c) * w;
    }
  }

  function draw() {
    if (ui.ign) ui.ign.update();
    const s = snap;
    const a = pt.auto;
    const conv = s.conv || { sr: 0, tr: 2, eff: 0 };
    const slip = Math.max(0, s.rpm - Math.abs(s.turbineRpm));
    drawTorqueConverter(ui.tcView, {
      pumpRpm: s.rpm, turbineRpm: Math.abs(s.turbineRpm), sr: s.tccLocked ? 1 : Math.max(0, conv.sr), tr: s.tccLocked ? 1 : conv.tr,
      eff: s.tccLocked ? 1 : conv.eff, locked: s.tccLocked, tccCap: s.tccCap, tccMax: pt.tccMax, flow: Math.min(1, slip / 1500 + (s.rpm > 300 ? 0.1 : 0)),
      anim: S.anim, SRc: gb.converter.couplingSR,
    });
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    const eng = pt.engine;
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: Math.ceil(eng.maxRpm / 1000) * 1000, value: s.rpm, redFrom: eng.redline, majorStep: 1000, minorStep: 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: 'motor', valueText: fmt(s.rpm, 0),
    });
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, { min: 0, max: 260, value: Math.abs(s.kmh), majorStep: 40, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3' });
    ui.stats.set('sel', a.selector);
    ui.stats.set('gear', a.currentGearLabel());
    ui.stats.set('turb', fmt(Math.abs(s.turbineRpm), 0));
    ui.stats.set('sr', s.tccLocked ? '1,00' : fmt(Math.max(0, conv.sr), 2));
    ui.stats.set('tr', s.tccLocked ? '1,00' : fmt(conv.tr, 2));
    ui.stats.set('tcc', s.tccLocked ? 'kilitli' : s.tccCap > 5 ? 'kapanıyor' : 'açık');
    ui.stats.set('lp', fmt(a.linePressure(pt.throttle), 1));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('acc', fmt(s.accel, 2));
    ui.stats.set('ratio', s.totalRatio ? fmt(Math.abs(s.totalRatio), 2) : '—');
    ui.sel.set(a.selector);
    renderMessages();
    const pressures = a.elementPressures();
    // F yalnız 1. viteste ve çekişteyken kilitli (motor freni yaparken serbest kalır)
    if (pressures.F > 0 && s.engineTorque < 0) pressures.F = 0.3;
    drawAutoElements(ui.elView, { pressures, speeds: S.speeds, gearLabel: a.currentGearLabel(), rear: gb.rearSets });
    if (ui.rsView) drawRearSets(ui.rsView, { sets: gb.rearSets, angles: S.ang, speeds: S.speeds, pressures });
    const key = a.selector === 'D' || a.selector === 'M' ? a.gear : a.selector;
    const els = gb.shiftTable[key] || [];
    const held = [];
    const inputs = [];
    els.forEach(e => {
      if (e === 'K1') inputs.push('S2');
      if (e === 'K2') inputs.push('S1');
      if (e === 'K3') inputs.push('C');
      if (e === 'B1' || e === 'F') held.push('C');
      if (e === 'B2') held.push('S1');
    });
    drawRavigneaux(ui.rvView, { teeth: gb.teeth, angles: S.ang, held, inputs, speeds: S.speeds });
    drawHydraulics(ui.hyView, {
      selector: a.selector, linePressure: a.linePressure(pt.throttle), pressures, solenoids: a.solenoids(), tcc: a.tccCmd,
      elements: elementNames(gb).filter(e => e !== 'F'),
      throttle: pt.throttle, kmh: Math.abs(s.kmh), flowAnim: S.anim,
    });
    renderTable();
    drawShiftMap();
    drawConvChart(conv, s.tccLocked);
    const lr = S.lab.res;
    drawSimplePlanet(ui.labView, {
      ...LAB, angles: S.lab.ang, input: S.lab.input, held: S.lab.held, output: lr ? lr.output : null, ratio: lr ? lr.ratio : null,
      formula: lr ? labFormula(S.lab.input, S.lab.held) : '',
    });
  }

  function labFormula(inp, held) {
    const zs = LAB.zs;
    const zr = LAB.zr;
    const f = {
      'sr': `1 + Zr/Zs = 1 + ${zr}/${zs}`, 'rs': `1 + Zs/Zr = 1 + ${zs}/${zr}`, 'sc': `−Zr/Zs = −${zr}/${zs}`,
      'rc': `−Zs/Zr = −${zs}/${zr}`, 'cr': `Zs/(Zs+Zr) = ${zs}/${zs + zr}`, 'cs': `Zr/(Zs+Zr) = ${zr}/${zs + zr}`,
    }[inp + held];
    return `${LAB_NAMES[inp]} → ${LAB_NAMES[['s', 'c', 'r'].find(m => m !== inp && m !== held)]}: ${f}`;
  }

  function renderTable() {
    const a = pt.auto;
    const cur = a.selector === 'D' || a.selector === 'M' ? String(a.gear) : a.selector;
    const to = a.shift ? String(a.shift.to) : null;
    const key = `${cur}|${to}|${a.shiftPhase().name}`;
    if (key === ui.tableKey) return;
    ui.tableKey = key;
    const rowsDef = ['P', 'R', 'N', ...gb.forwardGears.map(String)];
    const ELS = elementNames(gb);
    const t = h('table', { class: 'gears' },
      h('tr', null, h('th', null, 'Konum'), ...ELS.map(e => h('th', null, e)), h('th', null, 'Oran')),
      ...rowsDef.map(rw => {
        const els = gb.shiftTable[rw] || [];
        const ratio = a.ratios[rw];
        const cls = rw === cur ? 'on' : rw === to ? 'on' : '';
        return h('tr', { class: cls },
          h('td', null, rw), ...ELS.map(e => h('td', { style: { textAlign: 'center' } }, els.includes(e) ? '●' : '')),
          h('td', null, ratio ? fmt(Math.abs(ratio), 3) + (ratio < 0 ? ' (ters)' : '') : '—'));
      }));
    ui.table.innerHTML = '';
    ui.table.appendChild(h('div', { class: 'hscroll' }, t));
    let html;
    if (a.shift) {
      const ph = a.shiftPhase().name;
      const from = gb.shiftTable[a.shift.from];
      const tto = gb.shiftTable[a.shift.to];
      const on = tto.filter(e => !from.includes(e)).join(', ');
      const off = from.filter(e => !tto.includes(e)).join(', ');
      const step = (n, txt) => `<span style="color:${ph === n ? 'var(--hi)' : 'var(--muted)'}">${ph === n ? '▶ ' : ''}${txt}</span>`;
      html = `<b>Vites geçişi ${a.shift.from} → ${a.shift.to}:</b> ${on} uygulanıyor, ${off} bırakılıyor.<br>` +
        step('doldurma', `1) Doldurma: ${on} kavramasının pistonuna yağ doluyor.`) + '<br>' +
        step('tork', `2) Tork fazı: tork ${off}'den ${on}'e aktarılıyor.`) + '<br>' +
        step('atalet', '3) Atalet fazı: motor ve türbin devri yeni orana iniyor (motor torku kısa süre azaltılır).');
    } else {
      const els = gb.shiftTable[cur] || [];
      html = els.length
        ? gb.speeds !== 4 ? `<b>${cur}. vites:</b> ${els.map(e => `${e} (${gb.gearset.elements[e].desc})`).join(' + ')} devrede. Toplam oran ${fmt(a.ratios[cur], 3)} = ön set × arka set(ler).`
        : `<b>${cur}. vites:</b> ${els.map(e => `${e}`).join(' + ')} devrede. ${cur === '3' ? 'Giriş iki elemana birden bağlı → set kilitli, oran 1:1 (direkt).' : cur === '4' ? 'Taşıyıcı giriş, büyük güneş sabit → çember daha hızlı döner (overdrive).' : cur === '1' ? 'Küçük güneş giriş, taşıyıcı tek yönlü kavramayla tutuluyor.' : cur === '2' ? 'Küçük güneş giriş, büyük güneş frenle tutuluyor.' : 'Büyük güneş giriş, taşıyıcı tutuluyor → çember ters döner.'}`
        : `<b>${cur}:</b> Hiçbir kavrama devrede değil, güç iletilmiyor.${cur === 'P' ? ' Park mandalı çıkış milini mekanik olarak kilitler.' : ''}`;
    }
    ui.phase.innerHTML = rich(html);
  }

  function drawShiftMap() {
    const ch = charts.map;
    const eng = pt.engine;
    const a = pt.auto;
    const r = pt.rw;
    const vMax = Math.ceil(shiftSpeedKmh(eng.redline, a.ratios[topGear(gb)], a.fd, r) / 20) * 20;
    ch.set({ xMin: 0, xMax: Math.min(vMax, 300) });
    ch.render(S.engineId, ctx => {
      const thr = [];
      for (let t = 0; t <= 1.0001; t += 0.05) thr.push(t);
      for (let g = 1; g < topGear(gb); g++) {
        const up = thr.map(t => shiftSpeedKmh(upshiftRpm(gb, eng, t), a.ratios[g], a.fd, r));
        const dn = thr.map(t => shiftSpeedKmh(downshiftRpmInLower(gb, eng, t), a.ratios[g], a.fd, r));
        ch.line(ctx, up, thr.map(t => t * 100), { color: MAP_COLORS[(g - 1) % 8], width: 2.2 });
        ch.line(ctx, dn, thr.map(t => t * 100), { color: MAP_COLORS[(g - 1) % 8], width: 1.5, dash: [5, 4] });
        ch.text(ctx, `${g}→${g + 1}`, ch.tx(up[up.length - 1]) + 2, ch.ty(100) + 2, { color: MAP_COLORS[(g - 1) % 8], font: '700 11px system-ui, sans-serif' });
      }
    }, ctx => {
      ch.marker(ctx, Math.abs(snap.kmh), pt.throttle * 100, { color: '#fff', label: `${a.currentGearLabel()}. vites` });
    });
  }

  function drawConvChart(conv, locked) {
    const ch = charts.conv;
    const cv = pt.conv;
    ch.render(`${S.engineId}`, ctx => {
      const xs = [];
      for (let x = 0; x <= 1.0001; x += 0.01) xs.push(x);
      ch.line(ctx, xs, xs.map(x => torqueRatio(cv, x)), { color: '#ff9f43', width: 2.2 });
      ch.line(ctx, xs, xs.map(x => torqueRatio(cv, x) * x), { color: '#7ee0c3', width: 2.2 });
      ch.vline(ctx, cv.SRc, { color: '#c9d4df', label: 'kavrama noktası' });
      ch.text(ctx, 'tork artırma bölgesi', ch.tx(cv.SRc / 2), ch.plot.y + 6, { align: 'center', color: '#ff9f43' });
    }, ctx => {
      const sr = locked ? 1 : Math.max(0, Math.min(1, conv.sr || 0));
      ch.marker(ctx, sr, locked ? 1 : conv.tr || torqueRatio(cv, sr), { color: '#fff', label: locked ? 'kilitli (1:1)' : `TR ${fmt(conv.tr || 0, 2)}` });
      ch.marker(ctx, sr, locked ? 1 : conv.eff || 0, { color: '#7ee0c3', r: 4 });
    });
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const key = recent.map(m => m.t).join(',') + (snap.tcsActive ? 'tcs' : '') + pt.engineState;
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (pt.engineState === 'off') ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Motor kapalı — vites kolu P veya N\'deyken "Motoru çalıştır" düğmesine tıkla (K).'));
    if (snap.tcsActive) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Çekiş kontrolü devrede.'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Otomatik şanzıman', mount, update, draw, unmount, state: S, get pt() { return pt; } };
}

};
__defs["src/render/sportsCar.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawSportWheel", { enumerable: true, get: () => drawSportWheel });
Object.defineProperty(__exports, "drawCoupeSide", { enumerable: true, get: () => drawCoupeSide });
Object.defineProperty(__exports, "drawCoupeRear", { enumerable: true, get: () => drawCoupeRear });
Object.defineProperty(__exports, "COUPE", { enumerable: true, get: () => COUPE });
// Kırmızı spor coupe çizimi (kendi tasarımımız; marka logosu, amblem veya yazı yoktur).
// Ölçüler metre cinsindendir ve ppm (metre başına piksel) ile ölçeklenir.
// Yan görünüm: orijin = aracın ortası, yer seviyesi (y=0); yukarı negatif (canvas).
const { TAU } = __require("src/core/math.js");

const COUPE = {
  length: 4.55, height: 1.22, width: 1.96, wheelbase: 2.65,
  rearAxle: -1.38, frontAxle: 1.27, wheelR: 0.335, trackRear: 1.64,
};

const RED = '#d4141c';
const RED_DARK = '#7d080d';
const RED_LIGHT = '#ff5a52';

// Bir jant + lastik. angle: tekerlek dönüş açısı; edge: tahrik vurgusu rengi (veya null)
function drawSportWheel(ctx, x, y, r, angle, edge = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#131519';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.stroke();
  }
  // Jant
  const rr = r * 0.68;
  const g = ctx.createRadialGradient(-rr * 0.3, -rr * 0.3, rr * 0.1, 0, 0, rr);
  g.addColorStop(0, '#dadfe5');
  g.addColorStop(1, '#6d7681');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill();
  // Fren kaliperi (dönmez)
  ctx.fillStyle = '#e8b400';
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.86, -2.4, -1.5); ctx.arc(0, 0, rr * 0.55, -1.5, -2.4, true); ctx.closePath(); ctx.fill();
  // 5 kollu jant (döner)
  ctx.rotate(angle);
  ctx.fillStyle = '#2b3036';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-rr * 0.09, -rr * 0.18);
    ctx.lineTo(-rr * 0.15, -rr * 0.95);
    ctx.lineTo(rr * 0.15, -rr * 0.95);
    ctx.lineTo(rr * 0.09, -rr * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#c3c9d1';
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

// Yan görünüm gövdesi (tekerlekler hariç). Araç sağa (ileri) bakar.
// opts: { ppm, brake, reverse, pitch }
function drawCoupeSide(ctx, opts) {
  const { ppm, brake = false, reverse = false } = opts;
  const P = (x, h) => [x * ppm, -h * ppm];
  const m = (x, h) => ctx.moveTo(...P(x, h));
  const l = (x, h) => ctx.lineTo(...P(x, h));
  const q = (cx, ch, x, h) => ctx.quadraticCurveTo(...P(cx, ch), ...P(x, h));
  const c = (a, b, cc, d, x, h) => ctx.bezierCurveTo(...P(a, b), ...P(cc, d), ...P(x, h));
  const { rearAxle: xr, frontAxle: xf } = COUPE;
  const archR = 0.43;
  const archY = 0.34;

  ctx.save();
  // Gölge
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 2.35 * ppm, 0.12 * ppm, 0, 0, TAU);
  ctx.fill();

  // Ana gövde
  const body = () => {
    ctx.beginPath();
    m(-2.2, 0.2);
    l(-2.27, 0.5);
    q(-2.3, 0.8, -2.18, 0.9);
    l(-2.3, 0.97); // ördek kuyruğu spoyler
    q(-1.95, 0.98, -1.55, 1.04);
    c(-1.1, 1.13, -0.75, 1.23, -0.3, 1.23);
    q(0.1, 1.22, 0.3, 1.16);
    l(0.98, 0.92);
    c(1.4, 0.88, 1.8, 0.84, 2.05, 0.76);
    q(2.3, 0.68, 2.29, 0.5);
    l(2.27, 0.27);
    q(2.24, 0.17, 2.1, 0.16);
    l(xf + archR, 0.16);
    ctx.arc(...P(xf, archY), archR * ppm, 0, Math.PI, true);
    l(xr + archR, 0.17);
    ctx.arc(...P(xr, archY), archR * ppm, 0, Math.PI, true);
    l(-2.12, 0.18);
    ctx.closePath();
  };
  const grd = ctx.createLinearGradient(0, -1.25 * ppm, 0, 0);
  grd.addColorStop(0, RED_LIGHT);
  grd.addColorStop(0.35, RED);
  grd.addColorStop(1, RED_DARK);
  body();
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#3a0306';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.save();
  body();
  ctx.clip();
  // Omuz parlaması
  ctx.strokeStyle = 'rgba(255,190,180,0.55)';
  ctx.lineWidth = Math.max(1, 0.025 * ppm);
  ctx.beginPath(); m(-2.1, 0.78); c(-1.2, 0.86, 0.4, 0.84, 2.1, 0.7); ctx.stroke();
  // Alt marşpiyel (siyah)
  ctx.fillStyle = '#1a1c20';
  ctx.beginPath(); m(-1.0, 0.16); l(0.85, 0.16); l(0.82, 0.27); l(-0.95, 0.29); ctx.closePath(); ctx.fill();
  // Yan hava girişi
  ctx.fillStyle = '#16181c';
  ctx.beginPath(); m(-0.95, 0.45); q(-0.6, 0.72, -0.45, 0.74); l(-0.55, 0.47); ctx.closePath(); ctx.fill();
  // Kapı çizgisi
  ctx.strokeStyle = 'rgba(40,0,3,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath(); m(0.78, 0.92); l(0.72, 0.3); m(-0.42, 1.0); l(-0.5, 0.33); ctx.stroke();
  // Ön difüzör / splitter
  ctx.fillStyle = '#131519';
  ctx.beginPath(); m(1.75, 0.16); l(2.28, 0.16); l(2.3, 0.22); l(1.8, 0.24); ctx.closePath(); ctx.fill();
  // Arka difüzör
  ctx.beginPath(); m(-2.25, 0.18); l(-1.85, 0.18); l(-1.85, 0.3); l(-2.25, 0.36); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Camlar
  ctx.beginPath();
  m(-1.25, 1.0);
  c(-0.95, 1.1, -0.6, 1.17, -0.3, 1.17);
  q(0.05, 1.16, 0.22, 1.11);
  l(0.83, 0.93);
  l(-1.1, 0.9);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, -1.18 * ppm, 0, -0.9 * ppm);
  wg.addColorStop(0, '#2b3a4b');
  wg.addColorStop(1, '#0d131a');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = '#0a0c0f';
  ctx.lineWidth = Math.max(1.5, 0.02 * ppm);
  ctx.stroke();
  // B direği
  ctx.beginPath(); m(-0.42, 1.17); l(-0.38, 0.91); ctx.stroke();
  // Cam yansıması
  ctx.strokeStyle = 'rgba(200,225,255,0.25)';
  ctx.lineWidth = Math.max(1, 0.03 * ppm);
  ctx.beginPath(); m(-0.15, 1.12); l(0.3, 0.98); ctx.stroke();
  // Ayna
  ctx.fillStyle = RED_DARK;
  ctx.beginPath(); m(0.62, 0.98); q(0.75, 1.06, 0.82, 0.98); l(0.7, 0.95); ctx.closePath(); ctx.fill();
  // Far (ince)
  ctx.fillStyle = '#f4f7fb';
  ctx.beginPath(); m(1.95, 0.74); q(2.18, 0.7, 2.25, 0.6); l(2.12, 0.62); q(2.02, 0.68, 1.92, 0.7); ctx.closePath(); ctx.fill();
  // Stop lambası
  ctx.fillStyle = brake ? '#ff2b2b' : '#8e0b0b';
  if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 12; }
  ctx.beginPath(); ctx.ellipse(...P(-2.24, 0.78), 0.035 * ppm, 0.06 * ppm, 0, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  if (reverse) {
    ctx.fillStyle = '#fffef8';
    ctx.beginPath(); ctx.ellipse(...P(-2.25, 0.62), 0.03 * ppm, 0.04 * ppm, 0, 0, TAU); ctx.fill();
  }
  // Egzoz ucu
  ctx.fillStyle = '#9aa3ad';
  ctx.beginPath(); ctx.ellipse(...P(-2.23, 0.26), 0.03 * ppm, 0.05 * ppm, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// Arkadan görünüş. (cx, groundY) yerdeki merkez; ppm ölçek. opts: { brake, reverse, wheelSpin, steerLean }
function drawCoupeRear(ctx, cx, groundY, ppm, opts = {}) {
  const { brake = false, reverse = false, roll = 0 } = opts;
  const w = COUPE.width / 2;
  const P = (x, h) => [cx + x * ppm, groundY - h * ppm];
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(roll);
  ctx.translate(-cx, -groundY);
  // Gölge
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, groundY + 2, (w + 0.15) * ppm, 0.1 * ppm, 0, 0, TAU); ctx.fill();
  // Lastikler
  ctx.fillStyle = '#131519';
  for (const s of [-1, 1]) {
    const [x, y] = P(s * (COUPE.trackRear / 2), 0.33);
    ctx.beginPath(); ctx.roundRect(x - 0.15 * ppm, y - 0.33 * ppm, 0.3 * ppm, 0.66 * ppm, 0.06 * ppm); ctx.fill();
  }
  // Gövde
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(...P(-w + 0.05, 0.2));
    ctx.lineTo(...P(-w, 0.55));
    ctx.quadraticCurveTo(...P(-w - 0.02, 0.86), ...P(-w + 0.18, 0.92));
    ctx.lineTo(...P(-0.55, 0.98));
    ctx.quadraticCurveTo(...P(-0.5, 1.2), ...P(-0.25, 1.23));
    ctx.lineTo(...P(0.25, 1.23));
    ctx.quadraticCurveTo(...P(0.5, 1.2), ...P(0.55, 0.98));
    ctx.lineTo(...P(w - 0.18, 0.92));
    ctx.quadraticCurveTo(...P(w + 0.02, 0.86), ...P(w, 0.55));
    ctx.lineTo(...P(w - 0.05, 0.2));
    ctx.closePath();
  };
  const grd = ctx.createLinearGradient(0, groundY - 1.25 * ppm, 0, groundY);
  grd.addColorStop(0, RED_LIGHT);
  grd.addColorStop(0.4, RED);
  grd.addColorStop(1, RED_DARK);
  body();
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#3a0306';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Arka cam
  ctx.fillStyle = '#121a24';
  ctx.beginPath();
  ctx.moveTo(...P(-0.47, 1.0));
  ctx.quadraticCurveTo(...P(-0.42, 1.17), ...P(-0.22, 1.19));
  ctx.lineTo(...P(0.22, 1.19));
  ctx.quadraticCurveTo(...P(0.42, 1.17), ...P(0.47, 1.0));
  ctx.closePath();
  ctx.fill();
  // Spoyler çizgisi
  ctx.strokeStyle = '#4a0408';
  ctx.lineWidth = Math.max(1.5, 0.025 * ppm);
  ctx.beginPath(); ctx.moveTo(...P(-w + 0.2, 0.93)); ctx.lineTo(...P(w - 0.2, 0.93)); ctx.stroke();
  // Yuvarlak çift stop lambaları
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) {
      const [x, y] = P(s * (w - 0.2 - k * 0.2), 0.75);
      ctx.fillStyle = '#2a0204';
      ctx.beginPath(); ctx.arc(x, y, 0.085 * ppm, 0, TAU); ctx.fill();
      ctx.fillStyle = brake ? '#ff2b2b' : '#a00d0d';
      if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 16; }
      ctx.beginPath(); ctx.arc(x, y, 0.065 * ppm, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  if (reverse) {
    ctx.fillStyle = '#fffef8';
    const [x, y] = P(0, 0.55);
    ctx.fillRect(x - 0.12 * ppm, y - 0.02 * ppm, 0.24 * ppm, 0.04 * ppm);
  }
  // Difüzör ve egzozlar
  ctx.fillStyle = '#16181c';
  ctx.beginPath();
  ctx.moveTo(...P(-w + 0.1, 0.2)); ctx.lineTo(...P(w - 0.1, 0.2)); ctx.lineTo(...P(w - 0.2, 0.4)); ctx.lineTo(...P(-w + 0.2, 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9aa3ad';
  for (const x of [-0.42, -0.28, 0.28, 0.42]) {
    const [px, py] = P(x, 0.3);
    ctx.beginPath(); ctx.arc(px, py, 0.05 * ppm, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2d31';
    ctx.beginPath(); ctx.arc(px, py, 0.032 * ppm, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9aa3ad';
  }
  ctx.restore();
}

};
__defs["src/render/roadScene.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawRoadScene", { enumerable: true, get: () => drawRoadScene });
// Yol sahnesi: aracın yandan görünüşü, dönen tekerlekler, patinaj dumanı, eğim ve
// araca etki eden kuvvet okları (çekiş, aerodinamik, yuvarlanma, eğim, fren).
const { fmt } = __require("src/core/format.js");
const { clamp, TAU } = __require("src/core/math.js");
const { COUPE, drawCoupeSide, drawSportWheel } = __require("src/render/sportsCar.js");

const SURF_COL = { kuru: '#2b3138', islak: '#22303a', kar: '#cfd8e3', buz: '#b9dcef' };

// s: { distance, kmh, accel, gradeRad, wheelAngleDrive, wheelAngleFree, slip, drive, forces{traction, aero, rolling, grade, brake},
//      mass, surface, timer, tcs, brakeOn, reverse, smoke (dizi, sayfa tutar) }
function drawRoadScene(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const ppm = Math.max(14, Math.min(W / 22, H / 3.7)); // metre başına piksel
  const carX = W * 0.36;
  const groundY = H * 0.78;
  ctx.save();
  // Gökyüzü
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0d1520');
  sky.addColorStop(1, '#1a2533');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Uzak tepeler (paralaks)
  ctx.fillStyle = '#18222e';
  const par = (s.distance * ppm * 0.15) % 400;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 30);
  for (let x = -par; x < W + 400; x += 200) {
    ctx.quadraticCurveTo(x + 100, groundY - 90, x + 200, groundY - 30);
  }
  ctx.lineTo(W, groundY);
  ctx.lineTo(0, groundY);
  ctx.fill();
  // Dünya eğim kadar döner (araç merkezli)
  ctx.translate(carX, groundY);
  ctx.rotate(-s.gradeRad);
  // Yol
  ctx.fillStyle = SURF_COL[s.surface] || SURF_COL.kuru;
  ctx.fillRect(-W * 1.5, 0, W * 3, H);
  ctx.fillStyle = s.surface === 'kar' ? '#e8eef5' : '#3a424c';
  ctx.fillRect(-W * 1.5, 0, W * 3, 4);
  // Şerit çizgileri ve mesafe direkleri
  const off = (s.distance * ppm) % (ppm * 6);
  ctx.fillStyle = s.surface === 'kar' ? '#9fb0c2' : '#dadfe5';
  for (let x = -W * 1.5 - off; x < W * 1.5; x += ppm * 6) ctx.fillRect(x, 14, ppm * 3, 3);
  const postStep = 25;
  const first = Math.floor((s.distance - 40) / postStep) * postStep;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = first; d < s.distance + 60; d += postStep) {
    const x = (d - s.distance) * ppm;
    if (x < -carX - 20 || x > W) continue;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(x - 1.5, -38, 3, 38);
    ctx.fillStyle = d % 100 === 0 ? '#ffd166' : '#8b98a5';
    ctx.fillText(`${fmt(d, 0)} m`, x, -44);
  }
  // Araç: kırmızı spor coupe (görünüm sabit; araç seçimi yalnızca fiziği değiştirir)
  const L = COUPE.length * ppm;
  const wheelR = Math.max(9, COUPE.wheelR * ppm);
  const xR = COUPE.rearAxle * ppm;
  const xF = COUPE.frontAxle * ppm;
  const pitch = clamp(-s.accel * 0.007, -0.06, 0.06);
  // Duman (patinaj)
  if (s.smoke) {
    for (const p of s.smoke) {
      ctx.fillStyle = `rgba(200,205,210,${p.a})`;
      ctx.beginPath(); ctx.arc(p.x * ppm, -p.y * ppm, p.r * ppm, 0, TAU); ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(0, -wheelR);
  ctx.rotate(pitch);
  ctx.translate(0, wheelR);
  drawCoupeSide(ctx, { ppm, brake: s.brakeOn, reverse: s.reverse });
  ctx.restore();
  const frontDrive = s.drive === 'FWD' || s.drive === 'AWD';
  const rearDrive = s.drive === 'RWD' || s.drive === 'AWD';
  const edge = drive => (drive ? (s.slip > 0.15 ? '#ff8a3c' : '#f5b041') : null);
  drawSportWheel(ctx, xR, -wheelR, wheelR, rearDrive ? s.wheelAngleDrive : s.wheelAngleFree, edge(rearDrive));
  drawSportWheel(ctx, xF, -wheelR, wheelR, frontDrive ? s.wheelAngleDrive : s.wheelAngleFree, edge(frontDrive));
  // Kuvvet okları (1 kN ≈ 9 px, en çok ~ W/3)
  const k = Math.min(10, (W * 0.3) / 12000);
  const arrow = (x, y, F, color, label) => {
    const len = clamp(F * k, -W * 0.33, W * 0.33);
    if (Math.abs(len) < 3) return;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(x + len + d * 8, y); ctx.lineTo(x + len - d * 2, y - 6); ctx.lineTo(x + len - d * 2, y + 6); ctx.closePath(); ctx.fill();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = d > 0 ? 'left' : 'right';
    ctx.fillText(label, x + len + d * 12, y + 4);
  };
  const f = s.forces;
  const dir = s.kmh < -0.5 ? -1 : 1;
  arrow(frontDrive ? xF : xR, 10, f.traction, '#3fcf6e', `Çekiş ${fmt(f.traction / 1000, 2)} kN`);
  arrow(L * 0.5, -wheelR * 2.4, -dir * f.aero, '#6fb6ff', `Hava ${fmt(f.aero, 0)} N`);
  arrow(-L * 0.5, -wheelR * 0.9, -dir * f.rolling, '#9aa5b1', `Yuvarlanma ${fmt(Math.abs(f.rolling), 0)} N`);
  if (Math.abs(f.grade) > 20) arrow(-L * 0.1, -wheelR * 4.0, -f.grade, '#b48cff', `Eğim ${fmt(f.grade, 0)} N`);
  ctx.restore();

  // Üst bilgi
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  ctx.fillRect(W - 210, 8, 200, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(`${fmt(Math.abs(s.kmh), 0)} km/h`, W - 18, 40);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  const t = s.timer;
  const tTxt = t.state === 'run' ? `0–100: ${fmt(t.now, 1)} s…` : t.result ? `0–100: ${fmt(t.result, 2)} s` : '0–100: dururken tam gaz ver';
  ctx.fillText(tTxt, W - 18, 58);
  ctx.fillText(`Yol: ${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}`, W - 18, 74);
  if (s.tcs) {
    ctx.fillStyle = '#f5b041';
    ctx.textAlign = 'left';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('ASR (çekiş kontrolü) devrede', 12, 22);
  } else if (s.slip > 0.15) {
    ctx.fillStyle = '#ff8a3c';
    ctx.textAlign = 'left';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`PATİNAJ! kayma %${fmt(s.slip * 100, 0)}`, 12, 22);
  }
  ctx.restore();
}

};
__defs["src/render/roadRearScene.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawRoadRearScene", { enumerable: true, get: () => drawRoadRearScene });
// Yol görünümü (arkadan): 3 şeritli yol perspektifte, araç arkadan görünür.
// Perspektif izdüşüm: kamera yüksekliği h_k, odak f → yerdeki (X, z) noktası ekranda
//   x = x₀ + f·X / z ,  y = y_ufuk + f·h_k / z
// Şerit çizgileri ve mesafe direkleri aracın aldığı yola göre kayar. Kuvvetler oklarla gösterilir:
// ileri (ekranda yukarı) çekiş, geri (aşağı) dirençler.
const { fmt } = __require("src/core/format.js");
const { clamp, TAU } = __require("src/core/math.js");
const { COUPE, drawCoupeRear } = __require("src/render/sportsCar.js");

const SURF_COL = { kuru: '#2b3138', islak: '#22303a', kar: '#cfd8e3', buz: '#b9dcef' };
const LANE_W = 3.5; // m
const CAM_H = 1.9; // m (araç arkasından ve biraz yukarıdan)
const CAR_Z = 7.5; // kameradan aracın arka tamponuna uzaklık [m]

// s: drawRoadScene ile aynı veri
function drawRoadRearScene(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  // Eğim: yokuş yukarıda ufuk aşağı iner (yol önümüzde yükselir)
  const horizon = H * 0.36 + clamp(Math.tan(s.gradeRad || 0) * H * 1.2, -H * 0.12, H * 0.16);
  const f = Math.min(W * 1.3, H * 2.4);
  const narrow = W < 560;
  const x0 = W / 2;
  const proj = (X, z) => [x0 + (f * X) / z, horizon + (f * CAM_H) / z];
  ctx.save();
  // Gökyüzü ve tepeler (tema eşleştirmesiyle açık temada gündüz)
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0d1520');
  sky.addColorStop(1, '#1a2533');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 1);
  ctx.fillStyle = '#18222e';
  const par = (s.distance * 0.4) % 260;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = -par - 260; x < W + 260; x += 130) ctx.quadraticCurveTo(x + 65, horizon - 26 - (Math.abs(x) % 3) * 6, x + 130, horizon);
  ctx.lineTo(W, horizon);
  ctx.fill();
  // Yol kenarı (çim/toprak)
  ctx.fillStyle = s.surface === 'kar' ? '#dfe7ef' : '#26302a';
  ctx.fillRect(0, horizon, W, H - horizon);
  // Yol (3 şerit, ortadaki şeritte gidiyoruz)
  const half = (LANE_W * 3) / 2 + 0.5;
  const zNear = 1.2;
  const zFar = 400;
  const [lnx, lny] = proj(-half, zNear);
  const [rnx] = proj(half, zNear);
  const [lfx, lfy] = proj(-half, zFar);
  const [rfx] = proj(half, zFar);
  ctx.fillStyle = SURF_COL[s.surface] || SURF_COL.kuru;
  ctx.beginPath(); ctx.moveTo(lnx, lny); ctx.lineTo(rnx, lny); ctx.lineTo(rfx, lfy); ctx.lineTo(lfx, lfy); ctx.closePath(); ctx.fill();
  // Kenar çizgileri (sürekli) ve şerit çizgileri (kesikli, kayan)
  const lineCol = s.surface === 'kar' ? '#9fb0c2' : '#dadfe5';
  ctx.fillStyle = lineCol;
  const strip = (X, z1, z2, w) => {
    const [a1, b1] = proj(X - w / 2, z1);
    const [a2] = proj(X + w / 2, z1);
    const [c1, d1] = proj(X - w / 2, z2);
    const [c2] = proj(X + w / 2, z2);
    ctx.beginPath(); ctx.moveTo(a1, b1); ctx.lineTo(a2, b1); ctx.lineTo(c2, d1); ctx.lineTo(c1, d1); ctx.closePath(); ctx.fill();
  };
  strip(-half + 0.25, zNear, zFar, 0.15);
  strip(half - 0.25, zNear, zFar, 0.15);
  const dash = 12; // m (3 m çizgi + 9 m boşluk)
  const off = ((s.distance % dash) + dash) % dash;
  for (const X of [-LANE_W / 2, LANE_W / 2]) {
    for (let z = zNear - off + dash; z < 160; z += dash) {
      const z1 = Math.max(zNear, z);
      const z2 = z + 3;
      if (z2 > zNear) strip(X, z1, z2, 0.13);
    }
  }
  // Mesafe direkleri (25 m'de bir, sağ kenarda)
  const postStep = 25;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const camDist = s.distance - CAR_Z; // kameranın yoldaki konumu
  for (let d = Math.ceil((camDist + 2) / postStep) * postStep; d < camDist + 220; d += postStep) {
    const z = d - camDist;
    const [px, py] = proj(half + 1.2, z);
    const hp = (f * 1.2) / z;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(px - Math.max(1, hp * 0.05), py - hp, Math.max(2, hp * 0.1), hp);
    if (z < 70) {
      ctx.fillStyle = d % 100 === 0 ? '#ffd166' : '#8b98a5';
      ctx.fillText(`${fmt(d, 0)} m`, px, py - hp - 4);
    }
  }
  // Araç (ortadaki şerit). Hızlanırken burnu kalkar → arka hafifçe çöker
  const ppm = f / CAR_Z;
  const [cx, gy] = proj(0, CAR_Z);
  const squat = clamp(s.accel * 0.004, -0.05, 0.05) * ppm;
  // Patinaj dumanı (arka tekerlekler)
  const rearDrive = s.drive === 'RWD' || s.drive === 'AWD';
  if (rearDrive && s.slip > 0.15) {
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const ph = (s.distance * 3 + i * 0.7) % 4;
        ctx.fillStyle = `rgba(200,205,210,${0.35 * (1 - ph / 4)})`;
        ctx.beginPath();
        ctx.arc(cx + side * (COUPE.trackRear / 2) * ppm + side * ph * 8, gy - ph * 6, (0.2 + ph * 0.25) * ppm, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.save();
  ctx.translate(0, squat);
  drawCoupeRear(ctx, cx, gy, ppm, { brake: s.brakeOn, reverse: s.reverse, roll: 0 });
  ctx.restore();

  // Kuvvet okları: yukarı = ileri (çekiş), aşağı = geri (dirençler)
  // Ok uzunluğu √F ile ölçeklenir: küçük dirençler de görünür (10 kN ≈ tuvalin %30'u)
  const k = Math.min(H * 0.3, 150) / 100;
  const vArrow = (x, y, F, color, label, align) => {
    const len = clamp(Math.sign(F) * Math.sqrt(Math.abs(F)) * k, -H * 0.34, H * 0.34);
    if (Math.abs(len) < 3) return;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(x, y - len - d * 9); ctx.lineTo(x - 7, y - len + d * 2); ctx.lineTo(x + 7, y - len + d * 2); ctx.closePath(); ctx.fill();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + (align === 'left' ? 10 : -10), y - len / 2);
  };
  const F = s.forces;
  const dir = s.kmh < -0.5 ? -1 : 1;
  const top = gy - 1.25 * ppm + squat;
  const wX = (COUPE.width / 2) * ppm;
  vArrow(cx, top - 4, F.traction, '#3fcf6e', `Çekiş ${fmt(F.traction / 1000, 2)} kN`, 'left');
  vArrow(cx - wX - 22, gy - 0.6 * ppm, -dir * F.aero, '#6fb6ff', `Hava ${fmt(F.aero, 0)} N`, 'right');
  vArrow(cx + wX + 22, gy - 0.6 * ppm, -dir * Math.abs(F.rolling), '#9aa5b1', `${narrow ? 'Yuv.' : 'Yuvarlanma'} ${fmt(Math.abs(F.rolling), 0)} N`, 'left');
  if (Math.abs(F.grade) > 20) vArrow(cx - wX - 90, gy - 0.6 * ppm, -F.grade, '#b48cff', `Eğim ${fmt(F.grade, 0)} N`, 'right');
  ctx.restore();

  // Sol üst: kuvvet dengesi çubuğu (net kuvvet → ivme)
  // Net kuvvet (ileri yön pozitif): çekiş − hava − yuvarlanma − eğim
  const resist = Math.abs(F.aero) + Math.abs(F.rolling) + Math.max(0, F.grade * dir);
  const net = F.traction - dir * (Math.abs(F.aero) + Math.abs(F.rolling)) - F.grade;
  ctx.save();
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  const fw = narrow ? 150 : 196;
  ctx.fillRect(8, 8, fw, 62);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9d4df';
  ctx.fillText('Kuvvet dengesi', 16, 20);
  const maxF = Math.max(2000, Math.abs(F.traction), resist);
  const bw = fw - 16;
  ctx.fillStyle = '#3fcf6e';
  ctx.fillRect(16, 30, (bw * Math.max(0, F.traction * dir)) / maxF, 9);
  ctx.fillStyle = '#ff6b6b';
  ctx.fillRect(16, 42, (bw * resist) / maxF, 9);
  ctx.fillStyle = '#8b98a5';
  ctx.font = '11px system-ui, sans-serif';
  const verdict = Math.abs(net) < 50 ? 'sabit hız' : net * dir > 0 ? 'hızlanır' : 'yavaşlar';
  ctx.fillText(`net ${fmt(net / 1000, 2)} kN → ${verdict}`, 16, 61);
  ctx.restore();

  // Sağ üst: hız ve 0–100
  ctx.save();
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  const sw = narrow ? 128 : 200;
  ctx.fillRect(W - sw - 10, 8, sw, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = `700 ${narrow ? 20 : 28}px system-ui, sans-serif`;
  ctx.fillText(`${fmt(Math.abs(s.kmh), 0)} km/h`, W - 18, narrow ? 32 : 40);
  ctx.font = `${narrow ? 10 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = '#8b98a5';
  const t = s.timer;
  const tTxt = t.state === 'run' ? `0–100: ${fmt(t.now, 1)} s…` : t.result ? `0–100: ${fmt(t.result, 2)} s` : narrow ? '0–100: tam gaz ver' : '0–100: dururken tam gaz ver';
  ctx.fillText(tTxt, W - 18, 58);
  ctx.fillText(narrow ? `${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}` : `Yol: ${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}`, W - 18, 74);
  if (s.tcs || s.slip > 0.15) {
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = s.tcs ? '#f5b041' : '#ff8a3c';
    ctx.fillText(s.tcs ? 'ASR (çekiş kontrolü) devrede' : `PATİNAJ! kayma %${fmt(s.slip * 100, 0)}`, W / 2, narrow ? 92 : 20);
  }
  ctx.restore();
}

};
__defs["src/vehicle/traction.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "tractionCurves", { enumerable: true, get: () => tractionCurves });
Object.defineProperty(__exports, "roadLoadCurve", { enumerable: true, get: () => roadLoadCurve });
Object.defineProperty(__exports, "equivalentMass", { enumerable: true, get: () => equivalentMass });
Object.defineProperty(__exports, "estimatedTopSpeed", { enumerable: true, get: () => estimatedTopSpeed });
// Çekiş kuvveti – hız diyagramı hesapları (DOM'suz).
//  Her vites için tam gazda tekerlek çekiş kuvveti:
//     F(v) = T_motor(n) · i_vites · i_son · η / r,   n = v · i_vites · i_son · 60 / (2π·r)
//  Sürüş direnci: F_d(v) = ½ρCdA·v² + Crr·m·g·cosθ + m·g·sinθ
//  İvme:          a = (F − F_d) / m_eş,   m_eş = m + J_t/r² + J_m·i²/r²  (dönen kütlelerin etkisi)
const { TAU } = __require("src/core/math.js");
const { fullLoadTorque } = __require("src/engine/torqueModel.js");
const { motorTorqueLimit } = __require("src/engine/electric.js");
const { gearRatio, finalDriveRatio } = __require("src/gearbox/manual.js");
const { autoGearRatios, autoFinalDrive } = __require("src/gearbox/automatic.js");
const { roadLoad, driveWheelInertia } = __require("src/vehicle/vehicle.js");

// Dönen: [{ name, ratio (toplam), points: [[v_kmh, F_N], ...] }]
function tractionCurves(engine, gb, veh, r) {
  const out = [];
  const eta = gb.efficiency;
  if (engine.type === 'electric') {
    const i = gb.ratio;
    const pts = [];
    for (let n = 0; n <= engine.maxRpm; n += engine.maxRpm / 120) {
      const v = ((n / i) * TAU * r * 3.6) / 60;
      pts.push([v, (motorTorqueLimit(engine, n) * i * eta) / r]);
    }
    out.push({ name: 'D', ratio: i, points: pts });
    return out;
  }
  let ratios;
  if (gb.type === 'automatic') {
    const rr = autoGearRatios(gb);
    const fd = autoFinalDrive(gb);
    ratios = gb.forwardGears.map(g => ({ name: String(g), ratio: rr[g] * fd }));
  } else {
    const fd = finalDriveRatio(gb);
    ratios = gb.gears.map(g => ({ name: g.name, ratio: gearRatio(g) * fd }));
  }
  for (const { name, ratio } of ratios) {
    const pts = [];
    for (let n = engine.idleRpm; n <= engine.redline + 1; n += 100) {
      const v = ((n / ratio) * TAU * r * 3.6) / 60;
      // Hibritte elektrik motorunun tam desteği de eklenir
      const t = fullLoadTorque(engine, n) + (engine.hybrid && n <= engine.hybrid.maxRpm ? motorTorqueLimit(engine.hybrid, n) : 0);
      pts.push([v, (t * ratio * eta) / r]);
    }
    out.push({ name, ratio, points: pts });
  }
  return out;
}

function roadLoadCurve(veh, vMaxKmh, gradeRad = 0) {
  const pts = [];
  for (let v = 0; v <= vMaxKmh; v += vMaxKmh / 100) pts.push([v, roadLoad(veh, v / 3.6, gradeRad)]);
  return pts;
}

// Eşdeğer kütle (debriyaj kilitliyken): m + J_tekerlek/r² + (J_motor + J_giriş)·i²/r²
function equivalentMass(veh, r, engineInertia, inputInertia, totalRatio) {
  const Jw = driveWheelInertia(veh) + (veh.drive === 'AWD' ? 0 : 2 * veh.wheelInertia); // tüm tekerlekler
  return veh.mass + Jw / (r * r) + ((engineInertia + inputInertia) * totalRatio * totalRatio) / (r * r);
}

// Kesişimden tahmini en yüksek hız [km/h] (her vites için çekiş = direnç)
function estimatedTopSpeed(curves, veh) {
  let best = 0;
  for (const c of curves) {
    for (let k = 1; k < c.points.length; k++) {
      const [v0, f0] = c.points[k - 1];
      const [v1, f1] = c.points[k];
      const d0 = f0 - roadLoad(veh, v0 / 3.6);
      const d1 = f1 - roadLoad(veh, v1 / 3.6);
      if (d0 >= 0 && d1 < 0) best = Math.max(best, v0 + (v1 - v0) * (d0 / (d0 - d1)));
      else if (k === c.points.length - 1 && d1 >= 0) best = Math.max(best, v1); // devir sınırında
    }
  }
  return best;
}


};
__defs["src/ui/pages/combinedPage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createCombinedPage", { enumerable: true, get: () => createCombinedPage });
// BİRLİKTE: seçilen motor + şanzıman + araç tek ekranda. Gaz, fren, debriyaj ve vitesle sür;
// tork eğrisi × vites oranlarının çekiş kuvvetini ve ivmeyi nasıl belirlediğini canlı izle.
const { feedPowertrain } = __require("src/ui/soundControl.js");
const { h } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { G, clamp } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { ENGINES, getEngine } = __require("data/engines.js");
const { MANUAL_5, AUTOMATICS, EV_REDUCTION } = __require("data/gearboxes.js");
const { VEHICLES, SURFACES, getVehicle } = __require("data/vehicles.js");
const { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } = __require("src/ui/components.js");
const { hShifter } = __require("src/ui/shifter.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawRoadScene } = __require("src/render/roadScene.js");
const { drawRoadRearScene } = __require("src/render/roadRearScene.js");
const { Powertrain, clutchEngagement } = __require("src/vehicle/powertrain.js");
const { tractionCurves, roadLoadCurve, estimatedTopSpeed, equivalentMass } = __require("src/vehicle/traction.js");
const { axleLoads } = __require("src/vehicle/vehicle.js");
const { fullLoadTorque, brakeTorque } = __require("src/engine/torqueModel.js");
const { motorTorqueLimit, regenTorqueLimit } = __require("src/engine/electric.js");

const SUGGESTED_VEHICLE = { '14tsi': 'kompakt', '16tdi': 'kompakt', '20tdi': 'sedan', '20tsi': 'kompakt', v6: 'sedan', v8: 'suv', v12: 'spor', w16: 'hiper', ev: 'elektrikli',
  '10tsi': 'kompakt', '25tfsi': 'sedan', '30i6': 'sedan', b4: 'coupe', b6: 'coupe', v10: 'spor', v6tdi: 'suv', wankel: 'coupe', hibrit: 'sedan',
};
const GEAR_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#a9e34b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#e599f7'];

function createCombinedPage() {
  const S = {
    engineId: '14tsi', gbId: 'manuel', vehId: 'kompakt', surface: 'kuru', grade: 0, tcs: true,
    throttle: 0, brake: 0, clutchRest: 0, clutchHold: false, clutchRamp: 0, gasKey: false, brakeKey: false, gasRamp: 0, brakeRamp: 0,
    view: 'side', speed: 1, wheelA: 0, freeA: 0, smoke: [], hist: [], histT: 0, textT: 0,
  };
  let pt = null;
  let snap = null;
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function gearbox() {
    if (getEngine(S.engineId).type === 'electric') return EV_REDUCTION;
    if (S.gbId.startsWith('otomatik')) return AUTOMATICS[Number(S.gbId.slice(8)) || 4];
    return MANUAL_5;
  }

  function rebuild() {
    const mu = SURFACES.find(x => x.id === S.surface).mu;
    pt = new Powertrain({ engine: getEngine(S.engineId), gearbox: gearbox(), vehicle: getVehicle(S.vehId), mu });
    pt.grade = Math.atan(S.grade / 100);
    pt.tcs = S.tcs;
    S.hist = [];
    S.smoke = [];
    S.curves = tractionCurves(pt.engine, pt.gb, pt.veh, pt.rw);
    S.vTop = estimatedTopSpeed(S.curves, pt.veh);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    if (ui.shiftBox) buildShifter();
    for (const c of Object.values(charts)) c.cacheKey = null;
  }

  function buildShifter() {
    const box = ui.shiftBox;
    box.innerHTML = '';
    ui.shifter = null;
    ui.selSeg = null;
    ui.clutchCtrls.style.display = pt.isAuto || pt.isEV ? 'none' : '';
    if (pt.isEV) {
      ui.selSeg = segmented({ value: pt.gear, onChange: v => pt.requestEVSelector(v), options: ['P', 'R', 'N', 'D'].map(p => ({ value: p, label: p })) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D)'), ui.selSeg.el,
        checkboxEl('Tek pedal (gaz bırakınca rejen)', pt.onePedal, v => { pt.onePedal = v; })));
    } else if (pt.isAuto) {
      ui.selSeg = segmented({ value: 'P', onChange: v => pt.requestSelector(v), options: ['P', 'R', 'N', 'D', 'M'].map(p => ({ value: p, label: p })) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D M)'),
        h('div', { class: 'btn-row' }, ui.selSeg.el, button('−', () => pt.manualShift(-1)), button('+', () => pt.manualShift(1)))));
    } else {
      ui.shifter = hShifter({ onSelect: g => pt.requestGear(g) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (1–5, R, N)'), ui.shifter.el));
    }
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Birlikte', title: 'Motor + şanzıman + araç',
      desc: 'Seçtiğin motoru, şanzımanı ve aracı birlikte sür. Motor [[tork|torku]] vites oranlarıyla çarpılıp tekerleğe gelir; ' +
        'lastik bunu [[cekis|çekiş kuvvetine]] çevirir; [[aero|hava]] ve [[yuvarlanma|yuvarlanma direnci]] düşülünce kalan kuvvet aracı hızlandırır.',
    }));
    // ---------- Kurulum ----------
    const sel = (opts, value, onChange, label) => {
      const el = h('select', { 'aria-label': label }, opts.map(([v, t]) => h('option', { value: v }, t)));
      el.value = value;
      el.addEventListener('change', () => onChange(el.value));
      return h('div', { class: 'ctrl', style: { flex: '1 1 160px' } }, h('span', { class: 'lbl' }, label), el);
    };
    ui.engSel = sel(ENGINES.map(e => [e.id, e.name]), S.engineId, v => {
      S.engineId = v;
      S.vehId = SUGGESTED_VEHICLE[v] || S.vehId;
      ui.vehSel.querySelector('select').value = S.vehId;
      ui.gbSel.querySelector('select').disabled = getEngine(v).type === 'electric';
      rebuild();
    }, 'Motor');
    ui.gbSel = sel([['manuel', 'Manuel 5 ileri'], ['otomatik4', 'Otomatik 4 ileri'], ['otomatik5', 'Otomatik 5 ileri'], ['otomatik9', 'Otomatik 9 ileri (spor)']], S.gbId, v => { S.gbId = v; rebuild(); }, 'Şanzıman');
    ui.vehSel = sel(VEHICLES.map(v => [v.id, v.name]), S.vehId, v => { S.vehId = v; rebuild(); }, 'Araç');
    const surfSel = sel(SURFACES.map(x => [x.id, `${x.name} (μ ≈ ${fmt(x.mu, 1)})`]), S.surface, v => { S.surface = v; pt.mu = SURFACES.find(x => x.id === v).mu; charts.tr.cacheKey = null; }, 'Yol yüzeyi');
    const gradeSl = slider({ label: 'Yol eğimi', min: -10, max: 20, step: 1, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.grade = v; pt.grade = Math.atan(v / 100); charts.tr.cacheKey = null; } });
    root.appendChild(card({ title: 'Kurulum' }, h('div', { class: 'controls' }, ui.engSel, ui.gbSel, ui.vehSel, surfSel, gradeSl.el,
      h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Yardımcılar'), checkboxEl('ASR (çekiş kontrolü)', S.tcs, v => { S.tcs = v; pt.tcs = v; }))),
    h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' } }, 'Motor değişince uygun bir araç önerilir; istersen değiştirebilirsin (ör. W16 motoru kompakt araca takmak!).')));

    // ---------- Sürüş ----------
    const thrSl = slider({ label: 'Gaz', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    const clSl = slider({ label: '[[debriyaj|Debriyaj]] (basılı %)', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.clutchRest = v / 100; } });
    ui.holdBtn = h('button', { type: 'button', class: 'btn hold-btn', title: 'Basılı tut: debriyaja tam bas. Bırakınca yavaşça kalkar.' }, 'Debriyaj (C)');
    const hold = on => { S.clutchHold = on; ui.holdBtn.classList.toggle('on', on); };
    ui.holdBtn.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ui.holdBtn.addEventListener(ev, () => hold(false)));
    ui.clutchCtrls = h('div', { class: 'controls', style: { flex: '1 1 300px' } }, clSl.el, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, ' '), ui.holdBtn));
    ui.shiftBox = h('div');
    ui.msg = h('div', { class: 'msg-bar' });
    root.appendChild(card({ title: 'Sürüş' },
      h('div', { class: 'controls' }, ui.shiftBox, thrSl.el, brSl.el, ui.clutchCtrls,
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, ' '),
          h('div', { class: 'btn-row' }, (ui.ign = ignitionButton(() => pt)).el, button('↺ Sıfırla', () => rebuild()),
            segmented({ value: 1, onChange: v => { S.speed = v; }, options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }] }).el))),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>V</kbd> yandan/arkadan görünüm, <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> debriyaj (basılı tut), <kbd>1</kbd>–<kbd>5</kbd> <kbd>R</kbd> <kbd>N</kbd> vites (manuel), ' +
        '<kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> (otomatik/elektrikli), <kbd>+</kbd>/<kbd>−</kbd> (M modu).') }),
      ui.msg));

    // ---------- Sahne ----------
    const scCard = card({ title: 'Yol', hint: 'Oklar: araca etki eden kuvvetler (arkadan görünümde uzunluk √F) · <kbd>V</kbd> görünüm' });
    ui.viewSeg = segmented({
      value: S.view, label: 'Görünüm',
      options: [{ value: 'side', label: 'Yandan' }, { value: 'rear', label: 'Arkadan (yol)' }],
      onChange: v => setView(v),
    });
    scCard.appendChild(h('div', { class: 'btn-row', style: { marginBottom: '8px' } }, ui.viewSeg.el));
    const sceneView = createCanvas(scCard, { aspect: 4.4, minHeight: 220, maxHeight: 300 });
    // Arkadan yol görünümü: perspektif için daha yüksek tuval
    const rearView = createCanvas(scCard, { aspect: 2.3, minHeight: 280, maxHeight: 460 });
    rearView.wrap.style.display = 'none';
    root.appendChild(h('div', { style: { marginTop: '14px' } }, scCard));

    // ---------- Gösterge + tork zinciri ----------
    const gCard = card({ title: 'Gösterge paneli' });
    const gaugeView = createCanvas(gCard, { height: 200 });
    ui.stats = statRow([
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'tq', label: 'Motor torku', unit: 'Nm' },
      { key: 'pw', label: 'Motor gücü', unit: 'kW' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'fx', label: '[[cekis|Çekiş]]', unit: 'kN' },
      { key: 'lim', label: 'Tutunma sınırı μ·N', unit: 'kN' },
      { key: 'slip', label: '[[patinaj|Kayma]]', unit: '%' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'g' },
      { key: 'extra', label: 'Turbo / batarya', unit: '' },
      { key: 'cl', label: 'Debriyaj / konvertör', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    ui.chain = h('div', { class: 'info' });
    ui.accel = h('div', { class: 'info', style: { marginTop: '10px' } });
    const chCard = card({ title: 'Tork zinciri: motordan yola', hint: 'Canlı hesap' }, ui.chain, ui.accel);
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, gCard, chCard));

    // ---------- Grafikler ----------
    const trCard = card({ title: 'Çekiş kuvveti – hız diyagramı', hint: 'Tork eğrisi × vites oranı ÷ tekerlek yarıçapı' });
    const trView = createCanvas(trCard, { aspect: 1.45, minHeight: 280, maxHeight: 460 });
    trCard.appendChild(legend([['#e6edf3', 'Sürüş direnci (hava + yuvarlanma + eğim)'], ['#ff5c5c', 'Tutunma sınırı μ·N'], ['#fff', 'Şu anki çekiş']]));
    const tqCard = card({ title: 'Motor tork eğrisi', hint: 'Nokta: şu anki devir ve tork' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 280, maxHeight: 460 });
    tqCard.appendChild(legend([['#4fb3ff', 'Tam gaz torku'], ['rgba(79,179,255,0.6)', 'Şu anki gaz'], ['#fff', 'Çalışma noktası']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, trCard, tqCard));
    const hiCard = card({ title: 'Son 30 saniye', hint: 'Vites geçişlerinde devir "testere dişi" çizer' });
    const histView = createCanvas(hiCard, { aspect: 2.0, minHeight: 220, maxHeight: 360 });
    hiCard.appendChild(legend([['#7ee0c3', 'Hız (sol eksen)'], ['#ff9f43', 'Motor devri (sağ eksen)']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, hiCard,
      card({ title: 'İvmeyi ne belirler?' }, infoBox(
        '<b>1) Motor torku:</b> Devire ve gaza bağlıdır (tork eğrisi). Turbolu motorda basınç oluşana kadar tork gecikir ([[turbogecikme]]).<br>' +
        '<b>2) Vites oranı:</b> Tekerlek torku = motor torku × vites oranı × [[sontahrik|son tahrik]] × verim. Küçük vites torku katlar ama hızı sınırlar.<br>' +
        '<b>3) Lastik:</b> Çekiş = tekerlek torku / yarıçap. Ama yol en fazla μ·N kadar kuvvet taşıyabilir; fazlası [[patinaj]] yapar.<br>' +
        '<b>4) Dirençler:</b> Hava direnci hızın karesiyle artar; en yüksek hız, çekişin dirence eşit olduğu yerdir.<br>' +
        '<b>5) Kütle:</b> a = (F_çekiş − F_direnç) / m. Dönen parçalar da hızlanacağı için düşük viteste [[esdegerkutle|eşdeğer kütle]] daha büyüktür.<br>' +
        'Diyagramda her vitesin eğrisi, motorun tork eğrisinin o vitesin oranıyla "yeniden çizilmiş" halidir. Eğriler arası boşluklar, ' +
        'vites değiştirince devrin düşmesinden kaynaklanır.'))));

    charts.tr = new Chart(trView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Çekiş kuvveti [kN]', yTickFormat: v => fmt(v, 0) });
    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]' });
    charts.hi = new Chart(histView, { xLabel: 'Zaman [s]', yLabel: 'Hız [km/h]', y2Label: 'Devir [d/dk]', xMin: -30, xMax: 0, y2Min: 0, y2Max: 8000, xTickFormat: v => fmt(v, 0) });
    views = [sceneView, rearView, gaugeView, trView, tqView, histView];
    Object.assign(ui, { sceneView, rearView, gaugeView });
    rebuild();

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (k === 'v') { setView(S.view === 'side' ? 'rear' : 'side'); return; }
      if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); return; }
      if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); return; }
      if (k === 'c') { hold(true); return; }
      if (pt.isEV) { if (['p', 'r', 'n', 'd'].includes(k)) pt.requestEVSelector(k.toUpperCase()); return; }
      if (pt.isAuto) {
        if (['p', 'r', 'n', 'd', 'm'].includes(k)) pt.requestSelector(k.toUpperCase());
        else if (e.key === '+' || k === 'e') pt.manualShift(1);
        else if (e.key === '-' || k === 'q') pt.manualShift(-1);
        return;
      }
      if (['1', '2', '3', '4', '5'].includes(k)) pt.requestGear(k);
      else if (k === 'r') pt.requestGear('R');
      else if (k === 'n' || k === '0') pt.requestGear('N');
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
      else if (k === 'c') hold(false);
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    S.gasRamp = S.gasKey ? Math.min(1, S.gasRamp + dt * 3) : Math.max(0, S.gasRamp - dt * 6);
    S.brakeRamp = S.brakeKey ? Math.min(1, S.brakeRamp + dt * 4) : Math.max(0, S.brakeRamp - dt * 8);
    S.clutchRamp = S.clutchHold ? Math.min(1, S.clutchRamp + dt * 8) : Math.max(0, S.clutchRamp - dt * 0.6);
    pt.throttle = Math.max(S.throttle, S.gasRamp);
    pt.brake = Math.max(S.brake, S.brakeRamp);
    pt.clutch = Math.max(S.clutchRest, S.clutchRamp);
    const sdt = dt * S.speed;
    pt.step(sdt);
    snap = pt.snapshot();
    S.wheelA += (snap.wheelRpm / 60) * Math.PI * 2 * sdt;
    S.freeA += (snap.v / pt.rw) * sdt;
    // Patinaj dumanı
    const veh = pt.veh;
    const driveX = veh.drive === 'RWD' ? -1.35 : 1.3;
    if (snap.slip > 0.15 && Math.abs(snap.kmh) < 200) {
      for (let k = 0; k < 2; k++) S.smoke.push({ x: driveX + (Math.random() - 0.5) * 0.3, y: 0.15, r: 0.15, a: 0.45 });
      if (veh.drive === 'AWD') S.smoke.push({ x: -1.35, y: 0.15, r: 0.15, a: 0.4 });
    }
    S.smoke.forEach(p => { p.x -= snap.v * sdt + 0.6 * sdt; p.y += 0.5 * sdt; p.r += 0.6 * sdt; p.a -= 0.5 * sdt; });
    S.smoke = S.smoke.filter(p => p.a > 0.02).slice(-120);
    // Geçmiş
    S.histT += sdt;
    if (S.histT >= 0.1) {
      S.histT = 0;
      S.hist.push({ t: snap.time, kmh: Math.abs(snap.kmh), rpm: snap.rpm });
      if (S.hist.length > 320) S.hist.shift();
    }
  }

  function setView(v) {
    S.view = v;
    ui.sceneView.wrap.style.display = v === 'side' ? '' : 'none';
    ui.rearView.wrap.style.display = v === 'rear' ? '' : 'none';
    (v === 'side' ? ui.sceneView : ui.rearView).resize();
    if (ui.viewSeg) ui.viewSeg.set(v);
  }

  function draw() {
    if (ui.ign) ui.ign.update();
    const s = snap;
    const veh = pt.veh;
    const timer = { ...s.timer, now: s.timer.state === 'run' ? s.time - s.timer.t0 : 0 };
    (S.view === 'rear' ? drawRoadRearScene : drawRoadScene)(S.view === 'rear' ? ui.rearView : ui.sceneView, {
      distance: s.distance, kmh: s.kmh, accel: s.accel, gradeRad: pt.grade, wheelAngleDrive: S.wheelA, wheelAngleFree: S.freeA,
      slip: s.slip, drive: veh.drive, surface: S.surface, timer, tcs: s.tcsActive, brakeOn: pt.brake > 0.02, reverse: s.gear === 'R',
      forces: { traction: s.tractionForce, aero: s.aero, rolling: s.rolling, grade: s.gradeF }, smoke: S.smoke,
    });
    drawDashboard();
    if (ui.shifter) ui.shifter.set(pt.gear, pt.shift ? pt.shift.target : null);
    if (ui.selSeg) ui.selSeg.set(pt.isAuto ? pt.auto.selector : pt.gear);
    S.textT -= 1;
    if (S.textT <= 0) { S.textT = 6; updateTexts(); }
    renderMessages();
    drawTraction();
    drawTorque();
    drawHistory();
  }

  function drawDashboard() {
    const s = snap;
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 5);
    const e = pt.engine;
    const maxRpm = pt.isEV ? e.maxRpm : Math.ceil(e.maxRpm / 1000) * 1000;
    drawGauge(ctx, gv.width * 0.25, gv.height / 2 + 4, r, {
      min: 0, max: maxRpm, value: s.rpm, redFrom: pt.isEV ? null : e.redline, majorStep: pt.isEV ? 2000 : 1000, minorStep: pt.isEV ? 500 : 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: pt.isEV ? 'motor' : s.running ? 'motor' : 'MOTOR DURDU', valueText: fmt(s.rpm, 0),
    });
    const vMax = Math.max(160, Math.ceil(S.vTop / 40) * 40 + 40);
    drawGauge(ctx, gv.width * 0.75, gv.height / 2 + 4, r, {
      min: 0, max: vMax, value: Math.abs(s.kmh), majorStep: vMax > 300 ? 100 : vMax > 180 ? 40 : 20, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3',
    });
    // Vites göstergesi
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#2a3544';
    ctx.lineWidth = 2;
    const bx = gv.width / 2 - 36;
    ctx.beginPath(); ctx.roundRect(bx, gv.height / 2 - 40, 72, 80, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = s.shift ? '#f5b041' : '#ffd166';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const g = pt.isAuto ? pt.auto.currentGearLabel() : s.shift ? '·' : s.gear;
    ctx.fillText(g.length > 2 ? g.slice(-1) : g, gv.width / 2, gv.height / 2 + 2);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(pt.isAuto ? `kol: ${pt.auto.selector}` : pt.isEV ? 'tek oran' : 'vites', gv.width / 2, gv.height / 2 + 32);
    ctx.textBaseline = 'alphabetic';
  }

  function updateTexts() {
    const s = snap;
    const e = pt.engine;
    ui.stats.set('gear', pt.isAuto ? pt.auto.currentGearLabel() : s.gear);
    ui.stats.set('tq', fmt(s.engineTorque, 0));
    ui.stats.set('pw', fmt(s.enginePower, 0));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('fx', fmt(s.tractionForce / 1000, 2));
    ui.stats.set('lim', fmt(s.tractionLimit / 1000, 2));
    ui.stats.set('slip', fmt(s.slip * 100, 0));
    ui.stats.set('acc', fmt(s.accel / G, 2));
    if (pt.isEV) ui.stats.set('extra', `${fmt(s.pBattery / 1000, 0)} kW · %${fmt(s.soc * 100, 0)}`);
    else if (e.hybrid) ui.stats.set('extra', `EM ${fmt(s.emTorque, 0)} Nm · %${fmt(s.soc * 100, 0)}`);
    else if (e.aspiration === 'turbo') ui.stats.set('extra', `${fmt(s.boostBar, 2)} / ${fmt(s.boostTargetBar, 2)} bar`);
    else ui.stats.set('extra', e.aspiration === 'supercharger' ? 'kompresör' : 'atmosferik');
    const ce = clutchEngagement(pt.clutch);
    if (pt.isEV) ui.stats.set('cl', 'doğrudan');
    else if (pt.isAuto) ui.stats.set('cl', s.tccLocked ? 'kilitli' : s.conv ? `SR ${fmt(Math.max(0, s.conv.sr), 2)} · TR ${fmt(s.conv.tr, 2)}` : '—');
    else ui.stats.set('cl', ce < 0.01 ? 'ayrık' : s.locked ? 'bağlı' : s.gear === 'N' ? 'boşta' : 'kayıyor');

    // Tork zinciri
    const r = pt.rw;
    const i = Math.abs(s.totalRatio || 0);
    const eta = pt.gb.efficiency;
    let html;
    if (!i) {
      html = '<b>Güç iletilmiyor:</b> şanzıman boşta (N/P) ya da vites geçişi sürüyor. Motor torku tekerleğe ulaşmaz.';
    } else {
      let Tin = s.engineTorque;
      let pre = `Motor torku <b>${fmt(s.engineTorque, 0)} Nm</b>`;
      if (pt.isAuto && !s.tccLocked && s.conv) {
        Tin = s.conv.turbine;
        pre += ` → [[torkkonvertoru|konvertör]] (TR ${fmt(s.conv.tr, 2)}) → türbin <b>${fmt(Tin, 0)} Nm</b>`;
      } else if (!pt.isAuto && !pt.isEV && !s.locked) {
        Tin = s.clutchTorque;
        pre += ` → debriyaj kayıyor, iletilen <b>${fmt(Tin, 0)} Nm</b>`;
      }
      const iFd = pt.isEV ? 1 : pt.isAuto ? pt.auto.fd : pt.gb.finalDrive.z2 / pt.gb.finalDrive.z1;
      const iG = i / iFd;
      const Tw = Tin * i * eta;
      html = `${pre}<br>× ${pt.isEV ? 'redüktör' : 'vites oranı'} <b>${fmt(iG, 3)}</b>${pt.isEV ? '' : ` × son tahrik <b>${fmt(iFd, 3)}</b>`} × verim <b>${fmt(eta, 2)}</b>` +
        ` = tekerlek torku <b>${fmt(Tw, 0)} Nm</b><br>÷ lastik yarıçapı <b>${fmt(r, 3)} m</b> = istenen çekiş <b>${fmt(Tw / r / 1000, 2)} kN</b>` +
        `<br>Yolun taşıyabileceği en fazla: μ·N = ${fmt(pt.mu, 1)} × ${fmt(s.loads.drive / 1000, 1)} kN = <b>${fmt(s.tractionLimit / 1000, 2)} kN</b>` +
        (Tw / r > s.tractionLimit * 1.02 ? ' → <span style="color:#ff8a3c"><b>fazlası patinaj yapar!</b></span>' : ' ✓');
    }
    ui.chain.innerHTML = rich(html);
    const m = pt.veh.mass;
    const Fres = s.resistance;
    const meq = equivalentMass(pt.veh, r, e.inertia, pt.isEV ? 0 : pt.gb.inputInertia || 0.06, i);
    ui.accel.innerHTML = rich(`<b>İvme:</b> a = (F_çekiş − F_direnç) / m = (${fmt(s.tractionForce, 0)} − ${fmt(Fres, 0)}) N / ${fmt(m, 0)} kg = ` +
      `<b>${fmt((s.tractionForce - Fres) / m, 2)} m/s²</b> (${fmt((s.tractionForce - Fres) / m / G, 2)} g).<br>` +
      `F_direnç = hava ${fmt(s.aero, 0)} + yuvarlanma ${fmt(s.rolling, 0)} + eğim ${fmt(s.gradeF, 0)} N. ` +
      (i ? `Bu viteste [[esdegerkutle|eşdeğer kütle]] ≈ ${fmt(meq, 0)} kg (dönen parçalar %${fmt((meq / m - 1) * 100, 0)} ekliyor).` : ''));
  }

  function drawTraction() {
    const ch = charts.tr;
    const v = pt.veh;
    const curves = S.curves;
    const vTop = S.vTop;
    const vMaxCurves = Math.max(...curves.map(c => c.points[c.points.length - 1][0]));
    const xMax = Math.ceil(Math.min(vMaxCurves, Math.max(vTop * 1.25, 120)) / 20) * 20;
    const loads0 = axleLoads(v, 0, pt.grade);
    const lim = pt.mu * loads0.drive;
    const fMax = Math.max(...curves.map(c => Math.max(...c.points.map(p => p[1]))));
    const yMax = Math.ceil((Math.max(fMax, lim) * 1.1) / 1000 / 2) * 2;
    ch.set({ xMin: 0, xMax, yMin: 0, yMax });
    ch.render(`${S.engineId}|${S.gbId}|${S.vehId}|${S.surface}|${S.grade}`, ctx => {
      curves.forEach((c, k) => {
        ch.line(ctx, c.points.map(p => p[0]), c.points.map(p => p[1] / 1000), { color: GEAR_COLORS[k % 9], width: 2.2 });
        const last = c.points[Math.min(c.points.length - 1, Math.floor(c.points.length * 0.15))];
        ch.text(ctx, c.name, ch.tx(last[0]) + 3, ch.ty(last[1] / 1000) - 14, { color: GEAR_COLORS[k % 9], font: '700 12px system-ui, sans-serif' });
      });
      const rl = roadLoadCurve(v, xMax, pt.grade);
      ch.line(ctx, rl.map(p => p[0]), rl.map(p => Math.max(0, p[1]) / 1000), { color: '#e6edf3', width: 1.8, dash: [6, 4] });
      ch.hline(ctx, lim / 1000, { color: '#ff5c5c', label: `tutunma sınırı μ·N ≈ ${fmt(lim / 1000, 1)} kN` });
      if (vTop > 0) ch.vline(ctx, vTop, { color: 'rgba(230,237,243,0.5)', label: `tahmini son hız ≈ ${fmt(vTop, 0)} km/h` });
    }, ctx => {
      const sp = Math.abs(snap.kmh);
      const F = Math.max(0, snap.tractionForce);
      const Fr = Math.max(0, snap.resistance);
      ch.vline(ctx, sp, { color: 'rgba(255,255,255,0.25)', dash: [2, 3] });
      if (F > Fr) {
        ctx.strokeStyle = '#7ee0c3';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ch.tx(sp) + 6, ch.ty(Fr / 1000)); ctx.lineTo(ch.tx(sp) + 6, ch.ty(F / 1000)); ctx.stroke();
        ch.text(ctx, 'ivme', ch.tx(sp) + 10, ch.ty((F + Fr) / 2000) - 6, { color: '#7ee0c3' });
      }
      ch.marker(ctx, sp, F / 1000, { color: '#fff', label: `${fmt(F / 1000, 2)} kN` });
    });
  }

  function drawTorque() {
    const ch = charts.tq;
    const e = pt.engine;
    const s = snap;
    if (pt.isEV) {
      ch.set({ xMin: 0, xMax: e.maxRpm, yMin: -e.regenTorque * 1.2, yMax: e.peakTorque * 1.2 });
      ch.render(`ev|${S.engineId}`, ctx => {
        const xs = [];
        for (let n = 0; n <= e.maxRpm; n += 100) xs.push(n);
        ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
        ch.line(ctx, xs, xs.map(n => motorTorqueLimit(e, n)), { color: '#4fb3ff', width: 2.4 });
        ch.line(ctx, xs, xs.map(n => -regenTorqueLimit(e, n)), { color: '#3fcf6e', width: 1.8, dash: [6, 4] });
      }, ctx => ch.marker(ctx, s.rpm, s.engineTorque, { color: '#fff', label: `${fmt(s.engineTorque, 0)} Nm` }));
      return;
    }
    const xs = [];
    for (let n = Math.min(500, e.idleRpm); n <= e.maxRpm; n += 50) xs.push(n);
    const full = xs.map(n => fullLoadTorque(e, n));
    const tMax = Math.max(...full);
    ch.set({ xMin: xs[0], xMax: e.maxRpm, yMin: -tMax * 0.15, yMax: tMax * 1.2 });
    const thrKey = Math.round(pt.throttle * 20);
    ch.render(`${S.engineId}|${thrKey}`, ctx => {
      ch.band(ctx, e.redline, e.maxRpm, 'rgba(255,92,92,0.1)');
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, full, { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, xs, xs.map(n => brakeTorque(e, n, thrKey / 20)), { color: 'rgba(79,179,255,0.6)', width: 1.6, dash: [6, 4] });
    }, ctx => {
      ch.vline(ctx, s.rpm, { color: 'rgba(255,255,255,0.3)' });
      ch.marker(ctx, clamp(s.rpm, xs[0], e.maxRpm), s.engineTorque, { color: '#fff', label: `${fmt(s.engineTorque, 0)} Nm @ ${fmt(s.rpm, 0)}` });
    });
  }

  function drawHistory() {
    const ch = charts.hi;
    const e = pt.engine;
    const hist = S.hist;
    const tNow = snap.time;
    const vMax = Math.max(60, Math.ceil(Math.max(...hist.map(p => p.kmh), 0) / 20) * 20 + 20);
    const rMax = Math.ceil((pt.isEV ? e.maxRpm : e.maxRpm) / 1000) * 1000;
    ch.set({ yMin: 0, yMax: vMax, y2Min: 0, y2Max: rMax });
    ch.render(`${vMax}|${rMax}`, () => {}, ctx => {
      if (hist.length < 2) return;
      ch.line(ctx, hist.map(p => p.t - tNow), hist.map(p => p.kmh), { color: '#7ee0c3', width: 2 });
      ch.line(ctx, hist.map(p => p.t - tNow), hist.map(p => p.rpm), { color: '#ff9f43', width: 1.6, axis2: true });
    });
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const st = pt.engineState;
    const stopped = Math.abs(snap.kmh) < 1;
    const key = recent.map(m => m.t).join(',') + st + stopped + pt.gear + (snap.cut ? 'cut' : '');
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (st === 'off') {
      const txt = pt.isEV ? 'Sistem kapalı — "Hazır konumuna al" düğmesine tıkla (K).'
        : pt.isAuto ? 'Motor kapalı. Başlamak için: K ile motoru çalıştır, frene bas (S), D\'ye al, freni bırak, gaz ver.'
          : 'Motor kapalı. Kalkış: K ile motoru çalıştır, C\'yi basılı tut, 1\'e tak, gazı biraz aç (W), C\'yi bırak.';
      ui.msg.appendChild(h('span', { class: 'msg warn' }, txt));
    } else if (st === 'run' && stopped) {
      if (pt.isAuto && pt.auto.selector === 'P') ui.msg.appendChild(h('span', { class: 'msg ok' }, 'Motor çalışıyor. Frene bas (S), D\'ye al, freni bırak, gaz ver.'));
      if (!pt.isAuto && !pt.isEV && pt.gear === 'N') ui.msg.appendChild(h('span', { class: 'msg ok' }, 'Motor çalışıyor. C\'yi basılı tut, 1\'e tak, gazı biraz aç (W), C\'yi bırak.'));
    }
    if (snap.cut) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Devir sınırında (kırmızı çizgi): motor torku yumuşakça azaltılıyor — vites büyüt!'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Birlikte', mount, update, draw, unmount, state: S, get pt() { return pt; } };
}

function checkboxEl(label, value, onChange) {
  const input = h('input', { type: 'checkbox' });
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center', marginTop: '4px' } }, input, label);
}

};
__defs["src/ui/pages/formulas.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createFormulasPage", { enumerable: true, get: () => createFormulasPage });
// Formüller ve varsayımlar sayfası: simülasyonda kullanılan temel denklemler, kısa açıklamalarıyla.
// Ayrıntılı sürüm: docs/FORMULLER.md
const { h } = __require("src/core/dom.js");
const { pageHeader, card } = __require("src/ui/components.js");
const { rich } = __require("data/glossary.js");
const { subHtml } = __require("src/core/subtext.js");

const SECTIONS = [
  {
    title: '1. Krank-biyel mekanizması',
    items: [
      ['x(θ) = r(1 − cos θ) + l − √(l² − r²·sin²θ)', 'Pistonun ÜÖN\'den uzaklığı. r = strok/2 (krank yarıçapı), l = [[biyel]] boyu, θ = [[krankacisi|krank açısı]].'],
      ['V(θ) = V_c + A·x(θ),  V_c = V_d / (ε − 1)', 'Silindir hacmi. A = piston alanı, V_d = süpürme hacmi, ε = [[sikistirma|sıkıştırma oranı]].'],
      ['T = (P − P_karter)·A·dx/dθ', 'Gaz basıncının krank milinde oluşturduğu [[anliktork|anlık tork]] (sanal iş ilkesi).'],
    ],
  },
  {
    title: '2. Termodinamik çevrim',
    items: [
      ['P·Vⁿ = sabit  (n ≈ 1,33)', '[[politropik|Politropik]] sıkıştırma ve genleşme: hacim küçülünce basınç üstel olarak artar.'],
      ['dP/dα = −n·(P/V)·dV/dα + (n − 1)/V·dQ/dα', 'Birinci yasa: basınç hem hacim değişimiyle hem de yanmanın açığa çıkardığı ısıyla (Q) değişir.'],
      ['x_b = 1 − exp(−5·((α − α₀)/Δα)^(m+1))', '[[wiebe|Wiebe]] yanma eğrisi: yakıtın ne kadarının yandığını açıya göre verir.'],
      ['W = ∮P·dV,  IMEP = W / V_d', '[[pv|P-V diyagramının]] alanı çevrim işidir; süpürme hacmine bölünce [[imep|IMEP]] bulunur.'],
    ],
  },
  {
    title: '3. Tork ve güç',
    items: [
      ['P = T·ω = T·2πn/60  →  P[kW] = T[Nm]·n[d/dk] / 9549', '[[guc|Güç]], [[tork]] ile dönme hızının çarpımıdır.'],
      ['BMEP = 4π·T / V_d  (4 zamanlı)', 'Torku motor hacminden bağımsız karşılaştırmak için ortalama efektif basınç.'],
      ['T(n, a) = a·T_tam(n) + (1 − a)·T_min(n)', 'Gaz pedalı (a) tork isteğidir. Gaz kapalıyken T_min negatiftir: [[surtunme]] + [[pompalama]] → motor freni.'],
      ['FMEP = 0,55 + 0,045·S_p + 0,0035·S_p² [bar]', 'Sürtünme kaybı ortalama piston hızıyla (S_p = 2·strok·n/60) artar.'],
    ],
  },
  {
    title: '4. Elektrik motoru',
    items: [
      ['T = T_maks  (n ≤ n_b),   T = P_maks / ω  (n > n_b)', '[[sabittork|Sabit tork]] sonra [[sabitguc|sabit güç]] bölgesi. n_b = [[temeldevir|temel devir]].'],
      ['f = p·n / 60', 'Elektriksel frekans = kutup çifti sayısı × devir.'],
      ['B = i_a + i_b·e^{j120°} + i_c·e^{j240°} = 1,5·I·e^{jθ}', 'Üç fazın alanları toplanınca sabit büyüklükte [[donenalan|dönen bir alan]] oluşur.'],
    ],
  },
  {
    title: '5. Dişliler ve şanzıman',
    items: [
      ['i = z_sürülen / z_süren', '[[disliorani|Dişli oranı]]. Devir bu oranda azalır, tork bu oranda artar.'],
      ['v = (n_motor / (i_vites·i_son))·2π·r / 60', 'Motor devrinden araç hızı. r = lastik yarıçapı, i_son = [[sontahrik|son tahrik]] oranı.'],
      ['T_tekerlek = T_motor·i_vites·i_son·η', 'Tekerlek torku; η = aktarma verimi.'],
      ['Zs·ωs + Zr·ωr = (Zs + Zr)·ωc', '[[planet|Planet dişli]] seti (Willis denklemi). Bir eleman tutulunca diğer ikisi arasındaki oran bulunur.'],
      ['T_pompa = C(SR)·n², T_türbin = TR·T_pompa', '[[torkkonvertoru|Tork konvertörü]]; SR = n_türbin/n_pompa, kalkışta TR ≈ 2.'],
      ['n_sol + n_sağ = 2·n_çember', '[[diferansiyel|Diferansiyel]]: virajda tekerlekler farklı hızda dönebilir.'],
    ],
  },
  {
    title: '6. Araç dinamiği',
    items: [
      ['F_x = μ·N·sin(1,5·atan(12·s))', 'Lastik [[cekis|çekiş kuvveti]]; s = [[patinaj|kayma oranı]]. En fazla μ·N kadar kuvvet taşınabilir.'],
      ['F_d = ½·ρ·Cd·A·v² + Crr·m·g·cos θ + m·g·sin θ', 'Sürüş direnci: [[aero|hava]] + [[yuvarlanma]] + eğim.'],
      ['a = (F_x − F_d) / m', '[[ivme|İvme]]. Dönen parçalar nedeniyle düşük viteste [[esdegerkutle|eşdeğer kütle]] daha büyüktür.'],
      ['ΔN = m·a·h / L', '[[agirliktransferi|Ağırlık transferi]]: hızlanırken yük arka aksa kayar.'],
    ],
  },
  {
    title: '7. Wankel ve hibrit',
    items: [
      ['x = e·cos 3t + R·cos t,  y = e·sin 3t + R·sin t', '[[wankel|Wankel]] gövdesinin [[epitrokoid]] biçimi. Rotorun üç köşesi her an bu eğri üzerindedir.'],
      ['α = φ / 1,5,   T_mil = T_α · 2/3', 'Her rotor yüzü bir odacıktır; 4 zaman eksantrik milin 3 turunda (1080°) tamamlanır.'],
      ['T_toplam = T_motor + gaz·min(T_maks, P_maks/ω)', 'Paralel [[hibrit]]: elektrik motoru aynı mile tork ekler; frende [[rejen|rejeneratif]] şarj eder.'],
    ],
  },
  {
    title: '8. Ses ve devir sınırlayıcı',
    items: [
      ['f_0 = (n / 60) · (z / 2)', 'Motor sesinin temel frekansı: her silindir 2 turda bir ateşler. 4 silindir 3000 d/dk → 100 Hz.'],
      ['f_V8 = f_0 / 2', 'V8 gurultusu: düzlemsiz krank milinde egzoz darbeleri eşit dağılmaz, yarım frekansta alt ses duyulur.'],
      ['T_istek · k(n),  k: 1 → 0 (kırmızı çizgi − 120 … + 20 d/dk)', 'Yumuşak [[sinirlayici|devir sınırlayıcı]]: aç-kapa yerine sürekli azaltma, ibre titremez.'],
    ],
  },
];

const ASSUMPTIONS = [
  'Motor, araç ve şanzıman verileri gerçeğe yakın <b>temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir.',
  'Tork eğrileri temsili üretici verisidir; termodinamik çevrim bu torku verecek şekilde ayarlanır (kalibrasyon).',
  'Çevrim tek bölgelidir: alev cephesi, vuruntu, artık gaz ve supap bindirmesi akışı ayrıntılı modellenmez.',
  'Tüm silindirler aynı çevrimi yaşar; ateşleme aralıkları eşittir (720°/silindir sayısı).',
  'Wankel odacığının hacmi, aynı hacim değişimini veren sanal bir pistonla hesaplanır.',
  'Motor sesi gerçek kayıt değil, ateşleme frekansı ve harmoniklerinden üretilen temsili bir sentezdir.',
  'Otomatik şanzımanda vites geçişi sırasında planet elemanlarının ataletleri ihmal edilir.',
  'Araç yalnızca boyuna (ileri-geri) hareket eder; viraj dinamiği yoktur. Tahriksiz aks kaymasız kabul edilir.',
  'Sayısal çözüm 1 ms adımlıdır; frenler ve kavramalar sürtünmeli (yapışma/kayma) modellenir.',
];

function createFormulasPage() {
  return {
    title: 'Formüller ve varsayımlar',
    mount(root) {
      root.appendChild(pageHeader({
        crumbs: 'Yardım', title: 'Formüller ve varsayımlar',
        desc: 'Simülasyonun arkasındaki temel denklemler. Ayrıntılı liste ve tüm katsayılar: <code>docs/FORMULLER.md</code>.',
      }));
      const grid = h('div', { class: 'grid grid-2' });
      for (const sec of SECTIONS) {
        const list = h('div', { class: 'formula-list' });
        for (const [f, d] of sec.items) {
          list.appendChild(h('div', { class: 'formula' }, h('div', { class: 'f', html: subHtml(f) }), h('div', { class: 'd', html: rich(d) })));
        }
        grid.appendChild(card({ title: sec.title }, list));
      }
      root.appendChild(grid);
      root.appendChild(h('div', { style: { marginTop: '14px' } }, card({ title: 'Basitleştirici varsayımlar' },
        h('ul', { class: 'assume' }, ASSUMPTIONS.map(a => h('li', { html: rich(a) }))))));
    },
  };
}

};
__defs["src/main.js"] = function (__exports, __require) {

// Uygulama girişi: menüyü kurar, yönlendirmeye göre sayfaları açar, animasyon döngüsünü başlatır.
const { clear, h } = __require("src/core/dom.js");
const { initTheme, toggleTheme, onThemeChange, TH } = __require("src/core/theme.js");
const { initSound, soundControls, silenceSound } = __require("src/ui/soundControl.js");
const { onRouteChange } = __require("src/core/router.js");
const { setActivePage } = __require("src/core/loop.js");
const { buildSidebar, highlightRoute } = __require("src/ui/sidebar.js");
const { initTooltips } = __require("src/ui/tooltip.js");
const { createHomePage } = __require("src/ui/pages/home.js");
const { createGlossaryPage } = __require("src/ui/pages/glossary.js");
const { createEnginePage } = __require("src/ui/pages/enginePage.js");
const { createElectricPage } = __require("src/ui/pages/electricPage.js");
const { createManualPage } = __require("src/ui/pages/manualPage.js");
const { createAutomaticPage } = __require("src/ui/pages/automaticPage.js");
const { createCombinedPage } = __require("src/ui/pages/combinedPage.js");
const { createFormulasPage } = __require("src/ui/pages/formulas.js");
const { getEngine } = __require("data/engines.js");

const sidebar = document.getElementById('sidebar');
const pageRoot = document.getElementById('page');
let current = null;

function pageFor(route) {
  switch (route.section) {
    case 'motor': {
      const engine = getEngine(route.sub || '14tsi') || getEngine('14tsi');
      if (engine.type === 'electric') return createElectricPage(engine);
      return createEnginePage(engine);
    }
    case 'sanziman':
      return route.sub === 'otomatik'
        ? createAutomaticPage(Number(route.parts[2]) || 4)
        : createManualPage();
    case 'birlikte':
      return createCombinedPage();
    case 'sozluk':
      return createGlossaryPage();
    case 'formuller':
      return createFormulasPage();
    default:
      return createHomePage();
  }
}

function show(route) {
  if (current && current.unmount) current.unmount();
  silenceSound();
  clear(pageRoot);
  current = pageFor(route);
  current.mount(pageRoot);
  document.title = `${current.title} — Motor & Şanzıman Simülatörü`;
  highlightRoute(sidebar, route);
  window.scrollTo(0, 0);
  setActivePage(current);
  window.__sim = { page: current }; // test ve hata ayıklama için
}

// Üst araç çubuğu: ses + tema (sağ üst)
function buildTopbar() {
  const themeBtn = h('button', { type: 'button', class: 'btn', id: 'theme-btn' });
  const label = () => {
    themeBtn.textContent = TH.name === 'dark' ? '☀️ Açık tema' : '🌙 Koyu tema';
    themeBtn.title = `Şu an: ${TH.name === 'dark' ? 'Koyu' : 'Açık'} tema. Değiştirmek için tıkla.`;
  };
  themeBtn.addEventListener('click', () => toggleTheme());
  onThemeChange(label);
  label();
  const bar = h('div', { class: 'topbar' }, soundControls(), themeBtn);
  pageRoot.parentNode.insertBefore(bar, pageRoot);
}

initTheme();
buildTopbar();
initSound();
buildSidebar(sidebar);
initTooltips();
onRouteChange(show);

};
__require("src/main.js");
})();
