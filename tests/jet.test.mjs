// Turbofan modeli: standart atmosfer, kalkış itkisi, enerji dengesi, gaz koluyla tekdüzelik, irtifa etkisi, çalıştırma sırası.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getJet } from '../data/jets.js';
import { isa, jetCycle, steadyT4, n1Target, n2From, entropy, JetEngine, CPA, CPG } from '../src/engine/jet.js';

const J = getJet('turbofan');

test('ISA: deniz seviyesi ve 11 km', () => {
  const s = isa(0);
  assert.ok(Math.abs(s.T - 288.15) < 1e-9 && Math.abs(s.p - 101325) < 1e-6 && Math.abs(s.rho - 1.225) < 0.01);
  const t = isa(11000);
  assert.ok(Math.abs(t.T - 216.65) < 0.1 && Math.abs(t.p - 22632) < 60);
  assert.ok(isa(15000).p < isa(11000).p);
});

test('kalkış (deniz seviyesi, duran): itki, yakıt, basınç oranı ve fan payı sınıfına uygun', () => {
  const c = jetCycle(J, { n1f: 1, t4: steadyT4(J, 1) });
  assert.ok(c.thrust > 100e3 && c.thrust < 135e3, `itki ${c.thrust}`);
  assert.ok(c.pr.opr > 25 && c.pr.opr < 36, `OPR ${c.pr.opr}`);
  assert.ok(c.Fbyp / c.thrust > 0.7, 'itkinin çoğu fandan');
  assert.ok(c.tsfc * 1e6 > 8 && c.tsfc * 1e6 < 14, `TSFC ${c.tsfc * 1e6} mg/(N·s)`);
  // sıcaklık sırası: sıkıştırmada artar, yanmada en yüksek, türbinde düşer
  const s = c.st;
  assert.ok(s[2].T < s[13].T && s[13].T < s[25].T && s[25].T < s[3].T && s[3].T < s[4].T && s[4].T > s[45].T && s[45].T > s[5].T);
  assert.ok(s[3].p > s[25].p && s[4].p < s[3].p && s[5].p < s[45].p);
});

test('enerji dengesi: türbin gücü = kompresör gücü (mekanik verimle), yakıt enerjisi ≥ kinetik enerji artışı', () => {
  const c = jetCycle(J, { n1f: 0.9, t4: steadyT4(J, 0.9) });
  const s = c.st;
  const mg = c.mc * (1 + c.f);
  const wHpt = mg * CPG * (s[4].T - s[45].T) * J.etaMech;
  const wLpt = mg * CPG * (s[45].T - s[5].T) * J.etaMech;
  assert.ok(Math.abs(wHpt - c.power.hpc) / c.power.hpc < 1e-6);
  assert.ok(Math.abs(wLpt - c.power.lp) / c.power.lp < 1e-6);
  assert.ok(c.etaTh > 0.2 && c.etaTh < 0.6, `ısıl verim ${c.etaTh}`);
  // yanma: f = (cpg T4 − cpa T3) / (η LHV − cpg T4)
  const f = (CPG * s[4].T - CPA * s[3].T) / (J.etaComb * J.lhv - CPG * s[4].T);
  assert.ok(Math.abs(f - c.f) < 1e-12);
});

test('gaz koluyla itki ve yakıt tekdüze artar; irtifada itki düşer, verim artar', () => {
  let prevF = -1;
  let prevQ = -1;
  for (let t = 0; t <= 1.0001; t += 0.1) {
    const n1 = n1Target(J, t);
    const c = jetCycle(J, { n1f: n1, t4: steadyT4(J, n1) });
    assert.ok(c.thrust > prevF && c.fuel > prevQ, `gaz ${t}`);
    prevF = c.thrust; prevQ = c.fuel;
  }
  const sls = jetCycle(J, { n1f: 0.92, t4: steadyT4(J, 0.92) });
  const cruise = jetCycle(J, { n1f: 0.92, t4: steadyT4(J, 0.92), mach: 0.78, alt: 10700 });
  assert.ok(cruise.thrust < sls.thrust * 0.35 && cruise.thrust > 15e3, `seyir itkisi ${cruise.thrust}`);
  assert.ok(cruise.etaP > 0.4 && cruise.etaO > 0.2, 'seyirde itme ve toplam verim');
  assert.ok(n2From(J, J.n1Idle) === J.n2Idle && Math.abs(n2From(J, 1) - 1) < 1e-12);
  assert.ok(entropy(600, 101325) > entropy(300, 101325) && entropy(300, 2e5) < entropy(300, 1e5));
});

test('çalıştırma sırası: marş → ateşleme → rölanti; gaz verince itki artar; kapatınca durur', () => {
  const e = new JetEngine(J);
  e.start();
  const seen = new Set();
  for (let i = 0; i < 60 * 25 && e.state !== 'run'; i++) { e.step(1 / 60); seen.add(e.state); }
  assert.ok(seen.has('starter') && seen.has('lightoff'));
  assert.equal(e.state, 'run');
  assert.ok(Math.abs(e.n1 - J.n1Idle) < 0.02 && e.cyc.burning);
  const idleF = e.cyc.thrust;
  e.throttle = 1;
  for (let i = 0; i < 60 * 10; i++) e.step(1 / 60);
  assert.ok(e.n1 > 0.98 && e.cyc.thrust > idleF * 8, `kalkış ${e.cyc.thrust}`);
  e.stop();
  for (let i = 0; i < 60 * 40; i++) e.step(1 / 60);
  assert.ok(e.n1 < 0.01 && e.cyc.thrust < 200 && !e.cyc.burning);
});
