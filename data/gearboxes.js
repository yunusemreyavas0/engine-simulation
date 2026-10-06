// Şanzıman verileri — gerçeğe yakın TEMSİLİ değerler.
// Oranlar diş sayılarından hesaplanır: oran = sürülen diş / süren diş.

export const MANUAL_5 = {
  id: 'manuel5',
  type: 'manual',
  name: '5 ileri manuel (iki milli, önden çekiş tipi)',
  // z1: giriş milindeki (süren) dişli, z2: çıkış milindeki (sürülen, boşta dönen) dişli
  gears: [
    { name: '1', z1: 11, z2: 38, synchro: 'S1' },
    { name: '2', z1: 19, z2: 36, synchro: 'S1' },
    { name: '3', z1: 28, z2: 36, synchro: 'S2' },
    { name: '4', z1: 34, z2: 33, synchro: 'S2' },
    { name: '5', z1: 39, z2: 30, synchro: 'S3' },
  ],
  // Geri vites: araya ara dişli girer (yön değişir, oran değişmez); senkromeç yok
  reverse: { name: 'R', z1: 12, zIdler: 20, z2: 43, synchro: 'SR' },
  finalDrive: { z1: 16, z2: 61 },
  clutchCapacityFactor: 1.5, // debriyaj kapasitesi = 1,5 × motorun en yüksek torku
  efficiency: 0.95, // şanzıman + diferansiyel verimi
  inputInertia: 0.012, // giriş mili + debriyaj diski ataleti [kg·m²]
  syncTorque: 18, // senkromeç sürtünme torku [Nm] (giriş miline indirgenmiş)
};

// 4 ileri otomatik — Ravigneaux planet seti (VW 01M benzeri)
// Elemanlar: K1 (giriş → küçük güneş), K2 (giriş → büyük güneş), K3 (giriş → taşıyıcı),
// B1 (taşıyıcı freni), B2 (büyük güneş freni), F (taşıyıcı tek yönlü kavrama). Çıkış: çember dişli.
// Ön Ravigneaux setinin eleman tanımları (4, 5 ve 9 ileri ortak)
const RAVIGNEAUX_SETS = [
  { type: 'simple', s: 'S1', c: 'C', r: 'R', zs: 36, zr: 76, name: 'Ravigneaux: büyük güneş – uzun planet – çember' },
  { type: 'double', s: 'S2', c: 'C', r: 'R', zs: 28, zr: 76, name: 'Ravigneaux: küçük güneş – kısa + uzun planet – çember' },
];
const RAVIGNEAUX_ELEMENTS = {
  K1: { type: 'clutch', a: 'IN', b: 'S2', desc: 'Giriş → küçük güneş' },
  K2: { type: 'clutch', a: 'IN', b: 'S1', desc: 'Giriş → büyük güneş' },
  K3: { type: 'clutch', a: 'IN', b: 'C', desc: 'Giriş → taşıyıcı' },
  B1: { type: 'brake', m: 'C', desc: 'Taşıyıcı freni' },
  B2: { type: 'brake', m: 'S1', desc: 'Büyük güneş freni' },
  F: { type: 'brake', m: 'C', oneWay: true, desc: 'Tek yönlü kavrama (taşıyıcı)' },
};

export const AUTO_4 = {
  id: 'otomatik4',
  type: 'automatic',
  speeds: 4,
  name: '4 ileri otomatik (tork konvertörlü, Ravigneaux planet setli)',
  teeth: { sunSmall: 28, sunLarge: 36, ring: 76, pinionShort: 16, pinionLong: 20 },
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R'],
    sets: RAVIGNEAUX_SETS,
    links: [],
    elements: RAVIGNEAUX_ELEMENTS,
    input: 'IN', output: 'R',
  },
  // Her vites için devrede olan elemanlar
  shiftTable: {
    P: [], R: ['K2', 'B1'], N: [],
    1: ['K1', 'F'], 2: ['K1', 'B2'], 3: ['K1', 'K3'], 4: ['K3', 'B2'],
  },
  forwardGears: [1, 2, 3, 4],
  finalDrive: { z1: 19, z2: 77 },
  converter: { stallRpm: 2300, stallTorqueRatio: 2.0, couplingSR: 0.86, lockupFromGear: 3, lockupMinKmh: 60 },
  // Vites geçiş haritası (motora göre ölçeklenir): büyütme türbin devri
  //   n_büyüt = rölanti × 2,0  (gaz kapalı)  …  kırmızı çizgi × 0,92 (tam gaz)
  // Küçültme: bir alt vitesteki devir n_büyüt × 0,72'nin altına düşerse (histerezis + gazla kickdown)
  shiftMap: { lowIdleFactor: 2.0, highRedlineFraction: 0.92, downFraction: 0.72 },
  shiftTime: 0.45, // vites geçiş süresi [s]
  efficiency: 0.92,
};

// Elektrikli araç: tek oranlı redüktör
export const EV_REDUCTION = {
  id: 'redüktör',
  type: 'single',
  name: 'Tek oranlı redüktör (elektrikli araç)',
  ratio: 11.5,
  efficiency: 0.97,
};

// 5 ileri: Ravigneaux 4 ileri + arkada basit planet seti (azaltma 1,4 veya direkt 1:1)
// Arka set: çember ön setin çemberine bağlı (giriş), taşıyıcı çıkış; B3 güneşi tutar (azaltma),
// K4 güneşi taşıyıcıya kilitler (direkt).
export const AUTO_5 = {
  ...AUTO_4,
  id: 'otomatik5',
  speeds: 5,
  name: '5 ileri otomatik (Ravigneaux + arka planet seti)',
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R', 'S3', 'C3', 'R3'],
    sets: [...RAVIGNEAUX_SETS, { type: 'simple', s: 'S3', c: 'C3', r: 'R3', zs: 28, zr: 70, zp: 21, name: 'Arka set: güneş 28 – planet 21 – çember 70' }],
    links: [['R', 'R3']],
    elements: {
      ...RAVIGNEAUX_ELEMENTS,
      B3: { type: 'brake', m: 'S3', desc: 'Arka güneş freni (azaltma)' },
      K4: { type: 'clutch', a: 'S3', b: 'C3', desc: 'Arka seti kilitler (1:1)' },
    },
    input: 'IN', output: 'C3',
  },
  rearSets: [{ name: 'Arka set', s: 'S3', c: 'C3', r: 'R3', brake: 'B3', lock: 'K4', zs: 28, zr: 70, zp: 21 }],
  shiftTable: {
    P: [], R: ['K2', 'B1', 'B3'], N: [],
    1: ['K1', 'F', 'B3'], 2: ['K1', 'B2', 'B3'], 3: ['K1', 'K3', 'B3'], 4: ['K1', 'K3', 'K4'], 5: ['K3', 'B2', 'K4'],
  },
  forwardGears: [1, 2, 3, 4, 5],
  finalDrive: { z1: 17, z2: 62 },
  converter: { ...AUTO_4.converter, lockupFromGear: 3 },
  shiftTime: 0.4,
};

// 9 ileri (yakın oranlı spor/yarış tipi): Ravigneaux + iki arka basit planet seti seri bağlı.
// Arka set C: azaltma 1,25 (güneş 18 / çember 72) veya 1:1; arka set D: azaltma 1,6 (33 / 55) veya 1:1.
// Toplam oran = ön oran × C × D → 9 ileri vites seçilmiştir. Temsili tasarımdır.
export const AUTO_9 = {
  ...AUTO_4,
  id: 'otomatik9',
  speeds: 9,
  name: '9 ileri spor otomatik (üç planet grubu, yakın oranlı)',
  gearset: {
    members: ['IN', 'S1', 'S2', 'C', 'R', 'S3', 'C3', 'R3', 'S4', 'C4', 'R4'],
    sets: [
      ...RAVIGNEAUX_SETS,
      { type: 'simple', s: 'S3', c: 'C3', r: 'R3', zs: 18, zr: 72, zp: 27, name: 'Arka set C: güneş 18 – planet 27 – çember 72' },
      { type: 'simple', s: 'S4', c: 'C4', r: 'R4', zs: 33, zr: 55, zp: 11, name: 'Arka set D: güneş 33 – planet 11 – çember 55' },
    ],
    links: [['R', 'R3'], ['C3', 'R4']],
    elements: {
      ...RAVIGNEAUX_ELEMENTS,
      B3: { type: 'brake', m: 'S3', desc: 'Set C güneş freni (×1,25)' },
      K4: { type: 'clutch', a: 'S3', b: 'C3', desc: 'Set C kilit (1:1)' },
      B4: { type: 'brake', m: 'S4', desc: 'Set D güneş freni (×1,6)' },
      K5: { type: 'clutch', a: 'S4', b: 'C4', desc: 'Set D kilit (1:1)' },
    },
    input: 'IN', output: 'C4',
  },
  rearSets: [
    { name: 'Arka set C', s: 'S3', c: 'C3', r: 'R3', brake: 'B3', lock: 'K4', zs: 18, zr: 72, zp: 27 },
    { name: 'Arka set D', s: 'S4', c: 'C4', r: 'R4', brake: 'B4', lock: 'K5', zs: 33, zr: 55, zp: 11 },
  ],
  shiftTable: {
    P: [], R: ['K2', 'B1', 'K4', 'B4'], N: [],
    1: ['K1', 'F', 'K4', 'B4'], 2: ['K1', 'B2', 'B3', 'B4'], 3: ['K1', 'B2', 'K4', 'B4'],
    4: ['K1', 'K3', 'B3', 'B4'], 5: ['K1', 'K3', 'K4', 'B4'], 6: ['K1', 'K3', 'B3', 'K5'],
    7: ['K1', 'K3', 'K4', 'K5'], 8: ['K3', 'B2', 'B3', 'K5'], 9: ['K3', 'B2', 'K4', 'K5'],
  },
  forwardGears: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  finalDrive: { z1: 16, z2: 51 },
  converter: { ...AUTO_4.converter, lockupFromGear: 4, lockupMinKmh: 50 },
  shiftTime: 0.3,
};

export const AUTOMATICS = { 4: AUTO_4, 5: AUTO_5, 9: AUTO_9 };
