// Yol sahnesi: aracın yandan görünüşü, dönen tekerlekler, patinaj dumanı, eğim ve
// araca etki eden kuvvet okları (çekiş, aerodinamik, yuvarlanma, eğim, fren).
import { fmt } from '../core/format.js';
import { clamp, TAU } from '../core/math.js';
import { COUPE, drawCoupeSide, drawSportWheel } from './sportsCar.js';
import { drawCarSide2D } from './carSide2d.js';

const SURF_COL = { kuru: '#2b3138', islak: '#22303a', kar: '#cfd8e3', buz: '#b9dcef' };

// s: { distance, kmh, accel, gradeRad, wheelAngleDrive, wheelAngleFree, slip, drive, forces{traction, aero, rolling, grade, brake},
//      mass, surface, timer, tcs, brakeOn, reverse, smoke (dizi, sayfa tutar) }
export function drawRoadScene(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const ppm = Math.max(14, Math.min(W / 22, H / 3.7)); // metre başına piksel
  const carX = W * 0.36;
  const groundY = H * 0.78;
  ctx.save();
  // Gökyüzü
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0d1520');
  sky.addColorStop(1, '#1a2533');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Uzak tepeler (paralaks)
  ctx.fillStyle = '#18222e';
  const par = (s.distance * ppm * 0.15) % 400;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 30);
  for (let x = -par; x < W + 400; x += 200) {
    ctx.quadraticCurveTo(x + 100, groundY - 90, x + 200, groundY - 30);
  }
  ctx.lineTo(W, groundY);
  ctx.lineTo(0, groundY);
  ctx.fill();
  // Dünya eğim kadar döner (araç merkezli)
  ctx.translate(carX, groundY);
  ctx.rotate(-s.gradeRad);
  // Yol
  ctx.fillStyle = SURF_COL[s.surface] || SURF_COL.kuru;
  ctx.fillRect(-W * 1.5, 0, W * 3, H);
  ctx.fillStyle = s.surface === 'kar' ? '#e8eef5' : '#3a424c';
  ctx.fillRect(-W * 1.5, 0, W * 3, 4);
  // Şerit çizgileri ve mesafe direkleri
  const off = (s.distance * ppm) % (ppm * 6);
  ctx.fillStyle = s.surface === 'kar' ? '#9fb0c2' : '#dadfe5';
  for (let x = -W * 1.5 - off; x < W * 1.5; x += ppm * 6) ctx.fillRect(x, 14, ppm * 3, 3);
  const postStep = 25;
  const first = Math.floor((s.distance - 40) / postStep) * postStep;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = first; d < s.distance + 60; d += postStep) {
    const x = (d - s.distance) * ppm;
    if (x < -carX - 20 || x > W) continue;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(x - 1.5, -38, 3, 38);
    ctx.fillStyle = d % 100 === 0 ? '#ffd166' : '#8b98a5';
    ctx.fillText(`${fmt(d, 0)} m`, x, -44);
  }
  // Araç: seçilen araca göre çizim (s.style); stil yoksa veya coupe ise elle çizilmiş kırmızı coupe
  const generic = s.style && s.style.type !== 'coupe';
  const L = (generic ? s.style.length : COUPE.length) * ppm;
  const wheelR = Math.max(9, (generic ? s.style.wheelR : COUPE.wheelR) * ppm);
  let xR = COUPE.rearAxle * ppm;
  let xF = COUPE.frontAxle * ppm;
  if (generic) {
    xR = (-s.style.length / 2 + s.style.rearOverhang) * ppm;
    xF = xR + s.style.wheelbase * ppm;
  }
  const pitch = clamp(-s.accel * 0.007, -0.06, 0.06);
  // Duman (patinaj)
  if (s.smoke) {
    for (const p of s.smoke) {
      ctx.fillStyle = `rgba(200,205,210,${p.a})`;
      ctx.beginPath(); ctx.arc(p.x * ppm, -p.y * ppm, p.r * ppm, 0, TAU); ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(0, -wheelR);
  ctx.rotate(pitch);
  ctx.translate(0, wheelR);
  if (generic) drawCarSide2D(ctx, s.style, { ppm, brake: s.brakeOn, reverse: s.reverse });
  else drawCoupeSide(ctx, { ppm, brake: s.brakeOn, reverse: s.reverse });
  ctx.restore();
  const frontDrive = s.drive === 'FWD' || s.drive === 'AWD';
  const rearDrive = s.drive === 'RWD' || s.drive === 'AWD';
  const edge = drive => (drive ? (s.slip > 0.15 ? '#ff8a3c' : '#f5b041') : null);
  drawSportWheel(ctx, xR, -wheelR, wheelR, rearDrive ? s.wheelAngleDrive : s.wheelAngleFree, edge(rearDrive));
  drawSportWheel(ctx, xF, -wheelR, wheelR, frontDrive ? s.wheelAngleDrive : s.wheelAngleFree, edge(frontDrive));
  // Kuvvet okları (1 kN ≈ 9 px, en çok ~ W/3)
  const k = Math.min(10, (W * 0.3) / 12000);
  const arrow = (x, y, F, color, label) => {
    const len = clamp(F * k, -W * 0.33, W * 0.33);
    if (Math.abs(len) < 3) return;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(x + len + d * 8, y); ctx.lineTo(x + len - d * 2, y - 6); ctx.lineTo(x + len - d * 2, y + 6); ctx.closePath(); ctx.fill();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = d > 0 ? 'left' : 'right';
    ctx.fillText(label, x + len + d * 12, y + 4);
  };
  const f = s.forces;
  const dir = s.kmh < -0.5 ? -1 : 1;
  arrow(frontDrive ? xF : xR, 10, f.traction, '#3fcf6e', `Çekiş ${fmt(f.traction / 1000, 2)} kN`);
  arrow(L * 0.5, -wheelR * 2.4, -dir * f.aero, '#6fb6ff', `Hava ${fmt(f.aero, 0)} N`);
  arrow(-L * 0.5, -wheelR * 0.9, -dir * f.rolling, '#9aa5b1', `Yuvarlanma ${fmt(Math.abs(f.rolling), 0)} N`);
  if (Math.abs(f.grade) > 20) arrow(-L * 0.1, -wheelR * 4.0, -f.grade, '#b48cff', `Eğim ${fmt(f.grade, 0)} N`);
  ctx.restore();

  // Üst bilgi
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  ctx.fillRect(W - 210, 8, 200, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(`${fmt(Math.abs(s.kmh), 0)} km/h`, W - 18, 40);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  const t = s.timer;
  const tTxt = t.state === 'run' ? `0–100: ${fmt(t.now, 1)} s…` : t.result ? `0–100: ${fmt(t.result, 2)} s` : '0–100: dururken tam gaz ver';
  ctx.fillText(tTxt, W - 18, 58);
  ctx.fillText(`Yol: ${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}`, W - 18, 74);
  if (s.tcs) {
    ctx.fillStyle = '#f5b041';
    ctx.textAlign = 'left';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('ASR (çekiş kontrolü) devrede', 12, 22);
  } else if (s.slip > 0.15) {
    ctx.fillStyle = '#ff8a3c';
    ctx.textAlign = 'left';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`PATİNAJ! kayma %${fmt(s.slip * 100, 0)}`, 12, 22);
  }
  ctx.restore();
}
