// Oyunlardaki 3D araç görünümleri (temsili). Her araç verisi (data/vehicles.js) için gövde tipi, ölçüler ve varsayılan renk.
// Ölçüler metre; dingil mesafesi araç verisinden gelir. Logo, amblem veya marka yazısı yoktur.
import { VEHICLES } from './vehicles.js';

// Gövde silüeti parametreleri (x: aracın boyuna konumu, 0 = arka tampon, 1 = ön tampon)
//  belt: kapı/kaput hattı yüksekliği, roof: tavan, ws: ön cam dibi ve tavan başlangıcı, rw: arka cam üstü ve dibi
export const BODY_TYPES = {
  hatch: { belt: [0.88, 0.92, 0.96, 0.86, 0.74], roofH: 1.0, ws: [0.62, 0.42], rw: [0.1, 0.0], tail: 'vertical', taper: 0.12 },
  sedan: { belt: [0.9, 0.95, 0.94, 0.84, 0.72], roofH: 1.0, ws: [0.66, 0.46], rw: [0.3, 0.16], tail: 'trunk', taper: 0.1 },
  suv: { belt: [1.02, 1.08, 1.1, 1.02, 0.92], roofH: 1.0, ws: [0.66, 0.5], rw: [0.08, 0.0], tail: 'vertical', taper: 0.08 },
  supercar: { belt: [0.78, 0.8, 0.74, 0.6, 0.48], roofH: 1.0, ws: [0.64, 0.4], rw: [0.36, 0.14], tail: 'wedge', taper: 0.16 },
  hyper: { belt: [0.82, 0.84, 0.8, 0.66, 0.52], roofH: 1.0, ws: [0.62, 0.42], rw: [0.34, 0.16], tail: 'wedge', taper: 0.14 },
  ev: { belt: [0.9, 0.96, 0.98, 0.9, 0.74], roofH: 1.0, ws: [0.64, 0.46], rw: [0.14, 0.02], tail: 'fastback', taper: 0.12 },
  coupe: { belt: [0.84, 0.88, 0.84, 0.74, 0.6], roofH: 1.0, ws: [0.6, 0.42], rw: [0.3, 0.12], tail: 'fastback', taper: 0.14 },
};

export const CAR_STYLES = {
  kompakt: { type: 'hatch', length: 4.26, width: 1.80, height: 1.45, color: 0x2f6fd6, rim: 'five', caliper: 0x3a3f46, lights: 'slim' },
  sedan: { type: 'sedan', length: 4.78, width: 1.83, height: 1.45, color: 0x8d949c, rim: 'ten', caliper: 0x3a3f46, lights: 'slim' },
  suv: { type: 'suv', length: 4.88, width: 1.97, height: 1.70, color: 0x1f3d2c, rim: 'five', caliper: 0x3a3f46, lights: 'block', clearance: 0.21 },
  spor: { type: 'supercar', length: 4.57, width: 2.03, height: 1.17, color: 0xf2b705, rim: 'y', caliper: 0x1a1a1a, lights: 'arrow' },
  hiper: { type: 'hyper', length: 4.54, width: 2.04, height: 1.21, color: 0x1c2b4a, rim: 'turbine', caliper: 0xd8a20d, lights: 'bar' },
  elektrikli: { type: 'ev', length: 4.26, width: 1.81, height: 1.57, color: 0xe9edf2, rim: 'aero', caliper: 0x2f6fd6, lights: 'bar' },
  coupe: { type: 'coupe', length: 4.55, width: 1.96, height: 1.22, color: 0xc8141c, rim: 'five', caliper: 0xd8a20d, lights: 'round' },
};

export const PAINTS = [
  ['auto', 'Araca göre'], ['red', 'Kırmızı'], ['yellow', 'Sarı'], ['white', 'Beyaz'], ['black', 'Siyah'],
  ['blue', 'Mavi'], ['silver', 'Gümüş'], ['green', 'Yeşil'], ['orange', 'Turuncu'],
];
export const PAINT_HEX = { red: 0xc8141c, yellow: 0xf2b705, white: 0xeef1f4, black: 0x111317, blue: 0x1f5fd0, silver: 0xa7aeb6, green: 0x1f5a3a, orange: 0xe8650c };

// Lastik yarıçapı: jant çapı + 2 × yanak yüksekliği
export function tireRadius(tire) {
  const [w, ar, rim] = tire;
  return (rim * 25.4) / 2000 + (w * ar) / 100 / 1000;
}

// Araç verisinden görünüm + çarpışma ölçüleri
export function carStyleFor(vehicle, paint = 'auto') {
  const v = vehicle || VEHICLES[0];
  const st = CAR_STYLES[v.id] || CAR_STYLES.kompakt;
  const wheelR = tireRadius(v.tire || [225, 45, 17]);
  const wheelbase = v.wheelbase || 2.65;
  // ön/arka çıkıntılar: ön biraz daha uzun (önden çekişte motor önde)
  const overhang = st.length - wheelbase;
  const frontShare = st.type === 'supercar' || st.type === 'hyper' ? 0.47 : v.drive === 'FWD' ? 0.56 : 0.5;
  return {
    ...st,
    color: paint !== 'auto' && PAINT_HEX[paint] !== undefined ? PAINT_HEX[paint] : st.color,
    wheelbase, wheelR, tireW: (v.tire ? v.tire[0] : 225) / 1000,
    rearOverhang: overhang * (1 - frontShare),
    frontOverhang: overhang * frontShare,
    track: st.width - 0.17 - (v.tire ? v.tire[0] / 1000 : 0.22) * 0.5,
    clearance: st.clearance || (st.type === 'supercar' || st.type === 'hyper' ? 0.11 : 0.15),
  };
}

// Trafik araçlarının gövde tipleri (id'ye göre sırayla seçilir; görünüm ve çarpışma kutusu aynı ölçüden gelir)
export const NPC_VEHICLES = ['kompakt', 'sedan', 'suv', 'elektrikli', 'kompakt', 'sedan'];
export function npcVehicle(id) {
  const vid = NPC_VEHICLES[Math.abs(id) % NPC_VEHICLES.length];
  return VEHICLES.find(v => v.id === vid);
}

// Oyun fiziği için gövde dikdörtgeni ölçüleri
export function carDimsFor(vehicle) {
  const s = carStyleFor(vehicle);
  return { length: s.length, width: s.width, wheelbase: s.wheelbase, rearOverhang: s.rearOverhang, height: s.height };
}
