// Motor sesi sentezi (Web Audio API, ses dosyası yok) — yeniden kullanılabilir modül (oyunlar da kullanacak).
//
// Sentez src/audio/engineSynth.js'te (silindir ateşleme darbeleri + egzoz rezonansı; EV: elektromanyetik/inverter/dişli
// vınlaması). Tarayıcıda AudioWorklet içinde (Blob URL ile, file:// uyumlu), olmazsa ScriptProcessor ile çalışır.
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

import { EngineSynth, buildSynthProfile } from './engineSynth.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- Saf fonksiyonlar (Node'da test edilir) ----------

export function firingFrequency(engine, rpm) {
  if (!engine || engine.type === 'electric') return 0;
  return ((Math.abs(rpm) / 60) * (engine.cylinders / 2)) / (engine.cycleShaftRatio || 1);
}

// Elektrik motoru vınlaması: [oluk frekansı, elektriksel frekans]
export function evWhineFrequencies(engine, rpm) {
  const n = Math.abs(rpm) / 60;
  return [n * (engine.statorSlots || 12), n * (engine.polePairs || 4)];
}

// Turbo ıslığı: kompresör çarkı devriyle (şarj basıncı oranıyla) yükselir
export function turboWhistleFrequency(boostFrac) {
  return 2600 + 5400 * clamp(boostFrac, 0, 1);
}

// Mekanik kompresör uğultusu: kasnak oranı 2,5 × rotor lob geçişi (≈ 8 darbe/tur)
export function superchargerWhineFrequency(rpm) {
  return (Math.abs(rpm) / 60) * 2.5 * 8;
}

// Marş motoru: ~200 d/dk krank devri, marş dişlisi oranı ≈ 12 → marş motoru ≈ 2400 d/dk; armatür vınlaması
export const STARTER_RPM = 200;
export function starterFrequency() {
  return ((STARTER_RPM * 12) / 60) * 3; // 3 kutuplu komütatör darbeleri ≈ 120 Hz
}

// Motor karakteri: harmonikler (f₀ katları ve genlikleri) + gürültü/özel katmanlar
export function soundProfile(engine) {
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

// Worklet kaynak kodu: sentezleyici sınıfı + işlemci (tek dosya, Blob URL olarak yüklenir)
export function workletSource() {
  return `${EngineSynth.toString()}
class EngineSynthProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.s = new EngineSynth(sampleRate);
    this.port.onmessage = e => {
      const d = e.data;
      if (d.profile !== undefined) this.s.setProfile(d.profile);
      if (d.params) this.s.setParams(d.params);
    };
  }
  process(inputs, outputs) {
    const o = outputs[0] && outputs[0][0];
    if (o) this.s.process(o, o.length);
    return true;
  }
}
registerProcessor('engine-synth', EngineSynthProcessor);
`;
}

export class EngineSound {
  constructor({ AudioContextClass = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null, context = null } = {}) {
    this.ctx = context || (AudioContextClass ? new AudioContextClass() : null);
    if (!this.ctx) throw new Error('Web Audio desteklenmiyor');
    this.engine = null;
    this.volume = 0.6;
    this.enabled = true;
    this.mode = null;
    this.node = null;
    this.synth = null;
    this.profile = null;
    this.params = null;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.comp = this.ctx.createDynamicsCompressor ? this.ctx.createDynamicsCompressor() : null;
    if (this.comp) { this.master.connect(this.comp); this.comp.connect(this.ctx.destination); } else this.master.connect(this.ctx.destination);
    this.applyVolume();
    this.ready = this.init();
  }

  async init() {
    try {
      if (!this.ctx.audioWorklet || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL || typeof AudioWorkletNode === 'undefined') throw new Error('worklet yok');
      // Önce Blob URL; file:// altında Chrome Blob'u reddeder → data: URL ile yeniden dene
      const src = workletSource();
      const url = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
      try { await this.ctx.audioWorklet.addModule(url); } catch { await this.ctx.audioWorklet.addModule(`data:application/javascript,${encodeURIComponent(src)}`); }
      URL.revokeObjectURL(url);
      this.node = new AudioWorkletNode(this.ctx, 'engine-synth', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      this.mode = 'worklet';
    } catch (err) {
      // Yedek: ana iş parçacığında ScriptProcessor (eski ama her yerde çalışır)
      this.synth = new EngineSynth(this.ctx.sampleRate);
      const sp = this.ctx.createScriptProcessor(1024, 0, 1);
      sp.onaudioprocess = ev => this.synth.process(ev.outputBuffer.getChannelData(0));
      this.node = sp;
      this.mode = 'script';
    }
    this.node.connect(this.master);
    if (this.profile) this.post({ profile: this.profile });
    if (this.params) this.post({ params: this.params });
    return this.mode;
  }

  post(msg) {
    if (this.mode === 'worklet') this.node.port.postMessage(msg);
    else if (this.synth) {
      if (msg.profile !== undefined) this.synth.setProfile(msg.profile);
      if (msg.params) this.synth.setParams(msg.params);
    }
  }

  setEngine(engine) {
    if (engine === this.engine) return;
    this.engine = engine;
    this.profile = buildSynthProfile(engine);
    this.post({ profile: this.profile });
  }

  // { rpm, load, throttle, state: 'run'|'crank'|'off', boost: 0..1, kmh }
  update(params = {}) {
    this.params = { ...this.params, ...params };
    this.post({ params });
  }

  silence() {
    this.update({ state: 'off', throttle: 0, load: 0, kmh: 0 });
  }

  ramp(param, v, tau = 0.05) {
    const t = this.ctx.currentTime;
    if (param.setTargetAtTime) param.setTargetAtTime(v, t, tau);
    else param.value = v;
  }

  applyVolume() {
    this.ramp(this.master.gain, this.enabled ? this.volume * 0.9 : 0, 0.05);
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
    try { if (this.node) this.node.disconnect(); } catch { /* yok say */ }
    try { this.ctx.close(); } catch { /* yok say */ }
  }
}
