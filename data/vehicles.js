// Araç verileri — gerçeğe yakın TEMSİLİ değerler.
// tire: [genişlik mm, yanak oranı %, jant inç]. weightFront: ön aksa düşen ağırlık oranı.
// clA (isteğe bağlı): bastırma katsayısı × alan [m²]; mu (isteğe bağlı): lastik tutuş çarpanı (yarış lastiği).

export const VEHICLES = [
  { id: 'kompakt', name: 'Kompakt hatchback', mass: 1350, cd: 0.30, area: 2.2, crr: 0.011, tire: [225, 45, 17], wheelbase: 2.63, cgHeight: 0.55, weightFront: 0.61, drive: 'FWD', wheelInertia: 1.0 },
  { id: 'sedan', name: 'Orta sınıf sedan', mass: 1550, cd: 0.29, area: 2.3, crr: 0.011, tire: [235, 45, 18], wheelbase: 2.79, cgHeight: 0.56, weightFront: 0.59, drive: 'FWD', wheelInertia: 1.1 },
  { id: 'suv', name: 'SUV (dört çeker)', mass: 1850, cd: 0.35, area: 2.65, crr: 0.012, tire: [255, 45, 19], wheelbase: 2.84, cgHeight: 0.68, weightFront: 0.57, drive: 'AWD', wheelInertia: 1.4 },
  { id: 'spor', name: 'Süper spor (dört çeker)', mass: 1650, cd: 0.33, area: 1.95, crr: 0.012, tire: [285, 30, 20], wheelbase: 2.70, cgHeight: 0.45, weightFront: 0.43, drive: 'AWD', wheelInertia: 1.3 },
  { id: 'hiper', name: 'Hiper otomobil (dört çeker)', mass: 1990, cd: 0.36, area: 2.07, crr: 0.012, tire: [365, 31, 20], wheelbase: 2.71, cgHeight: 0.45, weightFront: 0.43, drive: 'AWD', wheelInertia: 1.8 },
  { id: 'elektrikli', name: 'Elektrikli kompakt (arkadan itiş)', mass: 1850, cd: 0.27, area: 2.36, crr: 0.010, tire: [215, 55, 18], wheelbase: 2.77, cgHeight: 0.52, weightFront: 0.47, drive: 'RWD', wheelInertia: 1.1 },
  // Formula 1 (2020'ler, temsili): 798 kg (sürücü dahil), yüksek sürükleme + bastırma (C_L·A ≈ 4,3 m²), 18" lastik
  { id: 'f1', name: 'Formula 1 (gümüş-turkuaz, açık tekerlekli)', mass: 798, cd: 0.95, area: 1.5, clA: 4.3, aeroFront: 0.42, crr: 0.016, tire: [405, 30, 18], wheelbase: 3.6, cgHeight: 0.28, weightFront: 0.45, drive: 'RWD', wheelInertia: 0.9, mu: 1.7 },
  { id: 'coupe', name: 'Hafif spor coupe (arkadan itiş)', mass: 1400, cd: 0.31, area: 1.95, crr: 0.011, tire: [255, 35, 19], wheelbase: 2.45, cgHeight: 0.47, weightFront: 0.45, drive: 'RWD', wheelInertia: 1.1 },
];

export const SURFACES = [
  { id: 'kuru', name: 'Kuru asfalt', mu: 1.0 },
  { id: 'islak', name: 'Islak asfalt', mu: 0.7 },
  { id: 'kar', name: 'Kar', mu: 0.3 },
  { id: 'buz', name: 'Buz', mu: 0.1 },
];

export function getVehicle(id) {
  return VEHICLES.find(v => v.id === id) || VEHICLES[0];
}

// Lastik yarıçapı [m]: jant yarıçapı + yanak yüksekliği; dinamik yarıçap ≈ %97'si
export function tireRadius(tire) {
  const [w, ar, rim] = tire;
  return (0.97 * ((rim * 25.4) / 2 + (w * ar) / 100)) / 1000;
}
