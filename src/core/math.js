// Genel matematik yardımcıları (DOM'suz).

export const TAU = Math.PI * 2;
export const G = 9.81; // yerçekimi ivmesi [m/s²]
export const P_ATM = 101325; // atmosfer basıncı [Pa]

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function degToRad(d) {
  return (d * Math.PI) / 180;
}

export function radToDeg(r) {
  return (r * 180) / Math.PI;
}

// Açıyı [0, period) aralığına getirir.
export function wrap(x, period) {
  const r = x % period;
  return r < 0 ? r + period : r;
}

// d/dk (devir/dakika) ↔ rad/s
export function rpmToRadS(rpm) {
  return (rpm * TAU) / 60;
}

export function radSToRpm(w) {
  return (w * 60) / TAU;
}

// Parçalı doğrusal ara değerleme. table: [[x0, y0], [x1, y1], ...] (x artan)
export function interp1(table, x) {
  const n = table.length;
  if (x <= table[0][0]) return table[0][1];
  if (x >= table[n - 1][0]) return table[n - 1][1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid][0] <= x) lo = mid;
    else hi = mid;
  }
  const [x0, y0] = table[lo];
  const [x1, y1] = table[hi];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// Gauss eleme ile A·x = b çözümü (kısmi pivotlama). A: n×n dizi, b: n.
// Tekil (çözümsüz/belirsiz) sistemde null döner.
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Birinci dereceden gecikme (alçak geçiren filtre) adımı: hedefe τ zaman sabitiyle yaklaşır.
export function approach(current, target, tau, dt) {
  if (tau <= 0) return target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}
