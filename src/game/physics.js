// Oyunlar için DOM'suz araç geometrisi: bisiklet (tek iz) direksiyon modeli ve dönmüş dikdörtgen (OBB) çarpışması.
// Koordinatlar: x sağa, y ileri (metre); yön açısı ψ: 0 = +y yönü, pozitif = sağa (saat yönü) dönüş.
//   Bisiklet modeli: dψ/dt = v · tan δ / L,  dx/dt = v · sin ψ,  dy/dt = v · cos ψ
//   (δ: ön tekerlek direksiyon açısı, L: dingil mesafesi, v: hız; geri giderken v < 0)

export const STEER_MAX_DEG = 34; // park manevrasında ön tekerlek en çok ≈ 34°

// Hıza duyarlı direksiyon sınırı (otoyolda küçük açılar yeter, aracı kontrol etmek kolaylaşır)
export function steerLimit(vAbs, maxDeg = STEER_MAX_DEG, vRef = 9) {
  return ((maxDeg * Math.PI) / 180) / (1 + (vAbs / vRef) ** 2);
}

// Arka aks merkezli bisiklet modeli adımı; pose: { x, y, psi } (arka aks merkezi), L: dingil mesafesi
export function bicycleStep(pose, v, delta, L, dt) {
  const psi = pose.psi + ((v * Math.tan(delta)) / L) * dt;
  const mid = (pose.psi + psi) / 2;
  return { x: pose.x + v * Math.sin(mid) * dt, y: pose.y + v * Math.cos(mid) * dt, psi };
}

// Dönme yarıçapı (arka aks merkezine göre): R = L / tan δ
export function turnRadius(L, delta) {
  return Math.abs(delta) < 1e-6 ? Infinity : L / Math.tan(Math.abs(delta));
}

// Aracın gövde dikdörtgeni: merkez (cx, cy), yarı boyutlar, yön
export function carBox(pose, dims) {
  // dims: { length, width, rearOverhang } — pose arka aks merkezinde; gövde merkezi ileri kaydırılır
  const fwd = dims.length / 2 - dims.rearOverhang;
  return {
    cx: pose.x + fwd * Math.sin(pose.psi),
    cy: pose.y + fwd * Math.cos(pose.psi),
    hw: dims.width / 2,
    hl: dims.length / 2,
    psi: pose.psi,
  };
}

export function boxCorners(b) {
  const s = Math.sin(b.psi);
  const c = Math.cos(b.psi);
  // yerel eksenler: ileri f = (s, c), sağ r = (c, −s)
  const pts = [];
  for (const [kf, kr] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    pts.push([b.cx + kf * b.hl * s + kr * b.hw * c, b.cy + kf * b.hl * c - kr * b.hw * s]);
  }
  return pts;
}

// Ayırma ekseni teoremi (SAT): iki dikdörtgen çakışıyor mu?
export function boxesOverlap(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const bx of [a, b]) axes.push([Math.sin(bx.psi), Math.cos(bx.psi)], [Math.cos(bx.psi), -Math.sin(bx.psi)]);
  for (const [ax, ay] of axes) {
    let minA = Infinity; let maxA = -Infinity; let minB = Infinity; let maxB = -Infinity;
    for (const [x, y] of ca) { const p = x * ax + y * ay; minA = Math.min(minA, p); maxA = Math.max(maxA, p); }
    for (const [x, y] of cb) { const p = x * ax + y * ay; minB = Math.min(minB, p); maxB = Math.max(maxB, p); }
    if (maxA < minB || maxB < minA) return false;
  }
  return true;
}

// Nokta dikdörtgenin içinde mi (kenar payı tol)?
export function pointInBox(p, b, tol = 0) {
  const dx = p[0] - b.cx;
  const dy = p[1] - b.cy;
  const f = dx * Math.sin(b.psi) + dy * Math.cos(b.psi);
  const r = dx * Math.cos(b.psi) - dy * Math.sin(b.psi);
  return Math.abs(f) <= b.hl + tol && Math.abs(r) <= b.hw + tol;
}

// İki dikdörtgen arasındaki yaklaşık en kısa mesafe (köşe → dikdörtgen); park sensörü için
export function boxDistance(a, b) {
  if (boxesOverlap(a, b)) return 0;
  let d = Infinity;
  for (const [p, q] of [[a, b], [b, a]]) {
    for (const c of boxCorners(p)) {
      const dx = c[0] - q.cx;
      const dy = c[1] - q.cy;
      const f = Math.abs(dx * Math.sin(q.psi) + dy * Math.cos(q.psi)) - q.hl;
      const r = Math.abs(dx * Math.cos(q.psi) - dy * Math.sin(q.psi)) - q.hw;
      d = Math.min(d, Math.hypot(Math.max(0, f), Math.max(0, r)));
    }
  }
  return d;
}

// Açı farkı (−π..π)
export function angleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

// Tekrarlanabilir rastgele sayı (testler için)
export function rng(seed = 1) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Oyuncu aracı ölçüleri (kırmızı coupe) — 3D model ile aynı
export const CAR_DIMS = { length: 4.55, width: 1.96, wheelbase: 2.65, rearOverhang: 0.9, height: 1.22 };
