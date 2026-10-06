// Otomatik şanzıman çizimleri: tork konvertörü kesiti, eleman (kavrama/fren) blok şeması,
// Ravigneaux planet seti (önden, iki katman), sadeleştirilmiş hidrolik şema ve basit planet laboratuvarı.
import { fmt } from '../core/format.js';
import { clamp, TAU } from '../core/math.js';
import { drawGear } from './gearDraw.js';

export const MEMBER_COLORS = { S1: '#b48cff', S2: '#4fd1e8', C: '#7ee0c3', R: '#e0a458', IN: '#5aa9ff' };

// ---------- Tork konvertörü (yarım kesit) ----------
// s: { pumpRpm, turbineRpm, sr, tr, eff, locked, tccCap, tccMax, flow (0–1), phase(anim), SRc }
export function drawTorqueConverter(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W * 0.5;
  const axisY = H * 0.88;
  const rt = Math.min(H * 0.22, W * 0.15); // torus kesit yarıçapı
  const cy = axisY - rt * 2.0; // torus merkezi
  ctx.save();
  // Mil ve gövde
  ctx.fillStyle = '#56657a';
  ctx.fillRect(18, axisY - 4, W - 36, 8);
  ctx.strokeStyle = '#6b7889';
  ctx.lineWidth = 3;
  // Ön kapak (motora bağlı) torusun üstünden geçip pompaya kaynaklıdır
  ctx.beginPath();
  ctx.moveTo(cx - rt * 2.9, axisY - 6);
  ctx.lineTo(cx - rt * 2.9, cy - rt * 1.2);
  ctx.quadraticCurveTo(cx - rt * 2.9, cy - rt * 1.45, cx - rt * 2.5, cy - rt * 1.45);
  ctx.lineTo(cx + rt * 0.5, cy - rt * 1.45);
  ctx.quadraticCurveTo(cx + rt * 1.25, cy - rt * 1.45, cx + rt * 1.0, cy - rt * 0.6);
  ctx.stroke();
  // Kilitleme kavraması (ön kapak ile türbin arası)
  const tccF = clamp(s.tccCap / Math.max(1, s.tccMax), 0, 1);
  ctx.fillStyle = s.locked ? '#ffd166' : tccF > 0.05 ? '#f5b041' : '#3a4656';
  ctx.fillRect(cx - rt * 2.75 + (1 - tccF) * 4, cy - rt * 1.2, rt * 0.22, rt * 1.6);
  ctx.fillStyle = '#c98f5a';
  ctx.fillRect(cx - rt * 2.83, cy - rt * 1.2, 4, rt * 1.6);
  // Türbin (sol yarım torus) ve pompa (sağ yarım torus)
  const half = (dir, fill, edge) => {
    ctx.beginPath();
    ctx.arc(cx + dir * rt * 0.06, cy, rt, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  half(-1, '#1b3550', '#5aa9ff');
  half(1, '#3a2a1a', '#ff9f43');
  // Kanat çizgileri (dönüşü göstermek için kayar)
  const blades = (dir, rpm, color) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + dir * rt * 0.06, cy, rt * 0.96, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const off = ((s.anim * rpm) / 60) % 1;
    for (let k = -1; k < 9; k++) {
      const y = cy - rt + ((k + off) / 8) * 2 * rt;
      ctx.beginPath(); ctx.moveTo(cx - rt * 1.1, y); ctx.lineTo(cx + rt * 1.1, y); ctx.stroke();
    }
    ctx.restore();
  };
  blades(-1, s.turbineRpm, 'rgba(90,169,255,0.45)');
  blades(1, s.pumpRpm, 'rgba(255,159,67,0.45)');
  // Stator (iç yarıçapta, ortada)
  const statorLocked = !s.locked && s.sr < s.SRc;
  ctx.fillStyle = statorLocked ? '#7ee0c3' : '#56657a';
  ctx.beginPath();
  ctx.ellipse(cx, cy + rt * 0.78, rt * 0.22, rt * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#0d1117';
  ctx.beginPath(); ctx.moveTo(cx, cy + rt * 1.08); ctx.lineTo(cx, axisY - 4); ctx.stroke();
  // Yağ akışı (torus içinde döngü): pompa dışa atar → türbine çarpar → içten stator → pompa
  if (!s.locked && s.flow > 0.02) {
    ctx.strokeStyle = `rgba(255,214,102,${0.35 + 0.6 * s.flow})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -s.anim * 120 * s.flow;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rt * 0.62, rt * 0.62, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // yön okları
    ctx.fillStyle = 'rgba(255,214,102,0.95)';
    for (const [a, rot] of [[-Math.PI / 2, Math.PI], [Math.PI / 2, 0]]) {
      const x = cx + Math.cos(a) * rt * 0.62;
      const y = cy + Math.sin(a) * rt * 0.62;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // Etiketler
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5aa9ff';
  ctx.fillText('Türbin', cx - rt * 0.6, cy - rt * 1.12);
  ctx.fillStyle = '#ff9f43';
  ctx.fillText('Pompa (çark)', cx + rt * 0.7, cy - rt * 1.12);
  // Devirler renkli çarkların üstünde: iki temada da açık renk yazı
  ctx.fillStyle = '#f4f8fc';
  ctx.fillText(`${fmt(s.turbineRpm, 0)} d/dk`, cx - rt * 0.6, cy + 4);
  ctx.fillText(`${fmt(s.pumpRpm, 0)} d/dk`, cx + rt * 0.6, cy + 4);
  ctx.fillStyle = statorLocked ? '#7ee0c3' : '#8b98a5';
  ctx.fillText(statorLocked ? 'Stator: kilitli (tork artırıyor)' : 'Stator: serbest dönüyor', cx, axisY + 2 - 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = s.locked ? '#ffd166' : '#8b98a5';
  ctx.fillText(s.locked ? 'Kilitleme kavraması: KİLİTLİ' : tccF > 0.05 ? 'Kilitleme kavraması: kapanıyor…' : 'Kilitleme kavraması: açık', 10, 16);
  ctx.fillStyle = '#c9d4df';
  ctx.fillText('← motor (ön kapak)', 10, axisY - 12);
  ctx.textAlign = 'right';
  ctx.fillText('şanzımana (türbin mili) →', W - 10, axisY - 12);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  ctx.fillText(`SR = ${fmt(s.sr, 2)} · TR = ${fmt(s.tr, 2)} · verim %${fmt(s.eff * 100, 0)}`, W - 10, 16);
  ctx.restore();
}

// ---------- Eleman blok şeması (kavramalar / frenler) ----------
// s: { pressures {K1..F}, speeds {IN,S1,S2,C,R}, flowOn, gearLabel }
export function drawAutoElements(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const rear = s.rear || [];
  const rowH = 74;
  const H = view.height - rear.length * rowH; // ön (Ravigneaux) bölümün yüksekliği
  const xIn = 14;
  const xCl = W * 0.27;
  const xM = W * 0.55;
  const xBr = W * 0.84;
  const rows = { S2: H * 0.18, S1: H * 0.4, C: H * 0.62, R: H * 0.85 };
  ctx.save();
  ctx.font = '12px system-ui, sans-serif';
  // Giriş mili (türbin)
  ctx.fillStyle = MEMBER_COLORS.IN;
  ctx.fillRect(xIn, rows.S2 - 14, 64, rows.C - rows.S2 + 28);
  ctx.fillStyle = '#0d1117';
  ctx.textAlign = 'center';
  ctx.fillText('GİRİŞ', xIn + 32, (rows.S2 + rows.C) / 2 - 6);
  ctx.fillText('(türbin)', xIn + 32, (rows.S2 + rows.C) / 2 + 9);
  const member = (key, label) => {
    const y = rows[key];
    ctx.fillStyle = MEMBER_COLORS[key];
    ctx.beginPath(); ctx.roundRect(xM - 70, y - 15, 140, 30, 8); ctx.fill();
    ctx.fillStyle = '#0d1117';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(label, xM, y - 2);
    ctx.font = '11px system-ui, sans-serif';
    const sp = s.speeds ? s.speeds[key] : 0;
    ctx.fillText(Math.abs(sp) < 1 ? 'duruyor' : `${fmt(sp, 0)} d/dk`, xM, y + 11);
  };
  const clutch = (name, y, target) => {
    const p = clamp(s.pressures[name] || 0, 0, 1);
    const on = p > 0.95;
    // hat
    ctx.strokeStyle = on ? '#ffb347' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xIn + 64, y); ctx.lineTo(xCl - 22, y); ctx.moveTo(xCl + 22, y); ctx.lineTo(xM - 70, rows[target]); ctx.stroke();
    // plaka paketi
    const gap = (1 - p) * 6;
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 ? '#c98f5a' : '#9aa7b5';
      const x = xCl - 14 + k * 8 + (k % 2 ? gap * 0.5 : -gap * 0.5) * (k < 2 ? 1 : -1);
      ctx.fillRect(x, y - 14, 5, 28);
    }
    ctx.fillStyle = on ? '#ffd166' : p > 0.02 ? '#f5b041' : '#8b98a5';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(name, xCl, y - 20);
    ctx.font = '10px system-ui, sans-serif';
    if (p > 0.02 && p < 0.98) ctx.fillText(`%${fmt(p * 100, 0)}`, xCl, y + 26);
  };
  const brake = (name, y, label) => {
    const p = clamp(s.pressures[name] || 0, 0, 1);
    const on = p > 0.95;
    ctx.strokeStyle = on ? '#ff6b6b' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xM + 70, y); ctx.lineTo(xBr - 20, y); ctx.stroke();
    ctx.fillStyle = on ? '#ff6b6b' : p > 0.02 ? '#f5b041' : '#3a4656';
    ctx.fillRect(xBr - 20, y - 13, 40, 26);
    // gövdeye bağlantı (taralı)
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(xBr + 24 + k * 5, y + 14); ctx.lineTo(xBr + 30 + k * 5, y - 14); ctx.stroke(); }
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(name, xBr, y + 4);
    ctx.fillStyle = '#8b98a5';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, xBr, y - 18);
  };
  clutch('K1', rows.S2, 'S2');
  clutch('K2', rows.S1, 'S1');
  clutch('K3', rows.C, 'C');
  member('S2', 'Küçük güneş');
  member('S1', 'Büyük güneş');
  member('C', 'Planet taşıyıcı');
  member('R', 'Çember → ÇIKIŞ');
  brake('B2', rows.S1, 'fren');
  brake('B1', rows.C - 14, 'fren');
  // Tek yönlü kavrama
  const pf = s.pressures.F || 0;
  ctx.fillStyle = pf > 0.5 ? '#ff6b6b' : '#3a4656';
  ctx.beginPath(); ctx.arc(xBr, rows.C + 20, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('F', xBr, rows.C + 24);
  ctx.strokeStyle = pf > 0.5 ? '#ff6b6b' : 'rgba(139,152,165,0.4)';
  ctx.beginPath(); ctx.moveTo(xM + 70, rows.C + 6); ctx.lineTo(xBr - 11, rows.C + 20); ctx.stroke();
  ctx.fillStyle = '#8b98a5';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('tek yönlü', xBr + 38, rows.C + 24);
  // Çıkış
  ctx.strokeStyle = MEMBER_COLORS.R;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(xM + 70, rows.R); ctx.lineTo(W - 14, rows.R); ctx.stroke();
  ctx.fillStyle = '#e0a458';
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(rear.length ? '→ arka sete' : '→ son tahrik', W - 14, rows.R - 8);
  // Arka basit planet setleri: çember giriş, taşıyıcı çıkış; fren güneşi tutar (azaltma), kavrama seti kilitler (1:1)
  rear.forEach((rs, k) => {
    const y0 = H + k * rowH;
    const yc = y0 + rowH / 2 - 2;
    ctx.strokeStyle = '#2a3544';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(10, y0 + 2); ctx.lineTo(W - 10, y0 + 2); ctx.stroke();
    ctx.setLineDash([]);
    const sp = s.speeds || {};
    const box = (x, label, val, col) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(x - 58, yc - 15, 116, 30, 8); ctx.fill();
      ctx.fillStyle = '#0d1117';
      ctx.textAlign = 'center';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(label, x, yc - 3);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(Math.abs(val) < 1 ? 'duruyor' : `${fmt(val, 0)} d/dk`, x, yc + 10);
    };
    const xR = W * 0.2;
    const xS = W * 0.5;
    const xC = W * 0.8;
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'left';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`${rs.name} (çember ${rs.zr} · güneş ${rs.zs})`, 12, y0 + 14);
    box(xR, 'Çember (giriş)', sp[rs.r] || 0, MEMBER_COLORS.R);
    box(xS, 'Güneş', sp[rs.s] || 0, MEMBER_COLORS.S1);
    box(xC, k === rear.length - 1 ? 'Taşıyıcı → ÇIKIŞ' : 'Taşıyıcı → sonraki', sp[rs.c] || 0, MEMBER_COLORS.C);
    const pB = clamp(s.pressures[rs.brake] || 0, 0, 1);
    const pK = clamp(s.pressures[rs.lock] || 0, 0, 1);
    ctx.font = '700 11px system-ui, sans-serif';
    // Fren (güneşi gövdeye tutar)
    ctx.fillStyle = pB > 0.95 ? '#ff6b6b' : pB > 0.02 ? '#f5b041' : '#3a4656';
    ctx.fillRect(xS - 22, yc + 19, 44, 14);
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.fillText(`${rs.brake} fren`, xS, yc + 30);
    // Kilit kavraması (güneş ↔ taşıyıcı)
    ctx.strokeStyle = pK > 0.95 ? '#ffb347' : 'rgba(139,152,165,0.4)';
    ctx.lineWidth = pK > 0.95 ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(xS + 58, yc); ctx.lineTo(xC - 58, yc); ctx.stroke();
    ctx.fillStyle = pK > 0.95 ? '#ffd166' : pK > 0.02 ? '#f5b041' : '#8b98a5';
    ctx.fillText(`${rs.lock} kilit`, (xS + xC) / 2, yc - 8);
    ctx.fillStyle = pK > 0.5 ? '#ffd166' : pB > 0.5 ? '#ff8a8a' : '#8b98a5';
    ctx.font = '600 11px system-ui, sans-serif';
    const mode = pK > 0.5 ? 'şu an: 1:1 (direkt)' : pB > 0.5 ? `şu an: azaltma ×${fmt(1 + rs.zs / rs.zr, 2)}` : 'şu an: serbest';
    ctx.textAlign = 'right';
    ctx.fillText(mode, W - 12, y0 + 14);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Vites: ${s.gearLabel}`, 10, 16);
  ctx.restore();
}

// ---------- Ravigneaux planet seti (önden, iki katman) ----------
// s: { teeth, angles {S1,S2,C,R,long,short}, held: [members], inputs: [members], speeds }
export function drawRavigneaux(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const t = s.teeth;
  const cw = W / 2;
  const Rmax = Math.min(cw * 0.42, H * 0.34);
  const m = (2 * Rmax) / (t.ring + 6); // modül (px/diş)
  const rS1 = (t.sunLarge * m) / 2;
  const rS2 = (t.sunSmall * m) / 2;
  const rR = (t.ring * m) / 2;
  const rPL = (t.pinionLong * m) / 2;
  const rPS = (t.pinionShort * m) / 2;
  const dLong = rS1 + rPL;
  const dShort = rS2 + rPS;
  const dPP = rPS + rPL;
  const phi = Math.acos((dShort * dShort + dLong * dLong - dPP * dPP) / (2 * dShort * dLong));
  const tag = (x, y, key) => {
    const held = s.held.includes(key);
    const inp = s.inputs.includes(key);
    if (!held && !inp) return;
    ctx.save();
    ctx.font = '700 10px system-ui, sans-serif';
    const txt = held ? 'SABİT' : 'GİRİŞ';
    const w = ctx.measureText(txt).width + 8;
    ctx.fillStyle = held ? '#ff6b6b' : '#5aa9ff';
    ctx.fillRect(x - w / 2, y - 7, w, 14);
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y);
    ctx.restore();
  };
  const ringDraw = (cx, cy) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.angles.R);
    ctx.fillStyle = MEMBER_COLORS.R;
    ctx.beginPath();
    ctx.arc(0, 0, rR + m * 3.2, 0, TAU);
    ctx.arc(0, 0, rR + m * 0.6, 0, TAU, true);
    ctx.fill();
    ctx.strokeStyle = MEMBER_COLORS.R;
    ctx.lineWidth = Math.max(1.5, m * 0.9);
    for (let k = 0; k < t.ring; k++) {
      const a = (k / t.ring) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rR + m * 0.7), Math.sin(a) * (rR + m * 0.7)); ctx.lineTo(Math.cos(a) * (rR - m * 0.7), Math.sin(a) * (rR - m * 0.7)); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rR + m * 0.8, 0); ctx.lineTo(rR + m * 3, 0); ctx.stroke();
    ctx.restore();
  };
  const carrierDraw = (cx, cy, pos) => {
    ctx.strokeStyle = MEMBER_COLORS.C;
    ctx.lineWidth = Math.max(3, m * 1.6);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    pos.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  ctx.save();
  // Sol katman: büyük güneş + uzun planetler + çember
  for (const layer of [0, 1]) {
    const cx = cw * (layer + 0.5);
    const cy = H * 0.5 + 10;
    ringDraw(cx, cy);
    const longPos = [0, 1, 2].map(k => {
      const a = s.angles.C + (k * TAU) / 3;
      return [cx + Math.cos(a) * dLong, cy + Math.sin(a) * dLong, a];
    });
    if (layer === 0) {
      carrierDraw(cx, cy, longPos);
      drawGear(ctx, cx, cy, rS1, t.sunLarge, s.angles.S1, { fill: MEMBER_COLORS.S1, edge: '#6d4fb3' });
      longPos.forEach(([x, y]) => drawGear(ctx, x, y, rPL, t.pinionLong, s.angles.long, { fill: '#9aa7b5', edge: '#56657a' }));
      tag(cx, cy, 'S1');
    } else {
      const shortPos = [0, 1, 2].map(k => {
        const a = s.angles.C + (k * TAU) / 3 - phi;
        return [cx + Math.cos(a) * dShort, cy + Math.sin(a) * dShort];
      });
      carrierDraw(cx, cy, longPos);
      drawGear(ctx, cx, cy, rS2, t.sunSmall, s.angles.S2, { fill: MEMBER_COLORS.S2, edge: '#1d7f8f' });
      longPos.forEach(([x, y]) => drawGear(ctx, x, y, rPL, t.pinionLong, s.angles.long, { fill: '#9aa7b5', edge: '#56657a' }));
      shortPos.forEach(([x, y]) => drawGear(ctx, x, y, rPS, t.pinionShort, s.angles.short, { fill: '#c9d4df', edge: '#6c7887' }));
      tag(cx, cy, 'S2');
    }
    tag(cx, cy - rR - m * 5.2, 'R');
    tag(longPos[0][0], longPos[0][1] - rPL - 10, 'C');
    ctx.fillStyle = '#c9d4df';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(layer === 0 ? 'Büyük güneş katmanı' : 'Küçük güneş katmanı', cx, 14);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(layer === 0 ? 'S1 + uzun planetler + çember' : 'S2 + kısa + uzun planetler + çember', cx, 28);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    const sp = s.speeds || {};
    const sun = layer === 0 ? 'S1' : 'S2';
    ctx.fillText(`güneş ${fmt(sp[sun] || 0, 0)} · taşıyıcı ${fmt(sp.C || 0, 0)} · çember ${fmt(sp.R || 0, 0)} d/dk`, cx, H - 8);
  }
  ctx.restore();
}

// ---------- Hidrolik şema ----------
// s: { selector, linePressure, pressures, elements:[...], solenoids:[{name,on}], tcc, throttle, kmh, flowAnim }
export function drawHydraulics(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';
  const box = (x, y, w, h, title, sub, active, color = '#4fb3ff') => {
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = active ? color : '#2a3544';
    ctx.lineWidth = active ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.stroke();
    const lines = title.split('\n');
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.font = '600 11px system-ui, sans-serif';
    const top = y + h / 2 - ((lines.length - 1) * 12 + (sub ? 12 : 0)) / 2 + 4;
    lines.forEach((l, k) => ctx.fillText(l, x + w / 2, top + k * 12));
    if (sub) {
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#8b98a5';
      ctx.fillText(sub, x + w / 2, top + lines.length * 12);
    }
  };
  const pipe = (pts, p, color = '#ffb347') => {
    ctx.strokeStyle = p > 0.05 ? color : 'rgba(139,152,165,0.25)';
    ctx.lineWidth = p > 0.05 ? 1.5 + 3 * p : 1.5;
    ctx.setLineDash(p > 0.05 ? [6, 5] : []);
    ctx.lineDashOffset = -s.flowAnim * 30;
    ctx.beginPath();
    pts.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const bw = W * 0.17;
  const bh = 46;
  const y0 = 24;
  const xP = W * 0.02;
  const xRg = W * 0.215;
  const xMv = W * 0.41;
  const xT = W * 0.81;
  // Pompa → regülatör → manuel valf
  box(xP, y0, bw, bh, 'Yağ\npompası', 'motorla döner', true, '#ff9f43');
  box(xRg, y0, bw, bh, 'Basınç\nregülatörü', `${fmt(s.linePressure, 1)} bar`, true);
  box(xMv, y0, bw, bh, 'Manuel\nvalf', `konum ${s.selector}`, true);
  pipe([[xP + bw, y0 + bh / 2], [xRg, y0 + bh / 2]], 1);
  pipe([[xRg + bw, y0 + bh / 2], [xMv, y0 + bh / 2]], 1);
  // TCU + solenoidler
  box(xT, y0, bw, bh, 'TCU', `${fmt(s.kmh, 0)} km/h · %${fmt(s.throttle * 100, 0)}`, true, '#7ee0c3');
  const yS = y0 + bh + 34;
  const sol = (x, label, on) => {
    ctx.strokeStyle = 'rgba(126,224,195,0.6)';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xT + bw / 2, y0 + bh); ctx.lineTo(x, yS - 9); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = on ? '#3fcf6e' : '#3a4656';
    ctx.beginPath(); ctx.arc(x, yS, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'center';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, x, yS + 22);
  };
  const xV = xMv;
  box(xV, yS - bh / 2, bw, bh, 'Vites\nvalfleri', '', true);
  pipe([[xMv + bw / 2, y0 + bh], [xV + bw / 2, yS - bh / 2]], s.selector === 'P' || s.selector === 'N' ? 0 : 1);
  // Solenoidler: [{ name, on }] — 4 ileride iki vites solenoidi (ikili kod), diğerlerinde eleman başına bir solenoid
  const sols = [...(s.solenoids || []), { name: 'TCC', on: s.tcc }];
  const sx0 = W * 0.64;
  const sx1 = W * 0.93;
  const solX = sols.map((_, k) => (sols.length === 1 ? sx0 : sx0 + ((sx1 - sx0) * k) / (sols.length - 1)));
  sols.forEach((so, k) => sol(solX[k], so.name, so.on));
  const xTcc = solX[solX.length - 1];
  ctx.strokeStyle = 'rgba(126,224,195,0.35)';
  ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.moveTo(solX[0] - 9, yS); ctx.lineTo(xV + bw, yS); ctx.stroke();
  ctx.setLineDash([]);
  const bwOld = bw;
  // Elemanlar
  const els = s.elements || ['K1', 'K2', 'K3', 'B1', 'B2'];
  const nBox = els.length + 1;
  const yE = H - 52;
  const ew = Math.min(70, (W - 40) / (nBox * 1.08));
  const gapE = (W - 40 - ew * nBox) / (nBox - 1);
  els.forEach((e, k) => {
    const x = 20 + k * (ew + gapE);
    const p = clamp(s.pressures[e] || 0, 0, 1);
    pipe([[xV + bwOld * 0.5, yS + bh / 2], [xV + bwOld * 0.5, yE - 24], [x + ew / 2, yE - 24], [x + ew / 2, yE]], p);
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = p > 0.95 ? '#ffb347' : '#2a3544';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, yE, ew, 40, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p > 0.95 ? '#ffb347' : '#f5b041';
    ctx.fillRect(x + 3, yE + 40 - 3 - 34 * p, 6, 34 * p);
    ctx.fillStyle = '#e6edf3';
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.font = `700 ${ew < 50 ? 11 : 12}px system-ui, sans-serif`;
    ctx.fillText(e, x + ew / 2 + 4, yE + 18);
    ctx.font = `${ew < 52 ? 9 : 10}px system-ui, sans-serif`;
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(ew < 52 ? fmt(p * s.linePressure, 1) : `${fmt(p * s.linePressure, 1)} bar`, x + ew / 2 + 4, yE + 32);
  });
  // TCC elemanı
  const xc = 20 + els.length * (ew + gapE);
  const pt = s.tcc ? 1 : 0;
  pipe([[xTcc, yS + 9], [xTcc, yE - 10], [xc + ew / 2, yE - 10], [xc + ew / 2, yE]], pt, '#ffd166');
  ctx.fillStyle = '#1c2430';
  ctx.strokeStyle = pt ? '#ffd166' : '#2a3544';
  ctx.beginPath(); ctx.roundRect(xc, yE, ew, 40, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('Kilitleme', xc + ew / 2, yE + 17);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(pt ? 'açık (basınçlı)' : 'kapalı', xc + ew / 2, yE + 31);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8b98a5';
  ctx.fillText('Basınçlı hat: turuncu · kalınlık ≈ basınç', 10, 14);
  ctx.restore();
}

// ---------- Basit planet laboratuvarı ----------
// s: { zs, zp, zr, angles {s,c,r,p}, input, held, output, ratio }
export function drawSimplePlanet(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const cx = W * 0.36;
  const cy = H * 0.52;
  const Rr = Math.min(W * 0.3, H * 0.42);
  const m = (2 * Rr) / (s.zr + 6);
  const rs = (s.zs * m) / 2;
  const rp = (s.zp * m) / 2;
  const rr = (s.zr * m) / 2;
  const d = rs + rp;
  const role = k => (k === s.input ? 'GİRİŞ' : k === s.held ? 'SABİT' : k === s.output ? 'ÇIKIŞ' : '');
  const roleColor = k => (k === s.input ? '#5aa9ff' : k === s.held ? '#ff6b6b' : '#3fcf6e');
  ctx.save();
  // Çember
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.angles.r);
  ctx.fillStyle = '#e0a458';
  ctx.beginPath(); ctx.arc(0, 0, rr + m * 3, 0, TAU); ctx.arc(0, 0, rr + m * 0.6, 0, TAU, true); ctx.fill();
  ctx.strokeStyle = '#e0a458';
  ctx.lineWidth = Math.max(1.5, m * 0.9);
  for (let k = 0; k < s.zr; k++) {
    const a = (k / s.zr) * TAU;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rr + m * 0.7), Math.sin(a) * (rr + m * 0.7)); ctx.lineTo(Math.cos(a) * (rr - m * 0.7), Math.sin(a) * (rr - m * 0.7)); ctx.stroke();
  }
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rr + m, 0); ctx.lineTo(rr + m * 2.8, 0); ctx.stroke();
  ctx.restore();
  // Taşıyıcı kolları
  const pos = [0, 1, 2].map(k => [cx + Math.cos(s.angles.c + (k * TAU) / 3) * d, cy + Math.sin(s.angles.c + (k * TAU) / 3) * d]);
  ctx.strokeStyle = '#7ee0c3';
  ctx.lineWidth = Math.max(4, m * 2);
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); pos.forEach(([x, y], k) => { if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.closePath(); ctx.stroke();
  ctx.globalAlpha = 1;
  drawGear(ctx, cx, cy, rs, s.zs, s.angles.s, { fill: '#b48cff', edge: '#6d4fb3' });
  pos.forEach(([x, y]) => drawGear(ctx, x, y, rp, s.zp, s.angles.p, { fill: '#9aa7b5', edge: '#56657a' }));
  // Roller
  const legendX = W * 0.72;
  const items = [['s', 'Güneş dişli', '#b48cff', s.zs], ['c', 'Planet taşıyıcı', '#7ee0c3', null], ['r', 'Çember dişli', '#e0a458', s.zr]];
  items.forEach(([k, name, col, z], i) => {
    const y = 30 + i * 46;
    ctx.fillStyle = col;
    ctx.fillRect(legendX, y - 10, 14, 14);
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${name}${z ? ` (${z} diş)` : ''}`, legendX + 22, y + 2);
    const r = role(k);
    if (r) {
      ctx.fillStyle = roleColor(k);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(r, legendX + 22, y + 19);
    }
  });
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#e6edf3';
  const ry = 30 + 3 * 46;
  if (s.ratio) {
    ctx.fillText(`Oran = ${fmt(s.ratio, 3)}`, legendX, ry);
    ctx.fillStyle = '#8b98a5';
    const kind = s.ratio < 0 ? 'Ters yön (geri vites)' : Math.abs(s.ratio) > 1 ? 'Hız azalır, tork artar' : 'Hız artar (overdrive)';
    ctx.fillText(kind, legendX, ry + 20);
    ctx.fillText(s.formula, legendX, ry + 40);
  } else {
    ctx.fillStyle = '#ff8a8a';
    ctx.fillText('Giriş ve sabit eleman farklı olmalı', legendX, ry);
  }
  ctx.restore();
}

// ---------- Arka basit planet setleri (önden) ----------
// s: { sets: gb.rearSets, angles: { [üye]: açı, ['p:'+üye]: planet açısı }, speeds, pressures }
export function drawRearSets(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const n = s.sets.length;
  const cw = W / n;
  ctx.save();
  s.sets.forEach((rs, k) => {
    const cx = cw * (k + 0.5);
    const cy = H * 0.52;
    const R = Math.min(cw * 0.36, H * 0.36);
    const m = (2 * R) / (rs.zr + 6);
    const rS = (rs.zs * m) / 2;
    const rP = (rs.zp * m) / 2;
    const rR = (rs.zr * m) / 2;
    const d = rS + rP;
    const ang = s.angles || {};
    // Çember
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang[rs.r] || 0);
    ctx.fillStyle = MEMBER_COLORS.R;
    ctx.beginPath(); ctx.arc(0, 0, rR + m * 3, 0, TAU); ctx.arc(0, 0, rR + m * 0.6, 0, TAU, true); ctx.fill();
    ctx.strokeStyle = MEMBER_COLORS.R;
    ctx.lineWidth = Math.max(1.2, m * 0.9);
    for (let j = 0; j < rs.zr; j++) {
      const a = (j / rs.zr) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (rR + m * 0.7), Math.sin(a) * (rR + m * 0.7)); ctx.lineTo(Math.cos(a) * (rR - m * 0.7), Math.sin(a) * (rR - m * 0.7)); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rR + m, 0); ctx.lineTo(rR + m * 2.8, 0); ctx.stroke();
    ctx.restore();
    // Taşıyıcı + planetler
    const pos = [0, 1, 2].map(j => [cx + Math.cos((ang[rs.c] || 0) + (j * TAU) / 3) * d, cy + Math.sin((ang[rs.c] || 0) + (j * TAU) / 3) * d]);
    ctx.strokeStyle = MEMBER_COLORS.C;
    ctx.lineWidth = Math.max(3, m * 1.6);
    ctx.beginPath(); pos.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
    drawGear(ctx, cx, cy, rS, rs.zs, ang[rs.s] || 0, { fill: MEMBER_COLORS.S1, edge: '#6d4fb3' });
    pos.forEach(([x, y]) => drawGear(ctx, x, y, rP, rs.zp, ang[`p:${rs.c}`] || 0, { fill: '#9aa7b5', edge: '#56657a' }));
    const pB = (s.pressures || {})[rs.brake] || 0;
    const pK = (s.pressures || {})[rs.lock] || 0;
    const tag = pK > 0.5 ? ['KİLİTLİ 1:1', '#ffd166'] : pB > 0.5 ? ['GÜNEŞ SABİT', '#ff6b6b'] : ['serbest', '#8b98a5'];
    ctx.font = '700 10px system-ui, sans-serif';
    const tw = ctx.measureText(tag[0]).width + 8;
    ctx.fillStyle = tag[1];
    ctx.fillRect(cx - tw / 2, cy - 7, tw, 14);
    ctx.fillStyle = '#0d1117';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag[0], cx, cy);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c9d4df';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`${rs.name}`, cx, 16);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`diş ${rs.zs}/${rs.zp}/${rs.zr} · ×${fmt(1 + rs.zs / rs.zr, 2)} veya 1:1`, cx, 30);
    const sp = s.speeds || {};
    ctx.fillText(`çember ${fmt(sp[rs.r] || 0, 0)} → taşıyıcı ${fmt(sp[rs.c] || 0, 0)} d/dk`, cx, H - 8);
  });
  ctx.restore();
}
