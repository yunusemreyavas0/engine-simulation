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
