// Güç aktarma ve araç dinamiği testleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { MANUAL_5, EV_REDUCTION } from '../data/gearboxes.js';
import { getVehicle, tireRadius } from '../data/vehicles.js';
import { gearRatio, finalDriveRatio, totalRatio, speedFromRpm, rpmFromSpeed, gearSpeeds, syncTime } from '../src/gearbox/manual.js';
import { differentialSpeeds } from '../src/gearbox/differential.js';
import { Powertrain, clutchEngagement } from '../src/vehicle/powertrain.js';
import { tireForceFactor } from '../src/vehicle/vehicle.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} beklenen ${b}, bulunan ${a}`);

test('dişli oranları diş sayısından: 5 ileri, 1. vites 38/11, son tahrik 61/16', () => {
  assert.equal(MANUAL_5.gears.length, 5);
  near(gearRatio(MANUAL_5.gears[0]), 38 / 11, 1e-12);
  near(finalDriveRatio(MANUAL_5), 61 / 16, 1e-12);
  near(totalRatio(MANUAL_5, 'R'), -(43 / 12) * (61 / 16), 1e-12, 'geri vites negatif');
  const ratios = MANUAL_5.gears.map(gearRatio);
  for (let k = 1; k < ratios.length; k++) assert.ok(ratios[k] < ratios[k - 1], 'oranlar küçülmeli');
});

test('hız ↔ devir: 5. viteste 100 km/h ≈ 2500 d/dk, ters dönüşüm tutarlı', () => {
  const r = tireRadius(getVehicle('kompakt').tire);
  near(r, 0.3076, 0.002, 'lastik yarıçapı');
  const n = rpmFromSpeed(MANUAL_5, '5', 100, r);
  assert.ok(n > 2300 && n < 2700, `5. vites 100 km/h → ${n}`);
  near(speedFromRpm(MANUAL_5, '5', n, r), 100, 1e-9);
  // Elle hesap: v = n·2π/60 / (i_v·i_s) · r
  const v1 = ((6000 * 2 * Math.PI) / 60 / ((38 / 11) * (61 / 16))) * r * 3.6;
  near(speedFromRpm(MANUAL_5, '1', 6000, r), v1, 1e-9);
});

test('iki milli şanzımanda boştaki dişliler giriş·z1/z2 ile döner', () => {
  const sp = gearSpeeds(MANUAL_5, 3000, 0);
  near(sp[0].drivenRpm, (3000 * 11) / 38, 1e-9);
  near(sp[4].drivenRpm, (3000 * 39) / 30, 1e-9);
});

test('senkromeç süresi = J·Δω / T', () => {
  near(syncTime(MANUAL_5, 100), (0.012 * 100) / 18, 1e-12);
});

test('diferansiyel: ortalama korunur, virajda dış tekerlek hızlı', () => {
  const d = differentialSpeeds(600, 10, 1.55);
  near((d.left + d.right) / 2, 600, 1e-9);
  assert.ok(d.left > d.right, 'sağa dönüşte sol (dış) tekerlek hızlı');
  const st = differentialSpeeds(600, Infinity);
  assert.equal(st.left, 600);
  assert.equal(st.spider, 0);
});

test('lastik: kayma 0 → kuvvet 0, tepe ≈ %10–20 kaymada, patinajda düşer', () => {
  assert.equal(tireForceFactor(0), 0);
  let best = 0;
  let bestS = 0;
  for (let s = 0; s <= 1; s += 0.005) { const f = tireForceFactor(s); if (f > best) { best = f; bestS = s; } }
  near(best, 1, 1e-3);
  assert.ok(bestS > 0.1 && bestS < 0.2, `tepe kayma ${bestS}`);
  assert.ok(tireForceFactor(1) < 0.85);
});

test('debriyaj pedalı: %0 tam bağlı, %100 ayrık', () => {
  assert.equal(clutchEngagement(0), 1);
  assert.equal(clutchEngagement(1), 0);
  assert.ok(clutchEngagement(0.6) > 0 && clutchEngagement(0.6) < 1);
});

function drive(pt, seconds, fn) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) { fn?.(pt, t); pt.step(dt); }
}

// Basit sürücü: kalkış ve uygun devirde vites büyütme
function launchAndShift(pt, shiftRpm) {
  let phase = 'launch';
  let shiftT = 0;
  drive(pt, 0.3, p => { p.clutch = 1; });
  pt.requestGear('1');
  drive(pt, 0.2, p => { p.clutch = 1; });
  return (p, t) => {
    if (phase === 'launch') {
      p.throttle = 1;
      p.clutch = Math.max(0, 1 - t * 1.2);
      if (p.locked && p.clutch < 0.3) phase = 'drive';
    } else if (phase === 'drive') {
      p.throttle = 1;
      p.clutch = 0;
      if (p.rpm > shiftRpm && p.gear !== '5') { phase = 'shift'; shiftT = t; p.throttle = 0; p.clutch = 1; }
    } else if (phase === 'shift') {
      p.throttle = 0;
      p.clutch = 1;
      if (t - shiftT > 0.15 && !p.requested) { p.requested = true; p.requestGear(String(Number(p.lastGear) + 1)); }
      if (p.requested && p.gear !== 'N' && !p.shift) { phase = 'release'; shiftT = t; p.requested = false; }
    } else if (phase === 'release') {
      p.clutch = Math.max(0, 1 - (t - shiftT) * 4);
      p.throttle = 1;
      if (p.clutch === 0) phase = 'drive';
    }
    if (p.gear !== 'N') p.lastGear = p.gear;
  };
}

test('1.4 TSI kompakt araç: 0–100 km/h gerçekçi (6–11 s) ve sonuçlar kararlı', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  const ctrl = launchAndShift(pt, 5800);
  drive(pt, 20, ctrl);
  const t = pt.timer.result;
  assert.ok(t !== null, '100 km/h\'ye ulaşılmalı');
  assert.ok(t > 6 && t < 11, `0-100: ${t}`);
  assert.ok(Number.isFinite(pt.v) && Number.isFinite(pt.we));
  assert.ok(pt.running, 'motor stop etmemeli');
});

test('en yüksek hız gerçekçi (≈ 200–230 km/h) — güç = sürüş direnci', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  // 5. viteste hızlı başlat, kilitli
  pt.clutch = 1;
  pt.step(0.05);
  pt.requestGear('5');
  pt.step(0.3);
  pt.v = 50; pt.ww = 50 / pt.rw; pt.we = pt.ww * totalRatio(MANUAL_5, '5'); pt.locked = true;
  drive(pt, 120, p => { p.clutch = 0; p.throttle = 1; });
  const kmh = pt.v * 3.6;
  assert.ok(kmh > 195 && kmh < 235, `en yüksek hız ${kmh}`);
});

test('debriyaj aniden bırakılırsa gazsız kalkışta motor stop eder', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  pt.clutch = 1;
  drive(pt, 0.3);
  pt.requestGear('3');
  drive(pt, 0.3, p => { p.clutch = 1; });
  drive(pt, 2, p => { p.clutch = 0; p.throttle = 0; });
  assert.equal(pt.running, false);
  assert.ok(pt.messages.some(m => m.text.includes('stop')));
});

test('debriyaja basmadan vites değişmez', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  pt.clutch = 0;
  const r = pt.requestGear('1');
  assert.equal(r.ok, false);
  assert.equal(pt.gear, 'N');
});

test('rölantide boşta motor devri rölanti civarında kalır', () => {
  const e = getEngine('20tdi');
  const pt = new Powertrain({ engineOn: true, engine: e, gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  drive(pt, 5);
  near(pt.rpm, e.idleRpm, 120, 'rölanti');
});

test('fren: 100 km/h\'den duruş mesafesi makul (kuru, ≈35–50 m)', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  pt.v = 100 / 3.6; pt.ww = pt.v / pt.rw;
  const d0 = pt.distance;
  drive(pt, 8, p => { p.clutch = 1; p.brake = 1; });
  assert.ok(Math.abs(pt.v) < 0.01, 'durmalı');
  const d = pt.distance - d0;
  assert.ok(d > 33 && d < 52, `mesafe ${d}`);
});

test('buzda tam gaz kalkışta patinaj olur, çekiş μ·N sınırını aşmaz', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('20tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt'), mu: 0.1 });
  const ctrl = launchAndShift(pt, 6000);
  let maxSlip = 0;
  drive(pt, 3, (p, t) => { ctrl(p, t); const s = p.snapshot(); maxSlip = Math.max(maxSlip, s.slip); assert.ok(s.tractionForce <= s.tractionLimit * 1.001); });
  assert.ok(maxSlip > 0.3, `patinaj ${maxSlip}`);
});

test('elektrikli araç: tam gazda 0–100 ≈ 6–9 s, rejen bataryayı şarj eder', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('ev'), gearbox: EV_REDUCTION, vehicle: getVehicle('elektrikli') });
  drive(pt, 15, p => { p.throttle = 1; });
  const t = pt.timer.result;
  assert.ok(t > 6 && t < 9.5, `EV 0-100 ${t}`);
  const e0 = pt.energyWh;
  drive(pt, 3, p => { p.throttle = 0; p.brake = 0.3; });
  assert.ok(pt.energyWh < e0, 'rejen enerjiyi geri kazanmalı');
});

import { tractionCurves, estimatedTopSpeed, equivalentMass } from '../src/vehicle/traction.js';
import { AUTO_4 } from '../data/gearboxes.js';

test('çekiş diyagramı: düşük viteste kuvvet büyük; tahmini son hız simülasyonla uyumlu', () => {
  const e = getEngine('14tsi');
  const veh = getVehicle('kompakt');
  const r = tireRadius(veh.tire);
  const c = tractionCurves(e, MANUAL_5, veh, r);
  assert.equal(c.length, 5);
  const maxF = cc => Math.max(...cc.points.map(p => p[1]));
  for (let k = 1; k < c.length; k++) assert.ok(maxF(c[k]) < maxF(c[k - 1]));
  // 1. vites tepe kuvveti = 250·i·η/r
  near(maxF(c[0]), (250 * (38 / 11) * (61 / 16) * 0.95) / r, 1);
  const vTop = estimatedTopSpeed(c, veh);
  assert.ok(vTop > 195 && vTop < 235, `tahmini son hız ${vTop}`);
  assert.equal(tractionCurves(e, AUTO_4, veh, r).length, 4);
});

test('eşdeğer kütle düşük viteste daha büyük', () => {
  const veh = getVehicle('kompakt');
  const r = tireRadius(veh.tire);
  const m1 = equivalentMass(veh, r, 0.13, 0.012, 14.86);
  const m6 = equivalentMass(veh, r, 0.13, 0.012, 2.57);
  assert.ok(m1 > m6 && m6 > veh.mass);
  assert.ok(m1 / veh.mass > 1.15 && m1 / veh.mass < 1.4, `oran ${m1 / veh.mass}`);
});

test('geri vites: manuel ve elektrikli araç geri gider; P konumu %15 eğimde kaydırmaz', () => {
  const m = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  drive(m, 0.3, p => { p.clutch = 1; });
  m.requestGear('R');
  drive(m, 0.3, p => { p.clutch = 1; });
  drive(m, 3, (p, t) => { p.throttle = 0.3; p.clutch = Math.max(0, 1 - t * 0.6); });
  assert.ok(m.v < -1 && m.running, `manuel geri ${m.v}`);
  const ev = new Powertrain({ engineOn: true, engine: getEngine('ev'), gearbox: EV_REDUCTION, vehicle: getVehicle('elektrikli') });
  ev.requestEVSelector('R');
  drive(ev, 2, p => { p.throttle = 0.3; });
  assert.ok(ev.v < -1, `EV geri ${ev.v}`);
  const pk = new Powertrain({ engineOn: true, engine: getEngine('ev'), gearbox: EV_REDUCTION, vehicle: getVehicle('elektrikli') });
  pk.requestEVSelector('P');
  pk.grade = Math.atan(0.15);
  drive(pk, 5);
  assert.equal(pk.v, 0);
});
