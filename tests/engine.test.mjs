// Motor fiziği testleri: kinematik, ateşleme sırası, çevrim, tork-güç.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, getEngine } from '../data/engines.js';
import { engineGeometry, pistonPosition, pistonDxDTheta, pistonD2xDTheta2, cylinderVolume, gasTorque } from '../src/engine/kinematics.js';
import { cylinderOffsets, cycleAngle, strokeIndex, firingStatus } from '../src/engine/firing.js';
import { computeCycle, pressureAt } from '../src/engine/cycle.js';
import { engineOperatingPoint, fullLoadTorque, powerKw, brakeTorque, geometryOf, torqueToMep } from '../src/engine/torqueModel.js';
import { intakeLift, exhaustLift } from '../src/engine/valves.js';
import { degToRad } from '../src/core/math.js';

const ICE = ENGINES.filter(e => e.type !== 'electric');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} beklenen ${b}, bulunan ${a}`);

test('krank-biyel: ÜÖN\'de x=0, AÖN\'de x=strok, hacim oranı = sıkıştırma oranı', () => {
  for (const e of ICE) {
    const g = engineGeometry(e);
    near(pistonPosition(g, 0), 0, 1e-12, e.id);
    near(pistonPosition(g, Math.PI), g.stroke, 1e-12, e.id);
    near(cylinderVolume(g, Math.PI) / cylinderVolume(g, 0), e.compressionRatio, 1e-9, e.id);
  }
});

test('motor hacimleri gerçek değerlere yakın (±%1)', () => {
  const expected = { '14tsi': 1395, '16tdi': 1598, '20tdi': 1968, '20tsi': 1984, v6: 2995, v8: 3993, v12: 6498, w16: 7993 };
  for (const [id, cc] of Object.entries(expected)) {
    const g = engineGeometry(getEngine(id));
    near(g.vdTotal * 1e6, cc, cc * 0.01, id);
  }
});

test('dx/dθ ve d²x/dθ² sayısal türevle uyumlu', () => {
  const g = engineGeometry(getEngine('14tsi'));
  for (let deg = 5; deg < 360; deg += 37) {
    const th = degToRad(deg);
    const h = 1e-6;
    near(pistonDxDTheta(g, th), (pistonPosition(g, th + h) - pistonPosition(g, th - h)) / (2 * h), 1e-7, `dx ${deg}`);
    near(pistonD2xDTheta2(g, th), (pistonDxDTheta(g, th + h) - pistonDxDTheta(g, th - h)) / (2 * h), 1e-6, `d2x ${deg}`);
  }
});

test('piston 90°de yolun yarısından fazlasını almış olur (biyel etkisi)', () => {
  const g = engineGeometry(getEngine('14tsi'));
  assert.ok(pistonPosition(g, Math.PI / 2) > g.stroke / 2);
});

test('ateşleme sırası: her silindir tam bir kez, eşit aralık, 4 silindirde 1-4 ve 2-3 birlikte hareket eder', () => {
  for (const e of ICE) {
    const offs = cylinderOffsets(e);
    const values = Object.values(offs).sort((a, b) => a - b);
    assert.equal(values.length, e.cylinders, e.id);
    values.forEach((v, i) => near(v, (i * 720) / e.cylinders, 1e-9, e.id));
    assert.deepEqual([...e.firingOrder].sort((a, b) => a - b), Array.from({ length: e.cylinders }, (_, i) => i + 1), e.id);
    const rowCyl = e.rows.flatMap(r => r.cyl).sort((a, b) => a - b);
    assert.deepEqual(rowCyl, Array.from({ length: e.cylinders }, (_, i) => i + 1), `${e.id} sıra dizilimi`);
  }
  const e = getEngine('14tsi');
  const g = engineGeometry(e);
  const offs = cylinderOffsets(e);
  for (let th = 0; th < 720; th += 13) {
    const x = c => pistonPosition(g, degToRad(cycleAngle(th, offs[c])));
    near(x(1), x(4), 1e-12, '1 ve 4');
    near(x(2), x(3), 1e-12, '2 ve 3');
  }
});

test('ateşleme durumu sırayı takip eder', () => {
  const e = getEngine('14tsi');
  assert.equal(firingStatus(e, 365).firing, 1);
  assert.equal(firingStatus(e, 365).next, 3);
  assert.equal(firingStatus(e, 545).firing, 3);
  assert.equal(firingStatus(e, 5).firing, 4);
  assert.equal(strokeIndex(100), 0);
  assert.equal(strokeIndex(400), 2);
});

test('supaplar: emme zamanında emme, egzoz zamanında egzoz supabı açık; sıkıştırma/yanmada kapalı', () => {
  for (const e of ICE) {
    // Atkinson (geç emme kapanışı) motorda tepe kalkış sağa kayar → eşik 0,7
    assert.ok(intakeLift(e.valves, 90) > 0.7 * e.valves.intakeLift, e.id);
    assert.ok(exhaustLift(e.valves, 630) > 0.9 * e.valves.exhaustLift, e.id);
    assert.equal(intakeLift(e.valves, 300), 0);
    assert.equal(exhaustLift(e.valves, 300), 0);
    assert.equal(intakeLift(e.valves, 400), 0);
    assert.equal(exhaustLift(e.valves, 400), 0);
  }
});

test('güç = tork × açısal hız (P[kW] = T·n/9549)', () => {
  near(powerKw(250, 3000), (250 * 3000) / 9549.3, 0.01);
  for (const e of ICE) {
    const [kwRated, rpm] = [e.ratedPower.kw, Number(String(e.ratedPower.rpm).split('–').pop())];
    near(powerKw(fullLoadTorque(e, rpm), rpm), kwRated, kwRated * 0.06, `${e.id} anma gücü`);
  }
});

test('kısmi yük torku tam yük ile motor freni arasında ve gazla artar', () => {
  for (const e of ICE) {
    let prev = -Infinity;
    for (let a = 0; a <= 1.0001; a += 0.1) {
      const t = brakeTorque(e, 3000, a);
      assert.ok(t > prev, e.id);
      prev = t;
    }
    assert.ok(brakeTorque(e, 3000, 0) < 0, `${e.id} kapalı gazda motor freni negatif`);
  }
});

test('çevrim: net IMEP hedefe eşit, sıkıştırma politropik, tepe basınç ve verim makul', () => {
  for (const e of ICE) {
    const g = geometryOf(e);
    const op = engineOperatingPoint(e, 2500, 1);
    const c = computeCycle(g, e, { mapPa: op.map, exhPa: op.exh, targetImep: op.imep });
    near(c.imep, op.imep, 0.005e5, `${e.id} IMEP`);
    const peakBar = c.pMax / 1e5;
    if (e.type === 'diesel') assert.ok(peakBar > 110 && peakBar < 200, `${e.id} tepe basınç ${peakBar}`);
    else assert.ok(peakBar > 40 && peakBar < 130, `${e.id} tepe basınç ${peakBar}`);
    assert.ok(c.alphaPMax > 360 && c.alphaPMax < 385, `${e.id} tepe basınç konumu ÜÖN sonrası`);
    assert.ok(c.efficiency > 0.3 && c.efficiency < 0.48, `${e.id} verim ${c.efficiency}`);
    // Yanma başlamadan önce P·V^1,33 sabit (politropik sıkıştırma)
    const pv = a => pressureAt(c, a) * cylinderVolume(g, degToRad(a)) ** 1.33;
    near(pv(300) / pv(e.valves.ivc + 10), 1, 0.01, `${e.id} politropik`);
    // λ: benzinli ~1, dizel fakir (>1,2)
    if (e.type === 'diesel') assert.ok(c.lambda > 1.2, `${e.id} λ ${c.lambda}`);
    else assert.ok(c.lambda > 0.8 && c.lambda < 1.1, `${e.id} λ ${c.lambda}`);
  }
});

test('ortalama gaz torku = indike tork (IMEP·Vd/4π)', () => {
  const e = getEngine('14tsi');
  const g = geometryOf(e);
  const op = engineOperatingPoint(e, 3000, 0.7);
  const c = computeCycle(g, e, { mapPa: op.map, exhPa: op.exh, targetImep: op.imep, step: 0.5 });
  let sum = 0;
  const n = 1440;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * 0.5;
    sum += gasTorque(g, degToRad(a), pressureAt(c, a), 0);
  }
  const meanSingle = sum / n;
  near(meanSingle * e.cylinders, (op.imep * g.vdTotal) / (4 * Math.PI), 1.0, 'ortalama tork');
});

test('kısmi yükte benzinli motorda pompalama kaybı oluşur, dizelde yok denecek kadar azdır', () => {
  const si = getEngine('14tsi');
  const d = getEngine('20tdi');
  const opS = engineOperatingPoint(si, 2000, 0.25);
  const cS = computeCycle(geometryOf(si), si, { mapPa: opS.map, exhPa: opS.exh, targetImep: opS.imep });
  const opD = engineOperatingPoint(d, 2000, 0.25);
  const cD = computeCycle(geometryOf(d), d, { mapPa: opD.map, exhPa: opD.exh, targetImep: opD.imep });
  assert.ok(opS.map < 0.8e5, 'benzinli kısmi yükte vakum');
  assert.ok(cS.pmep > 0.3e5, 'benzinli pompalama');
  assert.ok(Math.abs(cD.pmep) < 0.1e5, 'dizel pompalama küçük');
});

test('BMEP tam yükte gerçekçi aralıkta (turbo ~15–26 bar, atmosferik/Wankel/Atkinson ~9,5–15 bar)', () => {
  for (const e of ICE) {
    const peak = Math.max(...e.torqueCurve.map(p => p[1]));
    const bmep = torqueToMep(e, peak) / 1e5;
    if (e.id === 'f1') assert.ok(bmep > 30 && bmep < 40, `${e.id} ${bmep}`); // F1 güç üniteleri ≈ 35–38 bar (yarış)
    else if (e.aspiration === 'na') assert.ok(bmep > 9.5 && bmep < 15, `${e.id} ${bmep}`);
    else assert.ok(bmep > 15 && bmep < 26, `${e.id} ${bmep}`);
  }
});
