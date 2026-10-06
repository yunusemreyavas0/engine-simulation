// Tek silindirin kesit görünümü: piston, biyel, krank mili, supaplar, eksantrik milleri,
// buji / enjektör / kızdırma bujisi, yanma odasındaki gaz ve akış okları.
// Ölçüler motor verisinden (çap, strok, biyel) gelir; çizim gerçek oranlarla yapılır.
import { degToRad, clamp, wrap } from '../core/math.js';
import { pistonPosition } from '../engine/kinematics.js';
import { intakeLift, exhaustLift, camRise } from '../engine/valves.js';
import { burnFraction, pressureAt } from '../engine/cycle.js';
import { STROKES, strokeIndex } from '../engine/firing.js';
import { fmt } from '../core/format.js';

const C = {
  block: '#3a4656', blockEdge: '#56657a', head: '#465466', headEdge: '#62728a',
  metal: '#b9c3cf', metalDark: '#7d8a99', steel: '#9aa7b5', crank: '#8794a3',
  water: 'rgba(80,150,255,0.10)', text: '#e6edf3', muted: '#8b98a5', label: '#c9d4df',
  intake: [59, 139, 255], compression: [242, 194, 48], burn: [255, 90, 60], hot: [255, 140, 50], exhaust: [154, 140, 130],
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));

// Çizim geometrisi (mm cinsinden, y aşağı pozitif, y=0 silindir üst yüzeyi)
function layoutMm(engine) {
  const B = engine.bore;
  const S = engine.stroke;
  const r = S / 2;
  const l = engine.conrod;
  const diesel = engine.type === 'diesel';
  const hRoof = diesel ? 0.07 * B : 0.17 * B;
  const roofAng = Math.atan(hRoof / (B / 2));
  const compH = 0.42 * B;
  const skirt = 0.32 * B;
  const wall = 0.13 * B;
  const yCrank = 0.8 + compH + l + r;
  const seatT = 0.48;
  const seatX = B / 2 - seatT * (B / 2);
  const seatY = -seatT * hRoof;
  const stemLen = 0.78 * B;
  const tappetH = 0.12 * B;
  const camR = 0.17 * B;
  const camDist = stemLen + tappetH + camR + 0.02 * B;
  const yCam = seatY - camDist * Math.cos(roofAng);
  const camX = seatX + camDist * Math.sin(roofAng);
  return {
    B, S, r, l, diesel, hRoof, roofAng, compH, skirt, wall, yCrank, seatX, seatY, stemLen, tappetH, camR, camDist, yCam, camX,
    headTop: yCam - camR - 0.2 * B,
    headSide: B / 2 + wall + 0.55 * B,
    yLinerBot: S + 0.8 + compH + skirt + 4,
    caseBot: yCrank + 1.6 * r + 0.1 * B,
  };
}

export function drawEngineSection(view, engine, geo, state) {
  const { alpha, cycle, showLabels = true, cylNo = 1, running = true } = state;
  const load = running ? (state.load ?? 1) : 0; // motor kapalıyken yakıt/ateşleme yok
  const ctx = view.begin('#0f151d');
  const L = layoutMm(engine);
  const W = view.width;
  const H = view.height;
  const labelSpace = showLabels ? Math.min(240, W * 0.36) : 20;
  const totalH = L.caseBot - L.headTop + 16;
  const totalW = 2 * L.headSide + 10;
  const s = Math.min((H - 70) / totalH, (W - labelSpace) / totalW);
  const ox = W / 2 + (showLabels ? 10 : 0);
  const oy = 46 + (-L.headTop + 4) * s;
  const X = x => ox + x * s;
  const Y = y => oy + y * s;

  const th = degToRad(alpha);
  const xPist = pistonPosition(geo, th) * 1000; // mm
  const yTop = xPist + 0.8;
  const yPin = yTop + L.compH;
  const pinX = L.r * Math.sin(th);
  const pinY = L.yCrank - L.r * Math.cos(th);
  const iLift = intakeLift(engine.valves, alpha);
  const eLift = exhaustLift(engine.valves, alpha);
  const xb = running ? burnFraction(engine, alpha) : 0;
  const stroke = strokeIndex(alpha);
  const P = pressureAt(cycle, alpha);
  const anchors = {};

  // ---------- Gaz rengi ----------
  const comb = engine.combustion;
  const socA = 360 + comb.soc;
  const eoc = socA + comb.duration;
  let gas;
  let gasA = 0.5;
  if (alpha < engine.valves.ivc && alpha < 200) gas = C.intake;
  else if (alpha < socA && alpha >= 180) gas = mix(C.intake, C.compression, clamp((alpha - 180) / (socA - 180), 0, 1));
  else if (alpha < 180) gas = C.intake;
  else if (alpha < eoc) gas = C.compression; // alev ayrıca çizilir
  else if (alpha < engine.valves.evo) gas = mix(C.burn, C.exhaust, clamp((alpha - eoc) / (engine.valves.evo - eoc), 0, 1) * 0.6);
  else gas = C.exhaust;
  gasA = clamp(0.28 + 0.12 * Math.log10(Math.max(P, 2e4) / 2e4) * 2, 0.25, 0.85);

  ctx.save();
  ctx.lineJoin = 'round';

  // ---------- Karter ve blok ----------
  const caseW = L.r + 1.75 * L.r;
  ctx.fillStyle = '#18202b';
  ctx.strokeStyle = C.blockEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-(L.B / 2 + L.wall)), Y(L.yLinerBot));
  ctx.lineTo(X(-caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(-caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.quadraticCurveTo(X(-caseW), Y(L.caseBot), X(-caseW + 0.15 * L.B), Y(L.caseBot));
  ctx.lineTo(X(caseW - 0.15 * L.B), Y(L.caseBot));
  ctx.quadraticCurveTo(X(caseW), Y(L.caseBot), X(caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.lineTo(X(caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(L.B / 2 + L.wall), Y(L.yLinerBot));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Yağ
  ctx.fillStyle = 'rgba(200,150,40,0.18)';
  ctx.fillRect(X(-caseW + 2), Y(L.caseBot - 0.12 * L.B), (2 * caseW - 4) * s, 0.12 * L.B * s - 2);
  anchors.karter = [X(-caseW + 0.1 * L.B), Y(L.caseBot - 0.2 * L.B)];

  // Silindir duvarları (blok)
  const bx = L.B / 2;
  for (const sg of [-1, 1]) {
    ctx.fillStyle = C.block;
    ctx.strokeStyle = C.blockEdge;
    ctx.beginPath();
    ctx.rect(X(sg > 0 ? bx : -bx - L.wall), Y(0), L.wall * s, L.yLinerBot * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.water; // su kanalı
    ctx.fillRect(X(sg > 0 ? bx + L.wall * 0.35 : -bx - L.wall * 0.65), Y(0.1 * L.B), L.wall * 0.3 * s, (L.S * 0.8) * s);
  }
  anchors.silindir = [X(-bx - L.wall / 2), Y(L.S * 0.55)];

  // ÜÖN / AÖN işaretleri
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(139,152,165,0.6)';
  ctx.lineWidth = 1;
  for (const [yy, t] of [[0.8, 'ÜÖN'], [L.S + 0.8, 'AÖN']]) {
    ctx.beginPath(); ctx.moveTo(X(bx + L.wall), Y(yy)); ctx.lineTo(X(L.headSide), Y(yy)); ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t, X(L.headSide) - 22, Y(yy) + 2);
  }
  ctx.setLineDash([]);

  // ---------- Yanma odası gazı ----------
  const chamber = () => {
    ctx.beginPath();
    ctx.moveTo(X(-bx), Y(yTop));
    ctx.lineTo(X(-bx), Y(0));
    ctx.lineTo(X(0), Y(-L.hRoof));
    ctx.lineTo(X(bx), Y(0));
    ctx.lineTo(X(bx), Y(yTop));
    ctx.closePath();
  };
  ctx.save();
  chamber();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();
  ctx.fillStyle = rgba(gas, gasA);
  ctx.fill();
  ctx.clip();
  // Alev cephesi (benzinli) veya püskürtme alevleri (dizel)
  const tipY = -L.hRoof + 2;
  if (xb > 0.001 && alpha < eoc + 10) {
    if (!L.diesel) {
      const maxR = Math.hypot(bx, yTop + L.hRoof) * 1.05;
      const rad = Math.sqrt(xb) * maxR;
      const g = ctx.createRadialGradient(X(0), Y(tipY), 0, X(0), Y(tipY), Math.max(1, rad * s));
      g.addColorStop(0, rgba([255, 230, 150], 0.95));
      g.addColorStop(0.55, rgba(C.burn, 0.85));
      g.addColorStop(0.93, rgba(C.hot, 0.75));
      g.addColorStop(1, rgba(C.hot, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(0), Y(tipY), Math.max(1, rad * s), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rgba(C.burn, 0.35 + 0.5 * xb);
      ctx.fillRect(X(-bx), Y(-L.hRoof), L.B * s, (yTop + L.hRoof) * s);
    }
  }
  ctx.restore();

  // ---------- Kanallar (emme solda, egzoz sağda) ----------
  const portColor = (lift, side) => {
    if (side === 'in') return rgba(C.intake, 0.45);
    return rgba(lift > 0 ? mix(C.hot, C.exhaust, 0.5) : C.exhaust, 0.45);
  };
  const portPath = sg => {
    const a = L.roofAng;
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const pxv = Math.cos(a);
    const pyv = sg * Math.sin(a);
    const w = 0.19 * L.B;
    const inner = [sx - sg * pxv * w, sy - sg * pyv * w]; // merkeze yakın kenar
    const outer = [sx + sg * pxv * w, sy + sg * pyv * w];
    const out = sg * L.headSide;
    const yC = sy - 0.5 * L.B; // kanal çıkış yüksekliği
    const hw = 0.13 * L.B;
    ctx.beginPath();
    ctx.moveTo(X(inner[0]), Y(inner[1]));
    ctx.bezierCurveTo(X(inner[0] + sg * 0.02 * L.B), Y(yC - 0.1 * L.B), X(sx + sg * 0.3 * L.B), Y(yC - hw), X(out), Y(yC - hw));
    ctx.lineTo(X(out), Y(yC + hw));
    ctx.bezierCurveTo(X(sx + sg * 0.45 * L.B), Y(yC + hw), X(outer[0] + sg * 0.05 * L.B), Y(sy - 0.1 * L.B), X(outer[0]), Y(outer[1]));
    ctx.closePath();
  };

  // ---------- Silindir kapağı ----------
  ctx.fillStyle = C.head;
  ctx.strokeStyle = C.headEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide), Y(0));
  ctx.lineTo(X(-bx), Y(0));
  ctx.lineTo(X(0), Y(-L.hRoof));
  ctx.lineTo(X(bx), Y(0));
  ctx.lineTo(X(L.headSide), Y(0));
  ctx.lineTo(X(L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Külbütör kapağı
  ctx.fillStyle = '#3b4859';
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide + 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide + 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Kanalların içi
  for (const [sg, lift, side] of [[-1, iLift, 'in'], [1, eLift, 'ex']]) {
    portPath(sg);
    ctx.fillStyle = '#0b0f14';
    ctx.fill();
    ctx.fillStyle = portColor(lift, side);
    ctx.fill();
  }
  anchors.emmekanali = [X(-L.headSide + 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.egzozkanali = [X(L.headSide - 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.yanmaodasi = [X(bx * 0.55), Y(Math.max(1, yTop * 0.5) - L.hRoof * 0.3)];

  // Akış okları
  const flowArrows = (sg, lift, inward) => {
    if (lift < 0.6) return;
    const sx = sg * L.seatX;
    const n = 3;
    ctx.save();
    ctx.strokeStyle = inward ? 'rgba(140,190,255,0.9)' : 'rgba(255,190,140,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = (inward ? -1 : 1) * alpha * 2;
    for (let k = 0; k < n; k++) {
      const off = (k - 1) * 0.1 * L.B;
      ctx.beginPath();
      ctx.moveTo(X(sg * L.headSide * 0.92), Y(L.seatY - 0.5 * L.B + off));
      ctx.quadraticCurveTo(X(sx + sg * 0.1 * L.B), Y(L.seatY - 0.45 * L.B + off), X(sx + off * 0.6), Y(L.seatY + 0.18 * L.B + lift * 0.8));
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- Supaplar, yaylar, iticiler ve eksantrikler ----------
  const drawValve = (sg, lift, dia, key, camKey, open, close) => {
    const ang = L.roofAng;
    const ux = sg * Math.sin(ang); // supap ekseni (yukarı yön) birim vektörü
    const uy = -Math.cos(ang);
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const hx = sx - ux * lift; // supap başı merkezi (açılınca odaya doğru iner)
    const hy = sy - uy * lift;
    const px = -uy; // eksene dik
    const py = ux;
    const r = dia / 2;
    // Gövde (sap)
    const topX = hx + ux * L.stemLen;
    const topY = hy + uy * L.stemLen;
    ctx.strokeStyle = C.metal;
    ctx.lineWidth = Math.max(2, 0.07 * L.B * s);
    ctx.beginPath(); ctx.moveTo(X(hx), Y(hy)); ctx.lineTo(X(topX), Y(topY)); ctx.stroke();
    // Yay (zikzak)
    const spBot = 0.38 * L.B;
    const spTop = L.stemLen - 0.02 * L.B;
    ctx.strokeStyle = '#7fbf7f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const coils = 7;
    for (let k = 0; k <= coils * 2; k++) {
      const t = k / (coils * 2);
      const d = (spBot + (spTop - spBot - lift) * t);
      const w = (k % 2 ? 1 : -1) * 0.13 * L.B;
      // yay alt ucu kapakta sabit, üst ucu supap sapıyla birlikte hareket eder
      const xx = sx + ux * d + px * w;
      const yy = sy + uy * d + py * w;
      if (k === 0) ctx.moveTo(X(xx), Y(yy)); else ctx.lineTo(X(xx), Y(yy));
    }
    ctx.stroke();
    // Supap başı (mantar)
    ctx.fillStyle = C.metal;
    ctx.strokeStyle = C.metalDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(hx + px * r), Y(hy + py * r));
    ctx.lineTo(X(hx - px * r), Y(hy - py * r));
    ctx.lineTo(X(hx - px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy - py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.lineTo(X(hx + px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy + py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    anchors[key] = [X(hx - px * r * sg * -0.2), Y(hy + 0.02 * L.B)];
    // Kova tipi itici
    const tw = 0.3 * L.B;
    const tcx = topX + ux * (L.tappetH / 2);
    const tcy = topY + uy * (L.tappetH / 2);
    ctx.save();
    ctx.translate(X(tcx), Y(tcy));
    ctx.rotate(sg * ang);
    ctx.fillStyle = C.steel;
    ctx.strokeStyle = C.metalDark;
    ctx.fillRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.strokeRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.restore();
    // Eksantrik (kam) — krankın yarı hızında döner
    const ccx = sx + ux * L.camDist;
    const ccy = sy + uy * L.camDist;
    const dur = close - open;
    const peak = (open + close) / 2;
    const toFollower = Math.atan2(-uy, -ux); // kam merkezinden iticiye yön (ekran açısı)
    const psiFollower = wrap((alpha - peak) / 2 + 180, 360) - 180; // iticinin gördüğü kam açısı
    ctx.save();
    ctx.translate(X(ccx), Y(ccy));
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const psi = -180 + (k * 360) / 120; // burna göre kam açısı
      const rr = L.camR + camRise(psi, dur, open === engine.valves.ivo ? engine.valves.intakeLift : engine.valves.exhaustLift);
      // kam saat yönünde döner: burun, iticiye göre psiFollower kadar geride/ileride
      const a = toFollower + degToRad(psi + psiFollower);
      const xx = Math.cos(a) * rr * s;
      const yy = Math.sin(a) * rr * s;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fillStyle = '#a7b2bf';
    ctx.strokeStyle = '#6c7887';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    // Mil
    ctx.fillStyle = '#56657a';
    ctx.beginPath(); ctx.arc(0, 0, L.camR * 0.45 * s, 0, Math.PI * 2); ctx.fill();
    // Dönüş işareti
    const mark = toFollower + degToRad(psiFollower);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mark) * L.camR * 0.9 * s, Math.sin(mark) * L.camR * 0.9 * s); ctx.stroke();
    ctx.restore();
    anchors[camKey] = [X(ccx), Y(ccy - L.camR)];
  };

  flowArrows(-1, iLift, true);
  flowArrows(1, eLift, false);
  drawValve(-1, iLift, 0.38 * L.B, 'emmesupabi', 'eksantrikemme', engine.valves.ivo, engine.valves.ivc);
  drawValve(1, eLift, 0.33 * L.B, 'egzozsupabi', 'eksantrikegzoz', engine.valves.evo, engine.valves.evc);

  // ---------- Buji / enjektör / kızdırma bujisi ----------
  const plugTop = L.headTop + 0.05 * L.B;
  if (!L.diesel) {
    // Buji (ortada)
    ctx.fillStyle = '#e8e3d8';
    ctx.fillRect(X(-0.06 * L.B), Y(plugTop), 0.12 * L.B * s, (-L.hRoof - 0.25 * L.B - plugTop) * s);
    ctx.fillStyle = '#9aa7b5';
    ctx.fillRect(X(-0.085 * L.B), Y(-L.hRoof - 0.25 * L.B), 0.17 * L.B * s, 0.23 * L.B * s);
    ctx.fillStyle = '#c9d4df';
    ctx.fillRect(X(-0.015 * L.B), Y(-L.hRoof - 0.02 * L.B), 0.03 * L.B * s, 0.05 * L.B * s);
    anchors.buji = [X(0.06 * L.B), Y(plugTop + 0.15 * L.B)];
    // Kıvılcım
    const sparkA = 360 - comb.sparkAdvance;
    const since = wrap(alpha - sparkA, 720);
    if (since < 10 && running) {
      ctx.strokeStyle = '#fff6a8';
      ctx.shadowColor = '#fff6a8';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = X(0);
      const cy = Y(-L.hRoof + 0.05 * L.B);
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 4, cy);
      ctx.lineTo(cx - 3, cy + 3);
      ctx.lineTo(cx + 2, cy + 8);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,246,168,0.35)';
      ctx.arc(cx, cy + 2, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Direkt enjektör (emme tarafında, yandan)
    const ix = -bx + 0.02 * L.B;
    const iy = -0.25 * L.hRoof - 0.02 * L.B;
    const ia = degToRad(28);
    ctx.save();
    ctx.translate(X(ix), Y(iy));
    ctx.rotate(ia);
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(-0.55 * L.B * s, -0.05 * L.B * s, 0.55 * L.B * s, 0.1 * L.B * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(-0.55 * L.B * s, -0.07 * L.B * s, 0.12 * L.B * s, 0.14 * L.B * s);
    ctx.restore();
    anchors.enjektor = [X(ix - 0.45 * L.B * Math.cos(ia)), Y(iy - 0.45 * L.B * Math.sin(ia))];
    // Püskürtme: emme zamanında (yükle uzar)
    const injStart = 60;
    const injEnd = 60 + 20 + 90 * load;
    if (load > 0.03 && alpha > injStart && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      ctx.translate(X(ix), Y(iy));
      ctx.rotate(ia);
      const len = 0.75 * L.B * s;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, 'rgba(230,255,200,0.9)');
      g.addColorStop(1, 'rgba(230,255,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * 0.3);
      ctx.lineTo(len, len * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Dizel enjektör (ortada, dikey)
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(X(-0.055 * L.B), Y(plugTop), 0.11 * L.B * s, (-L.hRoof - plugTop) * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(X(-0.08 * L.B), Y(plugTop), 0.16 * L.B * s, 0.12 * L.B * s);
    anchors.enjektor = [X(0.06 * L.B), Y(plugTop + 0.2 * L.B)];
    // Kızdırma bujisi (eğik)
    ctx.save();
    ctx.translate(X(0.2 * L.B), Y(-L.hRoof - 0.01 * L.B));
    ctx.rotate(degToRad(-25));
    ctx.fillStyle = '#c98f5a';
    ctx.fillRect(-0.025 * L.B * s, -0.55 * L.B * s, 0.05 * L.B * s, 0.57 * L.B * s);
    ctx.restore();
    anchors.kizdirma = [X(0.33 * L.B), Y(-L.hRoof - 0.4 * L.B)];
    // Püskürtme (yanma başlangıcından biraz önce, yükle uzar)
    const injA = 360 + comb.soc - comb.injectionAdvance;
    const injEnd = injA + 8 + 30 * load;
    if (load > 0.03 && alpha > injA && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      const tipx = X(0);
      const tipy = Y(-L.hRoof + 1);
      const len = (0.35 + 0.4 * clamp((alpha - injA) / 8, 0, 1)) * L.B * s;
      for (const a of [-60, -35, 35, 60]) {
        const aa = degToRad(90 + a);
        const g = ctx.createLinearGradient(tipx, tipy, tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(1, xb > 0.02 ? 'rgba(255,120,50,0.0)' : 'rgba(230,255,200,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(3, 0.06 * L.B * s);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Piston ----------
  const pw = L.B - 0.6;
  ctx.fillStyle = '#aeb8c4';
  ctx.strokeStyle = '#6c7887';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(-pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.quadraticCurveTo(X(pw / 2), Y(yTop + L.compH + L.skirt), X(pw / 2 - 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.lineTo(X(-pw / 2 + 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.quadraticCurveTo(X(-pw / 2), Y(yTop + L.compH + L.skirt), X(-pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dizel piston çanağı
  if (L.diesel) {
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.ellipse(X(0), Y(yTop), 0.28 * L.B * s, 0.12 * L.B * s, 0, 0, Math.PI);
    ctx.fill();
    if (xb > 0.001 && alpha < eoc + 10) {
      ctx.fillStyle = rgba(C.burn, 0.4 + 0.5 * xb);
      ctx.fill();
    }
  }
  // Segmanlar
  ctx.strokeStyle = '#59636f';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const yy = Y(yTop + 0.05 * L.B + k * 0.055 * L.B);
    ctx.beginPath(); ctx.moveTo(X(-pw / 2), yy); ctx.lineTo(X(-pw / 2 + 0.1 * L.B), yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(pw / 2 - 0.1 * L.B), yy); ctx.lineTo(X(pw / 2), yy); ctx.stroke();
  }
  anchors.piston = [X(pw / 2 - 0.05 * L.B), Y(yTop + 0.3 * L.B)];

  // ---------- Biyel ----------
  const rodW1 = 0.1 * L.B;
  const rodW2 = 0.16 * L.B;
  const dx = pinX - 0;
  const dy = pinY - yPin;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath();
  ctx.moveTo(X(nx * rodW1), Y(yPin + ny * rodW1));
  ctx.lineTo(X(pinX + nx * rodW2), Y(pinY + ny * rodW2));
  ctx.lineTo(X(pinX - nx * rodW2), Y(pinY - ny * rodW2));
  ctx.lineTo(X(-nx * rodW1), Y(yPin - ny * rodW1));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.14 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.08 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.biyel = [X(pinX * 0.5 + nx * rodW2), Y((yPin + pinY) / 2)];

  // ---------- Krank mili ----------
  const cw = 1.45 * L.r;
  ctx.save();
  ctx.translate(X(0), Y(L.yCrank));
  ctx.rotate(th);
  // karşı ağırlık + kol
  ctx.fillStyle = C.crank;
  ctx.strokeStyle = '#5d6977';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, cw * s, degToRad(35), degToRad(145));
  ctx.lineTo(-0.22 * L.B * s, -L.r * s);
  ctx.arc(0, -L.r * s, 0.22 * L.B * s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Biyel büyük başı + krank pimi
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.2 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d5dde6';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.12 * L.B * s, 0, Math.PI * 2); ctx.fill();
  // Ana muylu
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.16 * L.B * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.06 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.krank = [X(-cw * 0.7), Y(L.yCrank + cw * 0.5)];
  // Dönüş yönü oku
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  const ar = (cw + 0.12 * L.B) * s;
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), ar, degToRad(-60), degToRad(-15)); ctx.stroke();
  const ea = degToRad(-15);
  const ex = X(0) + Math.cos(ea) * ar;
  const ey = Y(L.yCrank) + Math.sin(ea) * ar;
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.beginPath(); ctx.moveTo(ex + 6, ey - 2); ctx.lineTo(ex - 3, ey - 6); ctx.lineTo(ex - 1, ey + 5); ctx.closePath(); ctx.fill();
  ctx.restore();

  // ---------- Etiketler ----------
  if (showLabels) {
    const items = [
      ['eksantrikemme', 'Eksantrik mili (emme)', 'L'],
      ['eksantrikegzoz', 'Eksantrik mili (egzoz)', 'R'],
      ['emmekanali', 'Emme kanalı', 'L'],
      ['egzozkanali', 'Egzoz kanalı', 'R'],
      ['emmesupabi', 'Emme supabı', 'L'],
      ['egzozsupabi', 'Egzoz supabı', 'R'],
      L.diesel ? ['enjektor', 'Enjektör (dizel)', 'L'] : ['buji', 'Buji', 'R'],
      L.diesel ? ['kizdirma', 'Kızdırma bujisi', 'R'] : ['enjektor', 'Enjektör (direkt)', 'L'],
      ['yanmaodasi', 'Yanma odası', 'R'],
      ['piston', 'Piston', 'R'],
      ['silindir', 'Silindir', 'L'],
      ['biyel', 'Biyel', 'R'],
      ['krank', 'Krank mili', 'L'],
    ];
    const leftX = 8;
    const rightX = W - 8;
    ctx.font = `${W < 520 ? 10 : 12}px system-ui, sans-serif`;
    ctx.lineWidth = 1;
    const placed = { L: [], R: [] };
    const sorted = items.filter(it => anchors[it[0]]).sort((a, b) => anchors[a[0]][1] - anchors[b[0]][1]);
    for (const [key, text, side] of sorted) {
      const [axp, ayp] = anchors[key];
      let ly = ayp;
      for (const py of placed[side]) if (Math.abs(ly - py) < 17) ly = py + 17;
      placed[side].push(ly);
      const tw = ctx.measureText(text).width;
      const tx = side === 'L' ? leftX : rightX - tw;
      const lx = side === 'L' ? leftX + tw + 4 : rightX - tw - 4;
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(axp, ayp); ctx.stroke();
      ctx.fillStyle = 'rgba(201,212,223,0.9)';
      ctx.beginPath(); ctx.arc(axp, ayp, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ly);
    }
  }

  // ---------- Üst bilgi şeridi ----------
  const st = STROKES[stroke];
  ctx.fillStyle = 'rgba(13,17,23,0.8)';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = st.color;
  ctx.fillRect(0, 36, W, 2);
  const narrow = W < 560;
  ctx.font = `700 ${narrow ? 13 : 15}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  const head = `Silindir ${cylNo}`;
  ctx.fillText(head, 10, 19);
  ctx.fillStyle = st.color;
  ctx.fillText(st.name.toLocaleUpperCase('tr'), 18 + ctx.measureText(head).width, 19);
  ctx.font = `${narrow ? 11 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.fillText(narrow ? `α ${fmt(alpha, 0)}° · ${fmt(P / 1e5, 1)} bar` : `Çevrim açısı ${fmt(alpha, 0)}° · Krank ${fmt(alpha % 360, 0)}° · P = ${fmt(P / 1e5, 1)} bar`, W - 10, 19);

  // Çevrim saati (720° → tek tur)
  drawCycleDial(ctx, W - 50, H - 50, 38, alpha);
}

export function drawCycleDial(ctx, cx, cy, r, alpha) {
  ctx.save();
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = STROKES[k].color;
    ctx.lineWidth = 9;
    ctx.globalAlpha = strokeIndex(alpha) === k ? 1 : 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + (k * Math.PI) / 2 + 0.03, -Math.PI / 2 + ((k + 1) * Math.PI) / 2 - 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const a = -Math.PI / 2 + degToRad(alpha / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['E', 'S', 'İ', 'Eg'].forEach((t, k) => {
    const aa = -Math.PI / 2 + (k + 0.5) * (Math.PI / 2);
    ctx.fillText(t, cx + Math.cos(aa) * (r - 14), cy + Math.sin(aa) * (r - 14));
  });
  ctx.fillStyle = '#8b98a5';
  ctx.fillText('720° = 2 tur', cx, cy + r + 10);
  ctx.restore();
}
