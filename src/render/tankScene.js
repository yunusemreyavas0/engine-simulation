// Tank yokuş sahnesi (Canvas 2D): yandan görünüş — gövde, kule, top namlusu, yol tekerlekleri, tahrik dişlisi, gergi tekerleği,
// hareket eden palet baklaları, egzoz dumanı ve kuvvet okları (çekiş, eğim, yuvarlanma, hava). Logo/işaret yok.
import { fmt } from '../core/format.js';
import { clamp, TAU } from '../core/math.js';

// s: { gradePct, v (m/s), distance (m), trackPhase (m), forces{ trac, grade, roll, aero }, running, smoke[] }
export function drawTankScene(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const ppm = Math.max(14, Math.min(W / 18, H / 6));
  const a = Math.atan(s.gradePct / 100);
  const cx = W * 0.46;
  const cy = H * 0.68;
  ctx.save();
  // gökyüzü + uzak tepeler
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d1520'); sky.addColorStop(1, '#1b2634');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#18222e';
  const par = (s.distance * ppm * 0.1) % 360;
  ctx.beginPath(); ctx.moveTo(0, H * 0.55);
  for (let x = -par; x < W + 360; x += 180) ctx.quadraticCurveTo(x + 90, H * 0.35, x + 180, H * 0.55);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  // eğimli zemin (araç merkezli döndürülmüş dünya)
  ctx.translate(cx, cy);
  ctx.rotate(-a);
  ctx.fillStyle = '#3b3328';
  ctx.fillRect(-W * 2, 0, W * 4, H * 2);
  ctx.fillStyle = '#4c4233';
  ctx.fillRect(-W * 2, 0, W * 4, 5);
  // zemin işaretleri (hareket hissi)
  ctx.fillStyle = '#5b5040';
  const off = (s.distance * ppm) % (ppm * 3);
  for (let x = -W * 2 - off; x < W * 2; x += ppm * 3) ctx.fillRect(x, 10, ppm * 0.6, 3);
  // ---- Tank (metre ölçüsü: gövde 7,0 m, palet yüksekliği ≈ 1 m)
  const P = (x, y) => [x * ppm, -y * ppm];
  const L = 7.0;
  const wheelR = 0.38;
  const wx = [-2.55, -1.7, -0.85, 0, 0.85, 1.7, 2.55];
  // palet yolu: dişli (arka, yüksekte), gergi (ön), alt yol tekerlekleri
  const spro = { x: -3.15, y: 0.62, r: 0.36 };
  const idl = { x: 3.15, y: 0.6, r: 0.32 };
  const trackPath = new Path2D();
  trackPath.moveTo(...P(spro.x, spro.y + spro.r));
  trackPath.lineTo(...P(idl.x, idl.y + idl.r));
  trackPath.arc(...P(idl.x, idl.y), idl.r * ppm, -Math.PI / 2, 0.9, false);
  trackPath.lineTo(...P(wx[6] + 0.1, 0));
  trackPath.lineTo(...P(wx[0] - 0.1, 0));
  trackPath.arc(...P(spro.x, spro.y), spro.r * ppm, Math.PI - 0.9 + Math.PI * 0.05, Math.PI * 1.5, false);
  trackPath.closePath();
  ctx.fillStyle = '#22262b';
  ctx.fill(trackPath);
  ctx.strokeStyle = '#4a5058';
  ctx.lineWidth = Math.max(2, 0.07 * ppm);
  ctx.setLineDash([0.12 * ppm, 0.1 * ppm]);
  ctx.lineDashOffset = -(s.trackPhase || 0) * ppm; // paletin üst kısmı ileri, alt kısmı yere göre durur
  ctx.stroke(trackPath);
  ctx.setLineDash([]);
  // yol tekerlekleri, dişli, gergi
  const wheelAng = (s.trackPhase || 0) / wheelR;
  const drawWheel = (x, y, r, teeth = 0) => {
    const [px, py] = P(x, y);
    ctx.fillStyle = '#3c4249';
    ctx.beginPath(); ctx.arc(px, py, r * ppm, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a626b';
    ctx.beginPath(); ctx.arc(px, py, r * ppm * 0.62, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a2f35'; ctx.lineWidth = Math.max(1, 0.03 * ppm);
    for (let k = 0; k < (teeth || 5); k++) {
      const an = wheelAng * (wheelR / r) + (k / (teeth || 5)) * TAU;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(an) * r * ppm * 0.6, py + Math.sin(an) * r * ppm * 0.6); ctx.stroke();
    }
    if (teeth) {
      ctx.fillStyle = '#2b3036';
      for (let k = 0; k < teeth; k++) { const an = wheelAng * (wheelR / r) + (k / teeth) * TAU; ctx.beginPath(); ctx.arc(px + Math.cos(an) * r * ppm, py + Math.sin(an) * r * ppm, 0.05 * ppm, 0, TAU); ctx.fill(); }
    }
  };
  for (const x of wx) drawWheel(x, wheelR, wheelR);
  drawWheel(spro.x, spro.y, spro.r, 11);
  drawWheel(idl.x, idl.y, idl.r);
  // gövde (eğik ön zırh, çamurluk), kule, namlu
  const hull = new Path2D();
  [[-3.5, 0.95], [-3.55, 1.75], [2.4, 1.95], [3.75, 1.35], [3.55, 0.95]].forEach(([x, y], i) => (i ? hull.lineTo(...P(x, y)) : hull.moveTo(...P(x, y))));
  hull.closePath();
  const gr = ctx.createLinearGradient(0, -2 * ppm, 0, -0.9 * ppm);
  gr.addColorStop(0, '#6b7350'); gr.addColorStop(1, '#3f4630');
  ctx.fillStyle = gr; ctx.fill(hull);
  ctx.strokeStyle = '#2c321f'; ctx.lineWidth = 1.2; ctx.stroke(hull);
  ctx.fillStyle = '#4a5238';
  ctx.fillRect(...P(-3.5, 1.02), L * ppm, 0.12 * ppm); // çamurluk
  const tur = new Path2D();
  [[-1.9, 1.9], [-2.1, 2.55], [-0.4, 2.85], [1.2, 2.7], [1.45, 2.0]].forEach(([x, y], i) => (i ? tur.lineTo(...P(x, y)) : tur.moveTo(...P(x, y))));
  tur.closePath();
  ctx.fillStyle = '#5d6546'; ctx.fill(tur); ctx.stroke(tur);
  ctx.fillStyle = '#3d4430';
  ctx.save();
  ctx.translate(...P(1.3, 2.4));
  ctx.rotate(a * 0.6 - 0.04); // nişan dengesi: namlu yokuşta da yaklaşık yatay
  ctx.fillRect(0, -0.07 * ppm, 4.4 * ppm, 0.14 * ppm);
  ctx.fillRect(4.0 * ppm, -0.1 * ppm, 0.4 * ppm, 0.2 * ppm);
  ctx.restore();
  // motor bölmesi ızgarası (arkada) ve egzoz
  ctx.fillStyle = '#2a2f22';
  for (let k = 0; k < 6; k++) ctx.fillRect(...P(-3.3 + k * 0.22, 1.92), 0.12 * ppm, 0.06 * ppm);
  if (s.smoke) for (const p of s.smoke) {
    ctx.fillStyle = `rgba(150,150,150,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x * ppm, -p.y * ppm, p.r * ppm, 0, TAU); ctx.fill();
  }
  // kuvvet okları (√F ölçekli)
  const arrow = (x, y, F, color, label) => {
    const len = clamp(Math.sign(F) * Math.sqrt(Math.abs(F)) * 0.012 * ppm, -W * 0.3, W * 0.3);
    if (Math.abs(len) < 4) return;
    const [px, py] = P(x, y);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + len, py); ctx.stroke();
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(px + len + d * 8, py); ctx.lineTo(px + len - d * 2, py - 6); ctx.lineTo(px + len - d * 2, py + 6); ctx.closePath(); ctx.fill();
    ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = d > 0 ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(label, px + len + d * 12, py);
  };
  const f = s.forces;
  arrow(0, -0.25, f.trac, '#3fcf6e', `Çekiş ${fmt(f.trac / 1000, 0)} kN`);
  arrow(-1.2, 3.25, -f.grade, '#b48cff', `Eğim ${fmt(f.grade / 1000, 0)} kN`);
  arrow(-3.6, 0.5, -f.roll, '#9aa5b1', `Yuvarlanma ${fmt(f.roll / 1000, 0)} kN`);
  arrow(3.9, 1.6, -f.aero, '#6fb6ff', `Hava ${fmt(f.aero / 1000, 1)} kN`);
  ctx.restore();
  // bilgi kutusu
  ctx.fillStyle = 'rgba(13,17,23,0.78)';
  ctx.fillRect(W - 220, 8, 210, 66);
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#e6edf3'; ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${fmt(Math.abs(s.v) * 3.6, 1)} km/h`, W - 18, 38);
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#8b98a5';
  ctx.fillText(`Eğim %${fmt(s.gradePct, 0)} (${fmt((a * 180) / Math.PI, 1)}°) · ${s.running ? 'motor çalışıyor' : 'motor kapalı'}`, W - 18, 60);
}
