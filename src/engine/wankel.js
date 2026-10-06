// Wankel (döner) motor geometrisi (DOM'suz).
// Gövde: epitrokoid  x = e·cos3t + R·cos t,  y = e·sin3t + R·sin t
// Rotor merkezi eksantrik mil açısı φ ile e·(cosφ, sinφ) üzerinde döner; rotorun kendi dönüşü φ/3'tür.
// Böylece rotorun 3 köşesi (apeks) her an gövde üzerinde kalır.
// Çevrim açısı α (0–720) ile mil açısı: bir yüz bir 4 zamanlı çevrimi 1080° mil dönüşünde tamamlar → φ = 1,5·α + sabit.
// Yerleşim (matematik koordinatı): portlar ψ = 270° tarafında (α = 0, bindirme ÜÖN), bujiler ψ = 90° tarafında (α = 360).
import { wrap, degToRad } from '../core/math.js';

export const WANKEL_K = 6.7; // R/e oranı (gerçek motorlarda ≈ 6,5–7)

export function housingPoint(t, R = 1, e = R / WANKEL_K) {
  return [e * Math.cos(3 * t) + R * Math.cos(t), e * Math.sin(3 * t) + R * Math.sin(t)];
}

// Yüz 0'ın çevrim açısından mil açısı [derece]
export function shaftAngleFromAlpha(alpha0) {
  return wrap(1.5 * alpha0 + 630, 1080);
}

// Yüz j'nin çevrim açısı (mil açısı φ, derece)
export function faceAlpha(phiDeg, j) {
  const psi = phiDeg / 3 + 120 * j + 60;
  return wrap(2 * psi - 540, 720);
}

// Rotor merkezi ve apeksler (radyan cinsinden açı)
export function rotorState(phiDeg, R = 1, e = R / WANKEL_K) {
  const phi = degToRad(phiDeg);
  const center = [e * Math.cos(phi), e * Math.sin(phi)];
  const apexes = [0, 1, 2].map(j => {
    const t = phi / 3 + (2 * Math.PI * j) / 3;
    return [center[0] + R * Math.cos(t), center[1] + R * Math.sin(t)];
  });
  return { center, apexes, rot: phi / 3 };
}

// Rotor yüzü (kanat) eğrisi: iki apeks arasında dışa doğru şişkin ikinci derece eğri.
// bulge: kiriş ortasından şişkinlik (R biriminde)
export const FLANK_BULGE = 0.17; // ölü noktada gövdeyle ≈0,03R boşluk; görsel sıkıştırma oranı ≈ 9
export function flankControl(a, b, center, bulge = FLANK_BULGE) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  let nx = mx - center[0];
  let ny = my - center[1];
  const n = Math.hypot(nx, ny) || 1;
  nx /= n; ny /= n;
  // İkinci derece Bezier'in tepesi kontrol noktasının yarısı kadar şişer
  return [mx + nx * bulge * 2, my + ny * bulge * 2];
}

// Odacık j: gövde yayı (apeks j → j+1) + rotor kanadı. Çokgen noktaları döner.
export function chamberPolygon(phiDeg, j, R = 1, e = R / WANKEL_K, n = 40) {
  const phi = degToRad(phiDeg);
  const t0 = phi / 3 + (2 * Math.PI * j) / 3;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(housingPoint(t0 + (i / n) * (2 * Math.PI / 3), R, e));
  const { center, apexes } = rotorState(phiDeg, R, e);
  const a = apexes[j];
  const b = apexes[(j + 1) % 3];
  const c = flankControl(a, b, center);
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    pts.push([
      (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0],
      (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1],
    ]);
  }
  return pts;
}

export function polygonArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export function polygonCentroid(pts) {
  let x = 0;
  let y = 0;
  for (const p of pts) { x += p[0]; y += p[1]; }
  return [x / pts.length, y / pts.length];
}
