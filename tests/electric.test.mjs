// Elektrik motoru testleri: sabit tork/güç bölgeleri, rejen, dönen alan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { baseSpeedRpm, motorTorqueLimit, regenTorqueLimit, motorOperatingPoint, phaseCurrents, statorFieldVector } from '../src/engine/electric.js';
import { rpmToRadS } from '../src/core/math.js';

const m = getEngine('ev');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} beklenen ${b}, bulunan ${a}`);

test('temel devir = P/T ve sınırlar sürekli', () => {
  const nb = baseSpeedRpm(m);
  near(nb, (150000 / 310) * 60 / (2 * Math.PI), 0.5);
  near(motorTorqueLimit(m, nb - 1), motorTorqueLimit(m, nb + 1), 0.5, 'süreklilik');
  assert.equal(motorTorqueLimit(m, 0), m.peakTorque);
  assert.equal(motorTorqueLimit(m, 1000), m.peakTorque);
});

test('sabit güç bölgesinde güç sabit, tork devirle ters orantılı', () => {
  for (const n of [6000, 9000, 12000, 16000]) {
    near(motorTorqueLimit(m, n) * rpmToRadS(n), m.peakPowerKw * 1000, 1, `${n}`);
  }
  near(motorTorqueLimit(m, 6000) / motorTorqueLimit(m, 12000), 2, 1e-9);
});

test('rejeneratif frende tork ve batarya gücü negatif, düşük devirde söner', () => {
  const op = motorOperatingPoint(m, 4000, -0.8);
  assert.ok(op.torque < 0 && op.pMech < 0 && op.pBattery < 0);
  assert.ok(op.regen);
  assert.ok(Math.abs(op.pBattery) < Math.abs(op.pMech), 'kayıplar nedeniyle geri kazanılan enerji daha az');
  assert.equal(regenTorqueLimit(m, 0), 0);
  assert.ok(regenTorqueLimit(m, 3000) * rpmToRadS(3000) <= m.regenPowerKw * 1000 + 1);
});

test('verim gerçekçi aralıkta ve batarya gücü = mekanik + kayıp', () => {
  const op = motorOperatingPoint(m, 6000, 0.5);
  assert.ok(op.efficiency > 0.9 && op.efficiency < 0.98, `verim ${op.efficiency}`);
  near(op.pBattery, op.pMech + op.loss.total, 1e-6);
  const low = motorOperatingPoint(m, 300, 1);
  assert.ok(low.efficiency < op.efficiency, 'düşük devir yüksek torkta bakır kayıpları baskın');
});

test('üç faz akımının toplam alanı sabit büyüklükte (1,5·I) ve θe ile döner', () => {
  for (let th = 0; th < 2 * Math.PI; th += 0.37) {
    const c = phaseCurrents(m, th, 100);
    near(c.a + c.b + c.c, 0, 1e-9, 'akımlar toplamı sıfır');
    const f = statorFieldVector(c.a, c.b, c.c);
    near(f.mag, 150, 1e-9, 'büyüklük');
    near(Math.cos(f.angle), Math.cos(c.thetaE), 1e-9, 'açı');
    near(Math.sin(f.angle), Math.sin(c.thetaE), 1e-9, 'açı');
  }
});

test('elektriksel frekans = kutup çifti × devir / 60', () => {
  near(motorOperatingPoint(m, 15000, 0.3).elecFreq, (m.polePairs * 15000) / 60, 1e-9);
});
