// Kırmızı spor coupe çizimi (kendi tasarımımız; marka logosu, amblem veya yazı yoktur).
// Ölçüler metre cinsindendir ve ppm (metre başına piksel) ile ölçeklenir.
// Yan görünüm: orijin = aracın ortası, yer seviyesi (y=0); yukarı negatif (canvas).
import { TAU } from '../core/math.js';

export const COUPE = {
  length: 4.55, height: 1.22, width: 1.96, wheelbase: 2.65,
  rearAxle: -1.38, frontAxle: 1.27, wheelR: 0.335, trackRear: 1.64,
};

const RED = '#d4141c';
const RED_DARK = '#7d080d';
const RED_LIGHT = '#ff5a52';

// Bir jant + lastik. angle: tekerlek dönüş açısı; edge: tahrik vurgusu rengi (veya null)
export function drawSportWheel(ctx, x, y, r, angle, edge = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#131519';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.stroke();
  }
  // Jant
  const rr = r * 0.68;
  const g = ctx.createRadialGradient(-rr * 0.3, -rr * 0.3, rr * 0.1, 0, 0, rr);
  g.addColorStop(0, '#dadfe5');
  g.addColorStop(1, '#6d7681');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill();
  // Fren kaliperi (dönmez)
  ctx.fillStyle = '#e8b400';
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.86, -2.4, -1.5); ctx.arc(0, 0, rr * 0.55, -1.5, -2.4, true); ctx.closePath(); ctx.fill();
  // 5 kollu jant (döner)
  ctx.rotate(angle);
  ctx.fillStyle = '#2b3036';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-rr * 0.09, -rr * 0.18);
    ctx.lineTo(-rr * 0.15, -rr * 0.95);
    ctx.lineTo(rr * 0.15, -rr * 0.95);
    ctx.lineTo(rr * 0.09, -rr * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#c3c9d1';
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

// Yan görünüm gövdesi (tekerlekler hariç). Araç sağa (ileri) bakar.
// opts: { ppm, brake, reverse, pitch }
export function drawCoupeSide(ctx, opts) {
  const { ppm, brake = false, reverse = false } = opts;
  const P = (x, h) => [x * ppm, -h * ppm];
  const m = (x, h) => ctx.moveTo(...P(x, h));
  const l = (x, h) => ctx.lineTo(...P(x, h));
  const q = (cx, ch, x, h) => ctx.quadraticCurveTo(...P(cx, ch), ...P(x, h));
  const c = (a, b, cc, d, x, h) => ctx.bezierCurveTo(...P(a, b), ...P(cc, d), ...P(x, h));
  const { rearAxle: xr, frontAxle: xf } = COUPE;
  const archR = 0.43;
  const archY = 0.34;

  ctx.save();
  // Gölge
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 2.35 * ppm, 0.12 * ppm, 0, 0, TAU);
  ctx.fill();

  // Ana gövde
  const body = () => {
    ctx.beginPath();
    m(-2.2, 0.2);
    l(-2.27, 0.5);
    q(-2.3, 0.8, -2.18, 0.9);
    l(-2.3, 0.97); // ördek kuyruğu spoyler
    q(-1.95, 0.98, -1.55, 1.04);
    c(-1.1, 1.13, -0.75, 1.23, -0.3, 1.23);
    q(0.1, 1.22, 0.3, 1.16);
    l(0.98, 0.92);
    c(1.4, 0.88, 1.8, 0.84, 2.05, 0.76);
    q(2.3, 0.68, 2.29, 0.5);
    l(2.27, 0.27);
    q(2.24, 0.17, 2.1, 0.16);
    l(xf + archR, 0.16);
    ctx.arc(...P(xf, archY), archR * ppm, 0, Math.PI, true);
    l(xr + archR, 0.17);
    ctx.arc(...P(xr, archY), archR * ppm, 0, Math.PI, true);
    l(-2.12, 0.18);
    ctx.closePath();
  };
  const grd = ctx.createLinearGradient(0, -1.25 * ppm, 0, 0);
  grd.addColorStop(0, RED_LIGHT);
  grd.addColorStop(0.35, RED);
  grd.addColorStop(1, RED_DARK);
  body();
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#3a0306';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.save();
  body();
  ctx.clip();
  // Omuz parlaması
  ctx.strokeStyle = 'rgba(255,190,180,0.55)';
  ctx.lineWidth = Math.max(1, 0.025 * ppm);
  ctx.beginPath(); m(-2.1, 0.78); c(-1.2, 0.86, 0.4, 0.84, 2.1, 0.7); ctx.stroke();
  // Alt marşpiyel (siyah)
  ctx.fillStyle = '#1a1c20';
  ctx.beginPath(); m(-1.0, 0.16); l(0.85, 0.16); l(0.82, 0.27); l(-0.95, 0.29); ctx.closePath(); ctx.fill();
  // Yan hava girişi
  ctx.fillStyle = '#16181c';
  ctx.beginPath(); m(-0.95, 0.45); q(-0.6, 0.72, -0.45, 0.74); l(-0.55, 0.47); ctx.closePath(); ctx.fill();
  // Kapı çizgisi
  ctx.strokeStyle = 'rgba(40,0,3,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath(); m(0.78, 0.92); l(0.72, 0.3); m(-0.42, 1.0); l(-0.5, 0.33); ctx.stroke();
  // Ön difüzör / splitter
  ctx.fillStyle = '#131519';
  ctx.beginPath(); m(1.75, 0.16); l(2.28, 0.16); l(2.3, 0.22); l(1.8, 0.24); ctx.closePath(); ctx.fill();
  // Arka difüzör
  ctx.beginPath(); m(-2.25, 0.18); l(-1.85, 0.18); l(-1.85, 0.3); l(-2.25, 0.36); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Camlar
  ctx.beginPath();
  m(-1.25, 1.0);
  c(-0.95, 1.1, -0.6, 1.17, -0.3, 1.17);
  q(0.05, 1.16, 0.22, 1.11);
  l(0.83, 0.93);
  l(-1.1, 0.9);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, -1.18 * ppm, 0, -0.9 * ppm);
  wg.addColorStop(0, '#2b3a4b');
  wg.addColorStop(1, '#0d131a');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = '#0a0c0f';
  ctx.lineWidth = Math.max(1.5, 0.02 * ppm);
  ctx.stroke();
  // B direği
  ctx.beginPath(); m(-0.42, 1.17); l(-0.38, 0.91); ctx.stroke();
  // Cam yansıması
  ctx.strokeStyle = 'rgba(200,225,255,0.25)';
  ctx.lineWidth = Math.max(1, 0.03 * ppm);
  ctx.beginPath(); m(-0.15, 1.12); l(0.3, 0.98); ctx.stroke();
  // Ayna
  ctx.fillStyle = RED_DARK;
  ctx.beginPath(); m(0.62, 0.98); q(0.75, 1.06, 0.82, 0.98); l(0.7, 0.95); ctx.closePath(); ctx.fill();
  // Far (ince)
  ctx.fillStyle = '#f4f7fb';
  ctx.beginPath(); m(1.95, 0.74); q(2.18, 0.7, 2.25, 0.6); l(2.12, 0.62); q(2.02, 0.68, 1.92, 0.7); ctx.closePath(); ctx.fill();
  // Stop lambası
  ctx.fillStyle = brake ? '#ff2b2b' : '#8e0b0b';
  if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 12; }
  ctx.beginPath(); ctx.ellipse(...P(-2.24, 0.78), 0.035 * ppm, 0.06 * ppm, 0, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  if (reverse) {
    ctx.fillStyle = '#fffef8';
    ctx.beginPath(); ctx.ellipse(...P(-2.25, 0.62), 0.03 * ppm, 0.04 * ppm, 0, 0, TAU); ctx.fill();
  }
  // Egzoz ucu
  ctx.fillStyle = '#9aa3ad';
  ctx.beginPath(); ctx.ellipse(...P(-2.23, 0.26), 0.03 * ppm, 0.05 * ppm, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// Arkadan görünüş. (cx, groundY) yerdeki merkez; ppm ölçek. opts: { brake, reverse, wheelSpin, steerLean }
export function drawCoupeRear(ctx, cx, groundY, ppm, opts = {}) {
  const { brake = false, reverse = false, roll = 0 } = opts;
  const w = COUPE.width / 2;
  const P = (x, h) => [cx + x * ppm, groundY - h * ppm];
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(roll);
  ctx.translate(-cx, -groundY);
  // Gölge
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, groundY + 2, (w + 0.15) * ppm, 0.1 * ppm, 0, 0, TAU); ctx.fill();
  // Lastikler
  ctx.fillStyle = '#131519';
  for (const s of [-1, 1]) {
    const [x, y] = P(s * (COUPE.trackRear / 2), 0.33);
    ctx.beginPath(); ctx.roundRect(x - 0.15 * ppm, y - 0.33 * ppm, 0.3 * ppm, 0.66 * ppm, 0.06 * ppm); ctx.fill();
  }
  // Gövde
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(...P(-w + 0.05, 0.2));
    ctx.lineTo(...P(-w, 0.55));
    ctx.quadraticCurveTo(...P(-w - 0.02, 0.86), ...P(-w + 0.18, 0.92));
    ctx.lineTo(...P(-0.55, 0.98));
    ctx.quadraticCurveTo(...P(-0.5, 1.2), ...P(-0.25, 1.23));
    ctx.lineTo(...P(0.25, 1.23));
    ctx.quadraticCurveTo(...P(0.5, 1.2), ...P(0.55, 0.98));
    ctx.lineTo(...P(w - 0.18, 0.92));
    ctx.quadraticCurveTo(...P(w + 0.02, 0.86), ...P(w, 0.55));
    ctx.lineTo(...P(w - 0.05, 0.2));
    ctx.closePath();
  };
  const grd = ctx.createLinearGradient(0, groundY - 1.25 * ppm, 0, groundY);
  grd.addColorStop(0, RED_LIGHT);
  grd.addColorStop(0.4, RED);
  grd.addColorStop(1, RED_DARK);
  body();
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = '#3a0306';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Arka cam
  ctx.fillStyle = '#121a24';
  ctx.beginPath();
  ctx.moveTo(...P(-0.47, 1.0));
  ctx.quadraticCurveTo(...P(-0.42, 1.17), ...P(-0.22, 1.19));
  ctx.lineTo(...P(0.22, 1.19));
  ctx.quadraticCurveTo(...P(0.42, 1.17), ...P(0.47, 1.0));
  ctx.closePath();
  ctx.fill();
  // Spoyler çizgisi
  ctx.strokeStyle = '#4a0408';
  ctx.lineWidth = Math.max(1.5, 0.025 * ppm);
  ctx.beginPath(); ctx.moveTo(...P(-w + 0.2, 0.93)); ctx.lineTo(...P(w - 0.2, 0.93)); ctx.stroke();
  // Yuvarlak çift stop lambaları
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) {
      const [x, y] = P(s * (w - 0.2 - k * 0.2), 0.75);
      ctx.fillStyle = '#2a0204';
      ctx.beginPath(); ctx.arc(x, y, 0.085 * ppm, 0, TAU); ctx.fill();
      ctx.fillStyle = brake ? '#ff2b2b' : '#a00d0d';
      if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 16; }
      ctx.beginPath(); ctx.arc(x, y, 0.065 * ppm, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  if (reverse) {
    ctx.fillStyle = '#fffef8';
    const [x, y] = P(0, 0.55);
    ctx.fillRect(x - 0.12 * ppm, y - 0.02 * ppm, 0.24 * ppm, 0.04 * ppm);
  }
  // Difüzör ve egzozlar
  ctx.fillStyle = '#16181c';
  ctx.beginPath();
  ctx.moveTo(...P(-w + 0.1, 0.2)); ctx.lineTo(...P(w - 0.1, 0.2)); ctx.lineTo(...P(w - 0.2, 0.4)); ctx.lineTo(...P(-w + 0.2, 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9aa3ad';
  for (const x of [-0.42, -0.28, 0.28, 0.42]) {
    const [px, py] = P(x, 0.3);
    ctx.beginPath(); ctx.arc(px, py, 0.05 * ppm, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2d31';
    ctx.beginPath(); ctx.arc(px, py, 0.032 * ppm, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9aa3ad';
  }
  ctx.restore();
}
