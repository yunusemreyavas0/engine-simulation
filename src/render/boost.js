// Aşırı doldurma görseli: turbo (türbin + kompresör aynı milde) veya Roots tipi kompresör.
import { fmt } from '../core/format.js';
import { clamp } from '../core/math.js';

function wheel(ctx, cx, cy, r, angle, blades, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let k = 0; k < blades; k++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.18, r, -r * 0.05);
    ctx.lineTo(r, r * 0.12);
    ctx.quadraticCurveTo(r * 0.5, r * 0.05, 0, r * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// state: { angle, boostBar, maxBoost, turboRpm, aspiration, count }
export function drawBoost(view, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { angle, boostBar, maxBoost, aspiration } = state;
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#8b98a5';
  if (aspiration === 'na') {
    ctx.textAlign = 'center';
    ctx.fillText('Atmosferik motor: turbo/kompresör yok.', W / 2, H / 2 - 16);
    ctx.fillText('Hava, pistonun emişiyle (≤ 1 bar) girer.', W / 2, H / 2);
    ctx.restore();
    return;
  }
  const frac = clamp(boostBar / Math.max(0.1, maxBoost), 0, 1);
  const r = Math.max(8, Math.min(H * 0.32, W * 0.13));
  const cy = H * 0.5;
  if (aspiration === 'supercharger') {
    // Roots kompresör: iki lob karşılıklı döner
    const cx1 = W * 0.38;
    const cx2 = cx1 + r * 1.62;
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx1 - r * 1.2, cy - r * 1.15, (cx2 - cx1) + r * 2.4, r * 2.3, r * 0.9);
    ctx.fill(); ctx.stroke();
    for (const [cx, dir] of [[cx1, 1], [cx2, -1]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dir * angle + (dir < 0 ? Math.PI / 4 : 0));
      ctx.fillStyle = '#a7b2bf';
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const rr = r * (0.6 + 0.38 * Math.abs(Math.cos(a * 2)) ** 1.5);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.fillText('Kayış → krank mili', 6, 6);
    ctx.fillText('Roots tipi kompresör', 6, H - 18);
  } else {
    // Turbo: solda kompresör (soğuk, mavi), sağda türbin (sıcak, turuncu), ortak mil
    const cxC = W * 0.3;
    const cxT = W * 0.7;
    ctx.strokeStyle = '#8794a3';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cxC, cy); ctx.lineTo(cxT, cy); ctx.stroke();
    for (const [cx, col, edge] of [[cxC, '#1b2d44', '#3b8bff'], [cxT, '#3a2418', '#ff8a3c']]) {
      ctx.fillStyle = col;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    wheel(ctx, cxC, cy, r, angle, 10, '#9fc6ff');
    wheel(ctx, cxT, cy, r, -angle, 9, `rgb(255,${Math.round(170 - 60 * frac)},${Math.round(90 - 50 * frac)})`);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fc6ff';
    ctx.fillText('Kompresör', cxC, 4);
    ctx.fillText('taze hava →', cxC, H - 16);
    ctx.fillStyle = '#ffb38a';
    ctx.fillText('Türbin', cxT, 4);
    ctx.fillText('← egzoz gazı', cxT, H - 16);
    if (state.count > 1) {
      ctx.fillStyle = '#8b98a5';
      ctx.fillText(`× ${state.count} turbo`, W / 2, H - 16);
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`+${fmt(Math.max(0, boostBar), 2)} bar`, W - 6, 6);
  if (state.turboRpm !== undefined) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`≈ ${fmt(state.turboRpm, 0)} d/dk`, W - 6, 24);
  }
  ctx.restore();
}
