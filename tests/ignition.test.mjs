// Kontak / marş testleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { MANUAL_5, AUTO_4, EV_REDUCTION } from '../data/gearboxes.js';
import { getVehicle } from '../data/vehicles.js';
import { Powertrain } from '../src/vehicle/powertrain.js';

const run = (p, s, f) => { for (let t = 0; t < s; t += 1 / 60) { f?.(p, t); p.step(1 / 60); } };

test('motor kapalı başlar; marş ~200 d/dk çevirir, sonra rölantiye çıkar', () => {
  const pt = new Powertrain({ engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  assert.equal(pt.rpm, 0);
  assert.equal(pt.engineState, 'off');
  run(pt, 1);
  assert.equal(pt.rpm, 0, 'kendiliğinden çalışmaz');
  pt.startEngine();
  assert.equal(pt.engineState, 'crank');
  run(pt, 0.5);
  assert.ok(pt.rpm > 150 && pt.rpm < 250, `marş devri ${pt.rpm}`);
  run(pt, 3);
  assert.equal(pt.engineState, 'run');
  assert.ok(Math.abs(pt.rpm - pt.engine.idleRpm) < 120, `rölanti ${pt.rpm}`);
  pt.stopEngine();
  run(pt, 4);
  assert.equal(pt.rpm, 0);
});

test('dizelde marş daha uzun sürer', () => {
  const si = new Powertrain({ engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  const di = new Powertrain({ engine: getEngine('20tdi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt') });
  si.startEngine(); di.startEngine();
  run(si, 1.0); run(di, 1.0);
  assert.equal(si.engineState, 'run');
  assert.equal(di.engineState, 'crank');
});

test('viteste ve debriyaj bırakılmışken marş basılmaz; otomatikte P/N gerekir', () => {
  const pt = new Powertrain({ engine: getEngine('14tsi'), gearbox: MANUAL_5, vehicle: getVehicle('kompakt'), engineOn: true });
  pt.clutch = 1; pt.step(0.1); pt.requestGear('1'); run(pt, 0.3, p => { p.clutch = 1; });
  pt.stopEngine(); run(pt, 2, p => { p.clutch = 0; });
  pt.startEngine();
  assert.equal(pt.engineState, 'off');
  const a = new Powertrain({ engine: getEngine('14tsi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  a.startEngine();
  assert.equal(a.engineState, 'crank');
});

test('elektrikli araç: marş yok, "Hazır" olunca tork verir', () => {
  const ev = new Powertrain({ engine: getEngine('ev'), gearbox: EV_REDUCTION, vehicle: getVehicle('elektrikli') });
  run(ev, 1, p => { p.throttle = 1; });
  assert.ok(Math.abs(ev.v) < 0.01, 'hazır değilken hareket yok');
  ev.startEngine();
  assert.equal(ev.engineState, 'run');
  run(ev, 1, p => { p.throttle = 1; });
  assert.ok(ev.v > 1);
});
