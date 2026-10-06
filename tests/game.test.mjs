// Oyun mantığı: bisiklet modeli, çarpışma (SAT), sürüş oyunu geri sayım/sürüş/çarpışma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { getVehicle } from '../data/vehicles.js';
import { MANUAL_5, AUTOMATICS } from '../data/gearboxes.js';
import { bicycleStep, turnRadius, boxesOverlap, boxDistance, steerLimit, carBox, CAR_DIMS, pointInBox } from '../src/game/physics.js';
import { DrivingGame, LANES } from '../src/game/driving.js';

test('bisiklet modeli: sabit direksiyonla R = L/tan δ yarıçaplı çember', () => {
  const L = 2.65;
  const delta = 0.3;
  const R = turnRadius(L, delta);
  let p = { x: 0, y: 0, psi: 0 };
  for (let i = 0; i < 4000; i++) p = bicycleStep(p, 2, delta, L, 0.001);
  // Sağa dönüş: dönme merkezi (R, 0)
  const d = Math.hypot(p.x - R, p.y);
  assert.ok(Math.abs(d - R) < 0.01, `${d} vs ${R}`);
  assert.ok(steerLimit(0) > steerLimit(30) * 5, 'hız arttıkça direksiyon sınırı daralır');
});

test('SAT çarpışma: döndürülmüş dikdörtgenler', () => {
  const a = { cx: 0, cy: 0, hw: 1, hl: 2, psi: 0 };
  assert.ok(boxesOverlap(a, { cx: 1.5, cy: 0, hw: 1, hl: 2, psi: 0 }));
  assert.ok(!boxesOverlap(a, { cx: 2.2, cy: 0, hw: 1, hl: 2, psi: 0 }));
  // 45° döndürülmüş kutu köşesi yaklaşınca
  assert.ok(!boxesOverlap(a, { cx: 2.6, cy: 2.6, hw: 1, hl: 1, psi: Math.PI / 4 }));
  assert.ok(boxesOverlap(a, { cx: 1.9, cy: 2.2, hw: 1, hl: 1, psi: Math.PI / 4 }));
  assert.ok(Math.abs(boxDistance(a, { cx: 3, cy: 0, hw: 1, hl: 2, psi: 0 }) - 1) < 1e-9);
  const cb = carBox({ x: 0, y: 0, psi: 0 }, CAR_DIMS);
  assert.ok(pointInBox([0, CAR_DIMS.length - CAR_DIMS.rearOverhang - 0.01], cb), 'ön tampon kutu içinde');
});

function run(g, sec, fn) { for (let t = 0; t < sec; t += 1 / 60) { fn?.(g, t); g.step(1 / 60); } }

test('sürüş oyunu: 3-2-1-START geri sayımı, motor kendiliğinden çalışır, otomatik D\'ye geçer', () => {
  const g = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt') });
  g.traffic = [];
  g.start();
  assert.equal(g.state, 'countdown');
  assert.equal(g.countdownText, '3');
  run(g, 1.2);
  assert.equal(g.countdownText, '2');
  run(g, 2.0);
  assert.equal(g.state, 'run');
  assert.equal(g.pt.engineState, 'run');
  assert.equal(g.pt.auto.selector, 'D');
  run(g, 8, gg => { gg.input.throttle = 1; gg.traffic = []; });
  assert.ok(g.pt.v * 3.6 > 70, `hız ${g.pt.v * 3.6}`);
  assert.ok(Math.abs(g.pose.x) < 0.3, 'şeritte kalır');
  assert.ok(g.score > 0);
});

test('sürüş oyunu: öndeki araca çarpınca "crash"; bariyere çarpınca da', () => {
  const g = new DrivingGame({ engine: getEngine('v8'), gearbox: AUTOMATICS[9], vehicle: getVehicle('spor') });
  g.start();
  run(g, 3.1);
  g.traffic = [{ id: 99, lane: 1, x: LANES[1], y: 40, v: 0, len: 4.4, width: 1.85, passed: false }];
  run(g, 15, gg => { gg.input.throttle = 1; gg.traffic = gg.traffic.filter(t => t.id === 99); });
  assert.equal(g.state, 'crash');
  assert.match(g.crashInfo.msg, /araca/);
  const h = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt') });
  h.start();
  run(h, 3.1);
  run(h, 12, gg => { gg.traffic = []; gg.input.throttle = 0.8; gg.input.steer = 1; });
  assert.equal(h.state, 'crash');
  assert.match(h.crashInfo.msg, /bariyer/);
});

test('sürüş oyunu: manuel + otomatik debriyaj yardımı ile kalkış ve vites büyütme', () => {
  const g = new DrivingGame({ engine: getEngine('20tdi'), gearbox: MANUAL_5, vehicle: getVehicle('sedan') });
  g.start();
  run(g, 3.1);
  assert.ok(g.shift('1').ok);
  run(g, 4, gg => { gg.traffic = []; gg.input.throttle = 0.7; });
  assert.ok(g.pt.running, 'motor stop etmedi');
  assert.ok(g.pt.v > 4, `hız ${g.pt.v}`);
  g.shift('2');
  run(g, 4, gg => { gg.traffic = []; gg.input.throttle = 0.8; });
  assert.equal(g.pt.gear, '2');
  assert.ok(g.pt.running);
  assert.ok(g.pt.v * 3.6 > 30, `hız ${g.pt.v * 3.6}`);
});
