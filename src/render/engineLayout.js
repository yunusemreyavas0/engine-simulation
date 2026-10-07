// Silindir dizilimi görünümü: her silindir sırası (bank) yandan görünüş olarak çizilir.
// Pistonların yüksekliği gerçek kinematikten, renkler o silindirin bulunduğu zamandan gelir.
// Sağ üstte önden görünüşte sıra açıları (sıra / V / W / X) gösterilir.
import { degToRad, wrap } from '../core/math.js';
import { pistonPosition } from '../engine/kinematics.js';
import { cylinderOffsets, cycleAngle, strokeIndex, STROKES } from '../engine/firing.js';

// Dönen: tıklama tespiti için silindir kutuları [{cyl, x, y, w, h}]
export function drawEngineLayout(view, engine, geo, { globalDeg, selected }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const offs = cylinderOffsets(engine);
  const rows = engine.rows;
  const nRows = rows.length;
  const maxPerRow = Math.max(...rows.map(r => r.cyl.length));
  const iconW = engine.layout === 'inline' ? 0 : 92;
  const left = 74;
  const top = 8;
  const bandH = (H - top - 6) / nRows;
  const areaW = W - left - 10 - iconW;
  const cellW = Math.max(12, Math.min(64, areaW / maxPerRow));
  const boxes = [];
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';

  rows.forEach((row, ri) => {
    const y0 = top + ri * bandH;
    const cylH = bandH * 0.72;
    const boreW = Math.max(6, Math.min(cellW * 0.7, cylH * 0.55));
    const strokePx = cylH * 0.38;
    const yDeck = y0 + bandH * 0.12;
    const scale = strokePx / geo.stroke;
    // Sıra adı
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lbl = row.label || 'Silindirler';
    wrapText(ctx, lbl, 6, y0 + bandH * 0.45, left - 10, 13);
    // Krank mili hattı
    const yCrank = yDeck + cylH * 0.86;
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left - 4, yCrank);
    ctx.lineTo(left + cellW * row.cyl.length + 4, yCrank);
    ctx.stroke();

    row.cyl.forEach((cyl, ci) => {
      const cx = left + cellW * (ci + 0.5);
      const alpha = cycleAngle(globalDeg, offs[cyl]);
      const st = strokeIndex(alpha);
      const th = degToRad(alpha);
      const xp = pistonPosition(geo, th) * scale;
      const yTop = yDeck + 3 + xp;
      // Silindir gömleği
      ctx.fillStyle = '#0b0f14';
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Gaz
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = STROKES[st].color;
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, yTop - yDeck);
      ctx.globalAlpha = 1;
      // Ateşleme parlaması
      const since = wrap(alpha - 360, 720);
      if (since < 40) {
        ctx.fillStyle = `rgba(255,240,170,${1 - since / 40})`;
        ctx.beginPath();
        ctx.arc(cx, yDeck + 4, boreW * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Piston
      ctx.fillStyle = '#aeb8c4';
      ctx.fillRect(cx - boreW / 2 + 1, yTop, boreW - 2, boreW * 0.55);
      // Biyel + krank kolu
      const crankR = strokePx / 2;
      const pinX = cx + crankR * Math.sin(th) * 0.35; // yandan bakıldığında hafif
      const pinY = yCrank - crankR * Math.cos(th);
      ctx.strokeStyle = '#8f9bab';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, yTop + boreW * 0.35); ctx.lineTo(pinX, pinY); ctx.stroke();
      ctx.strokeStyle = '#8794a3';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, yCrank); ctx.lineTo(pinX, pinY); ctx.stroke();
      // Gömlek kenarı
      const sel = cyl === selected;
      ctx.strokeStyle = sel ? '#4fb3ff' : '#56657a';
      ctx.lineWidth = sel ? 2.5 : 1.2;
      ctx.strokeRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Numara
      ctx.fillStyle = sel ? '#4fb3ff' : '#e6edf3';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(cyl), cx, yDeck - 1);
      boxes.push({ cyl, x: cx - cellW / 2, y: y0, w: cellW, h: bandH });
    });
  });

  // Önden görünüş simgesi (V / W açısı)
  if (iconW) {
    const cx = W - iconW / 2 - 4;
    const cy = 64;
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('Önden görünüş', cx, 4);
    ctx.lineCap = 'round';
    rows.forEach(row => {
      const a = degToRad(row.angle);
      ctx.strokeStyle = '#4fb3ff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * 10, cy - Math.cos(a) * 10);
      ctx.lineTo(cx + Math.sin(a) * 44, cy - Math.cos(a) * 44);
      ctx.stroke();
    });
    ctx.fillStyle = '#8794a3';
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    const txt = engine.layout === 'W' ? `2 × 15° + ${engine.bankAngle}°` : engine.layout === 'boxer' ? '180° boxer' : engine.layout === 'X' ? `X: 4 × ${engine.bankAngle}°` : `${engine.bankAngle}° V`;
    ctx.fillText(txt, cx, engine.layout === 'X' ? cy + 50 : cy + 14); // X'te alt sıralar simgenin altında
  }
  ctx.restore();
  return boxes;
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  lines.push(cur);
  const y0 = y - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, y0 + i * lh));
}
