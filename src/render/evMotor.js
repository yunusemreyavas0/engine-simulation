// Elektrik motoru önden kesit: stator dişleri + bobinler (3 faz), rotor mıknatısları (N/S),
// hava aralığındaki manyetik alan ve faz vektör (fazör) diyagramı.
import { TAU, clamp } from '../core/math.js';
import { statorFieldVector } from '../engine/electric.js';
import { fmt } from '../core/format.js';

export const PHASE_COLORS = ['#ff5a5f', '#4ade80', '#60a5fa']; // A, B, C
const N_COL = [255, 90, 70];
const S_COL = [70, 140, 255];

// state: { thetaMech, currents:{a,b,c,thetaE}, iMax, showLabels }
export function drawEvMotor(view, motor, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { thetaMech, currents, iMax, showLabels = true } = state;
  const insetW = Math.min(170, W * 0.3);
  const cx = (W - insetW) / 2 + 10;
  const cy = H / 2 + 8;
  const R = Math.max(40, Math.min((W - insetW) / 2 - 20, H / 2 - 26));
  const slots = motor.statorSlots;
  const p = motor.polePairs;
  const pitch = TAU / slots;
  const phaseI = [currents.a, currents.b, currents.c];
  const norm = v => clamp(v / Math.max(1, iMax), -1, 1);

  ctx.save();
  // Gövde ve stator boyunduruğu
  ctx.fillStyle = '#2a3442';
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a5768';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, R * 0.86, 0, TAU, true); ctx.fill();

  // Dişler + bobinler
  for (let k = 0; k < slots; k++) {
    const a = -Math.PI / 2 + k * pitch;
    const ph = k % 3;
    const iv = norm(phaseI[ph]);
    // Diş
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const toothW = R * 0.15;
    ctx.fillStyle = '#4a5768';
    ctx.fillRect(R * 0.6, -toothW / 2, R * 0.27, toothW);
    // Diş ucu (pabuç) — manyetik kutup rengi
    const col = iv >= 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.25 + 0.75 * Math.abs(iv)})`;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, -pitch * 0.42, pitch * 0.42);
    ctx.arc(0, 0, R * 0.58, pitch * 0.42, -pitch * 0.42, true);
    ctx.closePath();
    ctx.fill();
    // Bobin sargısı (dişin iki yanında)
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(iv);
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.fillRect(R * 0.64, -toothW / 2 - R * 0.07, R * 0.2, R * 0.065);
    ctx.fillRect(R * 0.64, toothW / 2 + R * 0.005, R * 0.2, R * 0.065);
    ctx.globalAlpha = 1;
    // Akım yönü: ⊙ (dışa) / ⊗ (içe)
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1.2;
    for (const [yy, sgn] of [[-toothW / 2 - R * 0.037, 1], [toothW / 2 + R * 0.037, -1]]) {
      const xx = R * 0.74;
      const rr = R * 0.022;
      const out = iv * sgn > 0;
      if (Math.abs(iv) < 0.05) continue;
      if (out) { ctx.beginPath(); ctx.arc(xx, yy, rr * 0.45, 0, TAU); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(xx - rr, yy - rr); ctx.lineTo(xx + rr, yy + rr); ctx.moveTo(xx + rr, yy - rr); ctx.lineTo(xx - rr, yy + rr); ctx.stroke();
      }
    }
    ctx.restore();
    // Faz harfi
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.font = `700 ${Math.max(10, R * 0.07)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[ph], cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93);
  }

  // Hava aralığındaki stator alanı (dalga): B(φ) ∝ cos(θ_e − p·φ)
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k <= 180; k++) {
    const phi = (k / 180) * TAU;
    const b = Math.cos(currents.thetaE - p * phi) * clamp(Math.hypot(currents.a, currents.b, currents.c) / Math.max(1, iMax) / 1.2247, 0, 1);
    const rr = R * (0.565 + 0.012 * b);
    const x = cx + Math.cos(phi - Math.PI / 2) * rr;
    const y = cy + Math.sin(phi - Math.PI / 2) * rr;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,214,102,0.7)';
  ctx.stroke();

  // Rotor
  const Rr = R * 0.535;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(thetaMech);
  ctx.fillStyle = '#3c4757';
  ctx.beginPath(); ctx.arc(0, 0, Rr, 0, TAU); ctx.fill();
  const nMag = 2 * p;
  for (let j = 0; j < nMag; j++) {
    const a0 = -Math.PI / 2 + (j / nMag) * TAU - (TAU / nMag) * 0.42;
    const a1 = -Math.PI / 2 + (j / nMag) * TAU + (TAU / nMag) * 0.42;
    const col = j % 2 === 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    ctx.beginPath();
    ctx.arc(0, 0, Rr, a0, a1);
    ctx.arc(0, 0, Rr * 0.82, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    const am = (a0 + a1) / 2;
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(9, R * 0.06)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(j % 2 === 0 ? 'N' : 'S', Math.cos(am) * Rr * 0.91, Math.sin(am) * Rr * 0.91);
  }
  // Rotor sacı ve mil
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9aa7b5';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.16, 0, TAU); ctx.fill();
  // Referans işareti
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -Rr * 0.3); ctx.lineTo(0, -Rr * 0.7); ctx.stroke();
  ctx.restore();

  // Etiketler
  if (showLabels) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lab = (text, ax, ay, tx, ty) => {
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillText(text, tx + 3, ty);
    };
    lab('Stator (sabit)', cx + R * 0.7, cy - R * 0.72, cx + R * 0.85, cy - R * 1.02);
    lab('Rotor + mıknatıslar', cx + Rr * 0.6, cy + Rr * 0.6, cx + R * 0.82, cy + R * 0.98);
    lab('Hava aralığı alanı', cx - R * 0.4, cy - R * 0.41, cx - R * 1.0, cy - R * 0.95);
    lab('Bobin', cx - R * 0.74, cy + R * 0.1, cx - R * 1.05, cy + R * 0.85);
  }

  // Fazör diyagramı (sağda)
  const px0 = W - insetW / 2 - 6;
  const py0 = 30 + insetW * 0.42;
  const pr = insetW * 0.36;
  ctx.fillStyle = '#8b98a5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Faz akımları (fazör)', px0, 6);
  ctx.strokeStyle = 'rgba(139,152,165,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px0, py0, pr, 0, TAU); ctx.stroke();
  const field = statorFieldVector(currents.a, currents.b, currents.c);
  const arrow = (ang, len, color, w) => {
    const x1 = px0 + Math.cos(-ang) * len;
    const y1 = py0 + Math.sin(-ang) * len;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(x1, y1); ctx.stroke();
    const ha = Math.atan2(y1 - py0, x1 - px0);
    if (Math.abs(len) > 4) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - Math.cos(ha - 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha - 0.4) * 7 * Math.sign(len));
      ctx.lineTo(x1 - Math.cos(ha + 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha + 0.4) * 7 * Math.sign(len));
      ctx.closePath();
      ctx.fill();
    }
  };
  const sc = pr / Math.max(1, iMax * 1.5);
  [currents.a, currents.b, currents.c].forEach((iv, k) => {
    const ang = (k * TAU) / 3;
    ctx.strokeStyle = 'rgba(139,152,165,0.35)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(px0 - Math.cos(-ang) * pr, py0 - Math.sin(-ang) * pr); ctx.lineTo(px0 + Math.cos(-ang) * pr, py0 + Math.sin(-ang) * pr); ctx.stroke();
    ctx.setLineDash([]);
    arrow(ang, iv * sc, PHASE_COLORS[k], 2.5);
    ctx.fillStyle = PHASE_COLORS[k];
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[k], px0 + Math.cos(-ang) * (pr + 9), py0 + Math.sin(-ang) * (pr + 9));
  });
  arrow(field.angle, field.mag * sc, '#ffd166', 3.5);
  ctx.fillStyle = '#ffd166';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Toplam alan', px0, py0 + pr + 18);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`θe = ${fmt(((currents.thetaE * 180) / Math.PI % 360 + 360) % 360, 0)}°`, px0, py0 + pr + 34);
  ctx.fillText(`${p} kutup çifti:`, px0, py0 + pr + 50);
  ctx.fillText(`θe = ${p}·θ + 90°`, px0, py0 + pr + 64);
  ctx.restore();
}

// Enerji akışı: Batarya → İnverter → Motor → Redüktör/tekerlek (rejende ters yön)
export function drawEnergyFlow(view, { pBattery, pMech, loss, t, soc }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const boxes = [['Batarya', 'DC'], ['İnverter', 'DC ↔ AC'], ['Motor', '3 faz AC'], ['Tekerlek', 'redüktör']];
  const bw = Math.min(110, (W - 60) / 4 - 18);
  const gap = (W - 20 - bw * 4) / 3;
  const y = H * 0.32;
  const bh = H * 0.36;
  ctx.save();
  const regen = pMech < -1;
  boxes.forEach(([t1, t2], i) => {
    const x = 10 + i * (bw + gap);
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = i === 0 ? (regen ? '#3fcf6e' : '#4fb3ff') : '#2a3544';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t1, x + bw / 2, y + bh * 0.38);
    ctx.fillStyle = '#8b98a5';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(t2, x + bw / 2, y + bh * 0.68);
    if (i === 0) {
      ctx.fillStyle = regen ? '#3fcf6e' : '#4fb3ff';
      ctx.fillRect(x + 6, y + bh - 7, (bw - 12) * soc, 3);
    }
    if (i < 3) {
      const x0 = x + bw + 4;
      const x1 = x + bw + gap - 4;
      const pw = Math.abs(i === 0 ? pBattery : pMech);
      const active = pw > 50;
      ctx.strokeStyle = active ? (regen ? '#3fcf6e' : '#ffb020') : '#2a3544';
      ctx.lineWidth = active ? 2 + Math.min(6, pw / 25000) : 2;
      ctx.setLineDash(active ? [8, 6] : []);
      ctx.lineDashOffset = regen ? t * 40 : -t * 40;
      const ym = y + bh / 2;
      ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke();
      ctx.setLineDash([]);
      if (active) {
        ctx.fillStyle = ctx.strokeStyle;
        const tip = regen ? x0 : x1;
        const d = regen ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(tip, ym); ctx.lineTo(tip + d * 9, ym - 6); ctx.lineTo(tip + d * 9, ym + 6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#c9d4df';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textBaseline = 'bottom';
      const val = i === 0 ? pBattery : pMech;
      ctx.fillText(`${fmt(val / 1000, 1)} kW`, (x0 + x1) / 2, ym - 8);
    }
  });
  ctx.fillStyle = regen ? '#3fcf6e' : '#8b98a5';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const msg = regen
    ? 'Rejeneratif fren: motor jeneratör gibi çalışıyor, enerji bataryaya geri dönüyor'
    : pMech > 1 ? 'Motor modu: batarya enerjisi harekete çevriliyor' : 'Boşta';
  ctx.fillText(msg, W / 2, y + bh + 10);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`Kayıplar (ısı): ${fmt(loss / 1000, 2)} kW`, W / 2, 6);
  ctx.restore();
}
