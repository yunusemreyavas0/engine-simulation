// Supap zamanlaması ve kalkma eğrisi (DOM'suz).
// Açılar çevrim açısı α cinsinden: emme ivo→ivc, egzoz evo→evc (720'yi aşabilir, sarılır).
// Kalkma profili: L · sin²(π·t), t = (α − açılma) / süre  (yumuşak kam profili yaklaşımı)
import { wrap } from '../core/math.js';

export function valveLift(alpha, open, close, maxLift) {
  const dur = close - open;
  const t = wrap(alpha - open, 720) / dur;
  if (t < 0 || t > 1) return 0;
  const s = Math.sin(Math.PI * t);
  return maxLift * s * s;
}

export function intakeLift(valves, alpha) {
  return valveLift(alpha, valves.ivo, valves.ivc, valves.intakeLift);
}

export function exhaustLift(valves, alpha) {
  return valveLift(alpha, valves.evo, valves.evc, valves.exhaustLift);
}

// Kam profili: kam burnuna göre açı ψ (kam derecesi) için yarıçap artışı.
// Eksantrik krankın yarı hızında döndüğünden kam açısı = α/2 ve süre kam derecesinde dur/2'dir.
export function camRise(psiDeg, durationCrankDeg, maxLift) {
  const half = durationCrankDeg / 4; // kam derecesinde yarım süre
  if (Math.abs(psiDeg) >= half) return 0;
  const c = Math.cos((Math.PI * psiDeg) / (2 * half));
  return maxLift * c * c;
}
