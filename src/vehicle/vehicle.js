// Araç boyuna dinamiği yardımcıları (DOM'suz).
//  Aerodinamik direnç: F_a = ½·ρ·Cd·A·v²   (ρ = 1,2 kg/m³)
//  Yuvarlanma direnci: F_r = Crr·m·g·cosθ
//  Eğim direnci:       F_e = m·g·sinθ
//  Lastik çekişi (sadeleştirilmiş Pacejka "sihirli formül"):
//        F_x = μ·N·sin(C·atan(B·s)),  B = 12, C = 1,5  →  tepe ≈ %14 kaymada, tam patinajda ≈ %79
//  Ağırlık transferi: ΔN = m·a·h / L (hızlanırken arka aksa)
import { G, clamp } from '../core/math.js';
import { tireRadius } from '../../data/vehicles.js';

export const RHO_AIR = 1.2;
export const TIRE_B = 12;
export const TIRE_C = 1.5;

export function aeroDrag(veh, v) {
  return 0.5 * RHO_AIR * veh.cd * veh.area * v * Math.abs(v);
}

export function rollingResistance(veh, v, gradeRad = 0) {
  return veh.crr * veh.mass * G * Math.cos(gradeRad) * Math.tanh(v / 0.3);
}

export function gradeForce(veh, gradeRad) {
  return veh.mass * G * Math.sin(gradeRad);
}

export function tireForceFactor(slip) {
  return Math.sin(TIRE_C * Math.atan(TIRE_B * slip));
}

// d(faktör)/d(kayma)
export function tireForceSlope(slip) {
  const x = TIRE_B * slip;
  return (Math.cos(TIRE_C * Math.atan(x)) * TIRE_C * TIRE_B) / (1 + x * x);
}

export function slipRatio(wheelSpeed, v) {
  const den = Math.max(Math.abs(v), Math.abs(wheelSpeed), 1.0);
  return (wheelSpeed - v) / den;
}

// Tahrik aksı (ve tahriksiz aks) normal yükleri [N]
export function axleLoads(veh, accel, gradeRad = 0) {
  const W = veh.mass * G * Math.cos(gradeRad);
  const transfer = (veh.mass * accel * veh.cgHeight) / veh.wheelbase;
  const front = clamp(W * veh.weightFront - transfer, 0.05 * W, W);
  const rear = W - front;
  if (veh.drive === 'AWD') return { drive: W, other: 0, front, rear };
  if (veh.drive === 'RWD') return { drive: rear, other: front, front, rear };
  return { drive: front, other: rear, front, rear };
}

export function wheelRadiusOf(veh) {
  return tireRadius(veh.tire);
}

// Tahrik eden tekerleklerin toplam ataleti
export function driveWheelInertia(veh) {
  return veh.wheelInertia * (veh.drive === 'AWD' ? 4 : 2);
}

// Fren kuvvetinin tahrik aksına düşen payı (ön %65 / arka %35)
export function brakeShareDrive(veh) {
  if (veh.drive === 'AWD') return 1;
  return veh.drive === 'RWD' ? 0.35 : 0.65;
}

// Sabit hızda gereken çekiş kuvveti (düz yol)
export function roadLoad(veh, v, gradeRad = 0) {
  return aeroDrag(veh, v) + rollingResistance(veh, v, gradeRad) + gradeForce(veh, gradeRad);
}
