// Tema (Koyu / Açık) — yeniden kullanılabilir modül (ileride 3D sahneler de kullanacak).
//  - Varsayılan: sistem teması (prefers-color-scheme). Kullanıcı seçimi localStorage'da (try/catch içinde).
//  - CSS: <html data-theme="dark|light">, renkler css/main.css değişkenlerinde.
//  - Canvas: çizimler koyu tema renkleriyle yazılmıştır. Açık temada nötr tonlar (arka plan, yazı, ızgara)
//    ve açık zeminde okunmayan parlak tonlar, bağlamın fillStyle/strokeStyle atamasında otomatik
//    eşleştirilir (themeContext). Renk tonu taşıyan çizimler (gaz, alev, araç) değişmez.
//  - TH: o anki temanın renk belirteçleri (yeni kod doğrudan TH.text vb. kullanabilir).

export const STORAGE_KEY = 'mss-theme';

export const TOKENS = {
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

export function resolveTheme(stored, systemDark) {
  if (stored === 'dark' || stored === 'light') return stored;
  return systemDark ? 'dark' : 'light';
}

// Renk dizgesini temaya göre eşleştirir (bilinmeyen renk ve gradyan/desen nesneleri aynen döner)
export function mapColor(c, theme) {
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

export const TH = { name: 'dark', version: 0, ...TOKENS.dark };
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

export function initTheme() {
  apply(resolveTheme(readStored(), systemDark()));
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      if (!readStored()) apply(e.matches ? 'dark' : 'light');
    });
  } catch { /* eski tarayıcı */ }
  return TH.name;
}

export function setTheme(name) {
  writeStored(name);
  apply(name);
}

export function toggleTheme() {
  setTheme(TH.name === 'dark' ? 'light' : 'dark');
  return TH.name;
}

export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 2D bağlamın renk atamalarını temaya bağlar (bağlam başına bir kez çağrılır)
export function themeContext(ctx) {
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
