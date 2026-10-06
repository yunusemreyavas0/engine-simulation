// Kararlılık testi: tüm motor × şanzıman × araç × yüzey kombinasyonlarında rastgele sürüş girdileriyle
// simülasyon sonlu (NaN/sonsuz olmayan) ve fiziksel sınırlar içinde kalmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES } from '../data/engines.js';
import { MANUAL_5, AUTO_4, EV_REDUCTION } from '../data/gearboxes.js';
import { VEHICLES, SURFACES } from '../data/vehicles.js';
import { Powertrain } from '../src/vehicle/powertrain.js';

// Tekrarlanabilir rastgele sayı üreteci
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

test('rastgele sürüşte simülasyon kararlı kalır', () => {
  const rand = rng(42);
  let combos = 0;
  for (const e of ENGINES) {
    const gbs = e.type === 'electric' ? [EV_REDUCTION] : [MANUAL_5, AUTO_4];
    for (const gb of gbs) {
      for (const veh of [VEHICLES[0], VEHICLES[4]]) {
        for (const surf of [SURFACES[0], SURFACES[3]]) {
          const pt = new Powertrain({ engineOn: true, engine: e, gearbox: gb, vehicle: veh, mu: surf.mu });
          pt.tcs = rand() > 0.5;
          const dt = 1 / 30;
          for (let k = 0; k < 600; k++) {
            if (k % 15 === 0) {
              pt.throttle = rand();
              pt.brake = rand() < 0.2 ? rand() : 0;
              pt.clutch = rand() < 0.3 ? 1 : rand() < 0.5 ? rand() : 0;
              pt.grade = (rand() - 0.3) * 0.2;
              if (pt.isAuto) pt.requestSelector(['P', 'R', 'N', 'D', 'D', 'D', 'M'][Math.floor(rand() * 7)]);
              else if (pt.isEV) pt.requestEVSelector(['D', 'D', 'R', 'N', 'P'][Math.floor(rand() * 5)]);
              else pt.requestGear(['1', '2', '3', '4', '5', 'N', 'R'][Math.floor(rand() * 7)]);
              if (!pt.running && rand() < 0.5) pt.startEngine();
            }
            pt.step(dt);
            const s = pt.snapshot();
            for (const key of ['kmh', 'rpm', 'engineTorque', 'tractionForce', 'accel', 'slip']) {
              assert.ok(Number.isFinite(s[key]), `${e.id}/${gb.id}/${veh.id}/${surf.id} adım ${k}: ${key} = ${s[key]}`);
            }
            assert.ok(Math.abs(s.kmh) < 500, `${e.id}: hız ${s.kmh}`);
            assert.ok(s.rpm < (e.maxRpm || 20000) + 1000, `${e.id}: devir ${s.rpm}`);
            assert.ok(Math.abs(s.accel) < 3 * 9.81, `${e.id}: ivme ${s.accel}`);
          }
          combos++;
        }
      }
    }
  }
  assert.ok(combos > 50);
});
