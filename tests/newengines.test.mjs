// 2. tur yeni motorlar: hacimler, ateşleme sırası, Wankel geometrisi ve hibrit destek.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINES, getEngine } from '../data/engines.js';
import { getVehicle } from '../data/vehicles.js';
import { MANUAL_5, AUTO_4 } from '../data/gearboxes.js';
import { GLOSSARY } from '../data/glossary.js';
import { geometryOf, engineOperatingPoint } from '../src/engine/torqueModel.js';
import { computeCycle } from '../src/engine/cycle.js';
import { gasTorque } from '../src/engine/kinematics.js';
import { cylinderOffsets, firingInterval } from '../src/engine/firing.js';
import { degToRad, wrap } from '../src/core/math.js';
import {
  housingPoint, rotorState, shaftAngleFromAlpha, faceAlpha, chamberPolygon, polygonArea, WANKEL_K,
} from '../src/engine/wankel.js';
import { assistTorque, regenTorque, updateSoc } from '../src/engine/hybrid.js';
import { Powertrain } from '../src/vehicle/powertrain.js';
import { tractionCurves } from '../src/vehicle/traction.js';

const NEW = { '10tsi': 999, '25tfsi': 2480, '30i6': 2998, b4: 1995, b6: 3800, v10: 5204, v6tdi: 2967, hibrit: 1987 };

test('yeni motorlar: hacim (çap × strok × silindir) nominal değere yakın', () => {
  for (const [id, cc] of Object.entries(NEW)) {
    const e = getEngine(id);
    assert.ok(e, id);
    const vd = geometryOf(e).vdTotal * 1e6;
    assert.ok(Math.abs(vd - cc) / cc < 0.02, `${id}: ${vd.toFixed(0)} cm³`);
  }
  const w = getEngine('wankel');
  assert.equal(w.rotors * w.chamberCc, 1308);
  // Sanal piston odacık hacmini verir
  assert.ok(Math.abs(geometryOf(w).vd * 1e6 - w.chamberCc) < 10);
});

test('ateşleme sırası her silindiri bir kez içerir, sıralar (bank) ile tutarlı; aralık 720°/N', () => {
  for (const e of ENGINES.filter(x => x.type !== 'electric')) {
    const all = [...e.firingOrder].sort((a, b) => a - b);
    assert.deepEqual(all, Array.from({ length: e.cylinders }, (_, i) => i + 1), e.id);
    const rows = e.rows.flatMap(r => r.cyl).sort((a, b) => a - b);
    assert.deepEqual(rows, all, `${e.id} sıralar`);
    assert.equal(firingInterval(e), 720 / e.cylinders);
  }
  assert.equal(firingInterval(getEngine('v10')), 72);
  assert.equal(firingInterval(getEngine('10tsi')), 240);
  assert.equal(getEngine('b4').layout, 'boxer');
  assert.equal(getEngine('b6').bankAngle, 180);
});

test('Wankel: apeksler her zaman gövde (epitrokoid) üzerinde', () => {
  const e = 1 / WANKEL_K;
  for (let phi = 0; phi < 1080; phi += 7) {
    const { apexes } = rotorState(phi);
    apexes.forEach((a, j) => {
      const t = degToRad(phi) / 3 + (2 * Math.PI * j) / 3;
      const hp = housingPoint(t, 1, e);
      assert.ok(Math.hypot(a[0] - hp[0], a[1] - hp[1]) < 1e-9);
    });
  }
});

test('Wankel: odacık hacmi α = 0 ve 360°de en küçük, 180 ve 540°de en büyük; faz dönüşümü tutarlı', () => {
  const area = a => polygonArea(chamberPolygon(shaftAngleFromAlpha(a), 0));
  for (const a of [0, 100, 250, 400, 650]) assert.ok(Math.abs(faceAlpha(shaftAngleFromAlpha(a), 0) - a) < 1e-6);
  assert.ok(area(0) < area(90) && area(90) < area(180));
  assert.ok(area(360) < area(270) && area(540) > area(450));
  assert.ok(Math.abs(area(0) - area(360)) < 1e-3);
  // Rotorun diğer yüzleri 240° çevrim açısı ileride
  const phi = shaftAngleFromAlpha(30);
  assert.ok(Math.abs(wrap(faceAlpha(phi, 1) - faceAlpha(phi, 0), 720) - 240) < 1e-6);
  // Görsel sıkıştırma oranı makul (gerçek ≈ 9–10)
  const cr = area(180) / area(0);
  assert.ok(cr > 7 && cr < 12, `CR ${cr}`);
});

test('Wankel: anlık mil torkunun ortalaması (× 2/3) indike torka eşit', () => {
  const e = getEngine('wankel');
  const geo = geometryOf(e);
  const op = engineOperatingPoint(e, 6000, 1);
  const cyc = computeCycle(geo, e, { mapPa: op.map, exhPa: op.exh, targetImep: op.imep, step: 1 });
  const offs = cylinderOffsets(e);
  let mean = 0;
  for (let g = 0; g < 720; g++) {
    for (const c of e.firingOrder) {
      const a = Math.round(wrap(g - offs[c], 720)) % 720;
      mean += gasTorque(geo, degToRad(a), cyc.P[a]) / e.cycleShaftRatio;
    }
  }
  mean /= 720;
  const indicated = (cyc.imep * geo.vdTotal) / (4 * Math.PI);
  assert.ok(Math.abs(mean - indicated) / indicated < 0.03, `${mean} vs ${indicated}`);
});

test('hibrit: elektrik motoru sabit tork / sabit güç, rejen negatif, batarya dolup boşalır', () => {
  const h = getEngine('hibrit').hybrid;
  assert.equal(assistTorque(h, 1000, 1), h.peakTorque);
  const n = 6000;
  const P = (assistTorque(h, n, 1) * n * Math.PI) / 30 / 1000;
  assert.ok(Math.abs(P - h.peakPowerKw) < 0.5);
  assert.ok(regenTorque(h, 3000, 1) < 0);
  assert.equal(assistTorque(h, 2000, 1, 0.05), 0, 'boş bataryada destek yok');
  const s1 = updateSoc(h, 0.6, 150, 3000, 10);
  const s2 = updateSoc(h, 0.6, -100, 3000, 10);
  assert.ok(s1 < 0.6 && s2 > 0.6);
});

test('hibrit: elektrik desteği hızlandırır, yavaşlarken batarya şarj olur', () => {
  const eng = getEngine('hibrit');
  const noHy = { ...eng, hybrid: undefined };
  const t100 = e => {
    const pt = new Powertrain({ engineOn: true, engine: e, gearbox: AUTO_4, vehicle: getVehicle('sedan') });
    const dt = 1 / 60;
    pt.brake = 1;
    for (let t = 0; t < 0.5; t += dt) pt.step(dt);
    pt.requestSelector('D');
    for (let t = 0; t < 0.5; t += dt) pt.step(dt);
    pt.brake = 0;
    for (let t = 0; t < 30 && !pt.timer.result; t += dt) { pt.throttle = 1; pt.step(dt); }
    return pt;
  };
  const a = t100(eng);
  const b = t100(noHy);
  assert.ok(a.timer.result && b.timer.result);
  assert.ok(a.timer.result < b.timer.result - 0.5, `${a.timer.result} vs ${b.timer.result}`);
  // Gazı bırak: rejeneratif şarj
  const soc0 = a.soc;
  for (let t = 0; t < 3; t += 1 / 60) { a.throttle = 0; a.step(1 / 60); }
  assert.ok(a.soc > soc0, `${a.soc} > ${soc0}`);
  // Çekiş eğrisi elektrik torkunu içerir
  const c1 = tractionCurves(eng, MANUAL_5, getVehicle('sedan'), 0.33)[0].points[0][1];
  const c0 = tractionCurves(noHy, MANUAL_5, getVehicle('sedan'), 0.33)[0].points[0][1];
  assert.ok(c1 > c0 * 1.5);
});

test('arayüzde kullanılan tüm [[sözlük]] anahtarları tanımlı', () => {
  const files = [];
  const walk = d => readdirSync(d).forEach(f => {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (!p.includes('vendor')) walk(p); } else if (p.endsWith('.js')) files.push(p);
  });
  walk('src');
  walk('data');
  const missing = [];
  for (const f of files.filter(x => !x.endsWith('glossary.js'))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\[\[([a-z0-9]+)(\||\]\])/g)) if (!GLOSSARY[m[1]]) missing.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});
