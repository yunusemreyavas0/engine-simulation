// Manuel şanzıman ayrıntı çizimleri: dişli kavraması (önden), senkromeç kesiti, diferansiyel.
import { fmt } from '../core/format.js';
import { clamp, TAU } from '../core/math.js';
import { drawGear, meshAngle, rotationArrow } from './gearDraw.js';

// ---------- Dişli kavraması: kim kimi sürüyor ----------
export function drawGearMesh(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const gb = s.gb;
  const name = s.showGear;
  const pair = name === 'R' ? gb.reverse : gb.gears.find(g => g.name === name);
  const fd = gb.finalDrive;
  ctx.save();
  ctx.font = '12px system-ui, sans-serif';
  const leftW = W * 0.6;
  const top = 26;
  const availH = Math.max(80, H - top - 36 - 56);
  const cy = top + availH / 2 + 4;
  const zBig = pair ? Math.max(pair.z2, pair.zIdler || 0) : 40;
  const zSum = pair ? pair.z1 + pair.z2 : 60;
  const Dp = Math.max(40, Math.min(leftW * 0.42, ((availH / 2) * 0.86 * zSum) / zBig));
  const a1 = s.angles.input;
  const inRpm = s.inputRpm;
  const T = s.engineTorque;
  let lines = [];
  if (pair) {
    const sum = pair.z1 + pair.z2;
    const r1 = (Dp * pair.z1) / sum;
    const r2 = (Dp * pair.z2) / sum;
    const x1 = leftW * 0.5 - (r1 + r2) / 2 + r1 * 0.2;
    if (name !== 'R') {
      const x2 = x1 + r1 + r2;
      const a2 = meshAngle(a1, pair.z1, pair.z2, 0);
      drawGear(ctx, x1, cy, r1, pair.z1, a1, { fill: '#5aa9ff', edge: '#2b5f99' });
      drawGear(ctx, x2, cy, r2, pair.z2, a2, { fill: s.engaged ? '#ffd166' : '#6c7a8c', edge: s.engaged ? '#b38f2e' : '#3a4656' });
      rotationArrow(ctx, x1, cy, r1 + 12, inRpm >= 0 ? -1 : 1);
      rotationArrow(ctx, x2, cy, r2 + 12, inRpm >= 0 ? 1 : -1);
      const outRpm = (inRpm * pair.z1) / pair.z2;
      label(ctx, x1, cy + r1 + 22, `Süren (giriş mili): ${pair.z1} diş`, `${fmt(Math.abs(inRpm), 0)} d/dk`, '#5aa9ff');
      label(ctx, x2, cy + r2 + 22, `Sürülen: ${pair.z2} diş`, `${fmt(Math.abs(outRpm), 0)} d/dk`, s.engaged ? '#ffd166' : '#c9d4df');
      lines = [
        `Oran = ${pair.z2} / ${pair.z1} = ${fmt(pair.z2 / pair.z1, 3)}`,
        `Devir: ${fmt(Math.abs(inRpm), 0)} × ${pair.z1}/${pair.z2} = ${fmt(Math.abs(outRpm), 0)} d/dk (yavaşlar, ters döner)`,
        `Tork: ${fmt(T, 0)} Nm × ${fmt(pair.z2 / pair.z1, 3)} ≈ ${fmt(T * pair.z2 / pair.z1, 0)} Nm (artar)`,
      ];
    } else {
      // Geri: süren → ara dişli → sürülen (yön düzelir → çıkış ters döner)
      const rI = (Dp * pair.zIdler) / (pair.z1 + pair.z2) * 0.9;
      const rD = (Dp * pair.z2) / (pair.z1 + pair.z2) * 0.8;
      const dirI = -0.5;
      const xIc = x1 + Math.cos(dirI) * (r1 + rI);
      const yIc = cy + Math.sin(dirI) * (r1 + rI);
      const dir2 = 0.6;
      const x2 = xIc + Math.cos(dir2) * (rI + rD);
      const y2 = yIc + Math.sin(dir2) * (rI + rD);
      const aI = meshAngle(a1, pair.z1, pair.zIdler, dirI);
      const a2 = meshAngle(aI, pair.zIdler, pair.z2, dir2);
      drawGear(ctx, x1, cy, r1, pair.z1, a1, { fill: '#5aa9ff', edge: '#2b5f99' });
      drawGear(ctx, xIc, yIc, rI, pair.zIdler, aI, { fill: '#b48cff', edge: '#6d4fb3' });
      drawGear(ctx, x2, y2, rD, pair.z2, a2, { fill: s.engaged ? '#ffd166' : '#6c7a8c', edge: '#3a4656' });
      rotationArrow(ctx, x1, cy, r1 + 10, inRpm >= 0 ? -1 : 1);
      rotationArrow(ctx, xIc, yIc, rI + 10, inRpm >= 0 ? 1 : -1, '#b48cff');
      rotationArrow(ctx, x2, y2, rD + 10, inRpm >= 0 ? -1 : 1);
      label(ctx, x1, cy + r1 + 20, `Süren: ${pair.z1} diş`, `${fmt(Math.abs(inRpm), 0)} d/dk`, '#5aa9ff');
      label(ctx, xIc, yIc - rI - 34, `Ara dişli: ${pair.zIdler} diş`, 'yönü çevirir', '#b48cff');
      label(ctx, x2, y2 + rD + 16, `Sürülen: ${pair.z2} diş`, `${fmt(Math.abs((inRpm * pair.z1) / pair.z2), 0)} d/dk`, '#ffd166');
      lines = [
        `Oran = ${pair.z2} / ${pair.z1} = ${fmt(pair.z2 / pair.z1, 3)} (ara dişli oranı değiştirmez)`,
        'Ara dişli dönüş yönünü bir kez daha çevirir → araç geri gider.',
      ];
    }
  }
  // Son tahrik
  const rightW = W - leftW;
  const fdx = leftW + rightW * 0.5;
  const rr = Math.max(20, Math.min(availH * 0.4, rightW * 0.34));
  const rp = (rr * fd.z1) / fd.z2;
  const ang = -2.2; // pinyon, çember dişlinin sol üstünde
  const yr = H - 56 - rr - 6;
  const xp = fdx + Math.cos(ang) * (rp + rr);
  const ypp = yr + Math.sin(ang) * (rp + rr);
  const aP = s.angles.output;
  const aR = meshAngle(aP, fd.z1, fd.z2, ang + Math.PI);
  drawGear(ctx, fdx, yr, rr, fd.z2, aR, { fill: '#e0a458', edge: '#8a6230' });
  drawGear(ctx, xp, ypp, rp, fd.z1, aP, { fill: '#7ee0c3', edge: '#3c8f78' });
  ctx.fillStyle = '#c9d4df';
  ctx.textAlign = 'right';
  ctx.fillText(`Son tahrik: ${fd.z1} → ${fd.z2} diş`, W - 8, 16);
  ctx.fillStyle = '#7ee0c3';
  ctx.fillText(`Pinyon (çıkış mili) ${fmt(Math.abs(s.outputRpm), 0)} d/dk`, W - 8, 32);
  ctx.fillStyle = '#e0a458';
  ctx.fillText(`Çember dişli ${fmt(Math.abs(s.wheelRpm), 0)} d/dk`, W - 8, 48);
  // Formül satırları
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9d4df';
  ctx.font = '12px system-ui, sans-serif';
  const title = !pair ? '' : s.engaged ? `${name}. vites: güç bu dişli çiftinden geçiyor` : `${name}. vites çifti (kilitli değil — boşta dönüyor)`;
  ctx.fillStyle = s.engaged ? '#ffd166' : '#8b98a5';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(name === 'R' && s.engaged ? 'Geri vites: güç ara dişli üzerinden geçiyor' : title, 10, 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4df';
  lines.forEach((l, k) => ctx.fillText(l, 10, H - 12 - (lines.length - 1 - k) * 16));
  ctx.restore();
}

function label(ctx, x, y, t1, t2, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(t1, x, y);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  ctx.fillText(t2, x, y + 15);
}

// ---------- Senkromeç kesiti ----------
// s: { leftName, rightName, f (kovan: −1…1), leftRpm, rightRpm, shaftRpm, phase, dRpm }
export function drawSynchro(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W / 2;
  const yAxis = H * 0.78;
  const u = Math.min(W / 16, H / 6.5);
  ctx.save();
  // Mil
  ctx.fillStyle = '#7ee0c3';
  ctx.fillRect(20, yAxis - u * 0.3, W - 40, u * 0.6);
  ctx.fillStyle = '#0f151d';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('çıkış mili', 26, yAxis + 4);
  // Göbek (mile kamalı)
  ctx.fillStyle = '#56657a';
  ctx.fillRect(cx - u * 0.9, yAxis - u * 2.0, u * 1.8, u * 1.7);
  // Dişliler (sol ve sağ)
  for (const side of [-1, 1]) {
    const gx = cx + side * u * 4.2;
    const name = side < 0 ? s.leftName : s.rightName;
    if (!name) continue;
    const engaged = (side < 0 && s.f <= -0.99) || (side > 0 && s.f >= 0.99);
    ctx.fillStyle = engaged ? '#ffd166' : '#6c7a8c';
    ctx.fillRect(gx - u * 1.1, yAxis - u * 4.2, u * 2.2, u * 3.9); // dişli gövdesi
    // Köpek dişleri (kavrama dişleri)
    ctx.fillStyle = engaged ? '#ffe7a3' : '#9aa7b5';
    const dogX = gx - side * u * 1.1;
    for (let k = 0; k < 4; k++) ctx.fillRect(dogX - (side > 0 ? u * 0.35 : 0), yAxis - u * 2.4 + k * u * 0.25, u * 0.35, u * 0.14);
    // Konik yüzey
    ctx.fillStyle = '#a7b2bf';
    ctx.beginPath();
    ctx.moveTo(dogX - side * u * 0.35, yAxis - u * 1.4);
    ctx.lineTo(dogX - side * u * 1.0, yAxis - u * 1.15);
    ctx.lineTo(dogX - side * u * 1.0, yAxis - u * 0.4);
    ctx.lineTo(dogX - side * u * 0.35, yAxis - u * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${name}. dişli`, gx, yAxis - u * 4.45);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`${fmt(Math.abs(side < 0 ? s.leftRpm : s.rightRpm), 0)} d/dk`, gx, yAxis - u * 2.3);
    // Senkron halkası (pirinç)
    const ringTouch = (side < 0 && s.f < -0.15) || (side > 0 && s.f > 0.15);
    const rx = cx + side * u * (ringTouch ? 2.35 : 1.75);
    ctx.fillStyle = ringTouch && !engaged ? '#ffb347' : '#c9a227';
    ctx.beginPath();
    ctx.moveTo(rx - u * 0.3, yAxis - u * 1.5);
    ctx.lineTo(rx + u * 0.3, yAxis - u * 1.5);
    ctx.lineTo(rx + side * u * 0.5, yAxis - u * 0.45);
    ctx.lineTo(rx - side * u * 0.1, yAxis - u * 0.45);
    ctx.closePath();
    ctx.fill();
    if (ringTouch && !engaged && Math.abs(s.dRpm) > 5) {
      ctx.fillStyle = 'rgba(255,170,60,0.6)';
      ctx.beginPath(); ctx.arc(rx + side * u * 0.3, yAxis - u * 0.95, u * 0.45, 0, TAU); ctx.fill();
    }
  }
  // Kayan kovan
  const sx = cx + clamp(s.f, -1, 1) * u * 2.6;
  ctx.fillStyle = Math.abs(s.f) > 0.01 ? '#ffd166' : '#b8c2cc';
  ctx.fillRect(sx - u * 1.0, yAxis - u * 2.65, u * 2.0, u * 0.7);
  ctx.strokeStyle = '#0d1117';
  ctx.strokeRect(sx - u * 1.0, yAxis - u * 2.65, u * 2.0, u * 0.7);
  // Vites çatalı
  ctx.strokeStyle = '#c9d4df';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx, yAxis - u * 2.65); ctx.lineTo(sx, yAxis - u * 3.9); ctx.lineTo(sx + u * 0.9, yAxis - u * 3.9); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#c9d4df';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('vites çatalı', sx + u, yAxis - u * 3.8);
  ctx.textAlign = 'center';
  ctx.fillText('kovan', sx, yAxis - u * 2.8);
  ctx.fillText('göbek', cx, yAxis - u * 0.15);
  // Aşama metni
  ctx.textAlign = 'left';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = s.phaseColor || '#e6edf3';
  ctx.fillText(s.phase, 10, 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  if (s.dRpm !== null && s.dRpm !== undefined) ctx.fillText(`Hız farkı (dişli − mil): ${fmt(s.dRpm, 0)} d/dk`, 10, 34);
  ctx.restore();
}

// ---------- Diferansiyel (üstten) ----------
// s: { carrierRpm, left, right, spider, angle, spiderAngle }
export function drawDifferential(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W / 2;
  const cy = H * 0.5;
  const u = Math.min(W / 12, H / 6);
  ctx.save();
  // Akslar
  ctx.fillStyle = '#a0a9b5';
  ctx.fillRect(30, cy - u * 0.18, W - 60, u * 0.36);
  // Tekerlekler
  for (const [x, rpm] of [[22, s.left], [W - 22, s.right]]) {
    ctx.fillStyle = '#1f252d';
    ctx.strokeStyle = '#56657a';
    ctx.beginPath(); ctx.roundRect(x - 14, cy - u * 1.4, 28, u * 2.8, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${fmt(rpm, 0)} d/dk`, x < cx ? x + 50 : x - 50, cy - u * 1.2);
  }
  // Çember dişli ve kutu (taşıyıcı)
  ctx.fillStyle = '#e0a458';
  ctx.fillRect(cx - u * 2.1, cy - u * 2.2, u * 0.5, u * 4.4);
  ctx.strokeStyle = '#8a6230';
  ctx.strokeRect(cx - u * 2.1, cy - u * 2.2, u * 0.5, u * 4.4);
  ctx.strokeStyle = '#8794a3';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - u * 1.6, cy - u * 1.6, u * 3.2, u * 3.2);
  ctx.lineWidth = 1;
  // Aks (yan) dişlileri
  ctx.fillStyle = '#7ee0c3';
  for (const side of [-1, 1]) ctx.fillRect(cx + side * u * 1.0 - u * 0.25, cy - u * 0.9, u * 0.5, u * 1.8);
  // Örümcek (planet) dişliler: kendi eksenlerinde dönüş = fark
  for (const side of [-1, 1]) {
    const y = cy + side * u * 1.05;
    ctx.save();
    ctx.translate(cx, y);
    ctx.fillStyle = '#b48cff';
    ctx.beginPath(); ctx.arc(0, 0, u * 0.45, 0, TAU); ctx.fill();
    ctx.rotate(s.spiderAngle * side);
    ctx.strokeStyle = '#2a1f45';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-u * 0.4, 0); ctx.lineTo(u * 0.4, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#c9d4df';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('çember dişli', cx - u * 1.85, cy - u * 2.35);
  ctx.fillText('örümcek dişliler', cx + u * 0.2, cy + u * 1.95);
  ctx.fillText(`Ortalama: (${fmt(s.left, 0)} + ${fmt(s.right, 0)}) / 2 = ${fmt(s.carrierRpm, 0)} d/dk`, cx, H - 10);
  ctx.fillStyle = Math.abs(s.spider) > 1 ? '#b48cff' : '#8b98a5';
  ctx.fillText(Math.abs(s.spider) > 1 ? 'Virajda örümcek dişliler kendi ekseninde döner → tekerlekler farklı hızda' : 'Düz yolda örümcek dişliler dönmez, her şey birlikte döner', cx, 14);
  ctx.restore();
}
