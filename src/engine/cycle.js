// Tek bölgeli (single-zone) termodinamik çevrim modeli (DOM'suz).
// Bir silindirin 720°lik çevrimi boyunca basıncı hesaplar:
//  - Emme (0 → IVC): basınç = emme manifoldu basıncı (MAP)
//  - Sıkıştırma + yanma + genleşme (IVC → EVO): birinci yasa diferansiyel denklemi
//        dP/dα = −n·(P/V)·dV/dα + (n − 1)/V · dQ/dα
//    Isı salınımı yoksa bu, politropik P·Vⁿ = sabit eğrisini verir.
//    n: sıkıştırmada 1,33 → yanma ilerledikçe genleşmede 1,29 (yanmış gaz + ısı kaybı)
//  - Yanma: Wiebe fonksiyonu  xb = 1 − exp(−a·((α − α0)/Δα)^(m+1))
//  - Egzoz supabı açılınca (EVO → AÖN) üstel "boşalma" ile egzoz basıncına iner, egzoz zamanında sabit.
// Denklem P ve Q'ya göre doğrusal olduğundan çevrim işi W(Q) doğrusaldır; bu sayede istenen
// ortalama basınca (IMEP) ulaşmak için gereken ısı Q tek adımda bulunur (kalibrasyon).
import { degToRad } from '../core/math.js';
import { cylinderVolume, pistonDxDTheta } from './kinematics.js';

export const N_COMPRESSION = 1.33;
export const N_EXPANSION = 1.29;
export const R_AIR = 287; // hava gaz sabiti [J/(kg·K)]
export const T_INTAKE = 320; // supap kapanışında dolgu sıcaklığı [K] (ara soğutucu sonrası + artık gaz)
export const LHV = { si: 43.0e6, diesel: 42.8e6 }; // alt ısıl değer [J/kg]
export const AFR_STOICH = { si: 14.7, diesel: 14.5 }; // stokiyometrik hava/yakıt oranı

// İndike (brüt) verim varsayımı: yükle artar, düşük yükte ısı kayıpları baskın olduğundan düşer.
//   η = η_maks · IMEPg / (IMEPg + 0,8 bar)
export function indicatedEfficiency(engine, imepGross) {
  if (imepGross <= 0) return 0;
  const etaMax = engine.type === 'diesel' ? 0.45 : 0.42;
  return (etaMax * imepGross) / (imepGross + 0.8e5);
}

// Supap kapanışında silindirde kalan hava kütlesi [kg] (ideal gaz).
export function trappedAirMass(geo, engine, mapPa) {
  return (mapPa * cylinderVolume(geo, degToRad(engine.valves.ivc))) / (R_AIR * T_INTAKE);
}

export function wiebe(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 1;
  return 1 - Math.exp(-a * t ** (m + 1));
}

export function wiebeRate(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 0;
  return ((a * (m + 1)) / duration) * t ** m * Math.exp(-a * t ** (m + 1));
}

// Ham çevrim: verilen Q [J] için basınç dizisi. step: derece.
function rawCycle(geo, engine, { mapPa, exhPa, q }, step) {
  const { valves, combustion } = engine;
  const ivc = valves.ivc;
  const evo = valves.evo;
  const a0 = 360 + combustion.soc;
  const dur = combustion.duration;
  const wa = combustion.wiebeA;
  const wm = combustion.wiebeM;
  const n = Math.round(720 / step);
  const P = new Float64Array(n + 1);
  const V = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) V[i] = cylinderVolume(geo, degToRad(i * step));

  // dP/dα (α derece)
  const deriv = (alpha, p) => {
    const th = degToRad(alpha);
    const v = cylinderVolume(geo, th);
    const dv = geo.area * pistonDxDTheta(geo, th) * (Math.PI / 180);
    const xb = wiebe(alpha, a0, dur, wa, wm);
    const nn = N_COMPRESSION + (N_EXPANSION - N_COMPRESSION) * xb;
    const dq = q * wiebeRate(alpha, a0, dur, wa, wm);
    return (-nn * p * dv) / v + ((nn - 1) * dq) / v;
  };

  let pEvo = mapPa;
  let p = mapPa;
  for (let i = 0; i <= n; i++) {
    const alpha = i * step;
    if (alpha <= ivc) {
      P[i] = mapPa;
      p = mapPa;
    } else if (alpha <= evo) {
      // RK4 ile önceki noktadan bu noktaya
      const a = alpha - step;
      const k1 = deriv(a, p);
      const k2 = deriv(a + step / 2, p + (step / 2) * k1);
      const k3 = deriv(a + step / 2, p + (step / 2) * k2);
      const k4 = deriv(a + step, p + step * k3);
      p += (step / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      P[i] = p;
      pEvo = p;
    } else if (alpha <= 540) {
      const t = (alpha - evo) / (540 - evo);
      const k = 5;
      const f = (Math.exp(-k * t) - Math.exp(-k)) / (1 - Math.exp(-k));
      P[i] = exhPa + (pEvo - exhPa) * f;
    } else {
      P[i] = exhPa;
    }
  }
  P[n] = mapPa; // çevrim başa döner
  return { P, V };
}

// İş: W = ∮P·dV (yamuk kuralı); ayrıca brüt (180–540) ve pompalama (540–720–180) kısımları.
function cycleWork(P, V, step) {
  let w = 0;
  let wGross = 0;
  const n = P.length - 1;
  for (let i = 0; i < n; i++) {
    const dw = 0.5 * (P[i] + P[i + 1]) * (V[i + 1] - V[i]);
    w += dw;
    const a = (i + 0.5) * step;
    if (a >= 180 && a < 540) wGross += dw;
  }
  return { w, wGross, wPump: w - wGross };
}

// Hedef net IMEP'e [Pa] kalibre edilmiş çevrim.
export function computeCycle(geo, engine, { mapPa, exhPa, targetImep, step = 1 }) {
  const qRef = 1000;
  const c0 = rawCycle(geo, engine, { mapPa, exhPa, q: 0 }, step);
  const c1 = rawCycle(geo, engine, { mapPa, exhPa, q: qRef }, step);
  const w0 = cycleWork(c0.P, c0.V, step).w;
  const w1 = cycleWork(c1.P, c1.V, step).w;
  const perJ = (w1 - w0) / qRef;
  const q = Math.max(0, (targetImep * geo.vd - w0) / perJ);
  const P = new Float64Array(c0.P.length);
  let pMax = 0;
  let aMax = 0;
  for (let i = 0; i < P.length; i++) {
    P[i] = c0.P[i] + (q / qRef) * (c1.P[i] - c0.P[i]);
    if (P[i] > pMax) { pMax = P[i]; aMax = i * step; }
  }
  const work = cycleWork(P, c0.V, step);
  // Kapalı çevrimdeki gaz kütlesi ve sıcaklık (ideal gaz: T = P·V / (m·R))
  const ivcIdx = Math.round(engine.valves.ivc / step);
  const evoIdx = Math.round(engine.valves.evo / step);
  const mass = trappedAirMass(geo, engine, mapPa);
  let tMax = 0;
  for (let i = ivcIdx; i <= evoIdx; i++) tMax = Math.max(tMax, (P[i] * c0.V[i]) / (mass * R_AIR));
  // Yakıt enerjisi: brüt iş / indike verim (aradaki fark duvar ve egzoz kayıplarıdır)
  const fuelKey = engine.type === 'diesel' ? 'diesel' : 'si';
  const eta = indicatedEfficiency(engine, work.wGross / geo.vd);
  const qFuel = eta > 0 ? work.wGross / eta : 0;
  const fuelMass = qFuel / LHV[fuelKey];
  return {
    step,
    P,
    V: c0.V,
    q,
    qFuel,
    fuelMass,
    airMass: mass,
    lambda: fuelMass > 0 ? mass / fuelMass / AFR_STOICH[fuelKey] : Infinity,
    w: work.w,
    wGross: work.wGross,
    wPump: work.wPump,
    imep: work.w / geo.vd,
    imepGross: work.wGross / geo.vd,
    pmep: -work.wPump / geo.vd,
    pMax,
    alphaPMax: aMax,
    tMax,
    efficiency: qFuel > 0 ? work.wGross / qFuel : 0,
    mapPa,
    exhPa,
  };
}

// Dizideki α'ya karşılık gelen basınç (doğrusal ara değerleme).
export function pressureAt(cycle, alpha) {
  const x = alpha / cycle.step;
  const i = Math.floor(x);
  const n = cycle.P.length - 1;
  if (i >= n) return cycle.P[n];
  if (i < 0) return cycle.P[0];
  const f = x - i;
  return cycle.P[i] * (1 - f) + cycle.P[i + 1] * f;
}

export function burnFraction(engine, alpha) {
  const c = engine.combustion;
  return wiebe(alpha, 360 + c.soc, c.duration, c.wiebeA, c.wiebeM);
}
