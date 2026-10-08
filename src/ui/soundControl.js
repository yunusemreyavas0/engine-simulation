// Motor sesi denetimi: tek bir EngineSound örneği, açık/kapalı + ses düzeyi (localStorage, try/catch).
// AudioContext, tarayıcı kuralı gereği ilk kullanıcı hareketinden (tık/tuş/dokunma) sonra oluşturulur.
// Sayfalar her karede feedSound(motor, durum) çağırır; sayfa değişince silenceSound().
import { h } from '../core/dom.js';
import { EngineSound } from '../audio/engineSound.js';
import { crashSamples } from '../audio/crashSound.js';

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

export function initSound() {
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

export function feedSound(engine, params) {
  if (!S.sound || !S.enabled) return;
  S.sound.setEngine(engine);
  S.sound.update(params);
}

export function silenceSound() {
  if (S.sound) S.sound.silence();
}

function refresh() {
  if (!S.ui) return;
  S.ui.btn.textContent = S.enabled ? '🔊' : '🔇';
  S.ui.btn.setAttribute('aria-label', S.enabled ? 'Ses açık (kapatmak için tıkla)' : 'Ses kapalı (açmak için tıkla)');
  S.ui.btn.setAttribute('aria-pressed', String(S.enabled));
  // ses kapalıyken kaydırıcı 0'da görünür; açılınca eski düzeye döner
  S.ui.vol.value = String(S.enabled ? Math.round(S.volume * 100) : 0);
}

function setEnabled(on) {
  S.enabled = on;
  const s = on ? ensure() : S.sound;
  if (s) { s.setEnabled(on); if (on) s.resume(); }
}

export function soundControls() {
  const btn = h('button', { type: 'button', class: 'sound-icon', title: 'Motor sesini aç/kapat (Web Audio ile üretilir, ses dosyası yok)' });
  const vol = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Ses düzeyi' });
  btn.addEventListener('click', () => {
    if (!S.enabled && S.volume <= 0) S.volume = 0.6; // kayıtlı düzey yoksa varsayılan
    if (S.sound) S.sound.setVolume(S.volume);
    setEnabled(!S.enabled);
    save();
    refresh();
  });
  // kaydırıcı elle çekilince: 0 → ses kapanır (son düzey saklanır), 0'dan büyük → ses açılır
  vol.addEventListener('input', () => {
    const v = Number(vol.value) / 100;
    if (v > 0) {
      S.volume = v;
      if (S.sound) S.sound.setVolume(v);
      if (!S.enabled) setEnabled(true);
    } else if (S.enabled) setEnabled(false);
    save();
    refresh();
  });
  S.ui = { btn, vol };
  refresh();
  // ikon + düzey kaydırıcısı tek blokta (yazısız)
  return h('span', { class: 'sound-ctl' }, btn, vol);
}

// Güç aktarımı simülasyonu olan sayfalar için kısayol
export function feedPowertrain(pt, s) {
  if (!S.sound || !S.enabled) return;
  const e = pt.engine;
  feedSound(e, {
    rpm: s.rpm,
    load: pt.isEV ? Math.min(1, Math.abs(s.engineTorque || 0) / (e.peakTorque || 300)) : s.load || 0,
    throttle: pt.throttle,
    state: s.engineState,
    boost: e.boostBar ? s.boostBar / e.boostBar : 0,
    kmh: s.kmh,
  });
}

// Kısa uyarı sesi (park sensörü)
export function beep(freq = 1800, dur = 0.07, vol = 0.18) {
  if (!S.sound || !S.enabled) return;
  const ctx = S.sound.ctx;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * S.volume, t + 0.005);
    g.gain.setValueAtTime(vol * S.volume, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.01);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  } catch { /* yok say */ }
}

// Çarpışma sesi (tek seferlik; intensity 0…1 çarpma hızıyla)
export function crashSound(intensity = 1) {
  if (!S.sound || !S.enabled) return;
  const ctx = S.sound.ctx;
  try {
    const data = crashSamples(ctx.sampleRate, intensity, (Math.random() * 1e9) | 0);
    const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.getChannelData(0).set(data);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.9 * S.volume;
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
  } catch { /* yok say */ }
}
