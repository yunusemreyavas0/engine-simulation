// Çekiş kuvveti – hız diyagramı hesapları (DOM'suz).
//  Her vites için tam gazda tekerlek çekiş kuvveti:
//     F(v) = T_motor(n) · i_vites · i_son · η / r,   n = v · i_vites · i_son · 60 / (2π·r)
//  Sürüş direnci: F_d(v) = ½ρCdA·v² + Crr·m·g·cosθ + m·g·sinθ
//  İvme:          a = (F − F_d) / m_eş,   m_eş = m + J_t/r² + J_m·i²/r²  (dönen kütlelerin etkisi)
import { TAU } from '../core/math.js';
import { fullLoadTorque } from '../engine/torqueModel.js';
import { motorTorqueLimit } from '../engine/electric.js';
import { gearRatio, finalDriveRatio } from '../gearbox/manual.js';
import { autoGearRatios, autoFinalDrive } from '../gearbox/automatic.js';
import { roadLoad, driveWheelInertia } from './vehicle.js';

// Dönen: [{ name, ratio (toplam), points: [[v_kmh, F_N], ...] }]
export function tractionCurves(engine, gb, veh, r) {
  const out = [];
  const eta = gb.efficiency;
  if (engine.type === 'electric') {
    const i = gb.ratio;
    const pts = [];
    for (let n = 0; n <= engine.maxRpm; n += engine.maxRpm / 120) {
      const v = ((n / i) * TAU * r * 3.6) / 60;
      pts.push([v, (motorTorqueLimit(engine, n) * i * eta) / r]);
    }
    out.push({ name: 'D', ratio: i, points: pts });
    return out;
  }
  let ratios;
  if (gb.type === 'automatic') {
    const rr = autoGearRatios(gb);
    const fd = autoFinalDrive(gb);
    ratios = gb.forwardGears.map(g => ({ name: String(g), ratio: rr[g] * fd }));
  } else {
    const fd = finalDriveRatio(gb);
    ratios = gb.gears.map(g => ({ name: g.name, ratio: gearRatio(g) * fd }));
  }
  for (const { name, ratio } of ratios) {
    const pts = [];
    for (let n = engine.idleRpm; n <= engine.redline + 1; n += 100) {
      const v = ((n / ratio) * TAU * r * 3.6) / 60;
      // Hibritte elektrik motorunun tam desteği de eklenir
      const t = fullLoadTorque(engine, n) + (engine.hybrid && n <= engine.hybrid.maxRpm ? motorTorqueLimit(engine.hybrid, n) : 0);
      pts.push([v, (t * ratio * eta) / r]);
    }
    out.push({ name, ratio, points: pts });
  }
  return out;
}

export function roadLoadCurve(veh, vMaxKmh, gradeRad = 0) {
  const pts = [];
  for (let v = 0; v <= vMaxKmh; v += vMaxKmh / 100) pts.push([v, roadLoad(veh, v / 3.6, gradeRad)]);
  return pts;
}

// Eşdeğer kütle (debriyaj kilitliyken): m + J_tekerlek/r² + (J_motor + J_giriş)·i²/r²
export function equivalentMass(veh, r, engineInertia, inputInertia, totalRatio) {
  const Jw = driveWheelInertia(veh) + (veh.drive === 'AWD' ? 0 : 2 * veh.wheelInertia); // tüm tekerlekler
  return veh.mass + Jw / (r * r) + ((engineInertia + inputInertia) * totalRatio * totalRatio) / (r * r);
}

// Kesişimden tahmini en yüksek hız [km/h] (her vites için çekiş = direnç)
export function estimatedTopSpeed(curves, veh) {
  let best = 0;
  for (const c of curves) {
    for (let k = 1; k < c.points.length; k++) {
      const [v0, f0] = c.points[k - 1];
      const [v1, f1] = c.points[k];
      const d0 = f0 - roadLoad(veh, v0 / 3.6);
      const d1 = f1 - roadLoad(veh, v1 / 3.6);
      if (d0 >= 0 && d1 < 0) best = Math.max(best, v0 + (v1 - v0) * (d0 / (d0 - d1)));
      else if (k === c.points.length - 1 && d1 >= 0) best = Math.max(best, v1); // devir sınırında
    }
  }
  return best;
}

