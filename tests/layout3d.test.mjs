// 3D motor yerleşimi: krank kolu fazları, piston/biyel kinematiği ve kam fazı tutarlı mı?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES } from '../data/engines.js';
import { cylinderLayout, crankSlider, pinAngleInRow, camLobePhase, engineDims } from '../src/engine/layout3d.js';
import { pistonPosition, engineGeometry } from '../src/engine/kinematics.js';
import { cycleAngle } from '../src/engine/firing.js';

const ICE = ENGINES.filter(e => e.type !== 'electric' && e.type !== 'wankel');
const d360 = (a, b) => { const x = ((a - b) % 360 + 540) % 360 - 180; return Math.abs(x); };

test('her silindirde pim açısı (sıra eksenine göre) = çevrim açısı α (mod 360)', () => {
  for (const e of ICE) {
    for (const c of cylinderLayout(e)) {
      for (const th of [0, 37, 180, 359, 400, 719]) {
        const alpha = cycleAngle(th, c.offset);
        assert.ok(d360(pinAngleInRow(c, th), alpha) < 1e-6, `${e.id} silindir ${c.cyl} θ=${th}`);
      }
    }
  }
});

test('3D piston konumu 2D kinematikle aynı (ÜÖN\'den uzaklık)', () => {
  const e = ENGINES.find(x => x.id === '14tsi');
  const g = engineGeometry(e);
  const { r, l } = engineDims(e);
  for (const a of [0, 30, 90, 150, 180, 270]) {
    const cs = crankSlider(r, l, a);
    const fromTdc = r + l - cs.pistonY;
    assert.ok(Math.abs(fromTdc - pistonPosition(g, (a * Math.PI) / 180) * 1000) < 1e-6, `α=${a}`);
  }
  // Biyel boyu korunur
  for (const a of [10, 77, 200]) {
    const cs = crankSlider(r, l, a);
    assert.ok(Math.abs(Math.hypot(cs.pistonY - cs.pinY, cs.pinZ) - l) < 1e-9);
  }
});

test('yerleşim: silindir sayısı, sıra açıları ve aynı yuvadaki silindirler çakışmıyor', () => {
  for (const e of ICE) {
    const L = cylinderLayout(e);
    assert.equal(L.length, e.cylinders);
    const xs = new Set(L.map(c => `${c.row}:${c.x.toFixed(2)}`));
    assert.equal(xs.size, e.cylinders, e.id);
  }
});

test('kam burnu supap olay merkezinde supaba (−Y yönüne) bakar', () => {
  for (const center of [110, 610]) {
    for (const off of [0, 180, 540]) {
      const th = center + off; // α = merkez anı
      const nose = -90 + th / 2 + camLobePhase(center, off);
      assert.ok(d360(nose, 180) < 1e-9);
    }
  }
});
