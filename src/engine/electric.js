// Elektrik motoru (kalıcı mıknatıslı senkron motor, PMSM) modeli (DOM'suz).
//  - Temel devir: ω_b = P_maks / T_maks
//  - Sabit tork bölgesi (ω ≤ ω_b): T_sınır = T_maks  (akım sınırı)
//  - Sabit güç bölgesi (ω > ω_b): T_sınır = P_maks / ω  (gerilim sınırı, alan zayıflatma)
//  - Rejeneratif fren: T_rejen = min(T_rejen_maks, P_rejen_maks / ω), çok düşük devirde azalır
//  - Kayıplar: bakır k_c·T² + demir k_i·ω^1,5 + sürtünme k_f·ω + inverter (%1·|P| + 200 W)
//  - Elektriksel frekans: f_e = p · n / 60 (p: kutup çifti sayısı)
//  - 3 faz akım: i_a = I·cos(θ_e), i_b = I·cos(θ_e − 120°), i_c = I·cos(θ_e − 240°)
import { rpmToRadS, clamp, TAU } from '../core/math.js';

export const K_COPPER = 0.052; // W/(Nm)²
export const K_IRON = 0.141; // W/(rad/s)^1,5
export const K_FRICTION = 1.0; // W/(rad/s)
export const TORQUE_CONSTANT = 0.69; // Nm/A (faz akımı tepe değeri başına, temsili)

export function baseSpeedRpm(m) {
  return (m.peakPowerKw * 1000) / rpmToRadS(1) / m.peakTorque;
}

export function motorTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  if (w < 1e-6) return m.peakTorque;
  return Math.min(m.peakTorque, (m.peakPowerKw * 1000) / w);
}

export function regenTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const fade = clamp(Math.abs(rpm) / 300, 0, 1); // çok düşük devirde rejenerasyon söner
  if (w < 1e-6) return 0;
  return Math.min(m.regenTorque, (m.regenPowerKw * 1000) / w) * fade;
}

// pedal: −1 (tam rejeneratif fren) … +1 (tam gaz)
export function commandedTorque(m, rpm, pedal) {
  const u = clamp(pedal, -1, 1);
  return u >= 0 ? u * motorTorqueLimit(m, rpm) : u * regenTorqueLimit(m, rpm);
}

export function motorLosses(m, torque, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const copper = K_COPPER * torque * torque;
  const iron = K_IRON * w ** 1.5;
  const friction = K_FRICTION * w;
  const pMech = torque * w;
  const inverter = Math.abs(torque) > 0.5 || w > 1 ? 0.01 * Math.abs(pMech) + 200 : 0;
  return { copper, iron, friction, inverter, total: copper + iron + friction + inverter };
}

// Çalışma noktası: mekanik güç, batarya gücü, verim, akımlar.
export function motorOperatingPoint(m, rpm, pedal) {
  const torque = commandedTorque(m, rpm, pedal);
  const w = rpmToRadS(rpm);
  const pMech = torque * w; // + motor, − jeneratör
  const loss = motorLosses(m, torque, rpm);
  const pBattery = pMech + loss.total; // bataryadan çekilen (+) / bataryaya giden (−)
  let efficiency = 0;
  if (pMech > 1) efficiency = pMech / pBattery;
  else if (pMech < -1) efficiency = pBattery < 0 ? -pBattery / -pMech : 0;
  const base = baseSpeedRpm(m);
  return {
    rpm,
    torque,
    pMech,
    pBattery,
    loss,
    efficiency,
    batteryCurrent: pBattery / m.batteryV,
    phaseCurrent: Math.abs(torque) / TORQUE_CONSTANT,
    elecFreq: (m.polePairs * Math.abs(rpm)) / 60,
    region: Math.abs(rpm) <= base ? 'sabittork' : 'sabitguc',
    regen: pMech < -1,
  };
}

// Faz akımları. thetaMech: rotor mekanik açısı [rad]. Motor modunda akım vektörü rotor akısının
// 90° (elektriksel) önündedir; rejeneratif modda 90° gerisindedir.
export function phaseCurrents(m, thetaMech, current, regen = false) {
  const thetaE = m.polePairs * thetaMech + (regen ? -Math.PI / 2 : Math.PI / 2);
  return {
    thetaE,
    a: current * Math.cos(thetaE),
    b: current * Math.cos(thetaE - TAU / 3),
    c: current * Math.cos(thetaE - (2 * TAU) / 3),
  };
}

// Üç bobinin manyetik alan vektörlerinin toplamı (elektriksel açı düzleminde).
// Bobin eksenleri 0°, 120°, 240°. Sonuç: büyüklük 1,5·I, açı θ_e → dönen alan.
export function statorFieldVector(ia, ib, ic) {
  const x = ia + ib * Math.cos(TAU / 3) + ic * Math.cos((2 * TAU) / 3);
  const y = ib * Math.sin(TAU / 3) + ic * Math.sin((2 * TAU) / 3);
  return { x, y, mag: Math.hypot(x, y), angle: Math.atan2(y, x) };
}
