// Ateşleme sırası ve silindir fazları (DOM'suz).
// Genel krank açısı θg [derece, 0–720). Silindir 1, θg = 0'da emme ÜÖN'ündedir ve θg = 360'ta ateşlenir.
// Çevrim açısı α [0–720): 0–180 emme, 180–360 sıkıştırma, 360–540 yanma (iş), 540–720 egzoz.
import { wrap } from '../core/math.js';

export const STROKES = [
  { key: 'emme', name: 'Emme', color: '#3b8bff' },
  { key: 'sikistirma', name: 'Sıkıştırma', color: '#f2c230' },
  { key: 'yanma', name: 'Yanma (İş)', color: '#ff5a3c' },
  { key: 'egzoz', name: 'Egzoz', color: '#9aa5b1' },
];

// Eşit aralıklı ateşleme: sıradaki k. silindir, θg = 360 + k·(720/N)'de ateşlenir.
// Dönen: { [silindirNo]: fazKaydırma(derece) }
export function cylinderOffsets(engine) {
  const n = engine.firingOrder.length;
  const interval = 720 / n;
  const offsets = {};
  engine.firingOrder.forEach((cyl, k) => { offsets[cyl] = k * interval; });
  return offsets;
}

export function firingInterval(engine) {
  return 720 / engine.firingOrder.length;
}

export function cycleAngle(globalDeg, offsetDeg) {
  return wrap(globalDeg - offsetDeg, 720);
}

export function strokeIndex(alpha) {
  return Math.min(3, Math.floor(wrap(alpha, 720) / 180));
}

// Şu an iş zamanının başındaki (en son ateşlenen) silindir ve sıradaki silindir.
export function firingStatus(engine, globalDeg) {
  const offsets = cylinderOffsets(engine);
  const interval = firingInterval(engine);
  let lastIdx = 0;
  let best = Infinity;
  engine.firingOrder.forEach((cyl, k) => {
    const since = wrap(globalDeg - (360 + offsets[cyl]), 720); // ateşlemeden beri geçen açı
    if (since < best) { best = since; lastIdx = k; }
  });
  const n = engine.firingOrder.length;
  return {
    firing: engine.firingOrder[lastIdx],
    next: engine.firingOrder[(lastIdx + 1) % n],
    sinceFire: best,
    interval,
    index: lastIdx,
  };
}
