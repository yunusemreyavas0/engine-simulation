// Elektrik motoru (PMSM) prosedürel 3D modeli (mm): oluklu stator saçları, 3 faz sargılar (akımla parlar → dönen alan),
// yüzey mıknatıslı rotor (N kırmızı / S mavi), mil, rulmanlar, gövde, inverter (IGBT modülleri, kondansatör, baralar),
// iki kademeli helis dişli redüktör (17:61 × 20:64 ≈ 11,5) ve diferansiyel.
// addMotorParts() hibrit modelde de kullanılır.
import { THREE, ModelBuilder } from './viewer.js';
import { cylX, gearGeomX, tubeX } from './shapes.js';
import { centerDistance, transverseModule } from '../core/gearProfile.js';

const TAU = Math.PI * 2;
const PHASE_COL = [0xe8553a, 0x3fb950, 0x4f8cff];
export const REDUCER = { z1: 17, z2: 61, z3: 20, z4: 64, m1: 2.5, m2: 3, helix: 22 };
export const reducerRatio = () => (REDUCER.z2 / REDUCER.z1) * (REDUCER.z4 / REDUCER.z3);

// M: ModelBuilder; o: { x (stator merkezi), Rso, Rsi, L (paket boyu), slots, poles(çift), name önek, explodeScale }
export function addMotorParts(M, o) {
  const { x = 0, Rso = 110, Rsi = 66, L = 120, slots = 12, polePairs = 4, prefix = '' } = o;
  const n = k => M.n(k);
  const ex = o.explode || 1;
  const Rsb = Rsi + (Rso - Rsi) * 0.62; // oluk dibi
  const toothHalf = (Math.PI / slots) * 0.42;
  // Stator saç paketi: dış daire + dişli iç profil (delik)
  const st = M.part(`${prefix}stator`, 'Stator saç paketi', 'İnce elektrik çeliği saçlardan oluşan sabit kısım. Dişlerinin etrafına bakır sargılar sarılır.', [0, 0, 0], { ghost: 0.55 });
  const sh = new THREE.Shape();
  sh.absarc(0, 0, Rso, 0, TAU, false);
  const inner = [];
  for (let k = 0; k < slots; k++) {
    const c = (k / slots) * TAU;
    const a0 = c - toothHalf;
    const a1 = c + toothHalf;
    const tip = toothHalf * 1.45;
    inner.push([Rsb * Math.cos(c - Math.PI / slots), Rsb * Math.sin(c - Math.PI / slots)]);
    inner.push([Rsb * Math.cos(a0), Rsb * Math.sin(a0)]);
    inner.push([(Rsi + 4) * Math.cos(a0), (Rsi + 4) * Math.sin(a0)]);
    inner.push([(Rsi + 3) * Math.cos(c - tip), (Rsi + 3) * Math.sin(c - tip)]);
    inner.push([Rsi * Math.cos(c - tip), Rsi * Math.sin(c - tip)]);
    inner.push([Rsi * Math.cos(c + tip), Rsi * Math.sin(c + tip)]);
    inner.push([(Rsi + 3) * Math.cos(c + tip), (Rsi + 3) * Math.sin(c + tip)]);
    inner.push([(Rsi + 4) * Math.cos(a1), (Rsi + 4) * Math.sin(a1)]);
    inner.push([Rsb * Math.cos(a1), Rsb * Math.sin(a1)]);
  }
  sh.holes.push(new THREE.Path(inner.slice().reverse().map(([a, b]) => new THREE.Vector2(a, b))));
  const sg = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: n(48) });
  sg.translate(0, 0, -L / 2);
  sg.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  st.add(sg, 'darkSteel', { pos: [x, 0, 0] });
  // Sargılar: her dişin etrafında dikdörtgen bobin; fazlar A, B, C sırayla
  const phases = [0, 1, 2].map(p => M.part(`${prefix}sargi${p}`, `Sargılar — faz ${'ABC'[p]}`, 'Bakır bobinler. 120° kaydırılmış üç faz akımı geçince dönen bir manyetik alan oluşur (parlaklık = o fazın akımı).', [0, 0, 0]));
  const rMid = (Rsi + 6 + Rsb) / 2;
  const depth = Rsb - Rsi - 8;
  const wT = (Rsi + Rsb) / 2 * (Math.PI / slots - toothHalf) * 0.9;
  for (let k = 0; k < slots; k++) {
    const p = phases[k % 3];
    const c = (k / slots) * TAU;
    const g = p.sub();
    g.position.x = x;
    g.rotation.x = c - Math.PI / 2; // yerel +Y → nokta(c): diş yönü
    const half = rMid * toothHalf + wT / 2 + 1;
    const mat = 'copper';
    for (const s of [-1, 1]) p.add(new THREE.BoxGeometry(L + 2, depth, wT), mat, { parent: g, pos: [0, rMid, s * half] });
    for (const s of [-1, 1]) p.add(new THREE.BoxGeometry(wT * 0.9, depth, half * 2 + wT), mat, { parent: g, pos: [s * (L / 2 + wT * 0.5 + 1), rMid, 0] });
  }
  phases.forEach((p, i) => { const m = p.mat('copper'); m.emissive = new THREE.Color(PHASE_COL[i]); m.emissiveIntensity = 0; m.userData.phaseGlow = true; m.userData.emissiveBase = PHASE_COL[i]; });
  // Rotor + mıknatıslar
  const Rr = Rsi - 1.5;
  const rp = M.part(`${prefix}rotor`, 'Rotor ve mıknatıslar', 'Dönen kısım. Yüzeyindeki kalıcı mıknatıslar (kırmızı N, mavi S) statorun dönen alanını takip eder.', [0, 0, 0]);
  const rg = rp.sub();
  rg.position.x = x;
  rp.add(cylX(Rr - 6, L, n(40)), 'darkSteel', { parent: rg });
  const nm = polePairs * 2;
  for (let i = 0; i < nm; i++) {
    const a = (i / nm) * TAU;
    const geom = new THREE.CylinderGeometry(Rr, Rr, L - 2, Math.max(4, n(24) / nm), 1, true, 0, (TAU / nm) * 0.86);
    geom.rotateZ(Math.PI / 2);
    const m1 = rp.add(geom, i % 2 === 0 ? 'red:ds' : 'blue:ds', { parent: rg });
    m1.rotation.x = a;
  }
  // Mil ve rulmanlar
  const shaft = M.part(`${prefix}mil`, 'Motor mili ve rulmanlar', 'Rotorun torkunu redüktöre ileten çelik mil; iki ucunda bilyalı rulman vardır.', [0, 0, 0]);
  const shG = shaft.sub();
  shG.position.x = x;
  shaft.add(cylX(Rr * 0.28, L + 140, n(20)), 'forged', { parent: shG });
  for (const s of [-1, 1]) shaft.add(tubeX(Rr * 0.28, Rr * 0.48, 18, n(24)), 'steel', { pos: [x + s * (L / 2 + 36), 0, 0] });
  return { rg, shG, phases, x, L, Rso };
}

export function buildElectric3D(m, { quality = 'high' } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const L = 120;
  const Rso = 112;
  const mot = addMotorParts(M, { x: 0, Rso, Rsi: 68, L, slots: m.statorSlots || 12, polePairs: m.polePairs || 4 });
  // Gövde + soğutma kanatçıkları
  const hs = M.part('govde', 'Motor gövdesi (soğutma ceketli)', 'Alüminyum gövde; kanatçıklar ve içindeki su ceketi ısıyı uzaklaştırır.', [0, 0, 0], { ghost: 0.2 });
  hs.add(tubeX(Rso + 1, Rso + 12, L + 70, n(48)), 'alu');
  for (let i = -4; i <= 4; i++) hs.add(tubeX(Rso + 11, Rso + 20, 4, n(40)), 'aluDark', { pos: [i * 15, 0, 0] });
  for (const s of [-1, 1]) hs.add(cylX(Rso + 12, 8, n(40)), 'aluDark', { pos: [s * (L / 2 + 39), 0, 0] });
  // İnverter
  const inv = M.part('inverter', 'İnverter (evirici)', 'Bataryanın doğru akımını (DC) motor için 3 fazlı alternatif akıma (AC) çevirir. IGBT/SiC transistörler saniyede binlerce kez anahtarlama yapar.', [0, 150, 0]);
  const iy = Rso + 70;
  inv.add(new THREE.BoxGeometry(220, 70, 170), 'aluDark', { pos: [0, iy, 0] });
  const parts = M.part('inverter_ic', 'İnverter içi: IGBT modülleri ve DC kondansatör', 'Üç yarım köprü modülü (her faza bir), DC bara kondansatörü ve bakır baralar.', [0, 230, 0]);
  for (let i = 0; i < 3; i++) parts.add(new THREE.BoxGeometry(50, 14, 60), 'black', { pos: [-60 + i * 60, iy + 42, -30] });
  for (let i = 0; i < 4; i++) parts.add(new THREE.CylinderGeometry(14, 14, 40, n(16)), 'blue', { pos: [-75 + i * 50, iy + 55, 45] });
  for (let i = 0; i < 3; i++) parts.add(new THREE.BoxGeometry(6, 6, 120), 'copper', { pos: [-60 + i * 60, iy + 52, 10] });
  const cab = M.part('kablo', 'Faz kabloları (U, V, W)', 'İnverterden motora giden üç kalın faz kablosu.', [0, 90, 0]);
  for (let i = 0; i < 3; i++) cab.add(new THREE.CylinderGeometry(7, 7, 60, n(12)), 'orange', { pos: [-40 + i * 30, Rso + 22, -50] });
  // Redüktör: iki kademe helis dişli + diferansiyel
  const R1 = REDUCER;
  const mt1 = transverseModule(R1.m1, R1.helix);
  const mt2 = transverseModule(R1.m2, R1.helix);
  const a1 = centerDistance(mt1, R1.z1, R1.z2);
  const a2 = centerDistance(mt2, R1.z3, R1.z4);
  const gx = L / 2 + 95;
  const ang1 = -2.2;
  const ang2 = -0.9;
  const p1 = [0, 0];
  const p2 = [a1 * Math.cos(ang1), a1 * Math.sin(ang1)];
  const p3 = [p2[0] + a2 * Math.cos(ang2), p2[1] + a2 * Math.sin(ang2)];
  const red = M.part('reduktor', 'Redüktör gövdesi', `İki kademeli dişli kutusu: ${R1.z1}:${R1.z2} × ${R1.z3}:${R1.z4} ≈ ${reducerRatio().toFixed(1)} oranında devri düşürür, torku artırır.`, [140, 0, 0], { ghost: 0.18 });
  red.add(new THREE.BoxGeometry(70, Math.abs(p3[0]) + 220, Math.abs(p3[1]) + 240), 'alu', { pos: [gx + 5, (p3[0]) / 2, p3[1] / 2] });
  const gp = M.part('disliler', 'Redüktör dişlileri (helis)', `Gerçek diş sayılı evolvent helis dişliler: ${R1.z1}, ${R1.z2}, ${R1.z3}, ${R1.z4} diş. Helis dişliler sessiz çalışır.`, [200, 0, 0]);
  const g1 = gp.sub(); g1.position.set(gx - 15, p1[0], p1[1]);
  const g2 = gp.sub(); g2.position.set(gx - 15, p2[0], p2[1]);
  const g3 = gp.sub(); g3.position.set(gx + 20, p2[0], p2[1]);
  const g4 = gp.sub(); g4.position.set(gx + 20, p3[0], p3[1]);
  const hq = M.q === 'high' ? 4 : 2;
  gp.add(gearGeomX(mt1, R1.z1, 26, { helixDeg: R1.helix, flank: hq }), 'steel', { parent: g1 });
  gp.add(gearGeomX(mt1, R1.z2, 26, { helixDeg: -R1.helix, flank: hq }), 'steel', { parent: g2 });
  gp.add(gearGeomX(mt2, R1.z3, 32, { helixDeg: -R1.helix, flank: hq }), 'steel', { parent: g3 });
  gp.add(gearGeomX(mt2, R1.z4, 32, { helixDeg: R1.helix, flank: hq }), 'steel', { parent: g4 });
  gp.add(cylX(14, 90, n(16)), 'forged', { parent: g2, pos: [17, 0, 0] });
  const df = M.part('diferansiyel', 'Diferansiyel ve aks çıkışları', 'Son dişliye bağlı kutu; içindeki uydu dişliler virajda iki tekerleğin farklı hızda dönmesine izin verir.', [200, 0, 80]);
  const dg = df.sub();
  dg.position.set(gx + 20, p3[0], p3[1]);
  df.add(new THREE.SphereGeometry(48, n(20), n(14)), 'castIron', { parent: dg, pos: [-42, 0, 0] });
  for (const s of [-1, 1]) df.add(cylX(14, 220, n(14)), 'forged', { pos: [gx + 20 + s * 150, p3[0], p3[1]] });
  M.finish();

  const ratio1 = R1.z1 / R1.z2;
  const ratio2 = R1.z3 / R1.z4;
  function update({ theta = 0, currents = [0, 0, 0], ready = true } = {}) {
    mot.rg.rotation.x = theta;
    mot.shG.rotation.x = theta;
    g1.rotation.x = theta;
    g2.rotation.x = -theta * ratio1 + Math.PI / R1.z2;
    g3.rotation.x = -theta * ratio1;
    g4.rotation.x = theta * ratio1 * ratio2 + Math.PI / R1.z4;
    dg.rotation.x = theta * ratio1 * ratio2;
    mot.phases.forEach((p, i) => {
      const m = p.mats.copper;
      m.emissiveIntensity = ready ? Math.min(1.2, Math.abs(currents[i] || 0) * 1.2) : 0;
    });
  }
  update({});
  return { root: M.root, parts: M.parts, update };
}
