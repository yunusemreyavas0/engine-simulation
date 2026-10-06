// Planet dişli setleri (DOM'suz).
// Basit planet seti için Willis denklemi:   Zs·ωs + Zr·ωr − (Zs + Zr)·ωc = 0
//   (s: güneş, r: çember, c: taşıyıcı). Planetin taşıyıcıya göre dönüşü: ωp − ωc = −(ωs − ωc)·Zs/Zp
// Ravigneaux seti (iki güneş, kısa + uzun planetler, tek çember, ortak taşıyıcı):
//   Büyük güneş S1 – uzun planet – çember (tek planetli yol):  Zs1·ωs1 + Zr·ωr − (Zs1 + Zr)·ωc = 0
//   Küçük güneş S2 – kısa – uzun – çember (çift planetli yol): Zs2·ωs2 − Zr·ωr − (Zs2 − Zr)·ωc = 0
// Kavrama (iki eleman birlikte döner) ve fren (eleman sabit) kısıtları eklenip doğrusal sistem çözülür.
import { solveLinear } from '../core/math.js';

// Basit planet seti: giriş ve sabit eleman verilince çıkış oranı (ω_giriş / ω_çıkış).
// members: 's' | 'c' | 'r'
export function simplePlanetRatio(zs, zr, input, held) {
  const out = ['s', 'c', 'r'].find(m => m !== input && m !== held);
  if (!out || input === held) return null;
  const idx = { s: 0, r: 1, c: 2 };
  // Bilinmeyenler [ωs, ωr, ωc]; giriş = 1, sabit = 0
  const A = [[zs, zr, -(zs + zr)], [0, 0, 0], [0, 0, 0]];
  const b = [0, 1, 0];
  A[1][idx[input]] = 1;
  A[2][idx[held]] = 1;
  const x = solveLinear(A, b);
  if (!x) return null;
  const wOut = x[idx[out]];
  return { output: out, ratio: 1 / wOut, speeds: { s: x[0], r: x[1], c: x[2] } };
}

export function simplePlanetSpin(zs, zp, ws, wc) {
  return wc - ((ws - wc) * zs) / zp;
}

// Ravigneaux + elemanlar. Bilinmeyenler: [IN, S1, S2, C, R]
const IDX = { IN: 0, S1: 1, S2: 2, C: 3, R: 4 };
export const ELEMENTS = {
  K1: { type: 'clutch', a: 'IN', b: 'S2', name: 'K1', desc: 'Giriş → küçük güneş' },
  K2: { type: 'clutch', a: 'IN', b: 'S1', name: 'K2', desc: 'Giriş → büyük güneş' },
  K3: { type: 'clutch', a: 'IN', b: 'C', name: 'K3', desc: 'Giriş → taşıyıcı' },
  B1: { type: 'brake', m: 'C', name: 'B1', desc: 'Taşıyıcı freni' },
  B2: { type: 'brake', m: 'S1', name: 'B2', desc: 'Büyük güneş freni' },
  F: { type: 'brake', m: 'C', name: 'F', desc: 'Tek yönlü kavrama (taşıyıcı)' },
};

// Devredeki elemanlar ve bilinen bir hız ile tüm eleman hızlarını çözer.
// known: { member: 'R' | 'IN', value }
export function solveRavigneaux(teeth, engaged, known) {
  const { sunSmall: zs2, sunLarge: zs1, ring: zr } = teeth;
  const rows = [];
  const rhs = [];
  const row = () => [0, 0, 0, 0, 0];
  let r1 = row(); r1[IDX.S1] = zs1; r1[IDX.R] = zr; r1[IDX.C] = -(zs1 + zr); rows.push(r1); rhs.push(0);
  let r2 = row(); r2[IDX.S2] = zs2; r2[IDX.R] = -zr; r2[IDX.C] = -(zs2 - zr); rows.push(r2); rhs.push(0);
  const seen = new Set();
  for (const name of engaged) {
    const el = ELEMENTS[name];
    if (!el) continue;
    const key = el.type === 'brake' ? `b${el.m}` : `c${el.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const r = row();
    if (el.type === 'brake') r[IDX[el.m]] = 1;
    else { r[IDX[el.a]] = 1; r[IDX[el.b]] = -1; }
    rows.push(r);
    rhs.push(0);
  }
  const rk = row(); rk[IDX[known.member]] = 1; rows.push(rk); rhs.push(known.value);
  if (rows.length !== 5) return null;
  const x = solveLinear(rows, rhs);
  if (!x) return null;
  return { IN: x[0], S1: x[1], S2: x[2], C: x[3], R: x[4] };
}

// Vites oranı (giriş / çıkış) — çıkış: çember dişli
export function ravigneauxRatio(teeth, engaged) {
  const sol = solveRavigneaux(teeth, engaged, { member: 'R', value: 1 });
  return sol ? sol.IN : null;
}

// Planetlerin kendi eksenleri etrafındaki dönüşleri (görsel için)
export function ravigneauxPlanetSpins(teeth, sp) {
  const { sunSmall: zs2, ring: zr, pinionShort: zps, pinionLong: zpl } = teeth;
  const wLong = sp.C + ((sp.R - sp.C) * zr) / zpl; // uzun planet çembere içten geçer (aynı yön)
  const wShort = sp.C - ((sp.S2 - sp.C) * zs2) / zps; // kısa planet küçük güneşe dıştan geçer
  return { long: wLong, short: wShort };
}

// ---------- Genel planet dişli takımı çözücüsü ----------
// def = {
//   members: ['IN', 'S1', ...],                       // dönen elemanlar (bilinmeyen hızlar)
//   sets: [{ type: 'simple'|'double', s, c, r, zs, zr, zp?, name }],  // her set bir Willis denklemi
//   links: [['R', 'R3'], ...],                        // kalıcı mil bağlantıları (eşit hız)
//   elements: { K1: { type: 'clutch', a, b }, B1: { type: 'brake', m }, F: { type: 'brake', m, oneWay: true } },
//   input: 'IN', output: 'R',
// }
//  simple (tek planetli):  Zs·ωs + Zr·ωr − (Zs + Zr)·ωc = 0
//  double (çift planetli): Zs·ωs − Zr·ωr − (Zs − Zr)·ωc = 0
export function solveGearset(def, engaged, known) {
  const idx = Object.fromEntries(def.members.map((m, i) => [m, i]));
  const n = def.members.length;
  const rows = [];
  const rhs = [];
  const add = (coef, b = 0) => {
    const r = new Array(n).fill(0);
    for (const [m, v] of Object.entries(coef)) r[idx[m]] += v;
    rows.push(r);
    rhs.push(b);
  };
  for (const st of def.sets) {
    if (st.type === 'double') add({ [st.s]: st.zs, [st.r]: -st.zr, [st.c]: -(st.zs - st.zr) });
    else add({ [st.s]: st.zs, [st.r]: st.zr, [st.c]: -(st.zs + st.zr) });
  }
  for (const [a, b] of def.links || []) add({ [a]: 1, [b]: -1 });
  const seen = new Set();
  for (const name of engaged) {
    const el = def.elements[name];
    if (!el) continue;
    const key = el.type === 'brake' ? `b:${el.m}` : `c:${[el.a, el.b].sort().join('-')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (el.type === 'brake') add({ [el.m]: 1 });
    else add({ [el.a]: 1, [el.b]: -1 });
  }
  add({ [known.member]: 1 }, known.value);
  if (rows.length !== n) return null;
  const x = solveLinear(rows, rhs);
  if (!x) return null;
  return Object.fromEntries(def.members.map((m, i) => [m, x[i]]));
}

// Toplam oran = ω_giriş / ω_çıkış
export function gearsetRatio(def, engaged) {
  const sol = solveGearset(def, engaged, { member: def.output, value: 1 });
  return sol ? sol[def.input] : null;
}

// Kontrol: belirli bir eleman listesiyle sistem tam belirli mi?
export function gearsetDof(def) {
  return def.members.length - def.sets.length - (def.links || []).length;
}
