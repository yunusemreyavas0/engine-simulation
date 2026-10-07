// Jet motoru verileri — gerçeğe yakın TEMSİLİ değerler (yüksek baypaslı turbofan, dar gövdeli yolcu uçağı sınıfı).
// Birimler: kg/s, K, d/dk, m. Basınç oranları tasarım (kalkış) noktasındaki değerlerdir.
export const JET_ENGINES = [
  {
    id: 'turbofan',
    name: 'Jet motoru (turbofan)',
    fullName: 'Turbofan jet motoru — iki milli, yüksek baypaslı (dar gövdeli yolcu uçağı sınıfı, temsili)',
    type: 'jet',
    massFlow: 355, // toplam hava debisi (kalkış, deniz seviyesi) [kg/s]
    bypassRatio: 5.7, // baypas oranı: fan kanalından geçen hava / çekirdekten geçen hava
    piFan: 1.7, piBooster: 1.6, piHpc: 11.6, // fan, alçak basınç (booster) ve yüksek basınç kompresörü oranları
    etaFan: 0.89, etaComp: 0.86, etaTurb: 0.9, etaComb: 0.995, etaMech: 0.99, etaNoz: 0.98,
    combLoss: 0.05, inletRecovery: 0.99,
    t4Max: 1620, t4Idle: 1080, // türbin giriş sıcaklığı [K]
    n1Max: 5380, n2Max: 15180, // fan (alçak basınç) ve yüksek basınç mili devri [d/dk]
    n1Idle: 0.22, n2Idle: 0.61, // rölanti (tasarımın oranı)
    fanBlades: 24, hpcStages: 9, boosterStages: 3, hptStages: 1, lptStages: 4,
    fanDiameter: 1.55, length: 2.5, dryMass: 2380,
    lhv: 43.2e6, // yakıt (jet A-1) alt ısıl değeri [J/kg]
    description: 'Ön taraftaki büyük fan havanın çoğunu motor çekirdeğinin etrafından (baypas kanalı) arkaya iter ve itkinin ≈ %80\'ini üretir. ' +
      'Kalan hava çekirdekte sıkıştırılır, yanma odasında yakıtla yakılır ve türbinleri döndürür; türbinler aynı millerle fanı ve kompresörü çevirir. ' +
      'Pistonlu motordaki 4 zaman burada aynı anda ve sürekli olur: emme (fan), sıkıştırma (kompresör), yanma (yanma odası), genişleme (türbin + nozul).',
  },
];

export function getJet(id) {
  return JET_ENGINES.find(j => j.id === id) || JET_ENGINES[0];
}
