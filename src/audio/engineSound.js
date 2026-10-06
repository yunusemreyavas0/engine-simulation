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

export class EngineSound {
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
