// 3D motor yerleşimi için DOM'suz geometri (mm). 3D modelin hareketleri bu fonksiyonlardan gelir, testlerle doğrulanır.
// Kurallar: krank ekseni X. YZ düzleminde açı φ, +Y'den +Z'ye doğru ölçülür: nokta(φ) = (y = cos φ, z = sin φ).
// Silindir sırası (bank) ekseni nokta(a_sıra) yönündedir (sıra: 0°, V: ±45°, boxer: ±90°, W: dört açı).
// Krank mili θ kadar dönünce, faz açısı p olan kolun pimi nokta(p + θ) konumundadır.
// Silindir c'nin çevrim açısı α_c = θ − ofset_c; pim açısı ile silindir ekseni arasındaki açı α_c olmalıdır →
//   p_c = a_sıra − ofset_c   (mod 360)
import { cylinderOffsets } from './firing.js';

const wrap360 = a => ((a % 360) + 360) % 360;

export function engineDims(e) {
  const B = e.bore;
  const S = e.stroke;
  const r = S / 2;
  const l = e.conrod;
  const pitch = B * 1.2;
  const compH = 0.5 * B; // piston pimi → piston tepesi
  const deck = r + l + compH + 0.8; // krank ekseni → blok üst yüzeyi
  const rodW = 0.24 * B;
  const nRows = e.rows.length;
  const nSlots = Math.max(...e.rows.map(rw => rw.cyl.length));
  const pinLen = nRows * rodW * 1.08 + 2;
  const webT = Math.max(9, 0.16 * B);
  return { B, S, r, l, pitch, compH, deck, rodW, nRows, nSlots, pinLen, webT };
}

// Silindir yerleşimi: [{cyl, row, slot, angle, x, offset, phase}]
export function cylinderLayout(e) {
  const d = engineDims(e);
  const offs = cylinderOffsets(e);
  const out = [];
  e.rows.forEach((row, ri) => {
    row.cyl.forEach((cyl, si) => {
      const slotX = (si - (d.nSlots - 1) / 2) * d.pitch;
      const rowShift = (ri - (d.nRows - 1) / 2) * d.rodW * 1.08;
      out.push({ cyl, row: ri, slot: si, angle: row.angle, x: slotX + rowShift, offset: offs[cyl], phase: wrap360(row.angle - offs[cyl]) });
    });
  });
  return out;
}

// Silindir ekseninde (yerel): pim (y, z), piston pimi yüksekliği, biyel açısı
export function crankSlider(r, l, alphaDeg) {
  const a = (alphaDeg * Math.PI) / 180;
  const py = r * Math.cos(a);
  const pz = r * Math.sin(a);
  const yp = py + Math.sqrt(l * l - pz * pz);
  return { pinY: py, pinZ: pz, pistonY: yp, rodAngle: Math.atan2(-pz, yp - py) };
}

// Global krank açısında (θ derece) silindirin pim açısı (sıra eksenine göre) — test için
export function pinAngleInRow(cylLayout, thetaDeg) {
  return wrap360(cylLayout.phase + thetaDeg - cylLayout.angle);
}

// Kam lobunun burun fazı: lob tepesi supabı olay merkezinde (α = merkez) en çok iter.
// Kam açısı = θ/2; burun yönü (YZ açısı) = −90° + kamAçısı + faz → supaba doğru (180°) olmalı
export function camLobePhase(centerAlpha, offset) {
  return wrap360(270 - (centerAlpha + offset) / 2);
}

export { wrap360 };
