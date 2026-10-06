// Dişli çizim yardımcıları (önden görünüş). Diş sayısı oranında yarıçap kullanılır.
import { TAU } from '../core/math.js';
import { fmt } from '../core/format.js';

// Dişli çiz: (cx, cy) merkez, rp: hatve (bölüm) dairesi yarıçapı, z: diş sayısı, angle: dönüş açısı [rad]
export function drawGear(ctx, cx, cy, rp, z, angle, { fill = '#8794a3', edge = '#56657a', hub = '#3a4656', highlight = false, label = null } = {}) {
  const m = (2 * rp) / z; // modül (piksel)
  const ra = rp + m; // diş üstü
  const rf = Math.max(rp * 0.4, rp - 1.25 * m); // diş dibi
  const pitchA = TAU / z;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let k = 0; k < z; k++) {
    const a = k * pitchA;
    // Yamuk diş: dipte geniş, üstte dar
    const a0 = a - pitchA * 0.5;
    const a1 = a - pitchA * 0.27;
    const a2 = a - pitchA * 0.14;
    const a3 = a + pitchA * 0.14;
    const a4 = a + pitchA * 0.27;
    if (k === 0) ctx.moveTo(Math.cos(a0) * rf, Math.sin(a0) * rf);
    ctx.lineTo(Math.cos(a1) * rf, Math.sin(a1) * rf);
    ctx.lineTo(Math.cos(a2) * ra, Math.sin(a2) * ra);
    ctx.lineTo(Math.cos(a3) * ra, Math.sin(a3) * ra);
    ctx.lineTo(Math.cos(a4) * rf, Math.sin(a4) * rf);
    ctx.lineTo(Math.cos(a + pitchA * 0.5) * rf, Math.sin(a + pitchA * 0.5) * rf);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = highlight ? '#ffd166' : edge;
  ctx.lineWidth = highlight ? 2 : 1;
  ctx.stroke();
  // Göbek ve hafifletme delikleri
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.arc(0, 0, rp * 0.28, 0, TAU); ctx.fill();
  if (rp > 30) {
    ctx.fillStyle = 'rgba(13,17,23,0.55)';
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rp * 0.58, Math.sin(a) * rp * 0.58, rp * 0.13, 0, TAU); ctx.fill();
    }
  }
  // Dönüşü görmek için işaret
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rp * 0.3, 0); ctx.lineTo(rf * 0.95, 0); ctx.stroke();
  ctx.restore();
  if (label) {
    ctx.save();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx, cy + ra + 6);
    ctx.restore();
  }
}

// İki dişlinin dişlerinin birbirine geçmesi için ikinci dişlinin açısı.
// dir12: 1. dişliden 2.ye yön açısı. a1: 1. dişli açısı.
export function meshAngle(a1, z1, z2, dir12) {
  return -(a1 - dir12) * (z1 / z2) + dir12 + Math.PI + Math.PI / z2;
}

// Dönüş yönü oku
export function rotationArrow(ctx, cx, cy, r, ccw, color = '#7ee0c3') {
  if (ccw === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  const a0 = -Math.PI * 0.75;
  const a1 = -Math.PI * 0.25;
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  const tipA = ccw > 0 ? a0 : a1;
  const tx = cx + Math.cos(tipA) * r;
  const ty = cy + Math.sin(tipA) * r;
  const tang = tipA + (ccw > 0 ? -Math.PI / 2 : Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(tang) * 7, ty + Math.sin(tang) * 7);
  ctx.lineTo(tx + Math.cos(tang + 2.5) * 6, ty + Math.sin(tang + 2.5) * 6);
  ctx.lineTo(tx + Math.cos(tang - 2.5) * 6, ty + Math.sin(tang - 2.5) * 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function rpmLabel(rpm) {
  return `${fmt(Math.abs(rpm), 0)} d/dk`;
}
