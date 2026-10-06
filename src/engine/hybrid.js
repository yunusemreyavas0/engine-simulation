// Paralel hibrit: krank miline bağlı elektrik motoru (DOM'suz).
//  - Gaz pedalıyla destek torku: T_EM = gaz · T_sınır(n) · f(SOC)   (SOC düşükse destek azalır)
//  - Yavaşlarken/frende rejeneratif tork: T_rejen = −oran · T_rejen_sınır(n)
//  - Batarya: dE/dt = −P_elektrik;  motor modunda P_elek = T·ω/η, jeneratör modunda P_elek = T·ω·η
import { clamp, rpmToRadS } from '../core/math.js';
import { motorTorqueLimit, regenTorqueLimit } from './electric.js';

export const HYBRID_EFF = 0.9; // motor + inverter + batarya toplam verimi (temsili, tek yön)
export const SOC_MIN = 0.2; // bu doluluk altında destek kademeli kesilir
export const SOC_MAX = 0.9; // bu doluluk üstünde rejenerasyon kesilir

export function assistTorque(h, rpm, throttle, soc = 0.6) {
  if (rpm > h.maxRpm) return 0;
  const f = clamp((soc - SOC_MIN * 0.5) / (SOC_MIN * 0.5), 0, 1);
  return clamp(throttle, 0, 1) * motorTorqueLimit(h, rpm) * f;
}

// demand: 0…1 (motor freni/fren pedalı isteği) → negatif tork
export function regenTorque(h, rpm, demand, soc = 0.6) {
  const f = clamp((SOC_MAX + 0.05 - soc) / 0.05, 0, 1);
  return -clamp(demand, 0, 1) * regenTorqueLimit(h, rpm) * f;
}

// Elektriksel güç [W] (pozitif: bataryadan çekilen)
export function electricPower(torque, rpm) {
  const pm = torque * rpmToRadS(rpm);
  return pm >= 0 ? pm / HYBRID_EFF : pm * HYBRID_EFF;
}

// Yeni doluluk oranı
export function updateSoc(h, soc, torque, rpm, dt) {
  const eJ = h.batteryKwh * 3.6e6;
  return clamp(soc - (electricPower(torque, rpm) * dt) / eJ, 0, 1);
}
