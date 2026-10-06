// Manuel şanzıman hesapları (DOM'suz).
//  - Dişli oranı: i = z_sürülen / z_süren. Hız oranı azalır, tork oranı aynı oranda artar.
//  - Toplam oran: i_toplam = i_vites · i_son
//  - Tekerlek devri: n_tekerlek = n_motor / i_toplam,  araç hızı v = ω_tekerlek · r
//  - İki milli şanzımanda tüm dişli çiftleri sürekli birbirine geçmiş halde döner;
//    senkromeç yalnızca seçilen dişliyi çıkış miline kilitler.
import { TAU } from '../core/math.js';

export function gearRatio(g) {
  return g.z2 / g.z1;
}

export function finalDriveRatio(gb) {
  return gb.finalDrive.z2 / gb.finalDrive.z1;
}

// Vites adı → işaretli oran (geri viteste negatif). 'N' → 0
export function selectedRatio(gb, gear) {
  if (gear === 'N' || gear === 0 || gear == null) return 0;
  if (gear === 'R') return -gearRatio(gb.reverse);
  const g = gb.gears.find(x => x.name === String(gear));
  return g ? gearRatio(g) : 0;
}

export function totalRatio(gb, gear) {
  return selectedRatio(gb, gear) * finalDriveRatio(gb);
}

// Motor devrinden araç hızı [km/h]
export function speedFromRpm(gb, gear, rpm, wheelRadius) {
  const i = totalRatio(gb, gear);
  if (!i) return 0;
  const wWheel = (rpm * TAU) / 60 / i;
  return wWheel * wheelRadius * 3.6;
}

// Araç hızından [km/h] motor devri
export function rpmFromSpeed(gb, gear, kmh, wheelRadius) {
  const wWheel = kmh / 3.6 / wheelRadius;
  return (wWheel * totalRatio(gb, gear) * 60) / TAU;
}

// Belirli giriş devrinde (çıkış milinin dönüşüyle) her dişlinin devri.
// Giriş milindeki dişliler giriş devriyle, çıkış milindeki boşta dönen dişliler
// giriş_devri · z1/z2 ile döner (hepsi sürekli kavrama halindedir).
export function gearSpeeds(gb, inputRpm, outputRpm) {
  const pairs = gb.gears.map(g => ({
    name: g.name, z1: g.z1, z2: g.z2, ratio: gearRatio(g),
    driveRpm: inputRpm,
    drivenRpm: (inputRpm * g.z1) / g.z2,
    shaftRpm: outputRpm,
  }));
  const r = gb.reverse;
  pairs.push({
    name: 'R', z1: r.z1, z2: r.z2, zIdler: r.zIdler, ratio: gearRatio(r),
    driveRpm: inputRpm,
    idlerRpm: -(inputRpm * r.z1) / r.zIdler,
    drivenRpm: (inputRpm * r.z1) / r.z2, // ara dişli sayesinde aynı yönde değil, ters yönde döner (işaret çizimde)
    shaftRpm: outputRpm,
  });
  return pairs;
}

// Senkromeç eşitleme süresi [s]: giriş mili ataleti × hız farkı / senkron torku
export function syncTime(gb, deltaRadS) {
  return (gb.inputInertia * Math.abs(deltaRadS)) / gb.syncTorque;
}

// Vites listesi (gösterim için)
export function gearList(gb) {
  return [...gb.gears.map(g => g.name), 'R'];
}
