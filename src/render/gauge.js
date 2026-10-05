// Yuvarlak gösterge (devir saati, hız göstergesi, turbo basınç göstergesi).
import { fmt } from '../core/format.js';
import { clamp } from '../core/math.js';

// opts: { min, max, value, redFrom, majorStep, minorStep, label, unit, valueText, scaleDiv, color }
export function drawGauge(ctx, cx, cy, rIn, opts) {
  const r = Math.max(12, rIn);
  const {
    min, max, value, redFrom = null, majorStep, minorStep = majorStep / 5,
    label = '', unit = '', valueText = null, scaleDiv = 1, color = '#4fb3ff', tickFormat = null,
  } = opts;
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  const ang = v => a0 + ((clamp(v, min, max) - min) / (max - min)) * (a1 - a0);
  ctx.save();
  // Gövde
  const grd = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#1c2633');
  grd.addColorStop(1, '#0d131b');
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a3544';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Kırmızı bölge
  if (redFrom !== null) {
    ctx.strokeStyle = 'rgba(255,92,92,0.85)';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, ang(redFrom), a1); ctx.stroke();
  }
  // Değer yayı
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, a0, ang(value)); ctx.stroke();
  ctx.globalAlpha = 1;
  // Çentikler
  ctx.strokeStyle = '#8b98a5';
  for (let v = min; v <= max + 1e-9; v += minorStep) {
    const a = ang(v);
    const major = Math.abs((v - min) / majorStep - Math.round((v - min) / majorStep)) < 1e-6;
    const r0 = major ? r * 0.72 : r * 0.78;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = redFrom !== null && v >= redFrom ? '#ff7b7b' : '#c9d4df';
      ctx.font = `600 ${Math.max(9, r * 0.13)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const t = tickFormat ? tickFormat(v) : fmt(v / scaleDiv, 0);
      ctx.fillText(t, cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58);
    }
  }
  // İbre
  const a = ang(value);
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = Math.max(2, r * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2); ctx.fill();
  // Yazılar
  ctx.fillStyle = '#e6edf3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(11, r * 0.2)}px system-ui, sans-serif`;
  ctx.fillText(valueText ?? fmt(value, 0), cx, cy + r * 0.42);
  ctx.fillStyle = '#8b98a5';
  ctx.font = `${Math.max(9, r * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(unit, cx, cy + r * 0.62);
  ctx.fillText(label, cx, cy - r * 0.3);
  ctx.restore();
}
