// Tank uygulaması (DOM'suz): paletli aracın boyuna dinamiği — eğimde güç dengesi, palet çekiş sınırı, yakıt tüketimi, menzil.
// t: motor verisindeki tank alanı { massT, fuelL, trackCrr, cdA, driveEff, topSpeedKmh, bsfc }
import { G } from '../core/math.js';

export const RHO_AIR = 1.2;
export const TRACK_MU = 0.75; // palet–zemin tutunma katsayısı (kuru toprak/asfalt, temsili)
export const DIESEL_DENSITY = 0.835; // kg/L

const gradeAngle = gradePct => Math.atan(gradePct / 100);

// Hareket direnci [N] (v m/s, eğim %): yuvarlanma (palet iç sürtünmesi dahil) + eğim + hava
export function tankResistance(t, v, gradePct = 0) {
  const m = t.massT * 1000;
  const a = gradeAngle(gradePct);
  const roll = m * G * t.trackCrr * Math.cos(a);
  const grade = m * G * Math.sin(a);
  const aero = 0.5 * RHO_AIR * t.cdA * v * Math.abs(v);
  return { roll, grade, aero, total: roll + grade + aero };
}

// Paletlerin zemine aktarabileceği en büyük çekiş kuvveti [N]
export function tractionLimit(t, gradePct = 0) {
  return TRACK_MU * t.massT * 1000 * G * Math.cos(gradeAngle(gradePct));
}

// Tekerlekteki (palet dişlisindeki) çekiş kuvveti [N]: güçle sınırlı (P·η/v), tutunmayla sınırlı
export function tractiveForce(t, powerKw, v) {
  const fp = (powerKw * 1000 * t.driveEff) / Math.max(v, 0.6);
  return Math.min(fp, tractionLimit(t));
}

// Verilen güçle verilen eğimde çıkılabilecek en yüksek kararlı hız [km/h] (ikiye bölme ile güç dengesi);
// şanzıman/regülatör sınırı topSpeedKmh. Tırmanamıyorsa 0.
export function maxSpeedOnGrade(t, powerKw, gradePct = 0) {
  const pw = powerKw * 1000 * t.driveEff;
  const need = v => tankResistance(t, v, gradePct).total * v;
  if (tankResistance(t, 0.3, gradePct).total > tractionLimit(t, gradePct)) return 0;
  const vMax = t.topSpeedKmh / 3.6;
  if (need(vMax) <= pw) return t.topSpeedKmh;
  let lo = 0;
  let hi = vMax;
  if (need(0.3) > pw) return 0;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (need(mid) > pw) hi = mid; else lo = mid;
  }
  return lo * 3.6;
}

// Paletle tırmanılabilecek en dik eğim [%] (düşük hızda, tutunma sınırı): tan θ ≈ μ − crr (küçük açı yaklaşımı yerine tam çözüm)
export function maxGradePct(t) {
  // μ cos θ = crr cos θ + sin θ → tan θ = μ − crr
  return (TRACK_MU - t.trackCrr) * 100;
}

// Yakıt tüketimi [L/h] ve verilen hızla menzil [km]
export function fuelRate(t, powerKw) {
  return (Math.max(0, powerKw) * t.bsfc) / 1000 / DIESEL_DENSITY;
}
export function rangeKm(t, powerKw, kmh) {
  const lh = fuelRate(t, powerKw);
  return lh > 0 ? (t.fuelL / lh) * kmh : Infinity;
}

// Güç/ağırlık oranı
export function powerToWeight(t, powerKw) {
  return { kwPerT: powerKw / t.massT, hpPerT: (powerKw * 1.35962) / t.massT };
}

// Zaman adımı: v [m/s] → yeni v; motor gücü (kW), eğim, fren yok (rölantide yuvarlanma direnciyle yavaşlar)
export function stepTank(t, v, powerKw, gradePct, dt) {
  const m = t.massT * 1000 * 1.12; // dönen kütleler (paletler, makaralar) için eşdeğer kütle payı
  const f = tractiveForce(t, powerKw, v) - tankResistance(t, v, gradePct).total;
  let nv = v + (f / m) * dt;
  if (v > 0 && nv < 0 && powerKw <= 0) nv = 0;
  return Math.max(-2, Math.min(t.topSpeedKmh / 3.6, nv));
}
