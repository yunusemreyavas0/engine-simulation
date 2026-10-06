// Devir sınırlayıcı testleri: aç-kapa salınımı yok, devir ve hız sınırda sabit kalır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { MANUAL_5 } from '../data/gearboxes.js';
import { getVehicle } from '../data/vehicles.js';
import { Powertrain, revLimitFactor } from '../src/vehicle/powertrain.js';

const make = id => new Powertrain({ engine: getEngine(id), gearbox: MANUAL_5, vehicle: getVehicle('kompakt'), engineOn: true });
function run(pt, sec, fn, sample) {
  for (let t = 0; t < sec; t += 1 / 60) { fn?.(pt, t); pt.step(1 / 60); sample?.(pt, t); }
}

test('sınırlayıcı katsayısı sürekli ve monoton', () => {
  let prev = 1;
  for (let n = 5000; n <= 6200; n += 5) {
    const f = revLimitFactor(n, 6000);
    assert.ok(f <= prev + 1e-12 && f >= 0 && f <= 1);
    assert.ok(Math.abs(f - prev) < 0.06, 'sıçrama yok');
    prev = f;
  }
  assert.equal(revLimitFactor(5800, 6000), 1);
  assert.equal(revLimitFactor(6100, 6000), 0);
});

test('boşta tam gaz: devir kırmızı çizgi civarında sabit kalır, salınmaz, uyarı yanıp sönmez', () => {
  for (const id of ['14tsi', '20tdi', 'v12']) {
    const pt = make(id);
    const e = pt.engine;
    const rpms = [];
    let toggles = 0;
    let last = null;
    run(pt, 4, p => { p.throttle = 1; }, (p, t) => {
      if (t > 3) rpms.push(p.rpm);
      const c = p.snapshot().cut;
      if (t > 1.5 && last !== null && c !== last) toggles++;
      last = c;
    });
    const mn = Math.min(...rpms);
    const mx = Math.max(...rpms);
    assert.ok(mx - mn < 15, `${id}: devir salınımı ${mx - mn}`);
    assert.ok(mx <= e.redline + 25 && mn >= e.redline - 150, `${id}: devir ${mn}…${mx}`);
    assert.equal(toggles, 0, `${id}: uyarı yanıp sönmemeli`);
  }
});

test('1. viteste tam gaz: hız ve devir sınırda sabitlenir (artmaz)', () => {
  const pt = make('14tsi');
  pt.clutch = 1;
  run(pt, 0.3);
  pt.requestGear('1');
  run(pt, 0.3, p => { p.clutch = 1; });
  const v = [];
  run(pt, 12, (p, t) => { p.throttle = 1; p.clutch = Math.max(0, 1 - t); }, (p, t) => { if (t > 9) v.push(p.v * 3.6); });
  assert.ok(Math.max(...v) - Math.min(...v) < 0.3, `hız değişimi ${Math.max(...v) - Math.min(...v)}`);
  assert.ok(pt.rpm <= pt.engine.redline + 25);
});

test('5. viteste tam gaz: aerodinamik dirençle denge hızına ulaşır ve sabit kalır', () => {
  const pt = make('14tsi');
  pt.clutch = 1;
  run(pt, 0.3);
  pt.requestGear('5');
  run(pt, 0.3, p => { p.clutch = 1; });
  pt.v = 40; pt.ww = 40 / pt.rw; pt.we = pt.ww * pt.currentTotalRatio(); pt.locked = true;
  const v = [];
  run(pt, 150, p => { p.clutch = 0; p.throttle = 1; }, (p, t) => { if (t > 140) v.push(p.v * 3.6); });
  assert.ok(Math.max(...v) - Math.min(...v) < 0.3, 'denge hızı sabit');
  assert.ok(v[0] > 190 && v[0] < 235, `son hız ${v[0]}`);
});
