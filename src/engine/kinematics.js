// Krank-biyel mekanizması kinematiği (DOM'suz).
// θ: krank açısı [rad], ÜÖN'den itibaren. r = strok/2 (krank yarıçapı), l = biyel boyu, λ = r/l.
//   Piston yolu (ÜÖN'den aşağı):  x(θ) = r(1 − cosθ) + l − √(l² − r²·sin²θ)
//   dx/dθ = r·sinθ + r²·sinθ·cosθ / √(l² − r²·sin²θ)
//   Hacim: V(θ) = Vc + A·x(θ),  Vc = Vd / (ε − 1)
//   Gaz kuvvetinden krank torku (sanal iş): T = F · dx/dθ

export function engineGeometry(engine) {
  const bore = engine.bore / 1000;
  const stroke = engine.stroke / 1000;
  const l = engine.conrod / 1000;
  const r = stroke / 2;
  const area = (Math.PI * bore * bore) / 4;
  const vd = area * stroke; // tek silindir süpürme hacmi [m³]
  const vc = vd / (engine.compressionRatio - 1); // yanma odası (ölü) hacim [m³]
  // İleri-geri giden kütle (piston + pim + segman + biyelin ~1/3'ü) — çapın küpüyle ölçeklenen tahmin
  // Wankel'de ileri-geri giden kütle yoktur (rotor döner)
  const mRec = engine.type === 'wankel' ? 0 : 1.5e-6 * engine.bore ** 3 * (engine.type === 'diesel' ? 1.3 : 1);
  return {
    bore, stroke, r, l, lambda: r / l, area, vd, vc,
    // vdTotalEq: tork hesabı için 4 zamanlı eşdeğer hacim (Wankel'de 2 × rotor × odacık hacmi)
    vdTotal: engine.vdTotalEq ? engine.vdTotalEq * 1e-6 : vd * engine.cylinders,
    cylinders: engine.cylinders,
    mRec,
  };
}

export function pistonPosition(g, theta) {
  const s = Math.sin(theta);
  return g.r * (1 - Math.cos(theta)) + g.l - Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

export function pistonDxDTheta(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return g.r * s + (g.r * g.r * s * c) / Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

export function pistonD2xDTheta2(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const S = Math.sqrt(g.l * g.l - g.r * g.r * s * s);
  const r2 = g.r * g.r;
  return g.r * c + (r2 * Math.cos(2 * theta)) / S + (r2 * r2 * s * s * c * c) / (S * S * S);
}

export function cylinderVolume(g, theta) {
  return g.vc + g.area * pistonPosition(g, theta);
}

// Biyel açısı β (silindir eksenine göre): sinβ = λ·sinθ
export function conrodAngle(g, theta) {
  return Math.asin(g.lambda * Math.sin(theta));
}

// Piston hızı [m/s] (ω sabitken): v = ω · dx/dθ
export function pistonVelocity(g, theta, omega) {
  return omega * pistonDxDTheta(g, theta);
}

// Ortalama piston hızı [m/s] = 2 · strok · n/60
export function meanPistonSpeed(g, rpm) {
  return (2 * g.stroke * rpm) / 60;
}

// Silindir basıncından (Pa) krank torku [Nm]. pCase: karter basıncı.
export function gasTorque(g, theta, pressure, pCase = 101325) {
  return (pressure - pCase) * g.area * pistonDxDTheta(g, theta);
}

// İleri-geri giden kütlenin atalet torku [Nm] (ω sabit): F = −m·a, a = ω²·d²x/dθ²
export function inertiaTorque(g, theta, omega) {
  return -g.mRec * omega * omega * pistonD2xDTheta2(g, theta) * pistonDxDTheta(g, theta);
}
