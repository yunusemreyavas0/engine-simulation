// Wankel (döner) motor kesiti: epitrokoid gövde, üçgen rotor, eksantrik mil, sabit dişli,
// emme/egzoz portları ve iki buji. Odacıklar o anki zamanın rengiyle boyanır.
// Matematik koordinatı (x büyük eksen) ekrana 90° döndürülerek çizilir: büyük eksen dikey,
// portlar solda, bujiler sağda.
import { wrap } from '../core/math.js';
import { fmt } from '../core/format.js';
import { STROKES, strokeIndex, cylinderOffsets, cycleAngle } from '../engine/firing.js';
import { housingPoint, shaftAngleFromAlpha, rotorState, flankControl, chamberPolygon, polygonCentroid, WANKEL_K } from '../engine/wankel.js';
import { intakeLift, exhaustLift } from '../engine/valves.js';
import { drawCycleDial } from './engineSection.js';

const C = {
  block: '#3a4656', blockEdge: '#56657a', rotor: '#aeb8c4', rotorEdge: '#7d8a99', gear: '#8794a3',
  shaft: '#c9d4df', text: '#e6edf3', muted: '#8b98a5', label: '#c9d4df',
};

// Bir rotorun yüzlerini (odacıkları) ve çevrim açılarını bulur.
// Dönen: { phi, faces: [{cyl, alpha}] } — faces[j] rotor yüzü j
export function rotorFaces(engine, row, globalDeg) {
  const offs = cylinderOffsets(engine);
  const a0 = cycleAngle(globalDeg, offs[row.cyl[0]]);
  const phi = shaftAngleFromAlpha(a0);
  const faces = [null, null, null];
  for (const c of row.cyl) {
    const a = cycleAngle(globalDeg, offs[c]);
    const j = Math.round(wrap(a - a0, 720) / 240) % 3;
    faces[j] = { cyl: c, alpha: a };
  }
  return { phi, faces };
}

// Tek rotor ünitesini (cx, cy) merkezli, R = rPx piksel ölçeğinde çizer.
// Dönen: odacık merkezleri [{cyl, x, y}] ve etiket bağlantı noktaları
function drawUnit(ctx, cx, cy, rPx, { phi, faces, selected, running, load, engine, detail = true }) {
  const e = 1 / WANKEL_K;
  const P = ([x, y]) => [cx + rPx * y, cy - rPx * x]; // döndürülmüş ekran eşlemesi
  const anchors = {};
  // Gövde bloğu
  const bw = rPx * (1 - e) + rPx * 0.34;
  const bh = rPx * (1 + e) + rPx * 0.3;
  ctx.fillStyle = C.block;
  ctx.strokeStyle = C.blockEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - bw, cy - bh, bw * 2, bh * 2, rPx * 0.22);
  ctx.fill();
  ctx.stroke();
  // Soğutma suyu kanalları (süsleme)
  if (detail) {
    ctx.fillStyle = 'rgba(80,150,255,0.12)';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sx * bw * 0.78, cy + sy * bh * 0.72, rPx * 0.08, rPx * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Portlar (sol): emme üstte, egzoz altta
  const portIn = P(housingPoint((290 * Math.PI) / 180, 1, e));
  const portEx = P(housingPoint((250 * Math.PI) / 180, 1, e));
  const fIn = faces.find(f => f && strokeIndex(f.alpha) === 0);
  const fEx = faces.find(f => f && strokeIndex(f.alpha) === 3);
  const inOpen = fIn ? intakeLift(engine.valves, fIn.alpha) / engine.valves.intakeLift : 0;
  const exOpen = fEx ? exhaustLift(engine.valves, fEx.alpha) / engine.valves.exhaustLift : 0;
  const portH = rPx * 0.14;
  ctx.fillStyle = `rgba(59,139,255,${0.25 + 0.6 * inOpen})`;
  ctx.fillRect(cx - bw - 2, portIn[1] - portH / 2, portIn[0] - (cx - bw) + 6, portH);
  ctx.fillStyle = `rgba(154,165,177,${0.25 + 0.6 * exOpen})`;
  ctx.fillRect(cx - bw - 2, portEx[1] - portH / 2, portEx[0] - (cx - bw) + 6, portH);
  anchors.emme = [cx - bw + 6, portIn[1]];
  anchors.egzoz = [cx - bw + 6, portEx[1]];

  // İç yüzey (epitrokoid)
  ctx.beginPath();
  for (let i = 0; i <= 180; i++) {
    const [x, y] = P(housingPoint((i / 180) * Math.PI * 2, 1, e));
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();
  ctx.strokeStyle = '#9aa7b5';
  ctx.lineWidth = 2;
  ctx.stroke();
  anchors.gövde = P(housingPoint(Math.PI * 0.18, 1, e));

  // Odacıklar
  const centers = [];
  faces.forEach((f, j) => {
    if (!f) return;
    const st = strokeIndex(f.alpha);
    const poly = chamberPolygon(phi, j, 1, e, 30).map(P);
    ctx.beginPath();
    poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    const since = wrap(f.alpha - 360, 720);
    let col = STROKES[st].color;
    ctx.globalAlpha = 0.7;
    if (running && st === 2 && since < 120) { col = '#ff7a3c'; ctx.globalAlpha = 0.9 - 0.4 * (since / 120) * (1 - load * 0.3); }
    if (!running && st === 2) ctx.globalAlpha = 0.35;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (f.cyl === selected) { ctx.strokeStyle = '#4fb3ff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    const [mx, my] = polygonCentroid(poly);
    centers.push({ cyl: f.cyl, x: mx, y: my });
  });

  // Bujiler (sağ, ψ = 90° ± 14°)
  for (const d of [76, 104]) {
    const [hx, hy] = P(housingPoint((d * Math.PI) / 180, 1, e));
    ctx.fillStyle = '#d8dee6';
    ctx.fillRect(hx + 2, hy - rPx * 0.025, rPx * 0.2, rPx * 0.05);
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(hx + rPx * 0.2, hy - rPx * 0.04, rPx * 0.1, rPx * 0.08);
  }
  anchors.buji = P(housingPoint((76 * Math.PI) / 180, 1, e)).map((v, i) => (i === 0 ? v + rPx * 0.2 : v));
  // Kıvılcım
  const firing = faces.find(f => f && wrap(f.alpha - 345, 720) < 25);
  if (running && firing && load > 0) {
    const [hx, hy] = P(housingPoint(Math.PI / 2, 1, e));
    const g = ctx.createRadialGradient(hx - rPx * 0.05, hy, 0, hx - rPx * 0.05, hy, rPx * 0.28);
    g.addColorStop(0, 'rgba(255,250,200,0.95)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hx - rPx * 0.05, hy, rPx * 0.28, 0, Math.PI * 2); ctx.fill();
  }

  // Rotor
  const { center, apexes } = rotorState(phi, 1, e);
  ctx.beginPath();
  const A0 = P(apexes[0]);
  ctx.moveTo(A0[0], A0[1]);
  for (let j = 0; j < 3; j++) {
    const a = apexes[j];
    const b = apexes[(j + 1) % 3];
    const c = P(flankControl(a, b, center));
    const B = P(b);
    ctx.quadraticCurveTo(c[0], c[1], B[0], B[1]);
  }
  ctx.closePath();
  const rc = P(center);
  const grd = ctx.createRadialGradient(rc[0], rc[1], rPx * 0.1, rc[0], rc[1], rPx);
  grd.addColorStop(0, '#c4ccd6');
  grd.addColorStop(1, '#8f9bab');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.strokeStyle = C.rotorEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Yanma girintileri (her yüzde)
  for (let j = 0; j < 3; j++) {
    const a = apexes[j];
    const b = apexes[(j + 1) % 3];
    const c = flankControl(a, b, center);
    const m = [(a[0] + b[0]) / 4 + c[0] / 2, (a[1] + b[1]) / 4 + c[1] / 2];
    const q = P([center[0] + (m[0] - center[0]) * 0.93, center[1] + (m[1] - center[1]) * 0.93]);
    ctx.fillStyle = 'rgba(40,48,60,0.55)';
    ctx.beginPath(); ctx.ellipse(q[0], q[1], rPx * 0.1, rPx * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Apeks contaları
  apexes.forEach(a => {
    const [x, y] = P(a);
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, rPx * 0.03), 0, Math.PI * 2); ctx.fill();
  });
  anchors.apeks = P(apexes[0]);
  anchors.rotor = P([center[0] + (apexes[1][0] - center[0]) * 0.55, center[1] + (apexes[1][1] - center[1]) * 0.55]);
  // Rotor iç dişlisi (3e) ve sabit dişli (2e): dişli oranı 3:2
  ctx.strokeStyle = '#5d6b7c';
  ctx.lineWidth = Math.max(2, rPx * 0.03);
  ctx.beginPath(); ctx.arc(rc[0], rc[1], rPx * 3 * e, 0, Math.PI * 2); ctx.stroke();
  if (detail) gearTeeth(ctx, rc[0], rc[1], rPx * 3 * e, 30, -phi / 3, '#5d6b7c', -1);
  const o = P([0, 0]);
  ctx.fillStyle = C.gear;
  ctx.beginPath(); ctx.arc(o[0], o[1], rPx * 2 * e, 0, Math.PI * 2); ctx.fill();
  if (detail) gearTeeth(ctx, o[0], o[1], rPx * 2 * e, 20, 0, C.gear, 1);
  anchors.sabit = [o[0] - rPx * 2 * e * 0.7, o[1] + rPx * 2 * e * 0.7];
  // Eksantrik mil: ana mil + eksantrik lob
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(rc[0], rc[1], rPx * 1.55 * e, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.shaft;
  ctx.beginPath(); ctx.arc(o[0], o[1], rPx * 0.85 * e, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ff9f43';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(rc[0], rc[1]); ctx.stroke();
  anchors.mil = [o[0], o[1]];
  return { centers, anchors };
}

function gearTeeth(ctx, x, y, r, n, rot, color, dir) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rot * (Math.PI / 180) + (i / n) * Math.PI * 2;
    const ix = x + Math.cos(a) * r;
    const iy = y + Math.sin(a) * r;
    ctx.beginPath();
    ctx.arc(ix + Math.cos(a) * dir * 1.5, iy + Math.sin(a) * dir * 1.5, Math.max(1, r * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Ana kesit: seçili odacığın bulunduğu rotor büyük çizilir
export function drawWankelSection(view, engine, { globalDeg, cylNo, cycle, showLabels = true, running = true, load = 1 }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const row = engine.rows.find(r => r.cyl.includes(cylNo)) || engine.rows[0];
  const { phi, faces } = rotorFaces(engine, row, globalDeg);
  const sel = faces.find(f => f && f.cyl === cylNo) || faces[0];
  const labelSpace = showLabels ? Math.min(240, W * 0.36) : 20;
  const rPx = Math.min((H - 120) / 2 / 1.45, (W - labelSpace) / 2 / 1.25);
  const cx = W / 2 + (showLabels ? 10 : 0);
  const cy = 46 + (H - 46) / 2;
  const ld = running ? load : 0;
  const { anchors } = drawUnit(ctx, cx, cy, rPx, { phi, faces, selected: cylNo, running, load: ld, engine });

  if (showLabels) {
    const items = [
      ['emme', 'Emme portu', 'L'], ['egzoz', 'Egzoz portu', 'L'], ['mil', 'Eksantrik mil', 'L'], ['sabit', 'Sabit dişli', 'L'],
      ['gövde', 'Epitrokoid gövde', 'R'], ['buji', 'Bujiler (2)', 'R'], ['rotor', 'Rotor', 'R'], ['apeks', 'Apeks contası', 'R'],
    ];
    ctx.font = `${W < 520 ? 10 : 12}px system-ui, sans-serif`;
    ctx.lineWidth = 1;
    const placed = { L: [], R: [] };
    const sorted = items.filter(it => anchors[it[0]]).sort((a, b) => anchors[a[0]][1] - anchors[b[0]][1]);
    for (const [key, text, side] of sorted) {
      const [ax, ay] = anchors[key];
      let ly = Math.max(52, ay);
      for (const py of placed[side]) if (Math.abs(ly - py) < 17) ly = py + 17;
      placed[side].push(ly);
      const tw = ctx.measureText(text).width;
      const tx = side === 'L' ? 8 : W - 8 - tw;
      const lx = side === 'L' ? 8 + tw + 4 : W - 8 - tw - 4;
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = 'rgba(201,212,223,0.9)';
      ctx.beginPath(); ctx.arc(ax, ay, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ly);
    }
  }

  // Üst bilgi şeridi
  const st = STROKES[strokeIndex(sel.alpha)];
  ctx.fillStyle = 'rgba(13,17,23,0.8)';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = st.color;
  ctx.fillRect(0, 36, W, 2);
  const narrow = W < 560;
  ctx.font = `700 ${narrow ? 13 : 15}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  const head = `${row.label || 'Rotor'} · odacık ${cylNo}`;
  ctx.fillText(head, 10, 19);
  ctx.fillStyle = st.color;
  ctx.fillText(st.name.toLocaleUpperCase('tr'), 18 + ctx.measureText(head).width, 19);
  ctx.font = `${narrow ? 11 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  const Pbar = cycle ? cycle.P[Math.floor(sel.alpha) % 720] / 1e5 : 1;
  ctx.fillText(narrow ? `α ${fmt(sel.alpha, 0)}° · ${fmt(Pbar, 1)} bar` : `Çevrim açısı ${fmt(sel.alpha, 0)}° · Mil ${fmt(phi % 360, 0)}° · P = ${fmt(Pbar, 1)} bar`, W - 10, 19);
  drawCycleDial(ctx, W - 50, H - 50, 38, sel.alpha);
  ctx.save();
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Rotor 1 tur = eksantrik mil 3 tur · her yüz 1 çevrim', 8, H - 6);
  ctx.restore();
}

// Dizilim görünümü: iki rotor yan yana. Dönen: tıklama kutuları [{cyl, x, y, w, h}]
export function drawWankelLayout(view, engine, { globalDeg, selected }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const n = engine.rows.length;
  const cellW = W / n;
  const rPx = Math.min((H - 30) / 2 / 1.35, cellW / 2 / 1.3);
  const boxes = [];
  engine.rows.forEach((row, i) => {
    const cx = cellW * (i + 0.5);
    const cy = H / 2 + 8;
    const { phi, faces } = rotorFaces(engine, row, globalDeg);
    const { centers } = drawUnit(ctx, cx, cy, rPx, { phi, faces, selected, running: true, load: 1, engine, detail: false });
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.muted;
    ctx.fillText(`${row.label} — mil ${fmt(phi % 360, 0)}°`, cx, 2);
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    centers.forEach(c => {
      ctx.fillStyle = c.cyl === selected ? '#4fb3ff' : '#fff';
      ctx.fillText(String(c.cyl), c.x, c.y);
      boxes.push({ cyl: c.cyl, x: c.x - rPx * 0.35, y: c.y - rPx * 0.35, w: rPx * 0.7, h: rPx * 0.7 });
    });
  });
  return boxes;
}
