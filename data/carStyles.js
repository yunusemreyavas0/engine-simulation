// Oyunlardaki 3D araç görünümleri (temsili). Her araç verisi (data/vehicles.js) için gövde tipi, ölçüler ve varsayılan renk.
// Ölçüler metre; dingil mesafesi araç verisinden gelir. Logo, amblem veya marka yazısı yoktur.
import { VEHICLES } from './vehicles.js';

// Gövde profilleri (3D model ve 2D çizimler ortak kullanır). u: 0 arka tampon → 1 ön tampon.
//  top: alt gövde üst çizgisi (yükseklik oranı), gh: cam evi [arka dip, arka üst, ön üst, ön dip], tw: tavan/omuz genişlik oranı
export const BODY_PROFILES = {
  hatch: { top: [[0, 0.62], [0.08, 0.66], [0.3, 0.66], [0.62, 0.64], [0.78, 0.6], [0.95, 0.52], [1, 0.42]], gh: [0.03, 0.13, 0.52, 0.75], tw: 0.7 },
  sedan: { top: [[0, 0.6], [0.1, 0.66], [0.28, 0.67], [0.64, 0.65], [0.8, 0.61], [0.96, 0.52], [1, 0.44]], gh: [0.2, 0.34, 0.56, 0.77], tw: 0.7 },
  suv: { top: [[0, 0.6], [0.08, 0.63], [0.6, 0.63], [0.8, 0.6], [0.95, 0.55], [1, 0.47]], gh: [0.04, 0.1, 0.58, 0.77], tw: 0.76 },
  supercar: { top: [[0, 0.56], [0.12, 0.66], [0.4, 0.66], [0.58, 0.54], [0.82, 0.42], [0.96, 0.33], [1, 0.27]], gh: [0.2, 0.38, 0.56, 0.72], tw: 0.62 },
  hyper: { top: [[0, 0.6], [0.15, 0.68], [0.42, 0.67], [0.62, 0.55], [0.86, 0.44], [0.97, 0.36], [1, 0.3]], gh: [0.22, 0.4, 0.57, 0.73], tw: 0.62 },
  ev: { top: [[0, 0.6], [0.08, 0.66], [0.6, 0.65], [0.8, 0.6], [0.95, 0.54], [1, 0.46]], gh: [0.05, 0.18, 0.56, 0.77], tw: 0.72 },
  coupe: { top: [[0, 0.58], [0.1, 0.67], [0.4, 0.67], [0.62, 0.62], [0.85, 0.55], [0.97, 0.47], [1, 0.4]], gh: [0.15, 0.32, 0.5, 0.67], tw: 0.66 },
};

// Profil noktaları arasında yumuşak ara değer
export function profileAt(pts, u) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) {
      const [u0, v0] = pts[i - 1];
      const [u1, v1] = pts[i];
      const t = (u - u0) / (u1 - u0);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t);
    }
  }
  return pts[pts.length - 1][1];
}

// Cam evi tavan yüksekliği katsayısı (0 = kemer hattı, 1 = tavan)
export function roofFactor(gh, u) {
  const [urb, urt, uft, ufb] = gh;
  let k;
  if (u < urt) k = Math.sin(((u - urb) / (urt - urb)) * Math.PI / 2);
  else if (u > uft) k = Math.cos(((u - uft) / (ufb - uft)) * Math.PI / 2);
  else k = 1;
  return Math.max(0.02, k);
}

export const CAR_STYLES = {
  kompakt: { type: 'hatch', length: 4.26, width: 1.80, height: 1.45, color: 0x2f6fd6, rim: 'five', caliper: 0x3a3f46, lights: 'slim' },
  sedan: { type: 'sedan', length: 4.78, width: 1.83, height: 1.45, color: 0x8d949c, rim: 'ten', caliper: 0x3a3f46, lights: 'slim' },
  suv: { type: 'suv', length: 4.88, width: 1.97, height: 1.70, color: 0x1f3d2c, rim: 'five', caliper: 0x3a3f46, lights: 'block', clearance: 0.21 },
  spor: { type: 'supercar', length: 4.57, width: 2.03, height: 1.17, color: 0xf2b705, rim: 'y', caliper: 0x1a1a1a, lights: 'arrow' },
  hiper: { type: 'hyper', length: 4.54, width: 2.04, height: 1.21, color: 0x1c2b4a, rim: 'turbine', caliper: 0xd8a20d, lights: 'bar' },
  elektrikli: { type: 'ev', length: 4.26, width: 1.81, height: 1.57, color: 0xe9edf2, rim: 'aero', caliper: 0x2f6fd6, lights: 'bar' },
  // F1: açık tekerlekli; gövde ayrı modelle çizilir (burun, kokpit, halo, kanatlar, yan kutular). Uzunluk park yuvasına sığsın diye 5,45 m (gerçekte ≈ 5,6 m)
  f1: { type: 'f1', length: 5.45, width: 2.0, height: 0.95, color: 0xb8bfc6, accent: 0x00d2be, rim: 'f1', caliper: 0x1a1a1a, lights: 'f1', clearance: 0.04, frontShare: 0.6 },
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
  const frontShare = st.frontShare || (st.type === 'supercar' || st.type === 'hyper' ? 0.47 : v.drive === 'FWD' ? 0.56 : 0.5);
  return {
    ...st,
    color: paint !== 'auto' && PAINT_HEX[paint] !== undefined ? PAINT_HEX[paint] : st.color,
    wheelbase, wheelR, tireW: (v.tire ? v.tire[0] : 225) / 1000,
    rearOverhang: overhang * (1 - frontShare),
    frontOverhang: overhang * frontShare,
    track: st.type === 'f1' ? st.width - (v.tire ? v.tire[0] / 1000 : 0.4) : st.width - 0.17 - (v.tire ? v.tire[0] / 1000 : 0.22) * 0.5,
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
