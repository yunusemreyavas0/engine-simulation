// Turbofan kesit görünümü (Canvas 2D): motor ekseni yatay, hava soldan sağa akar. Akış yolu istasyon sıcaklıklarına göre renklenir;
// fan ve kompresör/türbin kademeleri mil devriyle döner (yandan görünüşte "stroboskop" çizgiler), yanma odası alevi türbin giriş
// sıcaklığıyla parlar, iki mil (N1 mavi, N2 turuncu) ayrı hızla döner, hava parçacıkları baypas ve çekirdek yolunda akar.
import { fmt } from '../core/format.js';
import { TAU } from '../core/math.js';

// Sıcaklık → renk (K)
const TSTOPS = [[230, [59, 139, 255]], [420, [126, 224, 195]], [650, [255, 211, 107]], [950, [255, 159, 67]], [1300, [255, 90, 60]], [1700, [255, 236, 224]]];
export function tempColor(T, a = 1) {
  let c = TSTOPS[TSTOPS.length - 1][1];
  for (let i = 1; i < TSTOPS.length; i++) {
    if (T <= TSTOPS[i][0]) {
      const [t0, c0] = TSTOPS[i - 1];
      const [t1, c1] = TSTOPS[i];
      const k = Math.max(0, Math.min(1, (T - t0) / (t1 - t0)));
      c = c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      break;
    }
  }
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

const lerp = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
};
// Yarıçap profilleri (nasel dış yarıçapı = 1; x: 0 giriş dudağı … 1 egzoz konisi ucu)
export const PROFILE = {
  nacOut: [[0, 0.9], [0.04, 0.97], [0.16, 1.0], [0.45, 0.96], [0.62, 0.86]],
  nacIn: [[0, 0.86], [0.06, 0.9], [0.12, 0.9], [0.22, 0.82], [0.45, 0.79], [0.62, 0.74]],
  cowl: [[0.18, 0.44], [0.3, 0.5], [0.45, 0.48], [0.62, 0.42], [0.75, 0.39], [0.86, 0.34]],
  casing: [[0.18, 0.42], [0.26, 0.4], [0.5, 0.28], [0.52, 0.34], [0.6, 0.34], [0.64, 0.32], [0.78, 0.37], [0.86, 0.31]],
  hub: [[0.01, 0], [0.04, 0.1], [0.1, 0.2], [0.26, 0.24], [0.5, 0.235], [0.6, 0.2], [0.78, 0.22], [0.86, 0.2], [0.97, 0.02]],
};
// İstasyon konumları (x)
export const STATION_X = { 0: -0.04, 2: 0.07, 13: 0.21, 25: 0.28, 3: 0.505, 4: 0.6, 45: 0.65, 5: 0.79, 9: 0.88, 19: 0.63 };

// s: { cyc, J, a1, a2 (mil açıları rad), parts: parçacık dizisi, dt, labels, flow, burning }
export function drawJetSection(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const x0 = 34;
  const x1 = W - Math.max(90, W * 0.12);
  const L = x1 - x0;
  const cy = H / 2;
  const R = Math.min(H * 0.43, L * 0.32);
  // yerleşim henüz yoksa (genişlik 0) çizme
  if (L < 60 || R < 10) return;
  const X = x => x0 + x * L;
  const st = s.cyc.st;
  ctx.save();
  // eksen çizgisi
  ctx.strokeStyle = 'rgba(139,152,165,0.35)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(8, cy); ctx.lineTo(W - 8, cy); ctx.stroke();
  ctx.setLineDash([]);
  // yardımcı: profil arası alanı doldur (üst ve alt ayna)
  const band = (outer, inner, xa, xb, fill) => {
    for (const sg of [-1, 1]) {
      ctx.beginPath();
      const n = 40;
      for (let i = 0; i <= n; i++) { const x = xa + ((xb - xa) * i) / n; const y = cy - sg * lerp(outer, x) * R; if (i) ctx.lineTo(X(x), y); else ctx.moveTo(X(x), y); }
      for (let i = n; i >= 0; i--) { const x = xa + ((xb - xa) * i) / n; ctx.lineTo(X(x), cy - sg * lerp(inner, x) * R); }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
  };
  // akış yolu renkleri (istasyon sıcaklıkları boyunca degrade)
  const grad = (pairs, a) => {
    const g = ctx.createLinearGradient(X(0), 0, X(1), 0);
    for (const [x, T] of pairs) g.addColorStop(Math.max(0, Math.min(1, x)), tempColor(T, a));
    return g;
  };
  const coreGrad = grad([[0.0, st[2].T], [0.18, st[13].T], [0.27, st[25].T], [0.5, st[3].T], [0.55, (st[3].T + st[4].T) / 2], [0.6, st[4].T], [0.65, st[45].T], [0.79, st[5].T], [0.9, st[9].T], [1, st[9].T]], 0.55);
  const bypGrad = grad([[0.0, st[2].T], [0.12, st[13].T], [0.62, st[19].T], [1, st[19].T]], 0.4);
  band(PROFILE.nacIn, PROFILE.hub, 0.0, 0.18, grad([[0, st[2].T], [0.1, st[2].T], [0.18, st[13].T]], 0.45)); // fan önü
  band(PROFILE.nacIn, PROFILE.cowl, 0.18, 0.62, bypGrad); // baypas kanalı
  band(PROFILE.casing, PROFILE.hub, 0.18, 0.86, coreGrad); // çekirdek
  // yanma odası alevi
  const comb = s.burning ? Math.min(1, Math.max(0, (st[4].T - st[3].T) / 900)) : 0;
  if (comb > 0) for (const sg of [-1, 1]) {
    const fy = cy - sg * 0.27 * R;
    const fg = ctx.createRadialGradient(X(0.56), fy, 2, X(0.56), fy, 0.12 * L);
    fg.addColorStop(0, `rgba(255,240,200,${0.9 * comb})`);
    fg.addColorStop(0.4, `rgba(255,140,40,${0.6 * comb})`);
    fg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(X(0.565), fy, 0.06 * L * (0.6 + 0.5 * comb), 0.05 * R, 0, 0, TAU); ctx.fill();
  }
  // gövde çizgileri: nasel (dolu), motor kovanı, göbek + egzoz konisi
  band(PROFILE.nacOut, PROFILE.nacIn, 0, 0.62, '#3a4552');
  band(PROFILE.cowl, PROFILE.casing, 0.18, 0.86, '#4a5563');
  band(PROFILE.hub.map(([x, r]) => [x, r]), PROFILE.hub.map(([x]) => [x, 0]), 0.01, 0.97, '#2c3540');
  // yanma odası gömleği + yakıt enjektörleri
  for (const sg of [-1, 1]) {
    ctx.strokeStyle = '#9aa5b1';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(X(0.56), cy - sg * 0.27 * R, 0.045 * L, 0.055 * R, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#d8a20d';
    ctx.beginPath(); ctx.arc(X(0.515), cy - sg * 0.27 * R, 3, 0, TAU); ctx.fill();
  }
  // kademeler: dönen (rotor) satırlar milin rengiyle, sabit (stator) satırlar gri
  const row = (x, rIn, rOut, rotor, ang, color) => {
    const w = Math.max(2, L * 0.008);
    for (const sg of [-1, 1]) {
      const ya = cy - sg * rIn * R;
      const yb = cy - sg * rOut * R;
      ctx.fillStyle = rotor ? color : 'rgba(170,180,190,0.75)';
      ctx.fillRect(X(x) - w / 2, Math.min(ya, yb), w, Math.abs(yb - ya));
      if (rotor) {
        // dönüş işareti: kanat ucu çizgileri açıyla kayar
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let k = 0; k < 3; k++) {
          const ph = ((ang + (k * TAU) / 3) % TAU + TAU) % TAU;
          const yy = ya + (yb - ya) * (0.5 + 0.45 * Math.cos(ph));
          ctx.fillRect(X(x) - w / 2 - 1, yy - 1, w + 2, 2);
        }
      }
    }
  };
  const C1 = 'rgba(79,179,255,0.95)';
  const C2 = 'rgba(255,159,67,0.95)';
  // fan (büyük kanatlar, yandan görünüşte döner)
  const fx = X(0.1);
  for (let i = 0; i < 12; i++) {
    const ph = s.a1 + (i * TAU) / 12;
    const c = Math.cos(ph);
    const wB = Math.max(1, Math.abs(Math.sin(ph)) * L * 0.035);
    ctx.fillStyle = `rgba(200,215,230,${0.25 + 0.5 * Math.abs(c)})`;
    const rh = 0.2 * R;
    const rt = 0.885 * R;
    ctx.fillRect(fx - wB / 2, cy - rt * c, wB, (rt - rh) * c);
  }
  row(0.21, lerp(PROFILE.cowl, 0.21), lerp(PROFILE.nacIn, 0.21), false, 0); // OGV (çıkış yönlendirici kanatlar)
  for (let k = 0; k < (s.J.boosterStages || 3); k++) { const x = 0.2 + k * 0.025; row(x, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), true, s.a1 + k, C1); row(x + 0.012, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), false, 0); }
  const nC = s.J.hpcStages || 9;
  for (let k = 0; k < nC; k++) { const x = 0.3 + (k * 0.19) / nC; row(x, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), true, s.a2 + k, C2); row(x + 0.01, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), false, 0); }
  row(0.62, lerp(PROFILE.hub, 0.62), lerp(PROFILE.casing, 0.62), false, 0); // HPT giriş yönlendiricisi
  row(0.635, lerp(PROFILE.hub, 0.635), lerp(PROFILE.casing, 0.635), true, s.a2, C2); // HPT
  const nL = s.J.lptStages || 4;
  for (let k = 0; k < nL; k++) { const x = 0.665 + k * 0.03; row(x, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), false, 0); row(x + 0.013, lerp(PROFILE.hub, x), lerp(PROFILE.casing, x), true, s.a1 + k, C1); }
  // miller: N1 (ince, uzun) ve N2 (kalın, kısa) — çizgi deseni dönüşle kayar
  const shaft = (xa, xb, y, w, color, ang) => {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -ang * 6;
    ctx.beginPath(); ctx.moveTo(X(xa), y); ctx.lineTo(X(xb), y); ctx.stroke();
    ctx.setLineDash([]);
  };
  shaft(0.1, 0.8, cy, 3, C1, s.a1);
  for (const sg of [-1, 1]) shaft(0.3, 0.64, cy - sg * 0.07 * R, 3, C2, s.a2);
  // egzoz jetleri (uzunluk hızla)
  const plume = (xs, rIn, rOut, v, T, a) => {
    if (v < 5) return;
    const len = Math.min(W - X(xs) - 6, (v / 600) * L * 0.35);
    for (const sg of [-1, 1]) {
      const g = ctx.createLinearGradient(X(xs), 0, X(xs) + len, 0);
      g.addColorStop(0, tempColor(T, a)); g.addColorStop(1, tempColor(T, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(X(xs), cy - sg * rOut * R); ctx.lineTo(X(xs) + len, cy - sg * (rOut * 0.75) * R);
      ctx.lineTo(X(xs) + len, cy - sg * Math.max(0, rIn * 0.6) * R); ctx.lineTo(X(xs), cy - sg * rIn * R);
      ctx.closePath(); ctx.fill();
    }
  };
  plume(0.62, lerp(PROFILE.cowl, 0.62), lerp(PROFILE.nacIn, 0.62), st[19].v, st[19].T, 0.35);
  plume(0.86, 0.02, lerp(PROFILE.casing, 0.86), st[9].v, st[9].T, 0.5);
  // hava parçacıkları
  if (s.flow && s.parts) {
    const vis = 1 / 160; // görsel yavaşlatma
    for (const p of s.parts) {
      const bypass = p.byp;
      const v = axialSpeed(s.cyc, p.x, bypass);
      p.x += ((v * vis) / (s.J.length || 2.5)) * s.dt;
      if (p.x > (bypass ? 0.95 : 1.1)) { p.x = -0.05 - Math.random() * 0.1; p.rf = Math.random(); }
      let rIn;
      let rOut;
      if (p.x < 0.18) { rIn = lerp(PROFILE.hub, Math.max(0.05, p.x)); rOut = lerp(PROFILE.nacIn, Math.max(0, p.x)); if (p.x < 0) { rIn = 0.05; rOut = 0.85; } }
      else if (bypass) { rIn = lerp(PROFILE.cowl, Math.min(0.62, p.x)); rOut = lerp(PROFILE.nacIn, Math.min(0.62, p.x)); }
      else { rIn = lerp(PROFILE.hub, Math.min(0.86, p.x)); rOut = lerp(PROFILE.casing, Math.min(0.86, p.x)); }
      if (p.x < 0.18) { rIn = bypass ? rIn + (rOut - rIn) * 0.45 : rIn; rOut = bypass ? rOut : rIn + (rOut - rIn) * 0.45; }
      const r = rIn + (rOut - rIn) * (0.12 + 0.76 * p.rf);
      const T = tempAt(st, p.x, bypass);
      ctx.fillStyle = tempColor(T, 0.9);
      ctx.beginPath(); ctx.arc(X(p.x), cy - p.sg * r * R, 2.1, 0, TAU); ctx.fill();
    }
  }
  // istasyon etiketleri
  if (s.labels) {
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const [k, x] of Object.entries(STATION_X)) {
      const sd = st[k];
      if (!sd) continue;
      const yTop = k === '13' || k === '19' ? cy - lerp(PROFILE.nacOut, Math.max(0, Math.min(0.62, x))) * R - 26 : cy + R + 14;
      const xx = X(x);
      ctx.fillStyle = 'rgba(13,17,23,0.75)';
      ctx.fillRect(xx - 24, yTop - 9, 48, 26);
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(k, xx, yTop + 1);
      ctx.fillStyle = '#9fb0c2';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(`${fmt(sd.T - 273.15, 0)}°C`, xx, yTop + 13);
      ctx.font = '600 10.5px system-ui, sans-serif';
    }
  }
  ctx.restore();
}

// Eksenel hız [m/s] (görsel akış için; nozul çıkışı gerçek hızdan, içeride tipik eksenel hızlar debiyle ölçekli)
export function axialSpeed(cyc, x, bypass) {
  const k = Math.min(1.2, cyc.mdot / 300 + 0.05);
  if (bypass) return lerp([[0, 160 * k], [0.12, 180 * k], [0.62, Math.max(40, cyc.st[19].v)], [1, Math.max(40, cyc.st[19].v)]], x);
  return lerp([[0, 160 * k], [0.27, 150 * k], [0.5, 130 * k], [0.55, 45 * k], [0.62, 220 * k], [0.79, 250 * k], [0.88, Math.max(40, cyc.st[9].v)], [1.1, Math.max(40, cyc.st[9].v)]], x);
}

// Akış yolunda sıcaklık (istasyonlar arası doğrusal)
export function tempAt(st, x, bypass) {
  if (bypass) return lerp([[0, st[2].T], [0.12, st[13].T], [0.62, st[13].T], [0.7, st[19].T]], x);
  return lerp([[0, st[2].T], [0.12, st[13].T], [0.27, st[25].T], [0.5, st[3].T], [0.6, st[4].T], [0.65, st[45].T], [0.79, st[5].T], [0.9, st[9].T]], x);
}
