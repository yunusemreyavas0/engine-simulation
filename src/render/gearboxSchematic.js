// İki milli manuel şanzıman şeması (yandan kesit): motor → volan → debriyaj → giriş mili →
// dişli çiftleri → senkromeçler → çıkış mili → son tahrik → diferansiyel → akslar → tekerlekler.
// Dişliler yandan dikdörtgen olarak görünür; üzerlerindeki çizgiler dönüş hızıyla kayar.
import { fmt } from '../core/format.js';
import { clamp } from '../core/math.js';

const COL = {
  shaft: '#8794a3', input: '#5aa9ff', output: '#7ee0c3', idle: '#56657a', locked: '#ffd166',
  flow: 'rgba(255,160,60,0.9)', text: '#c9d4df', muted: '#8b98a5', body: '#1a222d',
};

// Dikdörtgen dişli (yandan görünüş) — hareketli diş çizgileriyle
function sideGear(ctx, x, yc, halfH, w, angle, color, edge, toothPx = 7) {
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, yc - halfH, w, halfH * 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w / 2, yc - halfH, w, halfH * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(13,17,23,0.45)';
  ctx.lineWidth = 2;
  const travel = (angle * halfH) % toothPx;
  for (let y = yc - halfH - toothPx + travel; y < yc + halfH + toothPx; y += toothPx) {
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y + 3); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - w / 2, yc - halfH, w, halfH * 2);
}

export function drawGearboxSchematic(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const Hh = view.height;
  const gb = s.gb;
  const yIn = Hh * 0.24;
  const D = Hh * 0.25; // miller arası mesafe
  const yOut = yIn + D;
  const yDiff = yOut + Hh * 0.22;
  const xEng = 14;
  const xFly = 92;
  const xShaft0 = 128;
  const xEnd = W - 18;
  const gw = Math.max(10, Math.min(18, W / 60));
  const flowOn = s.flow;

  // Dişli yerleşimi: [1 S1 2] [3 S2 4] [5 S3] [R SR]
  const order = [['1', 'S1', '2'], ['3', 'S2', '4'], ['5', 'S3', null], ['R', 'SR', null]];
  const gStart = xShaft0 + 150;
  const groupW = (xEnd - gStart - 20) / 4;
  const pos = {};
  order.forEach((grp, gi) => {
    const x0 = gStart + gi * groupW + groupW * 0.18;
    const step = groupW * 0.3;
    grp.forEach((n, k) => { if (n) pos[n] = x0 + k * step; });
  });
  const allPairs = [...gb.gears, gb.reverse];
  const engagedName = s.gear !== 'N' ? s.gear : null;

  ctx.save();
  ctx.font = '11px system-ui, sans-serif';

  // Gövde (şanzıman kutusu)
  ctx.fillStyle = COL.body;
  ctx.strokeStyle = '#2a3544';
  ctx.beginPath();
  ctx.roundRect(xShaft0 + 40, yIn - D * 0.85, xEnd - xShaft0 - 30, yDiff - yIn + D * 1.45, 12);
  ctx.fill();
  ctx.stroke();

  // Motor
  ctx.fillStyle = '#2a3442';
  ctx.strokeStyle = '#56657a';
  ctx.beginPath(); ctx.roundRect(xEng, yIn - 46, 62, 92, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.fillText('MOTOR', xEng + 31, yIn - 8);
  ctx.fillStyle = s.running ? '#7ee0c3' : '#ff5c5c';
  ctx.fillText(`${fmt(s.engineRpm, 0)} d/dk`, xEng + 31, yIn + 10);

  // Volan + debriyaj
  const e = clamp(s.engagement, 0, 1);
  const gap = (1 - e) * 7;
  const fwH = D * 0.62;
  ctx.fillStyle = '#6b7889';
  ctx.fillRect(xFly - 7, yIn - fwH, 10, fwH * 2); // volan
  const slipGlow = s.slipping ? 'rgba(255,150,60,0.85)' : '#c98f5a';
  ctx.fillStyle = slipGlow;
  ctx.fillRect(xFly + 3 + gap * 0.5, yIn - fwH * 0.82, 5, fwH * 1.64); // disk balatası
  ctx.fillStyle = '#8794a3';
  ctx.fillRect(xFly + 8 + gap, yIn - fwH * 0.8, 6, fwH * 1.6); // baskı plakası
  if (s.slipping) {
    ctx.shadowColor = 'rgba(255,140,40,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(255,150,60,0.35)';
    ctx.fillRect(xFly - 2, yIn - fwH, 22, fwH * 2);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = COL.muted;
  ctx.fillText('Volan', xFly - 2, yIn - fwH - 16);
  ctx.fillText('Debriyaj', xFly + 18, yIn - fwH - 4);
  ctx.fillStyle = s.slipping ? '#ffb070' : e > 0.99 ? '#7ee0c3' : e < 0.01 ? '#ff7b7b' : '#f5b041';
  ctx.fillText(s.slipping ? 'KAYIYOR' : e > 0.99 ? 'BAĞLI' : e < 0.01 ? 'AYRIK' : 'KISMEN', xFly + 10, yIn + fwH + 14);

  // Güç akışı (arka plan parıltısı)
  if (flowOn && engagedName) {
    ctx.strokeStyle = 'rgba(255,160,60,0.35)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    const xg = pos[engagedName];
    ctx.beginPath();
    ctx.moveTo(xEng + 62, yIn); ctx.lineTo(xg, yIn); ctx.lineTo(xg, yOut);
    ctx.lineTo(xShaft0 + 52, yOut); ctx.lineTo(xShaft0 + 52, yDiff);
    ctx.moveTo(30, yDiff); ctx.lineTo(W - 30, yDiff);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  }

  // Giriş mili
  ctx.strokeStyle = COL.input;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(xFly + 14, yIn); ctx.lineTo(xEnd - 30, yIn); ctx.stroke();
  // Çıkış mili
  ctx.strokeStyle = COL.output;
  ctx.beginPath(); ctx.moveTo(xShaft0 + 30, yOut); ctx.lineTo(xEnd - 30, yOut); ctx.stroke();
  ctx.lineWidth = 1;

  // Dişli çiftleri
  for (const g of allPairs) {
    const x = pos[g.name];
    const isR = g.name === 'R';
    const sum = g.z1 + g.z2;
    const r1 = (D * g.z1) / sum;
    let r2 = (D * g.z2) / sum;
    const engaged = engagedName === g.name;
    const ang = s.angles.gears[g.name] || 0;
    if (isR) r2 *= 0.8; // geri vites: doğrudan kavramaz, ara dişli köprü olur
    sideGear(ctx, x, yIn, r1, gw, s.angles.input, COL.input, '#2b5f99');
    sideGear(ctx, x, yOut, r2, gw, ang, engaged ? COL.locked : '#6c7a8c', engaged ? '#ffe7a3' : '#3a4656');
    if (isR) {
      const rI = D * 0.22;
      sideGear(ctx, x + gw * 0.9, yIn + r1 + rI * 0.95, rI, gw * 0.8, s.angles.idler, '#b48cff', '#6d4fb3');
      ctx.fillStyle = '#b48cff';
      ctx.textAlign = 'left';
      ctx.fillText('ara dişli', x + gw * 1.6, yIn + r1 + rI);
    }
    ctx.fillStyle = engaged ? COL.locked : COL.text;
    ctx.textAlign = 'center';
    ctx.font = engaged ? '700 13px system-ui, sans-serif' : '600 12px system-ui, sans-serif';
    ctx.fillText(g.name, x, yIn - r1 - 8);
    ctx.font = '11px system-ui, sans-serif';
  }

  // Senkromeçler (göbek + kayan kovan)
  const syncs = { S1: ['1', '2'], S2: ['3', '4'], S3: ['5', null], SR: ['R', null] };
  for (const [name, [left, right]] of Object.entries(syncs)) {
    const x = pos[name];
    const hubH = D * 0.16;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(x - gw * 0.5, yOut - hubH, gw, hubH * 2);
    // Kovan konumu f: −1 sol dişliye kilitli, +1 sağ dişliye, 0 boşta; eşitleme sırasında arada
    const target = s.shift ? s.shift.target : null;
    const dist = Math.abs(pos[left] - x);
    let f = 0;
    if (engagedName === left) f = -1;
    else if (right && engagedName === right) f = 1;
    else if (target && (target === left || target === right)) f = (target === left ? -1 : 1) * (0.25 + 0.45 * (s.shift.progress || 0));
    const sleeveX = x + f * dist * 0.55;
    const active = f !== 0;
    ctx.fillStyle = active ? '#ffd166' : '#9aa7b5';
    ctx.fillRect(sleeveX - gw * 0.75, yOut - hubH - 6, gw * 1.5, hubH * 2 + 12);
    ctx.strokeStyle = '#0d1117';
    ctx.strokeRect(sleeveX - gw * 0.75, yOut - hubH - 6, gw * 1.5, hubH * 2 + 12);
    ctx.fillStyle = COL.muted;
    ctx.textAlign = 'center';
    ctx.fillText(name === 'SR' ? 'kavrama' : name, x, yOut - hubH - 12);
  }

  // Son tahrik pinyonu + diferansiyel çember dişlisi
  const xFd = xShaft0 + 52;
  const fd = gb.finalDrive;
  const dFd = yDiff - yOut;
  const rp = (dFd * fd.z1) / (fd.z1 + fd.z2);
  const rr = (dFd * fd.z2) / (fd.z1 + fd.z2);
  sideGear(ctx, xFd, yOut, rp, gw, s.angles.output, COL.output, '#3c8f78');
  sideGear(ctx, xFd, yDiff, rr, gw * 1.2, s.angles.ring, '#e0a458', '#8a6230');
  // Akslar ve tekerlekler
  ctx.strokeStyle = '#a0a9b5';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(40, yDiff); ctx.lineTo(W - 40, yDiff); ctx.stroke();
  ctx.lineWidth = 1;
  for (const xw of [22, W - 22]) {
    ctx.fillStyle = '#1f252d';
    ctx.strokeStyle = '#56657a';
    ctx.beginPath(); ctx.roundRect(xw - 12, yDiff - 34, 24, 68, 6); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(xw - 12, yDiff - 34, 24, 68); ctx.clip();
    ctx.strokeStyle = 'rgba(160,170,180,0.5)';
    const tr = (s.angles.wheel * 34) % 9;
    for (let y = yDiff - 43 + tr; y < yDiff + 43; y += 9) { ctx.beginPath(); ctx.moveTo(xw - 12, y); ctx.lineTo(xw + 12, y); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = COL.muted;
  ctx.textAlign = 'center';
  ctx.fillText('Sol tekerlek', 40, yDiff + 48);
  ctx.fillText('Sağ tekerlek', W - 46, yDiff + 48);
  ctx.textAlign = 'left';
  ctx.fillText(`Diferansiyel (son tahrik ${fd.z1}:${fd.z2})`, xFd + gw, yDiff + rr * 0.6);

  // Devir etiketleri
  ctx.textAlign = 'left';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = COL.input;
  ctx.fillText('Giriş mili', xFly + 26, yIn - 22);
  ctx.fillText(`${fmt(Math.abs(s.inputRpm), 0)} d/dk`, xFly + 26, yIn - 8);
  ctx.fillStyle = COL.output;
  ctx.fillText('Çıkış mili', xFd + gw * 0.8, yOut + 18);
  ctx.fillText(`${fmt(Math.abs(s.outputRpm), 0)} d/dk${s.outputRpm < -1 ? ' (geri)' : ''}`, xFd + gw * 0.8, yOut + 32);
  ctx.fillStyle = '#e0a458';
  ctx.fillText(`Tekerlek: ${fmt(Math.abs(s.wheelRpm), 0)} d/dk · ${fmt(Math.abs(s.kmh), 0)} km/h`, xFd + 54, yDiff + 22);
  ctx.restore();
}
