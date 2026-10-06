// Motor sesi: frekans formülleri ve ses grafiği (sahte AudioContext ile, Node'da).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine, ENGINES } from '../data/engines.js';
import {
  firingFrequency, evWhineFrequencies, turboWhistleFrequency, soundProfile, EngineSound, STARTER_RPM, superchargerWhineFrequency,
} from '../src/audio/engineSound.js';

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

// ---- Sahte Web Audio ----
class Param {
  constructor(v = 0) { this.value = v; this.events = []; }
  setTargetAtTime(v) { this.value = v; }
  setValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
  cancelScheduledValues() {}
}
class Node { constructor() { this.out = []; } connect(n) { this.out.push(n); return n; } disconnect() { this.out = []; } }
class FakeCtx {
  constructor() { this.sampleRate = 8000; this.currentTime = 0; this.state = 'running'; this.destination = new Node(); this.oscs = []; }
  createGain() { const n = new Node(); n.gain = new Param(1); return n; }
  createOscillator() { const n = new Node(); n.frequency = new Param(440); n.type = 'sine'; n.start = () => { n.started = true; }; n.stop = () => { n.stopped = true; }; this.oscs.push(n); return n; }
  createBiquadFilter() { const n = new Node(); n.frequency = new Param(350); n.Q = new Param(1); return n; }
  createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
  createBufferSource() { const n = new Node(); n.start = () => {}; n.stop = () => {}; return n; }
  createDynamicsCompressor() { return new Node(); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() {}
}

test('ses grafiği: harmonik osilatörleri f₀ katlarına, V8 alt harmoniği f₀/2\'ye ayarlanır', () => {
  const ctx = new FakeCtx();
  const s = new EngineSound({ context: ctx });
  const v8 = getEngine('v8');
  s.setEngine(v8);
  s.update({ rpm: 3000, load: 0.5, state: 'run' });
  const f0 = 200;
  const N = s.nodes;
  N.harm.forEach(({ o, k }) => near(o.frequency.value, f0 * k, 1e-9, `harmonik ${k}`));
  near(N.sub.frequency.value, f0 / 2, 1e-9, 'gurultu');
  near(N.exLfo.frequency.value, f0, 1e-9, 'egzoz ritmi');
  assert.ok(N.out.gain.value > 0);
  // Marş: ~200 d/dk ateşleme ritmi + marş vınlaması
  s.update({ rpm: 0, state: 'crank' });
  near(N.harm[0].o.frequency.value, firingFrequency(v8, STARTER_RPM), 1e-9);
  assert.ok(N.stG.gain.value > 0);
  // Kapalı: sessiz
  s.update({ rpm: 0, state: 'off' });
  assert.equal(N.out.gain.value, 0);
  // Motor değişince eski osilatörler durur
  s.setEngine(getEngine('ev'));
  assert.ok(ctx.oscs.filter(o => o.started && !o.stopped).length <= 3);
  s.update({ rpm: 6000, load: 1, state: 'run' });
  near(s.nodes.whine.frequency.value, 6000 / 60 * 12, 1e-9);
  // Ses düzeyi ve kapatma
  s.setVolume(0.5);
  assert.ok(s.master.gain.value > 0);
  s.setEnabled(false);
  assert.equal(s.master.gain.value, 0);
  s.dispose();
});

test('turbo: gaz kesilince "psşt" (blow-off) tetiklenir', () => {
  const s = new EngineSound({ context: new FakeCtx() });
  s.setEngine(getEngine('14tsi'));
  s.update({ rpm: 4000, load: 1, throttle: 1, state: 'run', boost: 0.9 });
  assert.ok(s.nodes.tuG.gain.value > 0, 'turbo ıslığı');
  let fired = 0;
  const orig = s.blowOff.bind(s);
  s.blowOff = b => { fired++; orig(b); };
  s.update({ rpm: 4000, load: 0, throttle: 0, state: 'run', boost: 0.9 });
  assert.equal(fired, 1);
  s.update({ rpm: 4000, load: 0, throttle: 0, state: 'run', boost: 0.9 });
  assert.equal(fired, 1, 'yalnızca gaz kesildiği anda');
});
