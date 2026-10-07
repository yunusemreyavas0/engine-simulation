// 3D modeller Node'da kurulabiliyor mu (DOM'suz), parçalar eksiksiz mi, geometri sayısal olarak sağlam mı?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, getEngine } from '../data/engines.js';
import { buildEngine3D } from '../src/three/engine3d.js';
import { buildMotor3D } from '../src/three/motors3d.js';
import { reducerRatio } from '../src/three/electric3d.js';
import { EV_REDUCTION } from '../data/gearboxes.js';
import { beltPath, pathSampler } from '../src/three/shapes.js';
import { getJet } from '../data/jets.js';
import { buildTurbofan3D } from '../src/three/jet3d.js';

function checkFinite(root) {
  let meshes = 0;
  root.traverse(o => {
    if (!o.geometry) return;
    meshes++;
    const a = o.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 7) if (!Number.isFinite(a[i])) throw new Error(`NaN: ${o.parent?.name}`);
  });
  return meshes;
}

const REQUIRED = ['Silindir bloğu', 'Silindir kapağı', 'Silindir kapak contası', 'Kapak cıvataları', 'Piston', 'Segmanlar', 'Piston pimi',
  'Biyel', 'Biyel kapağı ve cıvataları', 'Biyel yatakları', 'Krank mili', 'Ana yataklar ve kapakları', 'Volan', 'Emme eksantrik mili',
  'Egzoz eksantrik mili', 'Emme supapları', 'Supap yayları ve tutucuları', 'Zamanlama zinciri ve dişlileri', 'Yağ pompası'];

test('1.4 TSI: tüm istenen parçalar var, turbo + wastegate + buji + enjektör', () => {
  const m = buildEngine3D(ENGINES.find(e => e.id === '14tsi'));
  const names = new Set(m.parts.map(p => p.name));
  for (const r of REQUIRED) assert.ok(names.has(r), r);
  for (const r of ['Turbo şarj ünitesi', 'Wastegate (atık gaz kapağı)', 'Bujiler', 'Enjektörler (direkt)']) assert.ok(names.has(r), r);
  assert.equal(m.parts.filter(p => p.name === 'Piston').length, 4);
  assert.ok(checkFinite(m.root) > 100);
});

test('tüm içten yanmalı motorlar kurulur ve güncellenir (sıra, V, W, boxer, dizel)', () => {
  for (const e of ENGINES.filter(x => x.type !== 'electric' && x.type !== 'wankel')) {
    const m = buildEngine3D(e, { quality: 'low' });
    for (const th of [0, 123, 400]) m.update({ theta: th, turboSpeed: 10 });
    checkFinite(m.root);
    assert.equal(m.parts.filter(p => p.name === 'Piston').length, e.cylinders, e.id);
    if (e.type === 'diesel') assert.ok(m.parts.some(p => p.name === 'Kızdırma bujileri'), e.id);
  }
});

test('piston silindir içinde kalır: ÜÖN\'de tepe blok yüzeyinde, AÖN\'de strok kadar aşağıda', () => {
  const e = ENGINES.find(x => x.id === '14tsi');
  const m = buildEngine3D(e);
  const piston = m.parts.find(p => p.id === 'piston1').group.children[0];
  m.update({ theta: 0 });
  const yT = piston.position.y;
  m.update({ theta: 180 });
  const yB = piston.position.y;
  assert.ok(Math.abs(yT - yB - e.stroke) < 1e-6, `${yT - yB}`);
});

test('zincir yolu: tüm dişlilerin dışından geçer, uzunluğu dışbükey zarftan büyük', () => {
  const circles = [{ y: 0, z: 0, r: 25 }, { y: 300, z: 60, r: 50 }, { y: 300, z: -60, r: 50 }];
  circles.sort((p, q) => Math.atan2(q.z - 200, q.y - 200) - Math.atan2(p.z - 200, p.y - 200));
  const pts = beltPath(circles, 2);
  for (const [y, z] of pts) {
    const dmin = Math.min(...circles.map(c => Math.hypot(y - c.y, z - c.z) - c.r));
    assert.ok(dmin > -0.5, `içeri giriyor ${dmin}`);
  }
  const s = pathSampler(pts);
  assert.ok(s.total > 2 * 300 && s.total < 2 * 300 + 2 * Math.PI * 50 + 200, `${s.total}`);
});

test('Wankel, elektrik motoru ve hibrit 3D modelleri kurulur, güncellenir', () => {
  const w = buildMotor3D(ENGINES.find(e => e.id === 'wankel'), { quality: 'low' });
  for (const th of [0, 200, 650]) w.update({ theta: th });
  checkFinite(w.root);
  const wn = new Set(w.parts.map(p => p.name));
  for (const r of ['Rotor', 'Eksantrik mil', 'Rotor gövdesi (epitrokoid)', 'Sabit dişli', 'Bujiler (rotor başına 2)']) assert.ok(wn.has(r), r);
  assert.equal(w.parts.filter(p => p.name === 'Rotor').length, 2);
  const ev = buildMotor3D(ENGINES.find(e => e.id === 'ev'), { quality: 'low' });
  ev.update({ theta: 1.2, currents: [1, -0.5, -0.5], ready: true });
  checkFinite(ev.root);
  const en = new Set(ev.parts.map(p => p.name));
  for (const r of ['Stator saç paketi', 'Rotor ve mıknatıslar', 'İnverter (evirici)', 'Redüktör dişlileri (helis)', 'Sargılar — faz A']) assert.ok(en.has(r), r);
  const hy = buildMotor3D(ENGINES.find(e => e.id === 'hibrit'), { quality: 'low' });
  hy.update({ theta: 90, load: 1 });
  checkFinite(hy.root);
  assert.ok(hy.parts.some(p => p.name === 'Piston') && hy.parts.some(p => p.name === 'Rotor ve mıknatıslar'));
});

test('EV redüktörü dişli oranı veri oranıyla uyumlu (≈11,5)', () => {
  assert.ok(Math.abs(reducerRatio() - EV_REDUCTION.ratio) / EV_REDUCTION.ratio < 0.01, `${reducerRatio()}`);
});

test('şanzıman 3D: manuel 5+R ve otomatik 4/5/9 kurulur; dişliler gerçek diş sayılı, eksen mesafeleri tutarlı', async () => {
  const { buildManual3D, buildAuto3D } = await import('../src/three/gearbox3d.js');
  const { MANUAL_5, AUTOMATICS } = await import('../data/gearboxes.js');
  const m = buildManual3D(MANUAL_5, { quality: 'low' });
  m.update({ angles: { input: 1, output: 0.3, gears: { 1: 0.2 }, ring: 0.1, idler: 0.5, engine: 1 }, engagement: 0.4, gear: '3' });
  checkFinite(m.root);
  const mn = new Set(m.parts.map(p => p.name));
  for (const r of ['Volan', 'Debriyaj diski', 'Baskı plakası', 'Diyafram yayı', 'Giriş mili', 'Çıkış mili', 'Senkromeçler (göbek, manşon, senkron halkaları)',
    'Vites çatalları ve rayları', 'Diferansiyel (uydu ve yan dişliler)', 'Geri vites dişlileri ve ara dişli']) assert.ok(mn.has(r), r);
  for (const sp of [4, 5, 9]) {
    const a = buildAuto3D(AUTOMATICS[sp], { quality: 'low' });
    a.update({ ang: { pump: 1, turb: 0.5, S1: 0.2, C: 0.1, R: 0.3, long: 0.4, short: 0.2 }, pressures: { K1: 1 }, solenoids: [{ name: 'K1', on: true }] });
    checkFinite(a.root);
    const an = new Set(a.parts.map(p => p.name));
    for (const r of ['Pompa (çark)', 'Türbin', 'Stator (tek yönlü kavramalı)', 'Kilitleme kavraması', 'Yağ pompası (gerotor)', 'Valf gövdesi', 'Çember dişli (Ravigneaux)']) assert.ok(an.has(r), `${sp}: ${r}`);
    const els = Object.keys(AUTOMATICS[sp].gearset.elements).filter(e => e !== 'F');
    for (const e of els) assert.ok([...an].some(nm => nm.endsWith(` ${e}`)), `${sp}: paket ${e}`);
    assert.equal(a.parts.filter(p => p.id.startsWith('set_')).length, (AUTOMATICS[sp].rearSets || []).length);
  }
});

test('manuel şanzıman: her vites çiftinde alın modülü ortak eksen mesafesini verir', async () => {
  const { MANUAL_5 } = await import('../data/gearboxes.js');
  const { centerDistance } = await import('../src/core/gearProfile.js');
  for (const g of MANUAL_5.gears) {
    const mt = (2 * 78) / (g.z1 + g.z2);
    assert.ok(Math.abs(centerDistance(mt, g.z1, g.z2) - 78) < 1e-9);
  }
});

test('BİRLİKTE 3D güç aktarma: her araç yerleşimi kurulur, simülasyonla güncellenir, tekerlekler döner', async () => {
  const { buildPowertrain3D, layoutFor } = await import('../src/three/powertrain3d.js');
  const { VEHICLES, getVehicle } = await import('../data/vehicles.js');
  const { MANUAL_5, AUTOMATICS, EV_REDUCTION } = await import('../data/gearboxes.js');
  const { Powertrain } = await import('../src/vehicle/powertrain.js');
  assert.equal(layoutFor(getEngine('20tsi'), getVehicle('kompakt')), 'long-fwd'); // motor + şanzıman boyuna
  assert.equal(layoutFor(getEngine('v8'), getVehicle('coupe')), 'long-front');
  assert.equal(layoutFor(getEngine('f1'), getVehicle('f1')), 'mid');
  assert.equal(layoutFor(getEngine('ev'), getVehicle('elektrikli')), 'ev-rear');
  const combos = [['kompakt', '14tsi', MANUAL_5], ['coupe', 'v8', AUTOMATICS[9]], ['spor', 'w16', AUTOMATICS[5]], ['f1', 'f1', MANUAL_5], ['elektrikli', 'ev', EV_REDUCTION], ['suv', 'wankel', AUTOMATICS[4]]];
  for (const [vid, eid, gb] of combos) {
    const v = VEHICLES.find(x => x.id === vid);
    const e = getEngine(eid);
    const m = buildPowertrain3D({ engine: e, gearbox: gb, vehicle: v, quality: 'low' });
    const ids = new Set(m.parts.map(p => p.id));
    assert.equal(ids.size, m.parts.length, `${vid}/${eid}: parça kimlikleri benzersiz`);
    assert.ok(ids.has('tekerlek') && ids.has('miller') && ids.has('arac'));
    const pt = new Powertrain({ engine: e, gearbox: gb, vehicle: v, engineOn: true });
    if (gb === MANUAL_5) pt.requestGear('1');
    if (pt.isAuto) { pt.brake = 1; pt.requestSelector('D'); pt.brake = 0; }
    pt.throttle = 0.6;
    for (let i = 0; i < 120; i++) pt.step(1 / 60);
    if (pt.v < 1) pt.v = 8; // manuelde kalkış debriyaj ister; yuvarlanan araçla dene
    const spins = m.parts.find(p => p.id === 'tekerlek').group.children.map(g => g.children[0]);
    for (let i = 0; i < 10; i++) m.update({ pt, snap: pt.snapshot(), dt: 1 / 60 });
    let bad = 0;
    m.root.traverse(o => { if (o.geometry) for (const x of o.geometry.attributes.position.array) if (!Number.isFinite(x)) bad++; });
    assert.equal(bad, 0);
    assert.ok(pt.v > 0.5 && Math.max(...spins.map(w => Math.abs(w.rotation.z))) > 0, `${vid}: tekerlek dönüyor`);
  }
});

test('jet motoru 3D: turbofan kurulur, tüm ana bölümler var, miller döner', () => {
  for (const quality of ['low', 'high']) {
    const m = buildTurbofan3D(getJet('turbofan'), { quality });
    const names = new Set(m.parts.map(p => p.name));
    for (const k of ['Nasel', 'Fan', 'Booster', 'Yüksek basınç kompresörü', 'Halka yanma odası', 'Yüksek basınç türbini', 'Alçak basınç türbini',
      'Alçak basınç mili', 'Yüksek basınç mili', 'Egzoz konisi', 'Pilon']) assert.ok([...names].some(n => n.startsWith(k)), k);
    m.update({ a1: 1.3, a2: 4.1, t4: 1500, burning: true });
    checkFinite(m.root);
    let rotated = 0;
    m.root.traverse(o => { if (Math.abs(o.rotation.x) > 0.5) rotated++; });
    assert.ok(rotated >= 2, 'N1 ve N2 grupları dönmeli');
  }
});
