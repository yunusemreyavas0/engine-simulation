// Motor sesi: frekans formülleri ve ses grafiği (sahte AudioContext ile, Node'da).
import { test } from 'node:test';
import { crashSamples } from '../src/audio/crashSound.js';
import assert from 'node:assert/strict';
import { getEngine, ENGINES } from '../data/engines.js';
import {
  firingFrequency, evWhineFrequencies, turboWhistleFrequency, soundProfile, EngineSound, superchargerWhineFrequency, workletSource,
} from '../src/audio/engineSound.js';
import { EngineSynth, buildSynthProfile } from '../src/audio/engineSynth.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} ≠ ${b}`);

test('ateşleme frekansı = devir/60 × silindir/2', () => {
  near(firingFrequency(getEngine('14tsi'), 3000), 100, 1e-9, '4 silindir 3000 d/dk');
  near(firingFrequency(getEngine('v8'), 6000), 400, 1e-9, 'V8 6000');
  near(firingFrequency(getEngine('v12'), 1000), 100, 1e-9, 'V12 1000');
  near(firingFrequency(getEngine('10tsi'), 1200), 30, 1e-9, '3 silindir rölanti');
  near(firingFrequency(getEngine('v10'), 9000), 750, 1e-9, 'V10 9000');
  // Wankel: 2 rotor, rotor başına milin her turunda bir ateşleme
  near(firingFrequency(getEngine('wankel'), 6000), 200, 1e-9, 'Wankel');
  assert.equal(firingFrequency(getEngine('ev'), 5000), 0);
});

test('EV vınlaması, turbo ıslığı ve kompresör frekansları', () => {
  const ev = getEngine('ev');
  const [fs, fe] = evWhineFrequencies(ev, 6000);
  near(fs, 100 * ev.statorSlots, 1e-9);
  near(fe, 100 * ev.polePairs, 1e-9);
  assert.ok(turboWhistleFrequency(1) > turboWhistleFrequency(0));
  assert.ok(turboWhistleFrequency(0.5) > 2000 && turboWhistleFrequency(1) < 12000);
  near(superchargerWhineFrequency(6000), 2000, 1e-9);
});

test('her motorun ses karakteri var; türler doğru', () => {
  for (const e of ENGINES) assert.ok(soundProfile(e), e.id);
  assert.equal(soundProfile(getEngine('v8')).kind, 'v8');
  assert.ok(soundProfile(getEngine('v8')).sub > 0, 'V8 gurultusu (f₀/2)');
  assert.equal(soundProfile(getEngine('v12')).kind, 'smooth');
  assert.equal(soundProfile(getEngine('w16')).kind, 'smooth');
  assert.equal(soundProfile(getEngine('20tdi')).kind, 'diesel');
  assert.ok(soundProfile(getEngine('20tdi')).clatter > 0);
  assert.equal(soundProfile(getEngine('b4')).kind, 'boxer');
  assert.equal(soundProfile(getEngine('wankel')).kind, 'wankel');
  assert.equal(soundProfile(getEngine('ev')).kind, 'ev');
  assert.ok(soundProfile(getEngine('14tsi')).turbo);
});

// ---- Sentezleyici (gerçek ses örnekleri üretilir ve frekans analizi yapılır) ----
const FS = 24000;
function render(id, params, sec = 1.2) {
  const s = new EngineSynth(FS);
  s.setProfile(buildSynthProfile(getEngine(id)));
  s.setParams({ state: 'run', throttle: params.load ?? 0, ...params });
  const out = new Float32Array(Math.round(FS * sec));
  for (let i = 0; i < out.length; i += 128) s.process(out.subarray(i, i + 128), Math.min(128, out.length - i));
  return out.subarray(Math.round(FS * 0.4)); // geçiş bölgesini at
}
function mag(x, f) {
  const w = (2 * Math.PI * f) / FS;
  const c = 2 * Math.cos(w);
  let s1 = 0; let s2 = 0;
  for (const v of x) { const s0 = v + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / x.length;
}
const rms = x => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
// f çevresinde (±%30) en güçlü tepe f'ye ne kadar yakın?
function strongestNear(x, f, span = 0.3) {
  let best = 0; let bf = 0;
  for (let k = f * (1 - span); k <= f * (1 + span); k += 1) { const m = mag(x, k); if (m > best) { best = m; bf = k; } }
  return bf;
}

test('sentez: 4 silindir 3000 d/dk → 100 Hz ateşleme bileşeni (ve harmonikleri) belirgin', () => {
  const x = render('14tsi', { rpm: 3000, load: 0.5 });
  assert.ok(Math.abs(strongestNear(x, 100) - 100) <= 2, 'temel ateşleme frekansı');
  assert.ok(mag(x, 100) > 3 * mag(x, 77), 'ateşleme frekansı aradaki frekanslardan güçlü');
  assert.ok(mag(x, 200) > 3 * mag(x, 177), '2. harmonik');
  for (const v of x) assert.ok(Math.abs(v) <= 1);
});

test('sentez: frekans devirle ölçeklenir; diesel, V8, V12, Wankel ateşleme frekansları', () => {
  for (const [id, rpm] of [['20tdi', 2000], ['v8', 3000], ['v12', 6000], ['wankel', 6000], ['10tsi', 4000]]) {
    const e = getEngine(id);
    const f0 = firingFrequency(e, rpm);
    const x = render(id, { rpm, load: 0.6 });
    const near = strongestNear(x, f0, 0.15);
    assert.ok(Math.abs(near - f0) <= Math.max(2, f0 * 0.02), `${id}: ${near} ≠ ${f0}`);
  }
});

test('sentez: yükle ses artar, kapalı motor sessiz, marşta yavaş darbeler', () => {
  const low = rms(render('20tsi', { rpm: 2500, load: 0.05 }));
  const high = rms(render('20tsi', { rpm: 2500, load: 1 }));
  assert.ok(high > low * 1.5, `${high} > ${low}`);
  assert.ok(rms(render('20tsi', { rpm: 2500, load: 1, state: 'off' }, 1.6)) < 0.01, 'kapalı');
  const cr = render('14tsi', { rpm: 0, load: 0, state: 'crank' });
  assert.ok(rms(cr) > 0.005, 'marş sesi duyulur');
  // marşta krank ~200 d/dk → 4 silindirde ≈ 6,7 Hz darbeler; ses enerjisi var ama yüksek frekans tonu yok
});

test('sentez: elektrikli araç — redüktör dişli kavrama ve elektromanyetik vınlama frekansları', () => {
  const e = getEngine('ev');
  const rpm = 3000;
  const x = render('ev', { rpm, load: 0.8 });
  const fm = rpm / 60;
  const mesh2 = fm * (17 / 61) * 20; // ikinci kademe kavrama ≈ 278,7 Hz
  const em6 = 6 * fm * e.polePairs; // 6. elektriksel harmonik = 1200 Hz
  assert.ok(mag(x, mesh2) > 5 * mag(x, mesh2 * 1.2), 'dişli vınlaması');
  assert.ok(mag(x, em6) > 5 * mag(x, em6 * 1.13), 'elektromanyetik vınlama');
  assert.ok(rms(render('ev', { rpm: 0, load: 0, state: 'off' }, 1.6)) < 0.01);
});

test('sentez: dizelde yanma tıkırtısı yüksek frekans enerjisi ekler; araç hızıyla yol/rüzgâr gürültüsü', () => {
  const d = render('20tdi', { rpm: 1500, load: 0.4 });
  const s = render('20tsi', { rpm: 1500, load: 0.4 });
  assert.ok(mag(d, 2600) > mag(s, 2600) * 1.5, 'dizel tıkırtısı');
  const still = rms(render('ev', { rpm: 0, load: 0, kmh: 0 }));
  const fast = rms(render('ev', { rpm: 9000, load: 0.1, kmh: 130 }));
  assert.ok(fast > still * 3);
});

// ---- EngineSound (sahte Web Audio, ScriptProcessor yedeği) ----
class FakeParam { constructor(v = 0) { this.value = v; } setTargetAtTime(v) { this.value = v; } }
class FakeNode { connect(n) { return n; } disconnect() {} }
class FakeCtx {
  constructor() { this.sampleRate = 24000; this.currentTime = 0; this.state = 'running'; this.destination = new FakeNode(); }
  createGain() { const n = new FakeNode(); n.gain = new FakeParam(1); return n; }
  createDynamicsCompressor() { return new FakeNode(); }
  createScriptProcessor() { const n = new FakeNode(); this.sp = n; return n; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() {}
}

test('EngineSound: worklet yoksa ScriptProcessor yedeğiyle ses üretir; motor değiştirilebilir', async () => {
  const ctx = new FakeCtx();
  const s = new EngineSound({ context: ctx });
  assert.equal(await s.ready, 'script');
  s.setEngine(getEngine('v8'));
  s.update({ rpm: 3000, load: 0.8, throttle: 0.8, state: 'run', kmh: 60 });
  const buf = new Float32Array(4096);
  for (let k = 0; k < 6; k++) ctx.sp.onaudioprocess({ outputBuffer: { getChannelData: () => buf } });
  assert.ok(rms(buf) > 0.02, 'ses var');
  s.setEngine(getEngine('ev'));
  s.update({ rpm: 5000, load: 0.5, state: 'run' });
  for (let k = 0; k < 6; k++) ctx.sp.onaudioprocess({ outputBuffer: { getChannelData: () => buf } });
  assert.ok(rms(buf) > 0.005);
  s.setVolume(0.5);
  assert.ok(s.master.gain.value > 0);
  s.setEnabled(false);
  assert.equal(s.master.gain.value, 0);
  assert.match(workletSource(), /registerProcessor\('engine-synth'/);
  assert.match(workletSource(), /class EngineSynth/);
  s.dispose();
});

test('worklet kaynak kodu kendi başına çalışır (dış bağımlılık yok)', () => {
  let registered = null;
  const fn = new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', workletSource());
  class AWP { constructor() { this.port = {}; } }
  fn(AWP, (name, cls) => { registered = cls; }, 24000);
  const proc = new registered();
  proc.port.onmessage({ data: { profile: buildSynthProfile(getEngine('14tsi')) } });
  proc.port.onmessage({ data: { params: { rpm: 3000, load: 0.5, state: 'run' } } });
  const out = [[new Float32Array(128)]];
  for (let k = 0; k < 200; k++) proc.process([], out);
  assert.ok(out[0][0].some(v => v !== 0));
});

test('çarpışma sesi: sınırlı genlik, güçlü darbe başlangıcı, sönen kuyruk, şiddetle uzar', () => {
  const fs = 48000;
  const a = crashSamples(fs, 1, 5);
  const b = crashSamples(fs, 0.2, 5);
  assert.ok(a.length > b.length, 'şiddetli çarpışma daha uzun');
  let peak = 0;
  for (const x of a) { assert.ok(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); }
  assert.ok(peak <= 0.9 + 1e-9 && peak > 0.3, `tepe ${peak}`);
  const rms = (arr, i0, i1) => { let s2 = 0; for (let i = i0; i < i1; i++) s2 += arr[i] * arr[i]; return Math.sqrt(s2 / (i1 - i0)); };
  const head = rms(a, 0, fs * 0.1);
  const tail = rms(a, a.length - fs * 0.15, a.length);
  assert.ok(head > tail * 4, `başlangıç ${head} > kuyruk ${tail}`);
  assert.ok(Math.abs(a[a.length - 1]) < 1e-3, 'sonda tık olmaz');
});

test('yüksek devirde tizlik sınırlı: A-ağırlıklı enerjinin 6 kHz üstü payı küçük (turbo + elektrikli)', () => {
  const fs = 48000;
  const render = (id, rpm) => {
    const s = new EngineSynth(fs);
    s.setProfile(buildSynthProfile(getEngine(id)));
    s.setParams({ rpm, load: 1, throttle: 1, state: 'run', boost: 1, kmh: 60 });
    const out = new Float32Array(fs);
    for (let i = 0; i < out.length; i += 128) s.process(out.subarray(i, i + 128), 128);
    return out.subarray(fs / 2, fs / 2 + 8192);
  };
  const aw = f => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); };
  const highShare = x => {
    let hi = 0; let tot = 0;
    for (let f = 40; f < 14000; f += 40) {
      const w = (2 * Math.PI * f) / fs; const c = 2 * Math.cos(w); let s1 = 0; let s2 = 0;
      for (let i = 0; i < x.length; i++) { const s0 = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length)) + c * s1 - s2; s2 = s1; s1 = s0; }
      const p = (s1 * s1 + s2 * s2 - c * s1 * s2) * aw(f) ** 2;
      tot += p; if (f > 6000) hi += p;
    }
    return hi / tot;
  };
  for (const [id, rpm, lim] of [['20tsi', 4500, 0.03], ['v8', 6500, 0.03], ['ev', 15000, 0.06]]) {
    const r = highShare(render(id, rpm));
    assert.ok(r < lim, `${id} ${rpm} d/dk: 6 kHz üstü pay ${(r * 100).toFixed(1)}%`);
  }
});
