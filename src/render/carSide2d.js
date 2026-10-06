// BİRLİKTE sayfası için araca göre 2D araç çizimleri (yan ve arka görünüm), 3D modelle aynı gövde profillerinden.
// Yan görünüm: orijin = aracın ortası, yer seviyesi y = 0, yukarı negatif (canvas). Logo/amblem yok.
import { TAU } from '../core/math.js';
import { BODY_PROFILES, profileAt, roofFactor } from '../../data/carStyles.js';

const hex = c => `#${c.toString(16).padStart(6, '0')}`;
function shade(c, k) {
  const r = Math.min(255, Math.max(0, ((c >> 16) & 255) * k));
  const g = Math.min(255, Math.max(0, ((c >> 8) & 255) * k));
  const b = Math.min(255, Math.max(0, (c & 255) * k));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Yan görünüm geometrisi (metre): x = −L/2 … +L/2 (ön sağda), y yukarı
export function sideGeometry(st) {
  const P = BODY_PROFILES[st.type] || BODY_PROFILES.hatch;
  const L = st.length;
  const H = st.height;
  const xr = -L / 2;
  const axR = xr + st.rearOverhang;
  const axF = axR + st.wheelbase;
  const archR = st.wheelR + 0.05;
  const bottom = x => {
    let zb = st.clearance;
    for (const ax of [axR, axF]) { const d = Math.abs(x - ax); if (d < archR) zb = Math.max(zb, st.wheelR + Math.sqrt(archR * archR - d * d) * 0.98); }
    return zb;
  };
  const N = 60;
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = xr + u * L;
    top.push([x, profileAt(P.top, u) * H]);
    bot.push([x, Math.min(bottom(x), profileAt(P.top, u) * H - 0.12)]);
  }
  const [urb, , , ufb] = P.gh;
  const glass = [];
  for (let i = 0; i <= 30; i++) {
    const u = urb + (i / 30) * (ufb - urb);
    const zb = profileAt(P.top, u) * H;
    glass.push([xr + u * L, zb + (H - zb) * roofFactor(P.gh, u)]);
  }
  return { P, L, H, xr, axR, axF, top, bot, glass };
}

export function drawCarSide2D(ctx, st, { ppm, brake = false, reverse = false }) {
  const G = sideGeometry(st);
  const X = x => x * ppm;
  const Y = y => -y * ppm;
  ctx.save();
  // gölge
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, (G.L / 2) * ppm * 1.02, 0.12 * ppm, 0, 0, TAU); ctx.fill();
  // gövde
  const body = new Path2D();
  G.top.forEach(([x, y], i) => (i ? body.lineTo(X(x), Y(y)) : body.moveTo(X(x), Y(y))));
  for (let i = G.bot.length - 1; i >= 0; i--) body.lineTo(X(G.bot[i][0]), Y(G.bot[i][1]));
  body.closePath();
  const gr = ctx.createLinearGradient(0, Y(G.H * 0.7), 0, Y(0.1));
  gr.addColorStop(0, shade(st.color, 1.35));
  gr.addColorStop(0.45, hex(st.color));
  gr.addColorStop(1, shade(st.color, 0.55));
  ctx.fillStyle = gr;
  ctx.fill(body);
  ctx.strokeStyle = shade(st.color, 0.4);
  ctx.lineWidth = 1.2;
  ctx.stroke(body);
  // cam evi (camlar + boyalı çerçeve)
  const roof = new Path2D();
  G.glass.forEach(([x, y], i) => (i ? roof.lineTo(X(x), Y(y)) : roof.moveTo(X(x), Y(y))));
  roof.closePath();
  ctx.fillStyle = hex(st.color);
  ctx.fill(roof);
  const inset = new Path2D();
  const gl = G.glass;
  gl.forEach(([x, y], i) => {
    const xx = X(x + (i < gl.length / 2 ? 0.05 : -0.05));
    const yy = Y(y - 0.05);
    if (i) inset.lineTo(xx, yy); else inset.moveTo(xx, yy);
  });
  inset.closePath();
  const gg = ctx.createLinearGradient(0, Y(G.H), 0, Y(G.H * 0.6));
  gg.addColorStop(0, '#2b3a4c');
  gg.addColorStop(1, '#0d141c');
  ctx.fillStyle = gg;
  ctx.fill(inset);
  // B direği
  const ub = G.P.gh[1] + (G.P.gh[2] - G.P.gh[1]) * 0.55;
  const bx = X(G.xr + ub * G.L);
  ctx.fillStyle = hex(st.color);
  ctx.fillRect(bx - 0.04 * ppm, Y(G.H), 0.08 * ppm, (G.H - profileAt(G.P.top, ub) * G.H) * ppm);
  // kapı çizgisi + kolu + eşik
  ctx.strokeStyle = shade(st.color, 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(bx, Y(profileAt(G.P.top, ub) * G.H)); ctx.lineTo(bx, Y(st.clearance + 0.15)); ctx.stroke();
  ctx.fillStyle = '#16181c';
  ctx.fillRect(X(G.axR + st.wheelR + 0.1), Y(st.clearance + 0.08), (st.wheelbase - 2 * st.wheelR - 0.2) * ppm, 0.07 * ppm);
  ctx.fillRect(bx + 0.12 * ppm, Y(profileAt(G.P.top, 0.5) * G.H - 0.1), 0.14 * ppm, 0.03 * ppm);
  // farlar ve stoplar
  const fx = G.xr + G.L;
  const fy = profileAt(G.P.top, 0.97) * G.H - 0.06;
  ctx.fillStyle = '#eef5ff';
  ctx.beginPath(); ctx.ellipse(X(fx - 0.12), Y(fy), 0.12 * ppm, 0.04 * ppm, -0.25, 0, TAU); ctx.fill();
  const ty = profileAt(G.P.top, 0.03) * G.H - 0.08;
  ctx.fillStyle = brake ? '#ff2b2b' : '#a00d0d';
  if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 14; }
  ctx.fillRect(X(G.xr - 0.01), Y(ty + 0.04), 0.1 * ppm, 0.08 * ppm);
  ctx.shadowBlur = 0;
  if (reverse) { ctx.fillStyle = '#fffef8'; ctx.fillRect(X(G.xr - 0.01), Y(st.clearance + 0.3), 0.06 * ppm, 0.04 * ppm); }
  // ayna
  ctx.fillStyle = hex(st.color);
  const mu = G.P.gh[3] - 0.035;
  ctx.fillRect(X(G.xr + mu * G.L) - 0.08 * ppm, Y(profileAt(G.P.top, mu) * G.H + 0.12), 0.16 * ppm, 0.08 * ppm);
  if (st.type === 'supercar' || st.type === 'hyper') {
    ctx.fillStyle = '#1b1e22';
    ctx.fillRect(X(G.xr + 0.02), Y(profileAt(G.P.top, 0.06) * G.H + 0.17), 0.3 * ppm, 0.03 * ppm);
    ctx.fillRect(X(G.xr + 0.14), Y(profileAt(G.P.top, 0.06) * G.H + 0.15), 0.03 * ppm, 0.15 * ppm);
    ctx.fillRect(X(G.xr + 0.42 * G.L), Y(profileAt(G.P.top, 0.42) * G.H - 0.18), 0.5 * ppm, 0.14 * ppm);
  }
  ctx.restore();
  return { xR: G.axR * ppm, xF: G.axF * ppm, wheelR: st.wheelR * ppm };
}

// Arka görünüm: cx = aracın ortası (ekran x), gy = yer seviyesi (ekran y)
export function drawCarRear2D(ctx, st, cx, gy, ppm, { brake = false, reverse = false } = {}) {
  const P = BODY_PROFILES[st.type] || BODY_PROFILES.hatch;
  const W = st.width / 2;
  const H = st.height;
  const belt = profileAt(P.top, 0.03) * H;
  const Px = (x, y) => [cx + x * ppm, gy - y * ppm];
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, gy + 2, (W + 0.15) * ppm, 0.1 * ppm, 0, 0, TAU); ctx.fill();
  // lastikler
  ctx.fillStyle = '#131519';
  for (const s of [-1, 1]) {
    const [x, y] = Px(s * (st.track / 2), st.wheelR);
    ctx.beginPath(); ctx.roundRect(x - st.tireW * 0.55 * ppm, y - st.wheelR * ppm, st.tireW * 1.1 * ppm, st.wheelR * 2 * ppm, 0.05 * ppm); ctx.fill();
  }
  // gövde
  const body = new Path2D();
  body.moveTo(...Px(-W + 0.06, st.clearance + 0.05));
  body.lineTo(...Px(-W, belt * 0.55));
  body.quadraticCurveTo(...Px(-W - 0.01, belt * 0.95), ...Px(-W + 0.16, belt));
  body.lineTo(...Px(W - 0.16, belt));
  body.quadraticCurveTo(...Px(W + 0.01, belt * 0.95), ...Px(W, belt * 0.55));
  body.lineTo(...Px(W - 0.06, st.clearance + 0.05));
  body.closePath();
  const gr = ctx.createLinearGradient(0, gy - H * ppm, 0, gy);
  gr.addColorStop(0, shade(st.color, 1.3));
  gr.addColorStop(0.5, hex(st.color));
  gr.addColorStop(1, shade(st.color, 0.5));
  ctx.fillStyle = gr;
  ctx.fill(body);
  // cam evi
  const tw = W * P.tw;
  const gh = new Path2D();
  gh.moveTo(...Px(-W * 0.9, belt));
  gh.quadraticCurveTo(...Px(-tw, H * 0.96), ...Px(-tw * 0.7, H));
  gh.lineTo(...Px(tw * 0.7, H));
  gh.quadraticCurveTo(...Px(tw, H * 0.96), ...Px(W * 0.9, belt));
  gh.closePath();
  ctx.fillStyle = hex(st.color);
  ctx.fill(gh);
  ctx.save();
  ctx.translate(cx, gy - belt * ppm);
  ctx.scale(0.86, 0.82);
  ctx.translate(-cx, -(gy - belt * ppm));
  ctx.fillStyle = '#121a24';
  ctx.fill(gh);
  ctx.restore();
  // stoplar
  ctx.fillStyle = brake ? '#ff2b2b' : '#a00d0d';
  if (brake) { ctx.shadowColor = '#ff2b2b'; ctx.shadowBlur = 16; }
  const ty = belt - 0.12;
  if (st.lights === 'bar' || st.type === 'ev' || st.type === 'hyper') {
    const [x, y] = Px(-W + 0.12, ty + 0.03);
    ctx.fillRect(x, y, (2 * W - 0.24) * ppm, 0.05 * ppm);
  }
  for (const s of [-1, 1]) {
    const [x, y] = Px(s * (W - 0.3), ty + 0.05);
    ctx.fillRect(x - 0.17 * ppm, y, 0.34 * ppm, (st.lights === 'block' ? 0.14 : 0.08) * ppm);
  }
  ctx.shadowBlur = 0;
  if (reverse) { ctx.fillStyle = '#fffef8'; const [x, y] = Px(0, st.clearance + 0.3); ctx.fillRect(x - 0.12 * ppm, y, 0.24 * ppm, 0.04 * ppm); }
  // difüzör + egzoz (elektrikli hariç)
  ctx.fillStyle = '#16181c';
  { const [x, y] = Px(-W + 0.12, st.clearance + 0.22); ctx.fillRect(x, y, (2 * W - 0.24) * ppm, 0.17 * ppm); }
  if (st.type !== 'ev') {
    ctx.fillStyle = '#9aa3ad';
    for (const x0 of st.type === 'supercar' || st.type === 'hyper' ? [-0.38, -0.22, 0.22, 0.38] : [-0.42, 0.42]) {
      const [px, py] = Px(x0, st.clearance + 0.12);
      ctx.beginPath(); ctx.arc(px, py, 0.045 * ppm, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}
