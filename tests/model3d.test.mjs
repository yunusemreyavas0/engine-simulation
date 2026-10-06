// 3D modeller Node'da kurulabiliyor mu (DOM'suz), parçalar eksiksiz mi, geometri sayısal olarak sağlam mı?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES } from '../data/engines.js';
import { buildEngine3D } from '../src/three/engine3d.js';
import { buildMotor3D } from '../src/three/motors3d.js';
import { reducerRatio } from '../src/three/electric3d.js';
import { EV_REDUCTION } from '../data/gearboxes.js';
import { beltPath, pathSampler } from '../src/three/shapes.js';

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
