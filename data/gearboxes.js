// Şanzıman verileri — gerçeğe yakın TEMSİLİ değerler.
// Oranlar diş sayılarından hesaplanır: oran = sürülen diş / süren diş.

export const MANUAL_6 = {
  id: 'manuel6',
  type: 'manual',
  name: '6 ileri manuel (iki milli, önden çekiş tipi)',
  // z1: giriş milindeki (süren) dişli, z2: çıkış milindeki (sürülen, boşta dönen) dişli
  gears: [
    { name: '1', z1: 13, z2: 49, synchro: 'S1' },
    { name: '2', z1: 23, z2: 48, synchro: 'S1' },
    { name: '3', z1: 31, z2: 41, synchro: 'S2' },
    { name: '4', z1: 41, z2: 40, synchro: 'S2' },
    { name: '5', z1: 46, z2: 36, synchro: 'S3' },
    { name: '6', z1: 49, z2: 32, synchro: 'S3' },
  ],
  // Geri vites: araya ara dişli girer (yön değişir, oran değişmez); senkromeç yok
  reverse: { name: 'R', z1: 13, zIdler: 21, z2: 47, synchro: 'SR' },
  finalDrive: { z1: 17, z2: 67 },
  clutchCapacityFactor: 1.5, // debriyaj kapasitesi = 1,5 × motorun en yüksek torku
  efficiency: 0.95, // şanzıman + diferansiyel verimi
  inputInertia: 0.012, // giriş mili + debriyaj diski ataleti [kg·m²]
  syncTorque: 18, // senkromeç sürtünme torku [Nm] (giriş miline indirgenmiş)
};

// 4 ileri otomatik — Ravigneaux planet seti (VW 01M benzeri)
// Elemanlar: K1 (giriş → küçük güneş), K2 (giriş → büyük güneş), K3 (giriş → taşıyıcı),
// B1 (taşıyıcı freni), B2 (büyük güneş freni), F (taşıyıcı tek yönlü kavrama). Çıkış: çember dişli.
export const AUTO_4 = {
  id: 'otomatik4',
  type: 'automatic',
  name: '4 ileri otomatik (tork konvertörlü, Ravigneaux planet setli)',
  teeth: { sunSmall: 28, sunLarge: 36, ring: 76, pinionShort: 16, pinionLong: 20 },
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
