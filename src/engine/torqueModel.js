// Motor tork / güç modeli (DOM'suz).
//  - Tam yük torku: veri noktalarından ara değerleme (temsili üretici eğrisi).
//  - Sürtünme: FMEP = c0 + c1·Sp + c2·Sp²  (Sp: ortalama piston hızı) → T_sürt = FMEP·Vd / (4π)
//  - Kısmi yük: gaz pedalı tork isteği gibi çalışır:
//        T(n, a) = a·T_tam(n) + (1 − a)·T_min(n),  T_min = −(sürtünme + pompalama) (motor freni)
//  - Güç: P = T·ω,  ω = 2π·n/60
//  - Ortalama basınçlar (4 zamanlı): BMEP = 4π·T / Vd,  IMEP = BMEP + FMEP
import { interp1, clamp, rpmToRadS, P_ATM } from '../core/math.js';
import { engineGeometry, meanPistonSpeed } from './kinematics.js';
import { indicatedEfficiency, trappedAirMass, LHV, AFR_STOICH } from './cycle.js';

const geoCache = new WeakMap();
export function geometryOf(engine) {
  let g = geoCache.get(engine);
  if (!g) { g = engineGeometry(engine); geoCache.set(engine, g); }
  return g;
}

export function fullLoadTorque(engine, rpm) {
  return interp1(engine.torqueCurve, rpm);
}

export function peakTorque(engine) {
  return Math.max(...engine.torqueCurve.map(p => p[1]));
}

// Sürtünme ortalama efektif basıncı [Pa]
export function frictionMep(engine, rpm) {
  const sp = meanPistonSpeed(geometryOf(engine), rpm);
  const bar = 0.55 + 0.045 * sp + 0.0035 * sp * sp + (engine.type === 'diesel' ? 0.3 : 0);
  return bar * 1e5;
}

export function frictionTorque(engine, rpm) {
  return (frictionMep(engine, rpm) * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

export function mepToTorque(engine, mep) {
  return (mep * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

export function torqueToMep(engine, torque) {
  return (4 * Math.PI * torque) / geometryOf(engine).vdTotal;
}

export function powerKw(torque, rpm) {
  return (torque * rpmToRadS(rpm)) / 1000;
}

// Emme manifoldu (MAP) ve egzoz basınçları [Pa], kararlı durumda.
//  Benzinli: λ = 1 (stokiyometrik) çalışır. İstenen işten gereken yakıt, yakıttan gereken hava,
//    havadan da manifold basıncı bulunur:  m_hava = 14,7 · W_brüt / (η · H_u),  MAP = m_hava·R·T / V_ivc
//    Kelebek kapalıyken en az ~0,3 bar; üst sınır turbo/kompresör basıncı (atmosferikte ~0,98 bar).
//  Dizel: kelebek yok; basınç turbo ile 1 barın üstüne çıkar, yük yakıt miktarıyla ayarlanır.
export const MAP_CLOSED_THROTTLE = 0.3 * P_ATM;

export function maxManifoldPressure(engine) {
  return engine.aspiration === 'na' ? 0.98 * P_ATM : P_ATM * (1 + engine.boostBar);
}

export function fullLoadMap(engine, rpm) {
  return manifoldPressure(engine, rpm, 1);
}

export function manifoldPressure(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  if (engine.type === 'diesel') {
    if (engine.aspiration === 'na') return 0.98 * P_ATM;
    const frac = fullLoadTorque(engine, rpm) / peakTorque(engine);
    const full = Math.max(P_ATM, P_ATM * (1 + engine.boostBar) * frac);
    return P_ATM + (full - P_ATM) * (0.15 + 0.85 * a);
  }
  const g = geometryOf(engine);
  const imepNet = torqueToMep(engine, brakeTorque(engine, rpm, a)) + frictionMep(engine, rpm);
  const airPerPa = trappedAirMass(g, engine, 1); // 1 Pa başına hava kütlesi
  const maxMap = maxManifoldPressure(engine);
  let map = MAP_CLOSED_THROTTLE;
  for (let k = 0; k < 8; k++) {
    const imepGross = imepNet + (exhaustPressure(engine, map) - map);
    const eta = indicatedEfficiency(engine, imepGross);
    const fuelEnergy = eta > 0 ? (imepGross * g.vd) / eta : 0;
    const air = (fuelEnergy / LHV.si) * AFR_STOICH.si;
    map = clamp(air / airPerPa, MAP_CLOSED_THROTTLE, maxMap);
  }
  return map;
}

export function exhaustPressure(engine, map) {
  const back = engine.aspiration === 'turbo' ? 0.9 * Math.max(0, map - P_ATM) : 0;
  return 1.05 * P_ATM + back;
}

// Kapalı gazda (yakıt kesik) motorun frenleme torku (negatif).
export function minTorque(engine, rpm) {
  let t = -frictionTorque(engine, rpm);
  if (engine.type !== 'diesel') {
    const map = MAP_CLOSED_THROTTLE;
    t -= mepToTorque(engine, exhaustPressure(engine, map) - map); // pompalama kaybı
  }
  return t;
}

export function brakeTorque(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  return a * fullLoadTorque(engine, rpm) + (1 - a) * minTorque(engine, rpm);
}

// Kararlı durum özet: verilen devir ve yükte motor.
export function engineOperatingPoint(engine, rpm, load) {
  const torque = brakeTorque(engine, rpm, load);
  const fmep = frictionMep(engine, rpm);
  const bmep = torqueToMep(engine, torque);
  const map = manifoldPressure(engine, rpm, load);
  return {
    rpm,
    load,
    torque,
    power: powerKw(torque, rpm),
    bmep,
    fmep,
    imep: bmep + fmep,
    map,
    exh: exhaustPressure(engine, map),
    boostBar: (map - P_ATM) / 1e5,
    frictionTorque: frictionTorque(engine, rpm),
  };
}

// Hızlı arama için (devir × yük) emme basıncı tablosu (motor başına bir kez hesaplanır).
const mapCache = new WeakMap();
function mapGrid(engine) {
  let t = mapCache.get(engine);
  if (!t) {
    const rpms = [];
    for (let n = 400; n <= engine.maxRpm + 500; n += 200) rpms.push(n);
    const loads = Array.from({ length: 21 }, (_, i) => i / 20);
    const grid = rpms.map(n => loads.map(a => manifoldPressure(engine, n, a)));
    t = { rpms, loads, grid };
    mapCache.set(engine, t);
  }
  return t;
}

function mapRow(engine, rpm) {
  const t = mapGrid(engine);
  const x = clamp((rpm - t.rpms[0]) / 200, 0, t.rpms.length - 1.0001);
  const i = Math.floor(x);
  const f = x - i;
  return t.grid[i].map((v, k) => v * (1 - f) + t.grid[i + 1][k] * f);
}

export function fastManifoldPressure(engine, rpm, load) {
  const row = mapRow(engine, rpm);
  const x = clamp(load, 0, 1) * 20;
  const k = Math.min(19, Math.floor(x));
  return row[k] + (row[k + 1] - row[k]) * (x - k);
}

// Verilen emme basıncında ulaşılabilecek en yüksek yük (ters arama).
export function loadForManifoldPressure(engine, rpm, map) {
  const row = mapRow(engine, rpm);
  if (map >= row[20]) return 1;
  if (map <= row[0]) return 0;
  for (let k = 0; k < 20; k++) {
    if (map <= row[k + 1]) return (k + (map - row[k]) / Math.max(1e-9, row[k + 1] - row[k])) / 20;
  }
  return 1;
}
