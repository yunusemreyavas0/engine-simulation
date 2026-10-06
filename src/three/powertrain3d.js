// BİRLİKTE sayfası için 3D güç aktarma düzeni (mm): 1. menünün motor modeli + 2. menünün şanzıman modeli (aynı ayrıntı),
// tahrik mili / diferansiyel / aks milleri / tekerlekler ve saydam araç gövdesi. Simülasyonla eş zamanlı döner
// (dönüşler 1. ve 2. menüdeki gibi 40 kat yavaşlatılır). Yerleşim araca göre:
//   önden çekiş → enine motor + şanzıman (diferansiyel şanzımanın içinde), arkadan itiş → boyuna motor + kardan mili + arka diferansiyel,
//   orta motor (süper/hiper/F1) → motor arka aksın önünde, şanzıman + diferansiyel aksta, dört çeker → ön kardan + ön diferansiyel,
//   elektrikli → motor + redüktör tahrik aksında enine.
// Eksenler (şasi): +X ileri, +Y yukarı, +Z sol; arka aks merkezi orijinde.
import { THREE, ModelBuilder } from './viewer.js';
import { buildMotor3D } from './motors3d.js';
import { buildManual3D, buildAuto3D } from './gearbox3d.js';
import { buildWheel } from './carParts.js';
import { buildCarModel } from './carModel.js';
import { carStyleFor } from '../../data/carStyles.js';
import { rpmToRadS } from '../core/math.js';
import { ravigneauxPlanetSpins, simplePlanetSpin } from '../gearbox/planetary.js';

export const VIS = 1 / 40; // görsel yavaşlatma

// Yerleşim seçimi
export function layoutFor(engine, vehicle) {
  const drive = vehicle.drive;
  if (engine.type === 'electric') return drive === 'FWD' ? 'ev-front' : 'ev-rear';
  if (drive === 'FWD') return 'transverse';
  if (['spor', 'hiper', 'f1'].includes(vehicle.id)) return 'mid';
  return 'long-front';
}

// Alt modelin parçalarını benzersiz kimlikle bu modele aktar
function adopt(M, sub, prefix, hide = []) {
  for (const p of sub.parts) {
    if (hide.includes(p.id)) { p.group.visible = false; continue; }
    const id = `${prefix}${p.id}`;
    p.id = id;
    p.group.userData.partId = id;
    p.group.traverse(o => { if (o.userData && o.userData.partId !== undefined) o.userData.partId = id; });
    M.parts.push(p);
  }
}

function worldCenter(obj) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  return b.isEmpty() ? obj.getWorldPosition(new THREE.Vector3()) : b.getCenter(new THREE.Vector3());
}

export function buildPowertrain3D({ engine, gearbox, vehicle, quality = 'high' }) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const st = carStyleFor(vehicle);
  const S = 1000;
  const WB = st.wheelbase * S;
  const R = st.wheelR * S;
  const TH = (st.track / 2) * S;
  const layout = layoutFor(engine, vehicle);
  const isEV = engine.type === 'electric';
  const driveF = vehicle.drive === 'FWD' || vehicle.drive === 'AWD';
  const driveR = vehicle.drive === 'RWD' || vehicle.drive === 'AWD';
  const root = M.root;
  // ---------- Motor + şanzıman ----------
  const pwr = new THREE.Group(); // motor çerçevesi: X = krank ekseni, volan −X tarafında
  root.add(pwr);
  const mot = buildMotor3D(engine, { quality });
  pwr.add(mot.root);
  adopt(M, mot, 'm:');
  let gbm = null;
  let gbG = null;
  const manual = !isEV && gearbox.type === 'manual';
  if (!isEV) {
    gbm = manual ? buildManual3D(gearbox, { quality }) : buildAuto3D(gearbox, { quality });
    gbG = new THREE.Group();
    gbG.add(gbm.root);
    gbG.rotation.y = Math.PI; // şanzımanın volan tarafı motora (+X) baksın
    pwr.add(gbG);
    // boyuna/orta yerleşimde şanzımanın içindeki (önden çekiş tipi) diferansiyel yerine arka diferansiyel kullanılır
    const hideDiff = layout === 'transverse' ? ['aks'] : ['sontahrik', 'diferansiyel', 'aks'];
    adopt(M, gbm, 'g:', ['volan', ...hideDiff]);
    // volanları hizala: motor volanı (en küçük x) ↔ şanzımanın ön ucu
    pwr.updateMatrixWorld(true);
    const eb = new THREE.Box3().setFromObject(mot.root);
    const gb = new THREE.Box3().setFromObject(gbG);
    gbG.position.x = eb.min.x - gb.max.x + 40;
  }
  // ---------- Yerleşim ----------
  const axleY = R;
  if (layout === 'transverse') {
    pwr.rotation.y = -Math.PI / 2; // krank ekseni → yanal (Z)
    pwr.position.set(WB + 120, axleY + 140, 0);
  } else if (layout === 'long-front') {
    pwr.position.set(WB - 120, axleY + 120, 0);
  } else if (layout === 'mid') {
    pwr.position.set(0, axleY + 90, 0);
  } else {
    pwr.rotation.y = -Math.PI / 2;
    pwr.position.set(layout === 'ev-front' ? WB : 0, axleY + 10, 0);
  }
  root.updateMatrixWorld(true);
  // enine yerleşimde motor + şanzıman bloğu araç ortasına (yanal) ortalanır
  if (layout === 'transverse' || layout.startsWith('ev')) {
    const b = new THREE.Box3().setFromObject(pwr);
    pwr.position.z -= (b.min.z + b.max.z) / 2;
    root.updateMatrixWorld(true);
  }
  // orta motor: şanzıman arka aksın arkasına, motor önüne gelsin
  if (layout === 'mid') {
    const b = new THREE.Box3().setFromObject(pwr);
    const gbx = gbG ? new THREE.Box3().setFromObject(gbG) : b;
    pwr.position.x += -(gbx.min.x + gbx.max.x) / 2 - 80;
    root.updateMatrixWorld(true);
  }
  if (layout === 'long-front') {
    const b = new THREE.Box3().setFromObject(mot.root);
    pwr.position.x += WB + 380 - b.max.x; // motor önü ön aksın biraz önünde
    root.updateMatrixWorld(true);
  }
  // ---------- Tekerlekler ----------
  const wheelsP = M.part('tekerlek', 'Tekerlekler', `Lastik ${vehicle.tire ? vehicle.tire.join('/').replace(/\/(\d+)$/, ' R$1') : ''}; yarıçap ≈ ${Math.round(R)} mm. Tahrik tekerlekleri çekiş kuvvetini yola aktarır.`, [0, 0, 0]);
  const wheels = [];
  for (const [x, front] of [[0, false], [WB, true]]) {
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(x, R, s * TH);
      g.scale.setScalar(S);
      const wh = buildWheel(st.wheelR, front && st.type === 'f1' ? st.tireW * 0.76 : st.tireW, st.rim, st.caliper, quality);
      if (s < 0) { wh.group.rotation.y = Math.PI; wh.caliper.rotation.y = Math.PI; }
      const spin = new THREE.Group();
      spin.add(wh.group);
      g.add(spin, wh.caliper);
      g.traverse(o => { if (o.isMesh) { o.userData.partId = 'tekerlek'; o.castShadow = true; } });
      wheelsP.group.add(g);
      wheels.push({ spin, front, driven: front ? driveF : driveR });
    }
  }
  // ---------- Miller ve diferansiyeller ----------
  const shafts = [];
  // Dönen mil: A → B, yarıçap r; ekseni etrafında döner. kind: 'out' (şanzıman çıkışı) | 'wheelF' | 'wheelR'
  const shaftP = M.part('miller', 'Tahrik milleri', 'Kardan mili (boyuna) ve aks milleri (yanal): torku diferansiyele ve tekerleklere taşır. Uçlardaki sabit hızlı (CV) mafsallar süspansiyon hareketine ve direksiyona izin verir.', [0, -80, 0]);
  const steel = shaftP.mat('steel');
  const dark = shaftP.mat('darkSteel');
  const addShaft = (A, B, r, kind, joints = true) => {
    const a = new THREE.Vector3(...A);
    const b = new THREE.Vector3(...B);
    const len = a.distanceTo(b);
    if (len < 20) return;
    const g = new THREE.Group();
    g.position.copy(a).add(b).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const spin = new THREE.Group();
    g.add(spin);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - (joints ? 2 * r * 2.2 : 0), n(16)), steel);
    spin.add(m);
    // düz kalmasın: dönüşü görünür kılan iki işaret çizgisi
    const mark = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, len * 0.6, r * 0.3), dark);
    mark.position.z = r * 0.95;
    spin.add(mark);
    if (joints) for (const e of [-1, 1]) {
      const j = new THREE.Mesh(new THREE.SphereGeometry(r * 2.2, n(16), n(10)), dark);
      j.position.y = e * (len / 2 - r * 2.2);
      j.scale.set(1, 1.3, 1);
      spin.add(j);
    }
    g.traverse(o => { if (o.isMesh) { o.userData.partId = 'miller'; o.castShadow = true; } });
    shaftP.group.add(g);
    shafts.push({ spin, kind });
  };
  const diffP = M.part('arkadif', 'Diferansiyel (konik dişli)', 'Kardan milinden gelen torku 90° çevirir (konik pinyon + taç dişli) ve sağ/sol tekerleğe paylaştırır; virajda dış tekerlek daha hızlı dönebilir.', [0, 60, 0]);
  const diffs = [];
  const addDiff = (x) => {
    const g = new THREE.Group();
    g.position.set(x, axleY, 0);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(105, n(24), n(16)), diffP.mat('alu'));
    housing.scale.set(1.15, 1, 0.95);
    g.add(housing);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(80, 14, n(8), n(32)), diffP.mat('steel'));
    crown.position.z = 40;
    const crownG = new THREE.Group();
    crownG.add(crown);
    for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(10, 14, 16), diffP.mat('darkSteel')); const a = (i / 12) * Math.PI * 2; t.position.set(Math.cos(a) * 80, Math.sin(a) * 80, 52); crownG.add(t); }
    g.add(crownG);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 2 * TH - 520, n(16)).rotateX(Math.PI / 2), diffP.mat('aluDark'));
    g.add(tube);
    g.traverse(o => { if (o.isMesh) { o.userData.partId = 'arkadif'; o.castShadow = true; } });
    diffP.group.add(g);
    diffs.push({ crownG });
    return g;
  };
  let used = false;
  // şanzıman çıkışı (arka uç merkezi) ve diferansiyel konumları (şasi çerçevesinde)
  const gbBox = gbG ? new THREE.Box3().setFromObject(gbG) : null;
  if (layout === 'transverse' || layout.startsWith('ev')) {
    // diferansiyel güç ünitesinin içinde: aks milleri oradan tekerleklere
    const dPart = M.parts.find(p => p.id === 'g:diferansiyel' || p.id === 'm:diferansiyel');
    const c = dPart ? worldCenter(dPart.group) : new THREE.Vector3(layout === 'ev-rear' ? 0 : WB, axleY, 0);
    const ax = layout === 'ev-rear' ? 0 : WB;
    const kind = ax === 0 ? 'wheelR' : 'wheelF';
    for (const s of [-1, 1]) addShaft([c.x, c.y, c.z + s * 60], [ax, R, s * (TH - 120)], 16, kind);
    used = true;
  }
  if (layout === 'long-front' || layout === 'mid') {
    const outX = gbBox ? gbBox.min.x : -200;
    if (driveR) {
      const g = addDiff(0);
      void g;
      if (layout === 'long-front') addShaft([outX, axleY + 120, 0], [120, axleY + 10, 0], 30, 'out');
      else addShaft([Math.min(outX + 60, -60), axleY + 60, 0], [60, axleY, 0], 26, 'out', false);
      for (const s of [-1, 1]) addShaft([0, axleY, s * 120], [0, R, s * (TH - 120)], 16, 'wheelR');
    }
    if (driveF) {
      addDiff(WB);
      const sx = gbBox ? (gbBox.min.x + gbBox.max.x) / 2 : WB * 0.5;
      addShaft([sx, axleY + 30, -160], [WB - 120, axleY + 10, -160], 24, 'out');
      for (const s of [-1, 1]) addShaft([WB, axleY, s * 120], [WB, R, s * (TH - 120)], 16, 'wheelF');
    }
    used = true;
  }
  void used;
  // ---------- Saydam gövde ----------
  const bodyP = M.part('arac', 'Araç gövdesi (saydam)', 'Seçilen aracın dış hatları; güç aktarma organlarının araçtaki yerini gösterir. Tekerlek tabanı ve iz genişliği araç verisinden gelir.', [0, 400, 0], { list: true });
  const car = buildCarModel(st, { quality: 'low' });
  const carRoot = car.group.children[0];
  car.group.remove(carRoot);
  carRoot.rotation.y = 0; // +X ileri (şasi çerçevesi)
  carRoot.scale.setScalar(S);
  carRoot.traverse(o => {
    if (o.isMesh) {
      o.userData.partId = 'arac';
      const wheelOrShadow = o.material && o.material.map;
      o.material = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(st.color).lerp(new THREE.Color(0xdfe6ee), 0.5), transparent: true, opacity: wheelOrShadow ? 0 : 0.07, depthWrite: false, roughness: 0.2, metalness: 0.1, side: THREE.DoubleSide });
      o.castShadow = false;
    }
  });
  // gövdenin tekerlekleri kendi tekerleklerimizle çakışmasın
  carRoot.children.filter(c => c.isGroup && c !== carRoot.children[0]).forEach(c => { c.visible = false; });
  bodyP.group.add(carRoot);

  // ---------- Simülasyonla eş zamanlı güncelleme ----------
  const A = { engine: 0, deg: 0, input: 0, output: 0, ring: 0, idler: 0, gears: {}, wheelF: 0, wheelR: 0, out: 0, pump: 0, turb: 0, stator: 0, S1: 0, S2: 0, C: 0, R: 0, long: 0, short: 0, diff: 0 };
  function update({ pt, snap, dt = 1 / 60, phase = true } = {}) {
    if (!pt || !snap) return;
    const k = dt * VIS;
    const wE = rpmToRadS(snap.rpm);
    A.deg += (snap.rpm / 60) * 360 * k; // krank açısı (derece, 720'de bir çevrim)
    A.engine += wE * k;
    const wWheel = pt.v / Math.max(0.1, pt.rw);
    const wDriven = rpmToRadS(snap.wheelRpm || 0);
    A.wheelF += (driveF ? wDriven : wWheel) * k;
    A.wheelR += (driveR ? wDriven : wWheel) * k;
    const fdr = gearbox && gearbox.finalDrive && gearbox.finalDrive.z1 ? gearbox.finalDrive.z2 / gearbox.finalDrive.z1 : 3.5;
    A.out += rpmToRadS(snap.outputRpm || (snap.wheelRpm || 0) * fdr) * k;
    // motor
    if (isEV) {
      const te = A.engine * (engine.polePairs || 4);
      const amp = pt.running ? 0.3 + 0.7 * Math.min(1, Math.abs(snap.engineTorque || 0) / (engine.peakTorque || 300)) : 0;
      mot.update({ theta: A.engine, currents: [0, 1, 2].map(i => amp * Math.cos(te - (i * 2 * Math.PI) / 3)), ready: pt.running });
    } else {
      const boost = engine.boostBar ? Math.min(1, (snap.boostBar || 0) / engine.boostBar) : 0;
      mot.update({ theta: A.deg, load: snap.load || 0, running: pt.running, phase, turboSpeed: pt.running ? 8 + 40 * boost : 0, dt });
    }
    // şanzıman
    if (gbm && manual) {
      const wIn = rpmToRadS(snap.inputRpm || 0);
      A.input += wIn * k;
      for (const g of [...gearbox.gears, gearbox.reverse]) A.gears[g.name] = (A.gears[g.name] || 0) - wIn * (g.z1 / g.z2) * k;
      A.idler -= wIn * (gearbox.reverse.z1 / gearbox.reverse.zIdler) * k;
      A.output += rpmToRadS(snap.outputRpm || 0) * k;
      A.ring += rpmToRadS(snap.wheelRpm || 0) * k;
      gbm.update({ angles: { ...A }, engagement: Math.max(0, Math.min(1, 1 - pt.clutch)), gear: pt.gear, shiftTarget: pt.shift ? pt.shift.target : null, dt });
    } else if (gbm) {
      const sp = pt.auto.memberSpeeds(snap.turbineRpm || 0, snap.outputRpm || 0);
      for (const m of ['S1', 'S2', 'C', 'R']) A[m] += rpmToRadS(sp[m] || 0) * k;
      for (const rs of gearbox.rearSets || []) {
        for (const m of [rs.s, rs.c, rs.r]) A[m] = (A[m] || 0) + rpmToRadS(sp[m] || 0) * k;
        A[`p:${rs.c}`] = (A[`p:${rs.c}`] || 0) + rpmToRadS(simplePlanetSpin(rs.zs, rs.zp, sp[rs.s] || 0, sp[rs.c] || 0)) * k;
      }
      A.pump += wE * k;
      A.turb += rpmToRadS(snap.turbineRpm || 0) * k;
      A.stator += snap.conv && snap.conv.sr > gearbox.converter.couplingSR ? rpmToRadS(snap.turbineRpm || 0) * 0.8 * k : 0;
      A.diff += rpmToRadS(snap.wheelRpm || 0) * k;
      const spins = ravigneauxPlanetSpins(gearbox.teeth, sp);
      A.long += rpmToRadS(spins.long) * k;
      A.short += rpmToRadS(spins.short) * k;
      gbm.update({ ang: { ...A, out: A.out }, pressures: pt.auto.elementPressures(), solenoids: pt.auto.solenoids(), locked: !!snap.tccLocked, tccCap: snap.tccCap ? snap.tccCap / Math.max(1, pt.tccMax || 1) : 0 });
    }
    // tekerlekler, miller, diferansiyeller
    for (const w of wheels) w.spin.rotation.z = -(w.front ? A.wheelF : A.wheelR);
    for (const s of shafts) s.spin.rotation.y = s.kind === 'out' ? A.out : s.kind === 'wheelF' ? A.wheelF : A.wheelR;
    for (const d of diffs) d.crownG.rotation.z = -A.wheelR;
  }
  // kamera odağı: güç ünitesi + tahrik aksı (saydam gövde değil)
  root.updateMatrixWorld(true);
  const focusBox = new THREE.Box3().setFromObject(pwr);
  const nearFront = layout === 'transverse' || layout === 'long-front' || layout === 'ev-front';
  for (const w of wheels) if (w.front === nearFront) focusBox.expandByObject(w.spin);
  return { root, parts: M.parts, update, layout, focusBox };
}
