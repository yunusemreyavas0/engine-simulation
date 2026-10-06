// Otomatik şanzıman testleri: planet dişli oranları, tork konvertörü, vites geçişleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_4 } from '../data/gearboxes.js';
import { getEngine } from '../data/engines.js';
import { getVehicle } from '../data/vehicles.js';
import { simplePlanetRatio, solveRavigneaux, ravigneauxPlanetSpins } from '../src/gearbox/planetary.js';
import { makeConverter, converterTorques, torqueRatio } from '../src/gearbox/torqueConverter.js';
import { autoGearRatios, upshiftRpm, downshiftRpmInLower, AutomaticController } from '../src/gearbox/automatic.js';
import { fullLoadTorque } from '../src/engine/torqueModel.js';
import { Powertrain } from '../src/vehicle/powertrain.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} beklenen ${b}, bulunan ${a}`);

test('basit planet seti: 6 kombinasyonun bilinen formülleri', () => {
  const zs = 30;
  const zr = 72;
  near(simplePlanetRatio(zs, zr, 's', 'r').ratio, 1 + zr / zs, 1e-9, 'güneş giriş, çember sabit');
  near(simplePlanetRatio(zs, zr, 'r', 's').ratio, 1 + zs / zr, 1e-9, 'çember giriş, güneş sabit');
  near(simplePlanetRatio(zs, zr, 's', 'c').ratio, -zr / zs, 1e-9, 'taşıyıcı sabit → ters');
  near(simplePlanetRatio(zs, zr, 'c', 'r').ratio, 1 / (1 + zr / zs), 1e-9, 'hız artırma (overdrive)');
  assert.equal(simplePlanetRatio(zs, zr, 's', 's'), null);
});

test('Ravigneaux 4 ileri oranları (01M benzeri): 2,714 / 1,551 / 1,000 / 0,679 / R −2,111', () => {
  const r = autoGearRatios(AUTO_4);
  near(r[1], 76 / 28, 1e-9, '1');
  near(r[2], 1.551, 0.001, '2');
  near(r[3], 1.0, 1e-9, '3');
  near(r[4], 0.6786, 0.001, '4');
  near(r.R, -76 / 36, 1e-9, 'R');
});

test('Willis denklemleri sağlanır; 3. viteste her şey birlikte döner', () => {
  const sp = solveRavigneaux(AUTO_4.teeth, ['K1', 'K3'], { member: 'R', value: 1000 });
  for (const k of ['IN', 'S1', 'S2', 'C', 'R']) near(sp[k], 1000, 1e-6, k);
  const spins = ravigneauxPlanetSpins(AUTO_4.teeth, sp);
  near(spins.long, 1000, 1e-6, 'planetler kendi ekseninde dönmez');
  const s1 = solveRavigneaux(AUTO_4.teeth, ['K1', 'F'], { member: 'IN', value: 2714 });
  near(s1.C, 0, 1e-9, '1. viteste taşıyıcı duruyor');
  near(s1.R, 2714 / (76 / 28), 1e-6);
});

test('her vites geçişinde yalnız bir eleman değişir (kavramadan kavramaya geçiş)', () => {
  const t = AUTO_4.shiftTable;
  for (const [a, b] of [[2, 3], [3, 4]]) {
    const changed = [...t[a].filter(e => !t[b].includes(e)), ...t[b].filter(e => !t[a].includes(e))];
    assert.equal(changed.length, 2, `${a}→${b}: bir eleman bırakılır, bir eleman uygulanır`);
  }
  // 1→2: tek yönlü kavrama kendiliğinden serbest kalır, sadece B2 uygulanır
  assert.ok(t[1].includes('F') && t[2].includes('B2'));
});

test('tork konvertörü: durmada TR = 2, kavrama noktasında 1; SR = 1\'de tork iletilmez', () => {
  const e = getEngine('20tdi');
  const conv = makeConverter(AUTO_4.converter, fullLoadTorque(e, AUTO_4.converter.stallRpm));
  near(torqueRatio(conv, 0), 2, 1e-12);
  near(torqueRatio(conv, 0.86), 1, 1e-12);
  const stall = converterTorques(conv, 2300, 0);
  near(stall.pump, fullLoadTorque(e, 2300), 1e-6, 'stall devrinde pompa torku = motorun tam yük torku');
  near(stall.turbine, 2 * stall.pump, 1e-6);
  near(converterTorques(conv, 2000, 2000).pump, 0, 1e-9);
  const mid = converterTorques(conv, 2500, 1500);
  near(mid.eff, mid.tr * 0.6, 1e-12, 'verim = TR × SR');
  assert.ok(converterTorques(conv, 1500, 2000).pump < 0, 'geri akışta motor freni');
});

test('vites haritası: gazla büyütme devri artar, kırmızı çizgiyi aşmaz; küçültme histerezisli', () => {
  for (const id of ['14tsi', '20tdi', 'v12']) {
    const e = getEngine(id);
    assert.ok(upshiftRpm(AUTO_4, e, 1) > upshiftRpm(AUTO_4, e, 0));
    assert.ok(upshiftRpm(AUTO_4, e, 1) < e.redline);
    assert.ok(downshiftRpmInLower(AUTO_4, e, 0.5) < upshiftRpm(AUTO_4, e, 0.5));
  }
});

test('seçici kuralları: frene basmadan P\'den çıkılmaz, hareket halinde P/R yok', () => {
  const c = new AutomaticController(AUTO_4);
  assert.equal(c.requestSelector('D', { v: 0, brake: 0 }).ok, false);
  assert.equal(c.requestSelector('D', { v: 0, brake: 1 }).ok, true);
  assert.equal(c.requestSelector('R', { v: 10, brake: 1 }).ok, false);
  assert.equal(c.requestSelector('P', { v: 10, brake: 1 }).ok, false);
});

function run(pt, sec, fn) {
  const dt = 1 / 60;
  for (let t = 0; t < sec; t += dt) { fn?.(pt, t); pt.step(dt); }
}

test('otomatik + 2.0 TDI: tam gazda 1→2→3→4 sırayla, 0–100 makul (7–12 s)', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('20tdi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  pt.brake = 1;
  run(pt, 0.5);
  assert.equal(pt.requestSelector('D').ok, true);
  run(pt, 0.5, p => { p.brake = 1; });
  const gears = [];
  run(pt, 40, p => {
    p.brake = 0; p.throttle = 1;
    const g = p.auto.gear;
    if (gears[gears.length - 1] !== g) gears.push(g);
  });
  assert.deepEqual(gears, [1, 2, 3, 4]);
  const t = pt.timer.result;
  assert.ok(t > 7 && t < 12, `0-100 ${t}`);
  assert.ok(pt.running);
});

test('D konumunda frensiz rölantide araç sürünür (tork konvertörü), frenle durur', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  pt.brake = 1;
  run(pt, 0.3);
  pt.requestSelector('D');
  run(pt, 2, p => { p.brake = 1; });
  assert.ok(Math.abs(pt.v) < 0.01, 'frenle duruyor');
  assert.ok(pt.running, 'motor stop etmez');
  run(pt, 8, p => { p.brake = 0; p.throttle = 0; });
  assert.ok(pt.v > 0.5, `sürünme hızı ${pt.v}`);
});

test('P konumu %10 eğimde aracı tutar', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('14tsi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  pt.grade = Math.atan(0.1);
  run(pt, 3);
  assert.ok(Math.abs(pt.v) < 0.01);
});

test('kilitleme kavraması 4. viteste sabit hızda devreye girer', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('20tsi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  pt.brake = 1;
  run(pt, 0.3);
  pt.requestSelector('D');
  run(pt, 25, (p, t) => { p.brake = 0; p.throttle = p.v * 3.6 < 110 ? 0.8 : 0.25; });
  assert.equal(pt.auto.gear, 4);
  assert.ok(pt.tccLocked, 'TCC kilitli olmalı');
  near(pt.rpm, Math.abs(pt.wt) * 60 / (2 * Math.PI), 1, 'motor = türbin devri');
});

test('R konumunda araç geri gider', () => {
  const pt = new Powertrain({ engineOn: true, engine: getEngine('20tdi'), gearbox: AUTO_4, vehicle: getVehicle('kompakt') });
  pt.brake = 1;
  run(pt, 0.3);
  assert.equal(pt.requestSelector('R').ok, true);
  run(pt, 3, p => { p.brake = 0; p.throttle = 0.3; });
  assert.ok(pt.v < -1, `geri hız ${pt.v}`);
});

import { AUTO_5, AUTO_9, AUTOMATICS } from '../data/gearboxes.js';
import { gearsetRatio, gearsetDof, solveGearset } from '../src/gearbox/planetary.js';

test('genel çözücü 4 ileride eski Ravigneaux çözücüyle aynı oranları verir', () => {
  for (const g of [1, 2, 3, 4, 'R']) {
    const a = gearsetRatio(AUTO_4.gearset, AUTO_4.shiftTable[g]);
    const b = solveRavigneaux(AUTO_4.teeth, AUTO_4.shiftTable[g], { member: 'R', value: 1 }).IN;
    near(a, b, 1e-9, String(g));
  }
});

test('5 ve 9 ileri: her viteste sistem tam belirli, oranlar küçülür, geri vites ters', () => {
  for (const gb of [AUTO_5, AUTO_9]) {
    const dof = gearsetDof(gb.gearset);
    let prev = Infinity;
    for (const g of gb.forwardGears) {
      assert.equal(gb.shiftTable[g].length, dof - 1, `${gb.id} ${g}: eleman sayısı`);
      const r = gearsetRatio(gb.gearset, gb.shiftTable[g]);
      assert.ok(r > 0 && r < prev, `${gb.id} ${g}: ${r}`);
      prev = r;
    }
    assert.ok(gearsetRatio(gb.gearset, gb.shiftTable.R) < 0);
  }
  near(gearsetRatio(AUTO_5.gearset, AUTO_5.shiftTable[1]), (76 / 28) * 1.4, 1e-9);
  near(gearsetRatio(AUTO_9.gearset, AUTO_9.shiftTable[1]), (76 / 28) * 1.6, 1e-9);
  near(gearsetRatio(AUTO_9.gearset, AUTO_9.shiftTable[7]), 1, 1e-9);
});

test('ardışık viteslerde en fazla iki eleman değişir; Willis denklemleri sağlanır', () => {
  for (const gb of [AUTO_5, AUTO_9]) {
    for (let k = 1; k < gb.forwardGears.length; k++) {
      const a = gb.shiftTable[gb.forwardGears[k - 1]];
      const b = gb.shiftTable[gb.forwardGears[k]];
      const off = a.filter(e => !b.includes(e)).length;
      assert.ok(off >= 1 && off <= 2, `${gb.id} ${k}→${k + 1}`);
    }
    const sp = solveGearset(gb.gearset, gb.shiftTable[2], { member: gb.gearset.output, value: 1000 });
    for (const st of gb.gearset.sets) {
      const res = st.type === 'double' ? st.zs * sp[st.s] - st.zr * sp[st.r] - (st.zs - st.zr) * sp[st.c]
        : st.zs * sp[st.s] + st.zr * sp[st.r] - (st.zs + st.zr) * sp[st.c];
      near(res, 0, 1e-6, `${gb.id} ${st.name}`);
    }
  }
});

test('5 ve 9 ileri ile tam gaz: tüm vitesler sırayla, 0–100 makul', () => {
  for (const gb of [AUTO_5, AUTO_9]) {
    const pt = new Powertrain({ engineOn: true, engine: getEngine('20tsi'), gearbox: gb, vehicle: getVehicle('kompakt') });
    pt.brake = 1;
    run(pt, 0.3);
    pt.requestSelector('D');
    const gears = [];
    run(pt, 60, p => { p.brake = 0; p.throttle = 1; const g = p.auto.gear; if (gears[gears.length - 1] !== g) gears.push(g); });
    assert.ok(gears.length >= gb.forwardGears.length - 2, `${gb.id}: ${gears}`);
    for (let k = 1; k < gears.length; k++) assert.equal(gears[k], gears[k - 1] + 1, `${gb.id} sırayla: ${gears}`);
    const t = pt.timer.result;
    assert.ok(t > 5 && t < 9.5, `${gb.id} 0-100 ${t}`);
  }
  assert.deepEqual(Object.keys(AUTOMATICS), ['4', '5', '9']);
});
