// Wankel (döner) motorun prosedürel 3D modeli (mm): epitrokoid gövdeler, üçgen rotorlar (iç dişlili),
// sabit dişliler, eksantrik mil (lob'lu), yan gövdeler, bujiler, portlar, volan, yağ pompası ve odacık gazları.
// Eksen: eksantrik mil X. Matematik düzlemi (x_m, y_m) → (Y, Z) olarak eşlenir; matematik açısı = YZ açısı.
import { THREE, ModelBuilder } from './viewer.js';
import { cylX, gearGeom, ringGearGeom, gearGeomX } from './shapes.js';
import { housingPoint, shaftAngleFromAlpha, faceAlpha, rotorState, flankControl, chamberPolygon } from '../engine/wankel.js';
import { STROKES, strokeIndex, cylinderOffsets, cycleAngle } from '../engine/firing.js';

const D2R = Math.PI / 180;
const STROKE_COL = STROKES.map(s => new THREE.Color(s.color));
// Şekil düzlemi (x_s, y_s, z_s) → dünya (z_s, x_s, y_s): şekil x → Y, şekil y → Z, kalınlık → X
const TO_WORLD = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

function shapeFrom(pts) {
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

function extrudeX(shape, width, curve = 24) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: curve });
  g.translate(0, 0, -width / 2);
  g.applyMatrix4(TO_WORLD);
  return g;
}

export function buildWankel3D(eng, { quality = 'high' } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const mod = 1.5;
  const zRing = 63;
  const zStat = 42;
  const e = (mod * (zRing - zStat)) / 2; // 15,75 mm: iç dişli − sabit dişli yarıçap farkı = eksantriklik
  const R = e * 6.7;
  const W = 80; // rotor genişliği
  const sideT = 22;
  const nR = eng.rows.length;
  const pitchX = W + sideT;
  const rotorX = k => (k - (nR - 1) / 2) * pitchX;
  const offs = cylinderOffsets(eng);
  const anim = { rotors: [] };

  // Gövde dış sınırı
  const outerW = R * (1 + 1 / 6.7) + 38;
  const outerH = R * (1 - 1 / 6.7) + 40;
  const roundRect = (w, h, rr) => {
    const s = new THREE.Shape();
    s.moveTo(-w + rr, -h);
    s.lineTo(w - rr, -h); s.quadraticCurveTo(w, -h, w, -h + rr);
    s.lineTo(w, h - rr); s.quadraticCurveTo(w, h, w - rr, h);
    s.lineTo(-w + rr, h); s.quadraticCurveTo(-w, h, -w, h - rr);
    s.lineTo(-w, -h + rr); s.quadraticCurveTo(-w, -h, -w + rr, -h);
    return s;
  };
  const troch = [];
  const NT = n(120);
  for (let i = 0; i < NT; i++) troch.push(housingPoint((i / NT) * Math.PI * 2, R, e));

  // Rotor dış hatları (rotor yerel çerçevesi: merkez 0, dönüş 0)
  const rotorShape = () => {
    const ap = [0, 1, 2].map(j => [R * Math.cos((2 * Math.PI * j) / 3), R * Math.sin((2 * Math.PI * j) / 3)]);
    const s = new THREE.Shape();
    s.moveTo(ap[0][0], ap[0][1]);
    for (let j = 0; j < 3; j++) {
      const a = ap[j];
      const b = ap[(j + 1) % 3];
      const c = flankControl(a, b, [0, 0], 0.17 * R);
      s.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, mod * zRing / 2 + mod * 1.6, 0, Math.PI * 2, true);
    s.holes.push(hole);
    return s;
  };

  for (let k = 0; k < nR; k++) {
    const x = rotorX(k);
    const row = eng.rows[k];
    // Rotor gövdesi (epitrokoid delikli)
    const hp = M.part(`rgovde${k}`, 'Rotor gövdesi (epitrokoid)', 'Rotorun döndüğü "şişman 8" biçimli iç yüzeyli gövde. Apeks contaları bu yüzeyde kayar.', [0, 0, 0], { ghost: 0.28 });
    const hs = roundRect(outerW, outerH, 40);
    hs.holes.push(new THREE.Path(troch.slice().reverse().map(([a, b]) => new THREE.Vector2(a, b))));
    hp.add(extrudeX(hs, W, 16), 'alu', { pos: [x, 0, 0] });
    // Rotor + iç dişli + apeks contaları
    const rp = M.part(`rotor${k}`, 'Rotor', 'Üçgen biçimli döner piston. Her yüzü ayrı bir yanma odası oluşturur; eksantrik mil etrafında döner.', [0, 0, (k === 0 ? -1 : 1) * 160]);
    const rg = rp.sub();
    rg.position.x = x;
    const body = rp.add(extrudeX(rotorShape(), W - 2, 18), 'steel', { parent: rg });
    body.userData.keep = true;
    for (let j = 0; j < 3; j++) {
      const a = (2 * Math.PI * j) / 3;
      const seal = rp.add(new THREE.BoxGeometry(W - 4, 4, 6), 'brass', { parent: rg, pos: [0, R * Math.cos(a) * 0.985, R * Math.sin(a) * 0.985] });
      seal.rotation.x = a;
    }
    const ring = ringGearGeom(mod, zRing, 16, mod * zRing / 2 + mod * 1.6, { flank: 3 });
    ring.applyMatrix4(TO_WORLD);
    rp.add(ring, 'darkSteel', { parent: rg, pos: [W / 2 - 10, 0, 0] });
    // Sabit dişli (yan gövdeye bağlı)
    const sg = M.part(`sabit${k}`, 'Sabit dişli', 'Yan gövdeye sabitlenmiş dişli. Rotorun iç dişlisi bunun etrafında yuvarlanır: oran 3 : 2 → rotor 1 tur, mil 3 tur.', [0, 0, 0]);
    const sgg = gearGeom(mod, zStat, 16, { flank: 3, bore: e + 12 });
    sgg.applyMatrix4(TO_WORLD);
    sg.add(sgg, 'steel', { pos: [x + W / 2 - 10, 0, 0] });
    // Odacık gazları: sabit topolojili prizma, köşeler her karede güncellenir
    const gas = M.part(`gaz${k}`, 'Odacık gazı (zaman rengi)', 'Rotorun her yüzü ile gövde arasındaki odacık: mavi emme, sarı sıkıştırma, kırmızı yanma, gri egzoz.', [0, 0, 0]);
    const chambers = [];
    const NP = 2 * (n(24) + 1);
    for (let j = 0; j < 3; j++) {
      const geom = new THREE.BufferGeometry();
      const pos = new Float32Array(NP * 2 * 3);
      geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const nor = new Float32Array(NP * 2 * 3);
      for (let i = 0; i < NP * 2; i++) nor[i * 3] = i < NP ? -1 : 1; // ön/arka yüz normalleri (±X)
      geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      const idx = [];
      // Odacık hilal biçimli (dışbükey değil): gövde yayı noktası i ile kanat noktası (2n+1−i) arasında şerit üçgenleme
      const nn = NP / 2 - 1;
      for (let i = 0; i < nn; i++) {
        const a = i, b2 = i + 1, c = 2 * nn - i, dd = 2 * nn + 1 - i;
        idx.push(a, b2, c, a, c, dd);
        idx.push(NP + a, NP + c, NP + b2, NP + a, NP + dd, NP + c);
      }
      for (let i = 0; i < NP; i++) { const i2 = (i + 1) % NP; idx.push(i, NP + i, i2, i2, NP + i, NP + i2); }
      geom.setIndex(idx);
      const mat = gas.mat('gas:ds');
      const m = new THREE.Mesh(geom, mat.clone());
      m.material.userData = { ...mat.userData };
      gas.mats[`gas${j}`] = m.material;
      m.userData.partId = gas.id;
      m.userData.keep = true;
      m.frustumCulled = false;
      gas.group.add(m);
      chambers.push(m);
    }
    // Bujiler (iki adet: önde/arkada)
    const bp = M.part(`buji${k}`, 'Bujiler (rotor başına 2)', 'Odacık uzun ve dar olduğu için alevin hızlı yayılması amacıyla iki buji (lider ve takipçi) kullanılır.', [0, 0, 120]);
    for (const deg of [76, 104]) {
      const [py, pz] = housingPoint(deg * D2R, R, e);
      const g = bp.sub();
      g.position.set(x, py, pz);
      const dir = new THREE.Vector3(0, py, pz).normalize();
      for (const [len, rad, mat, off] of [[16, 5, 'steel', 8], [8, 7, 'darkSteel', 20], [36, 6, 'ceramic', 42]]) {
        const c = bp.add(new THREE.CylinderGeometry(rad, rad, len, 10), mat, { parent: g });
        c.position.copy(dir.clone().multiplyScalar(off));
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      }
    }
    // Emme ve egzoz portları (boru)
    const pp = M.part(`port${k}`, 'Emme ve egzoz portları', 'Supap yerine gövdedeki açıklıklar: rotorun köşesi geçtikçe açılıp kapanırlar.', [0, 0, -120], { ghost: 0.7 });
    for (const [deg, mat] of [[290, 'blue'], [250, 'castIron']]) {
      const [py, pz] = housingPoint(deg * D2R, R, e);
      const dir = new THREE.Vector3(0, py, pz).normalize();
      const c = pp.add(new THREE.CylinderGeometry(15, 15, 70, n(14)), mat);
      c.position.set(x, py, pz).add(dir.clone().multiplyScalar(40));
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }
    anim.rotors.push({ k, row, rg, chambers, x });
  }
  // Yan gövdeler (ön, ara, arka)
  const side = M.part('yangovde', 'Yan gövdeler', 'Rotor gövdelerinin iki yanını kapatan düz plakalar; sabit dişliler ve yataklar bunlara bağlıdır.', [0, 0, 0], { ghost: 0.22 });
  for (let k = 0; k <= nR; k++) {
    const x = rotorX(0) - pitchX / 2 + k * pitchX;
    side.add(extrudeX(roundRect(outerW, outerH, 40), sideT - 4, 12), 'castIron', { pos: [x, 0, 0] });
  }
  // Eksantrik mil
  const sh = M.part('eksantrikmil', 'Eksantrik mil', 'Rotorların oturduğu kaçık (eksantrik) loblu mil. Rotor 1 tur atarken bu mil 3 tur döner; tork buradan çıkar.', [0, -150, 0]);
  const shG = sh.sub();
  const len = nR * pitchX + 160;
  sh.add(cylX(e + 10, len, n(24)), 'forged', { parent: shG });
  anim.lobes = [];
  for (let k = 0; k < nR; k++) {
    const lobe = sh.add(cylX(mod * zStat / 2 - 4, W - 6, n(28)), 'forged', { parent: shG, pos: [rotorX(k), 0, 0] });
    lobe.userData.keep = true;
    anim.lobes.push(lobe);
  }
  // Volan ve yağ pompası
  const fly = M.part('volan', 'Volan', 'Eksantrik milin arkasındaki ağır disk: dönüşü düzgünleştirir, marş motoru dişlilerine kavrar.', [-90, 0, 0]);
  const flyG = fly.sub();
  flyG.position.x = -len / 2 - 10;
  fly.add(cylX(R * 1.05, 20, n(40)), 'darkSteel', { parent: flyG });
  fly.add(gearGeomX(2.5, Math.round((2 * R * 1.12) / 2.5), 12, { flank: 2 }), 'steel', { parent: flyG });
  const op = M.part('yagpompasi', 'Yağ pompası', 'Yağı yataklara ve rotorların içine (soğutma için) basar; ayrıca apeks contalarını yağlamak için az miktar yağ püskürtür.', [80, -100, 0]);
  const pg1 = op.sub();
  const pg2 = op.sub();
  pg1.position.set(len / 2 - 20, -outerH - 30, -14);
  pg2.position.set(len / 2 - 20, -outerH - 30, 14);
  op.add(gearGeomX(3, 9, 16, { flank: 3 }), 'steel', { parent: pg1 });
  op.add(gearGeomX(3, 9, 16, { flank: 3 }), 'steel', { parent: pg2 });

  M.finish();

  // Rotor yerel → dünya geometrisi için yardımcı vektör
  function update({ theta = 0, load = 0.5, running = true, phase = true } = {}) {
    let phi0 = null;
    for (const r of anim.rotors) {
      const a0 = cycleAngle(theta, offs[r.row.cyl[0]]);
      const phi = shaftAngleFromAlpha(a0);
      if (phi0 === null) phi0 = phi;
      const st = rotorState(phi, R, e);
      r.rg.position.y = st.center[0];
      r.rg.position.z = st.center[1];
      r.rg.rotation.x = st.rot;
      for (let j = 0; j < 3; j++) {
        const m = r.chambers[j];
        m.visible = phase;
        if (!phase) continue;
        const pts = chamberPolygon(phi, j, R, e, (m.geometry.attributes.position.count / 2 / 2) - 1);
        const p = m.geometry.attributes.position;
        const NP = p.count / 2;
        for (let i = 0; i < NP; i++) {
          const [py, pz] = pts[Math.min(i, pts.length - 1)];
          p.setXYZ(i, r.x - W / 2 + 4, py, pz);
          p.setXYZ(NP + i, r.x + W / 2 - 4, py, pz);
        }
        p.needsUpdate = true;
        m.geometry.computeBoundingSphere();
        const alpha = faceAlpha(phi, j);
        const s = strokeIndex(alpha);
        m.material.color.copy(STROKE_COL[s]);
        m.material.emissive.copy(STROKE_COL[s]);
        m.material.emissiveIntensity = 0.35;
        const since = ((alpha - 360) % 720 + 720) % 720;
        if (running && load > 0.02 && s === 2 && since < 60) m.material.color.lerp(new THREE.Color(0xffe8a0), (1 - since / 60) * 0.8);
      }
      // eksantrik lob: rotor merkezi yönünde
      const lobe = anim.lobes[r.k];
      lobe.position.y = st.center[0];
      lobe.position.z = st.center[1];
    }
    flyG.rotation.x = (phi0 || 0) * D2R;
    pg1.rotation.x = (phi0 || 0) * D2R;
    pg2.rotation.x = -(phi0 || 0) * D2R;
  }
  update({ theta: 0 });
  return { root: M.root, parts: M.parts, update };
}
