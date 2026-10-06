// Yol görünümü (arkadan): 3 şeritli yol perspektifte, araç arkadan görünür.
// Perspektif izdüşüm: kamera yüksekliği h_k, odak f → yerdeki (X, z) noktası ekranda
//   x = x₀ + f·X / z ,  y = y_ufuk + f·h_k / z
// Şerit çizgileri ve mesafe direkleri aracın aldığı yola göre kayar. Kuvvetler oklarla gösterilir:
// ileri (ekranda yukarı) çekiş, geri (aşağı) dirençler.
import { fmt } from '../core/format.js';
import { clamp, TAU } from '../core/math.js';
import { COUPE, drawCoupeRear } from './sportsCar.js';
import { drawCarRear2D } from './carSide2d.js';

const SURF_COL = { kuru: '#2b3138', islak: '#22303a', kar: '#cfd8e3', buz: '#b9dcef' };
const LANE_W = 3.5; // m
const CAM_H = 1.9; // m (araç arkasından ve biraz yukarıdan)
const CAR_Z = 7.5; // kameradan aracın arka tamponuna uzaklık [m]

// s: drawRoadScene ile aynı veri
export function drawRoadRearScene(view, s) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  // Eğim: yokuş yukarıda ufuk aşağı iner (yol önümüzde yükselir)
  const horizon = H * 0.36 + clamp(Math.tan(s.gradeRad || 0) * H * 1.2, -H * 0.12, H * 0.16);
  const f = Math.min(W * 1.3, H * 2.4);
  const narrow = W < 560;
  const x0 = W / 2;
  const proj = (X, z) => [x0 + (f * X) / z, horizon + (f * CAM_H) / z];
  ctx.save();
  // Gökyüzü ve tepeler (tema eşleştirmesiyle açık temada gündüz)
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0d1520');
  sky.addColorStop(1, '#1a2533');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 1);
  ctx.fillStyle = '#18222e';
  const par = (s.distance * 0.4) % 260;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = -par - 260; x < W + 260; x += 130) ctx.quadraticCurveTo(x + 65, horizon - 26 - (Math.abs(x) % 3) * 6, x + 130, horizon);
  ctx.lineTo(W, horizon);
  ctx.fill();
  // Yol kenarı (çim/toprak)
  ctx.fillStyle = s.surface === 'kar' ? '#dfe7ef' : '#26302a';
  ctx.fillRect(0, horizon, W, H - horizon);
  // Yol (3 şerit, ortadaki şeritte gidiyoruz)
  const half = (LANE_W * 3) / 2 + 0.5;
  const zNear = 1.2;
  const zFar = 400;
  const [lnx, lny] = proj(-half, zNear);
  const [rnx] = proj(half, zNear);
  const [lfx, lfy] = proj(-half, zFar);
  const [rfx] = proj(half, zFar);
  ctx.fillStyle = SURF_COL[s.surface] || SURF_COL.kuru;
  ctx.beginPath(); ctx.moveTo(lnx, lny); ctx.lineTo(rnx, lny); ctx.lineTo(rfx, lfy); ctx.lineTo(lfx, lfy); ctx.closePath(); ctx.fill();
  // Kenar çizgileri (sürekli) ve şerit çizgileri (kesikli, kayan)
  const lineCol = s.surface === 'kar' ? '#9fb0c2' : '#dadfe5';
  ctx.fillStyle = lineCol;
  const strip = (X, z1, z2, w) => {
    const [a1, b1] = proj(X - w / 2, z1);
    const [a2] = proj(X + w / 2, z1);
    const [c1, d1] = proj(X - w / 2, z2);
    const [c2] = proj(X + w / 2, z2);
    ctx.beginPath(); ctx.moveTo(a1, b1); ctx.lineTo(a2, b1); ctx.lineTo(c2, d1); ctx.lineTo(c1, d1); ctx.closePath(); ctx.fill();
  };
  strip(-half + 0.25, zNear, zFar, 0.15);
  strip(half - 0.25, zNear, zFar, 0.15);
  const dash = 12; // m (3 m çizgi + 9 m boşluk)
  const off = ((s.distance % dash) + dash) % dash;
  for (const X of [-LANE_W / 2, LANE_W / 2]) {
    for (let z = zNear - off + dash; z < 160; z += dash) {
      const z1 = Math.max(zNear, z);
      const z2 = z + 3;
      if (z2 > zNear) strip(X, z1, z2, 0.13);
    }
  }
  // Mesafe direkleri (25 m'de bir, sağ kenarda)
  const postStep = 25;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const camDist = s.distance - CAR_Z; // kameranın yoldaki konumu
  for (let d = Math.ceil((camDist + 2) / postStep) * postStep; d < camDist + 220; d += postStep) {
    const z = d - camDist;
    const [px, py] = proj(half + 1.2, z);
    const hp = (f * 1.2) / z;
    ctx.fillStyle = '#56657a';
    ctx.fillRect(px - Math.max(1, hp * 0.05), py - hp, Math.max(2, hp * 0.1), hp);
    if (z < 70) {
      ctx.fillStyle = d % 100 === 0 ? '#ffd166' : '#8b98a5';
      ctx.fillText(`${fmt(d, 0)} m`, px, py - hp - 4);
    }
  }
  // Araç (ortadaki şerit). Hızlanırken burnu kalkar → arka hafifçe çöker
  const ppm = f / CAR_Z;
  const [cx, gy] = proj(0, CAR_Z);
  const squat = clamp(s.accel * 0.004, -0.05, 0.05) * ppm;
  const generic = s.style && s.style.type !== 'coupe';
  const track = generic ? s.style.track : COUPE.trackRear;
  // Patinaj dumanı (arka tekerlekler)
  const rearDrive = s.drive === 'RWD' || s.drive === 'AWD';
  if (rearDrive && s.slip > 0.15) {
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const ph = (s.distance * 3 + i * 0.7) % 4;
        ctx.fillStyle = `rgba(200,205,210,${0.35 * (1 - ph / 4)})`;
        ctx.beginPath();
        ctx.arc(cx + side * (track / 2) * ppm + side * ph * 8, gy - ph * 6, (0.2 + ph * 0.25) * ppm, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.save();
  ctx.translate(0, squat);
  if (generic) drawCarRear2D(ctx, s.style, cx, gy, ppm, { brake: s.brakeOn, reverse: s.reverse });
  else drawCoupeRear(ctx, cx, gy, ppm, { brake: s.brakeOn, reverse: s.reverse, roll: 0 });
  ctx.restore();

  // Kuvvet okları: yukarı = ileri (çekiş), aşağı = geri (dirençler)
  // Ok uzunluğu √F ile ölçeklenir: küçük dirençler de görünür (10 kN ≈ tuvalin %30'u)
  const k = Math.min(H * 0.3, 150) / 100;
  const vArrow = (x, y, F, color, label, align) => {
    const len = clamp(Math.sign(F) * Math.sqrt(Math.abs(F)) * k, -H * 0.34, H * 0.34);
    if (Math.abs(len) < 3) return;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke();
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(x, y - len - d * 9); ctx.lineTo(x - 7, y - len + d * 2); ctx.lineTo(x + 7, y - len + d * 2); ctx.closePath(); ctx.fill();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + (align === 'left' ? 10 : -10), y - len / 2);
  };
  const F = s.forces;
  const dir = s.kmh < -0.5 ? -1 : 1;
  const top = gy - (generic ? s.style.height + 0.03 : 1.25) * ppm + squat;
  const wX = ((generic ? s.style.width : COUPE.width) / 2) * ppm;
  vArrow(cx, top - 4, F.traction, '#3fcf6e', `Çekiş ${fmt(F.traction / 1000, 2)} kN`, 'left');
  vArrow(cx - wX - 22, gy - 0.6 * ppm, -dir * F.aero, '#6fb6ff', `Hava ${fmt(F.aero, 0)} N`, 'right');
  vArrow(cx + wX + 22, gy - 0.6 * ppm, -dir * Math.abs(F.rolling), '#9aa5b1', `${narrow ? 'Yuv.' : 'Yuvarlanma'} ${fmt(Math.abs(F.rolling), 0)} N`, 'left');
  if (Math.abs(F.grade) > 20) vArrow(cx - wX - 90, gy - 0.6 * ppm, -F.grade, '#b48cff', `Eğim ${fmt(F.grade, 0)} N`, 'right');
  ctx.restore();

  // Sol üst: kuvvet dengesi çubuğu (net kuvvet → ivme)
  // Net kuvvet (ileri yön pozitif): çekiş − hava − yuvarlanma − eğim
  const resist = Math.abs(F.aero) + Math.abs(F.rolling) + Math.max(0, F.grade * dir);
  const net = F.traction - dir * (Math.abs(F.aero) + Math.abs(F.rolling)) - F.grade;
  ctx.save();
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  const fw = narrow ? 150 : 196;
  ctx.fillRect(8, 8, fw, 62);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9d4df';
  ctx.fillText('Kuvvet dengesi', 16, 20);
  const maxF = Math.max(2000, Math.abs(F.traction), resist);
  const bw = fw - 16;
  ctx.fillStyle = '#3fcf6e';
  ctx.fillRect(16, 30, (bw * Math.max(0, F.traction * dir)) / maxF, 9);
  ctx.fillStyle = '#ff6b6b';
  ctx.fillRect(16, 42, (bw * resist) / maxF, 9);
  ctx.fillStyle = '#8b98a5';
  ctx.font = '11px system-ui, sans-serif';
  const verdict = Math.abs(net) < 50 ? 'sabit hız' : net * dir > 0 ? 'hızlanır' : 'yavaşlar';
  ctx.fillText(`net ${fmt(net / 1000, 2)} kN → ${verdict}`, 16, 61);
  ctx.restore();

  // Sağ üst: hız ve 0–100
  ctx.save();
  ctx.fillStyle = 'rgba(13,17,23,0.75)';
  const sw = narrow ? 128 : 200;
  ctx.fillRect(W - sw - 10, 8, sw, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = `700 ${narrow ? 20 : 28}px system-ui, sans-serif`;
  ctx.fillText(`${fmt(Math.abs(s.kmh), 0)} km/h`, W - 18, narrow ? 32 : 40);
  ctx.font = `${narrow ? 10 : 12}px system-ui, sans-serif`;
  ctx.fillStyle = '#8b98a5';
  const t = s.timer;
  const tTxt = t.state === 'run' ? `0–100: ${fmt(t.now, 1)} s…` : t.result ? `0–100: ${fmt(t.result, 2)} s` : narrow ? '0–100: tam gaz ver' : '0–100: dururken tam gaz ver';
  ctx.fillText(tTxt, W - 18, 58);
  ctx.fillText(narrow ? `${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}` : `Yol: ${fmt(s.distance, 0)} m · eğim %${fmt(Math.tan(s.gradeRad) * 100, 0)}`, W - 18, 74);
  if (s.tcs || s.slip > 0.15) {
    ctx.textAlign = 'center';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = s.tcs ? '#f5b041' : '#ff8a3c';
    ctx.fillText(s.tcs ? 'ASR (çekiş kontrolü) devrede' : `PATİNAJ! kayma %${fmt(s.slip * 100, 0)}`, W / 2, narrow ? 92 : 20);
  }
  ctx.restore();
}
