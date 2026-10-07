// Oyun mantığı: bisiklet modeli, çarpışma (SAT), sürüş oyunu geri sayım/sürüş/çarpışma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEngine } from '../data/engines.js';
import { getVehicle } from '../data/vehicles.js';
import { MANUAL_5, AUTOMATICS } from '../data/gearboxes.js';
import { bicycleStep, turnRadius, boxesOverlap, boxDistance, steerLimit, carBox, CAR_DIMS, pointInBox } from '../src/game/physics.js';
import { DrivingGame, LANES, ROAD_HALF, EMERGENCY_X, RAIL_R } from '../src/game/driving.js';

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

test('sürüş oyunu: çarpışmada motor stop eder, araç savrulur, çarpılan araç itilir', () => {
  const g = new DrivingGame({ engine: getEngine('v8'), gearbox: AUTOMATICS[9], vehicle: getVehicle('spor') });
  g.start();
  run(g, 3.1);
  g.traffic = [{ id: 99, lane: 1, x: LANES[1] + 0.6, y: 60, v: 5, len: 4.4, width: 1.85, passed: false, color: 0x2f6fd6 }];
  run(g, 20, gg => { if (gg.state === 'run') { gg.input.throttle = 1; gg.traffic = gg.traffic.filter(t => t.id === 99); } });
  assert.equal(g.state, 'crash');
  assert.equal(g.pt.engineState, 'off', 'motor stop etti (ses kesilir)');
  const ci = g.crashInfo;
  assert.ok(ci.intensity > 0.25 && ci.intensity <= 1);
  assert.ok(ci.point && Number.isFinite(ci.point.x) && Number.isFinite(ci.point.y));
  const hit = g.traffic.find(t => t.id === 99);
  assert.ok(hit && Math.abs(hit.psi) > 0.05, 'çarpılan araç döndü');
  assert.ok(Math.abs(g.pose.psi) > 0.1, 'oyuncu aracı savruldu');
  assert.ok(g.crashAnim.t > 2, 'animasyon bitti');
  const p0 = { ...g.pose };
  run(g, 1);
  assert.ok(Math.abs(g.pose.x - p0.x) < 1e-6 && Math.abs(g.pose.psi - p0.psi) < 1e-6, 'animasyon sonunda araç durur');
});

test('sürüş oyunu: emniyet şeridi trafiğe kapalı, oyuncu orada sürebilir', () => {
  const g = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), seed: 3 });
  g.start();
  run(g, 3.1);
  g.pose.x = EMERGENCY_X; // emniyet şeridine geç
  let maxX = -Infinity;
  run(g, 40, gg => { gg.input.throttle = 0.9; for (const t of gg.traffic) maxX = Math.max(maxX, t.x + t.width / 2); });
  assert.equal(g.state, 'run', g.crashInfo && g.crashInfo.msg);
  assert.ok(maxX < ROAD_HALF, `trafik emniyet şeridine girmez (${maxX})`);
  assert.ok(g.pose.y > 300, 'emniyet şeridinde uzun süre sürüldü');
  assert.ok(EMERGENCY_X + g.dims.width / 2 < RAIL_R, 'şerit aracı alır');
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

import { ParkingGame, SCENARIOS, HOLD_TIME } from '../src/game/parking.js';
import { boxCorners as corners, pointInBox as pin2 } from '../src/game/physics.js';

function poseFor(slot) {
  const mid = CAR_DIMS.length / 2 - CAR_DIMS.rearOverhang;
  return { x: slot.cx - mid * Math.sin(slot.psi), y: slot.cy - mid * Math.cos(slot.psi), psi: slot.psi };
}

test('park senaryoları: başlangıçta çarpışma yok, yuva boş ve aracın sığacağı kadar büyük', () => {
  assert.ok(SCENARIOS.length >= 6);
  const types = new Set(SCENARIOS.map(s => s.type));
  for (const t of ['perpendicular', 'parallel', 'angled45', 'reversePerp']) assert.ok(types.has(t), t);
  for (const sc of SCENARIOS) {
    const g = new ParkingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), scenario: sc });
    assert.ok(!sc.obstacles.some(o => boxesOverlap(g.box(), o)), `${sc.id} başlangıç`);
    const inSlot = carBox(poseFor(sc.slot), CAR_DIMS);
    assert.ok(!sc.obstacles.some(o => boxesOverlap(inSlot, o)), `${sc.id} yuva dolu`);
    assert.ok(corners(inSlot).every(c => pin2(c, sc.slot)), `${sc.id} araç sığmıyor`);
  }
});

test('park: yuvada, doğru açıda ve ~1 s durunca "Tebrikler" (success); yanlış açıda başarı yok', () => {
  for (const sc of SCENARIOS) {
    const g = new ParkingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), scenario: sc });
    g.start();
    run(g, 3.1);
    g.pose = poseFor(sc.slot);
    g.lastFree = { ...g.pose };
    const hold = gg => { gg.input.brake = 1; };
    run(g, HOLD_TIME * 0.5, hold);
    assert.equal(g.state, 'run', 'erken başarı olmamalı');
    run(g, HOLD_TIME * 0.7, hold);
    assert.equal(g.state, 'success', sc.id);
    assert.equal(g.result.collisions, 0);
  }
  const sc = SCENARIOS[0];
  const g = new ParkingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), scenario: sc });
  g.start();
  run(g, 3.1);
  g.pose = { ...poseFor(sc.slot), psi: sc.slot.psi + 0.35 };
  g.lastFree = { ...g.pose };
  run(g, 2, gg => { gg.input.brake = 1; });
  assert.equal(g.state, 'run');
});

test('park: duvara çarpınca araç durur ve çarpışma bir kez sayılır; geri viteste araç geri gider', () => {
  const sc = SCENARIOS[0];
  const g = new ParkingGame({ engine: getEngine('20tdi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('sedan'), scenario: sc });
  g.start();
  run(g, 3.1);
  g.shift('D');
  // Komşu yuvadaki park etmiş araca doğru düz ilerle
  g.pose = { x: -1, y: sc.slot.cy - 3.0, psi: Math.PI / 2 };
  g.lastFree = { ...g.pose };
  run(g, 12, gg => { gg.input.throttle = 0.5; });
  assert.ok(g.collisions >= 1, `çarpışma ${g.collisions}`);
  assert.ok(g.collisions <= 3, 'temas sürerken tekrar sayılmamalı');
  const p = new ParkingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), scenario: SCENARIOS[2] });
  p.start();
  run(p, 3.1);
  p.shift('R');
  const y0 = p.pose.y;
  run(p, 3, gg => { gg.input.throttle = 0.2; });
  assert.ok(p.pose.y < y0 - 0.5, `geri gitmedi: ${p.pose.y - y0}`);
  assert.ok(p.sensor < 5);
});

test('duraklat/devam: duraklatınca fizik, trafik ve süre durur; devamda kaldığı yerden sürer', () => {
  const g = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt') });
  g.start();
  assert.ok(g.togglePause(), 'geri sayımda duraklar');
  run(g, 5);
  assert.equal(g.cd, 0, 'geri sayım donar');
  assert.ok(!g.togglePause());
  run(g, 3.2);
  run(g, 3, gg => { gg.input.throttle = 1; });
  const snap = { y: g.pose.y, v: g.pt.v, t: g.time, ty: g.traffic.map(t => t.y) };
  g.togglePause(true);
  assert.equal(g.state, 'paused');
  run(g, 4, gg => { gg.input.throttle = 1; });
  assert.equal(g.pose.y, snap.y);
  assert.equal(g.pt.v, snap.v);
  assert.equal(g.time, snap.t);
  assert.deepEqual(g.traffic.map(t => t.y), snap.ty);
  g.togglePause(false);
  assert.equal(g.state, 'run');
  run(g, 1, gg => { gg.input.throttle = 1; });
  assert.ok(g.pose.y > snap.y);
  const p = new ParkingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt'), scenario: SCENARIOS[0] });
  assert.ok(!p.togglePause(), 'hazır durumdayken duraklamaz');
  p.start();
  run(p, 3.2);
  p.togglePause(true);
  const t0 = p.time;
  run(p, 2);
  assert.equal(p.time, t0);
});

import { carDimsFor, carStyleFor, npcVehicle } from '../data/carStyles.js';
import { VEHICLES } from '../data/vehicles.js';

test('araç görünümü/ölçüleri: her araç her park yuvasına sığar; NPC çarpışma kutusu görünüm ölçüsüyle aynı', () => {
  for (const v of VEHICLES) {
    const d = carDimsFor(v);
    const st = carStyleFor(v);
    assert.ok(Math.abs(d.length - st.length) < 1e-9 && d.wheelbase === v.wheelbase);
    assert.ok(st.rearOverhang > 0.5 && st.frontOverhang > 0.5, `${v.id} çıkıntılar`);
    for (const sc of SCENARIOS) {
      const mid = d.length / 2 - d.rearOverhang;
      const pose = { x: sc.slot.cx - mid * Math.sin(sc.slot.psi), y: sc.slot.cy - mid * Math.cos(sc.slot.psi), psi: sc.slot.psi };
      const b = carBox(pose, d);
      assert.ok(corners(b).every(c => pin2(c, sc.slot)), `${v.id} → ${sc.id}`);
      assert.ok(!sc.obstacles.some(o => boxesOverlap(b, o)), `${v.id} → ${sc.id} engel`);
    }
  }
  const g = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('suv') });
  assert.equal(g.dims.length, carStyleFor(getVehicle('suv')).length);
  for (const t of g.traffic) assert.equal(t.len, carDimsFor(npcVehicle(t.id)).length);
});

test('3D araç modeli: tüm gövde tipleri kurulur, sayısal olarak sağlam, renk uygulanır', async () => {
  const { buildCarModel } = await import('../src/three/carModel.js');
  for (const v of VEHICLES) {
    const m = buildCarModel(carStyleFor(v, 'blue'), { quality: 'low' });
    m.update({ wheelAngle: 1, steer: 0.3, brake: true, reverse: true });
    let bad = 0;
    m.group.traverse(o => { if (o.geometry) for (const x of o.geometry.attributes.position.array) if (!Number.isFinite(x)) bad++; });
    assert.equal(bad, 0, v.id);
    assert.equal(m.paint.color.getHex(), 0x1f5fd0);
    m.dispose();
  }
});

test('kolay kontrol: dururken ↓ geri vitese alır ve geri gider, ↑ ile yeniden ileri', async () => {
  const { ParkingGame, SCENARIOS } = await import('../src/game/parking.js');
  const { arcadeDrive, inReverse } = await import('../src/game/controls.js');
  for (const gb of [AUTOMATICS[4], MANUAL_5]) {
    const g = new ParkingGame({ engine: getEngine('14tsi'), gearbox: gb, vehicle: getVehicle('kompakt'), scenario: SCENARIOS[0] });
    g.start();
    run(g, 3.2);
    const y0 = g.pose.y;
    run(g, 3, gg => Object.assign(gg.input, arcadeDrive(gg, 0, 1)));
    assert.ok(inReverse(g.pt), `${gb.id || 'manuel'}: geri viteste`);
    assert.ok(g.pt.v < -0.2, `geri gidiyor (${g.pt.v})`);
    run(g, 4, gg => Object.assign(gg.input, arcadeDrive(gg, 1, 0)));
    assert.ok(!inReverse(g.pt) && g.pt.v > 0.2, `yeniden ileri (${g.pt.v})`);
    void y0;
  }
});

test('direksiyon hassasiyeti: yüksek hassasiyet daha hızlı ve daha çok döndürür', () => {
  const turn = (sens) => {
    const g = new DrivingGame({ engine: getEngine('14tsi'), gearbox: AUTOMATICS[4], vehicle: getVehicle('kompakt') });
    g.steerSens = sens;
    g.start();
    run(g, 3.1);
    run(g, 6, gg => { gg.traffic = []; gg.input.throttle = 0.8; });
    run(g, 0.4, gg => { gg.traffic = []; gg.input.throttle = 0.8; gg.input.steer = 1; });
    return g.delta;
  };
  const lo = turn(0.5);
  const hi = turn(1.8);
  assert.ok(hi > lo * 1.5, `δ: ${lo} → ${hi}`);
});

test('tank: eğimde güç dengesi, tutunma sınırı, yakıt ve menzil', async () => {
  const T = await import('../src/vehicle/tank.js');
  const t = getEngine('x16').tank;
  // düz yolda tam güçte regülatör sınırına (68 km/h) ulaşır; dik yokuşta hız düşer
  assert.equal(T.maxSpeedOnGrade(t, 1100, 0), t.topSpeedKmh);
  const v30 = T.maxSpeedOnGrade(t, 1100, 30);
  assert.ok(v30 > 3 && v30 < 20, `%30 eğimde ${v30} km/h`);
  // güç dengesi: bulunan hızda direnç gücü ≈ motor gücü × verim
  const v = v30 / 3.6;
  const need = T.tankResistance(t, v, 30).total * v;
  assert.ok(Math.abs(need - 1100e3 * t.driveEff) / (1100e3 * t.driveEff) < 0.01);
  // tutunma sınırının ötesindeki eğime çıkamaz
  assert.ok(T.maxGradePct(t) > 60 && T.maxGradePct(t) < 80);
  assert.equal(T.maxSpeedOnGrade(t, 1100, 120), 0);
  // yakıt: 1100 kW × 215 g/kWh ≈ 283 L/sa
  assert.ok(Math.abs(T.fuelRate(t, 1100) - 283) < 5);
  assert.ok(T.powerToWeight(t, 1100).hpPerT > 20 && T.powerToWeight(t, 1100).hpPerT < 30);
  // zaman adımı: güçle hızlanır, düz yolda sınıra yaklaşır
  let s = 0;
  for (let i = 0; i < 60 * 60; i++) s = T.stepTank(t, s, 1100, 0, 1 / 60);
  assert.ok(s * 3.6 > 60, `60 s sonra ${s * 3.6} km/h`);
});
