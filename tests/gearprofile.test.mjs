// Evolvent dişli profili: yarıçaplar, diş sayısı, bölüm dairesinde diş kalınlığı, eksen mesafesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gearRadii, gearOutline, halfToothAngle, transverseModule, centerDistance, inv, PRESSURE_ANGLE } from '../src/core/gearProfile.js';

const near = (a, b, t, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} ${a} ≠ ${b}`);

test('dişli yarıçapları: r = mz/2, r_a = r + m, r_b = r·cos20°', () => {
  const g = gearRadii(2, 30);
  near(g.r, 30, 1e-12);
  near(g.ra, 32, 1e-12);
  near(g.rf, 27.5, 1e-12);
  near(g.rb, 30 * Math.cos(PRESSURE_ANGLE), 1e-12);
});

test('profil: en dış nokta r_a, en iç nokta r_f, z adet diş başı', () => {
  for (const [m, z] of [[2, 11], [2.5, 38], [1.5, 61]]) {
    const pts = gearOutline(m, z);
    const R = pts.map(([x, y]) => Math.hypot(x, y));
    const { ra, rf } = gearRadii(m, z);
    near(Math.max(...R), ra, 1e-9, 'r_a');
    near(Math.min(...R), rf, 1e-9, 'r_f');
    // Diş başı sayısı: r_a'ya değen ardışık nokta grupları
    let tips = 0;
    let on = false;
    for (const r of R) { const t = r > ra - 1e-6; if (t && !on) tips++; on = t; }
    if (R[0] > ra - 1e-6 && R[R.length - 1] > ra - 1e-6) tips--;
    assert.equal(tips, z, `z=${z}`);
  }
});

test('bölüm dairesinde diş kalınlığı = boşluk = π·m/2', () => {
  const m = 3;
  const z = 24;
  const { r } = gearRadii(m, z);
  const s = 2 * halfToothAngle(m, z, r) * r; // yay uzunluğu
  near(s, (Math.PI * m) / 2, 1e-9);
  near(inv(PRESSURE_ANGLE), 0.014904, 1e-6);
});

test('helis dişli alın modülü ve eksen mesafesi', () => {
  near(transverseModule(2, 0), 2, 1e-12);
  near(transverseModule(2, 30), 2 / Math.cos(Math.PI / 6), 1e-12);
  near(centerDistance(2, 20, 40), 60, 1e-12);
});
