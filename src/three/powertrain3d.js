// BİRLİKTE sayfası için 3D güç aktarma düzeni (mm): 1. menünün motor modeli + 2. menünün şanzıman modeli (aynı ayrıntı),
// tahrik mili / diferansiyel / aks milleri / tekerlekler ve saydam araç gövdesi. Simülasyonla eş zamanlı döner
// (dönüşler 1. ve 2. menüdeki gibi 40 kat yavaşlatılır). Motor + şanzıman her zaman araç boyunca (boyuna) durur:
//   önden çekiş → motor ön aksın önünde, şanzıman arkasında, diferansiyel tam aks hizasında (boyuna transaks),
//   arkadan itiş → motor önde + kardan mili + arka diferansiyel, orta motor (süper/hiper/F1) → motor arka aksın önünde,
//   şanzıman arkasında, diferansiyel aks hizasında; dört çeker → ek ön kardan + ön diferansiyel;
//   elektrikli → motor + redüktör tahrik aksında (aks milleri motorla eş eksenli).
// Ayrıca: radyatör + fan + hortumlar, hava filtresi, egzoz hattı (katalitik konvertör + susturucular), yakıt deposu veya
// çekiş bataryası, akü, motor takozları, alt şasiler, süspansiyon (salıncak + yay + amortisör), direksiyon kutusu, vites kolu.
// Eksenler (şasi): +X ileri, +Y yukarı, +Z sol; arka aks merkezi orijinde.
import { THREE, ModelBuilder } from './viewer.js';
import { buildMotor3D } from './motors3d.js';
import { buildManual3D, buildAuto3D } from './gearbox3d.js';
import { buildWheel } from './carParts.js';
import { springGeom } from './shapes.js';
import { buildCarModel } from './carModel.js';
import { carStyleFor } from '../../data/carStyles.js';
import { rpmToRadS } from '../core/math.js';
import { ravigneauxPlanetSpins, simplePlanetSpin } from '../gearbox/planetary.js';

export const VIS = 1 / 40; // görsel yavaşlatma

// Yerleşim seçimi
export function layoutFor(engine, vehicle) {
  const drive = vehicle.drive;
  if (engine.type === 'electric') return drive === 'FWD' ? 'ev-front' : 'ev-rear';
  if (drive === 'FWD') return 'long-fwd';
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
    // şanzıman modelinin içindeki (enine tip) diferansiyel yerine aks hizasında ayrı konik diferansiyel kullanılır
    const hideDiff = ['sontahrik', 'diferansiyel', 'aks'];
    adopt(M, gbm, 'g:', ['volan', ...hideDiff]);
    // volanları hizala: motor volanı (en küçük x) ↔ şanzımanın ön ucu
    pwr.updateMatrixWorld(true);
    const eb = new THREE.Box3().setFromObject(mot.root);
    const gb = new THREE.Box3().setFromObject(gbG);
    gbG.position.x = eb.min.x - gb.max.x + 40;
  }
  // ---------- Yerleşim ----------
  const axleY = R;
  // transaks yerleşimlerinde (önden çekiş, orta motor) volan aks hizasının hemen önünde; diferansiyel volanın altında
  const transaxle = layout === 'long-fwd' || layout === 'mid';
  if (layout.startsWith('ev')) {
    pwr.rotation.y = -Math.PI / 2; // elektrik motoru mili aksla eş eksenli (yanal)
    pwr.position.set(layout === 'ev-front' ? WB : 0, axleY + 10, 0);
  } else {
    pwr.position.set(0, axleY + (transaxle ? 175 : 125), 0);
  }
  root.updateMatrixWorld(true);
  if (layout.startsWith('ev')) {
    // redüktörün diferansiyeli tam aks hizasına (aks milleri düz ve yanal)
    const dPart = mot.parts.find(p => p.id === 'm:diferansiyel');
    const c = dPart ? worldCenter(dPart.group) : new THREE.Vector3();
    const ax = layout === 'ev-front' ? WB : 0;
    pwr.position.x += ax - c.x;
    pwr.position.y += axleY - c.y;
    root.updateMatrixWorld(true);
  } else {
    const eb = new THREE.Box3().setFromObject(mot.root);
    if (transaxle) {
      const ax = layout === 'long-fwd' ? WB : 0;
      pwr.position.x += ax + 70 - eb.min.x; // volan aksın 70 mm önünde
    } else {
      pwr.position.x += WB + 380 - eb.max.x; // motor önü ön aksın biraz önünde
    }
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
  const addDiff = (x, tubeOn = true, inDir = 1) => {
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
    if (tubeOn) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 2 * TH - 520, n(16)).rotateX(Math.PI / 2), diffP.mat('aluDark'));
      g.add(tube);
    }
    // pinyon gövdesi (girişin geldiği yön, +X ya da −X)
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(48, 60, 120, n(16)).rotateZ(Math.PI / 2), diffP.mat('alu'));
    nose.position.x = inDir * 110; // giriş tarafı
    g.add(nose);
    g.traverse(o => { if (o.isMesh) { o.userData.partId = 'arkadif'; o.castShadow = true; } });
    diffP.group.add(g);
    diffs.push({ crownG });
    return g;
  };
  // şanzıman çıkışı (arka uç) ve diferansiyel konumları (şasi çerçevesinde)
  const gbBox = gbG ? new THREE.Box3().setFromObject(gbG) : null;
  if (layout.startsWith('ev')) {
    const ax = layout === 'ev-front' ? WB : 0;
    const kind = ax === 0 ? 'wheelR' : 'wheelF';
    for (const s of [-1, 1]) addShaft([ax, axleY, s * 140], [ax, R, s * (TH - 120)], 16, kind);
  } else if (transaxle) {
    const ax = layout === 'long-fwd' ? WB : 0;
    addDiff(ax, false, -1);
    // çıkış mili şanzımanın altından öne, aks hizasındaki diferansiyelin pinyonuna döner
    const gx = gbBox ? gbBox.min.x + 60 : ax - 400;
    addShaft([gx, axleY + 30, 0], [ax - 110, axleY + 30, 0], 22, 'out', false);
    const kind = ax === 0 ? 'wheelR' : 'wheelF';
    for (const s of [-1, 1]) addShaft([ax, axleY, s * 140], [ax, R, s * (TH - 120)], 16, kind);
    if (layout === 'mid' && driveF) {
      // dört çeker orta motor: diferansiyelden öne uzanan kardan + ön diferansiyel
      addDiff(WB, false, -1);
      addShaft([ax + 140, axleY + 10, -170], [WB - 130, axleY + 10, -170], 24, 'out');
      for (const s of [-1, 1]) addShaft([WB, axleY, s * 140], [WB, R, s * (TH - 120)], 16, 'wheelF');
    }
  } else {
    const outX = gbBox ? gbBox.min.x : WB - 900;
    if (driveR) {
      addDiff(0, true, 1);
      addShaft([outX - 20, axleY + 125, 0], [130, axleY + 10, 0], 30, 'out');
      for (const s of [-1, 1]) addShaft([0, axleY, s * 140], [0, R, s * (TH - 120)], 16, 'wheelR');
    }
    if (driveF) {
      // dört çeker: şanzıman arkasındaki dağıtım kutusundan motorun yanından öne kardan
      const tc = M.part('dagitim', 'Dağıtım kutusu (transfer)', 'Şanzıman çıkışındaki torku ön ve arka kardan millerine paylaştırır (dört çeker).', [0, -60, -120]);
      tc.add(new THREE.BoxGeometry(220, 200, 260), 'aluDark', { pos: [outX + 60, axleY + 110, -60] });
      addDiff(WB, false, -1);
      addShaft([outX + 60, axleY + 40, -190], [WB - 130, axleY + 10, -190], 24, 'out');
      for (const s of [-1, 1]) addShaft([WB, axleY, s * 140], [WB, R, s * (TH - 120)], 16, 'wheelF');
    }
  }
  // ---------- Araç sistemleri (gerçek araçtaki gibi ayrıntı) ----------
  root.updateMatrixWorld(true);
  const XF = (st.wheelbase + st.frontOverhang) * S; // ön tampon
  const XR = -st.rearOverhang * S; // arka tampon
  const eb = new THREE.Box3().setFromObject(mot.root);
  const ec = eb.getCenter(new THREE.Vector3());
  const tubeAlong = (pts, r, part, mat, seg = 40) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    part.add(new THREE.TubeGeometry(curve, n(seg), r, n(10), false), mat);
    return curve;
  };
  // yönlü silindir (A → B)
  const rodPart = (part, a, b, r, mat) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const m = part.add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), n(10)), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  };
  const f1 = st.type === 'f1';
  const engFront = layout === 'long-fwd' || layout === 'long-front';
  // Radyatör + fan + hortumlar (F1: yan kutularda iki radyatör)
  const rad = M.part('radyator', 'Radyatör, fan ve hortumlar', 'Motor soğutma suyu ince alüminyum kanatçıklardan geçerken havaya ısı verir; fan düşük hızda hava akışını sağlar. Üst hortum sıcak suyu motordan radyatöre, alt hortum soğumuş suyu su pompasına götürür.', [220, 0, 0]);
  const radCores = f1 ? [[1750, 420, 560, 0.5], [1750, 420, -560, -0.5]] : [[XF - 260, axleY + 170, 0, 0]];
  const fans = [];
  for (const [x, y, z, yaw] of radCores) {
    const core = new THREE.Group();
    core.position.set(x, y, z);
    core.rotation.y = yaw;
    rad.group.add(core);
    const w = f1 ? 380 : Math.min(680, 2 * TH - 420);
    const hgt = f1 ? 300 : 420;
    rad.add(new THREE.BoxGeometry(46, hgt, w), 'aluDark', { parent: core });
    for (let i = 0; i < (M.q === 'high' ? 26 : 12); i++) rad.add(new THREE.BoxGeometry(50, hgt - 20, 3), 'alu', { parent: core, pos: [0, 0, -w / 2 + 12 + (i * (w - 24)) / ((M.q === 'high' ? 26 : 12) - 1)] });
    for (const e of [-1, 1]) rad.add(new THREE.BoxGeometry(60, 50, w + 30), 'black', { parent: core, pos: [0, e * (hgt / 2 + 20), 0] }); // su depoları
    if (!f1) {
      const fan = new THREE.Group();
      fan.position.set(-70, 0, 0);
      core.add(fan);
      rad.add(new THREE.CylinderGeometry(175, 175, 30, n(28), 1, true).rotateZ(Math.PI / 2), 'black:ds', { parent: core, pos: [-70, 0, 0] });
      for (let i = 0; i < 7; i++) { const b = rad.add(new THREE.BoxGeometry(6, 150, 45), 'black', { parent: fan, pos: [0, 0, 0] }); b.geometry.translate(0, 85, 0); b.rotation.x = (i / 7) * Math.PI * 2; b.rotation.y = 0.35; }
      rad.add(new THREE.CylinderGeometry(45, 45, 60, n(16)).rotateZ(Math.PI / 2), 'darkSteel', { parent: fan, pos: [-20, 0, 0] });
      fans.push(fan);
    }
  }
  if (!isEV) {
    const front = engFront ? eb.max.x : eb.max.x;
    const rc = radCores[0];
    tubeAlong([[front, ec.y + 120, 40], [front + 120, ec.y + 140, 60], [rc[0] - 30, rc[1] + 150, f1 ? rc[2] : 120]], 22, rad, 'rubber');
    tubeAlong([[front, ec.y - 60, -40], [front + 160, axleY + 60, -80], [rc[0] - 30, rc[1] - 160, f1 ? rc[2] : -150]], 22, rad, 'rubber');
  }
  // Hava filtresi + emme kanalı (içten yanmalı)
  if (!isEV) {
    const air = M.part('havafiltresi', 'Hava filtresi ve emme kanalı', 'Motorun çektiği hava önce kâğıt filtreden geçip tozdan arınır, sonra kanal ile (turbo varsa kompresörden geçerek) emme manifolduna gider. Motor 1 litre yakıt için ≈ 10 000 litre hava kullanır.', [0, 180, 160]);
    // filtre kutusu motor bölmesinin köşesinde (motoru örtmesin), kanal motorun emme tarafına iner
    const ax0 = f1 ? eb.max.x + 60 : layout === 'mid' ? eb.max.x + 80 : XF - 760;
    const az = f1 ? 0 : -(TH - 340);
    const ay = f1 ? eb.max.y + 40 : axleY + 300;
    air.add(new THREE.BoxGeometry(200, 110, 240), 'black', { pos: [ax0, ay, az] });
    tubeAlong([[ax0 - 90, ay, az * 0.8], [Math.min(ax0 - 200, ec.x + 260), eb.max.y - 30, az * 0.45], [ec.x + 120, eb.max.y - 60, Math.sign(az || 1) * 60]], 34, air, 'black');
  }
  // Egzoz hattı: manifold → katalitik konvertör → orta susturucu → arka susturucu → çıkış borusu
  if (!isEV) {
    const ex = M.part('egzoz', 'Egzoz hattı (katalitik konvertör + susturucular)', 'Silindirlerden çıkan sıcak gaz manifoldda toplanır. Katalitik konvertör zehirli CO, HC ve NOx gazlarını CO₂, su buharı ve azota dönüştürür; susturucular basınç darbelerini (motor sesini) sönümler.', [0, -160, 0]);
    const side = engine.layout === 'V' || engine.layout === 'W' || engine.layout === 'boxer' ? [-1, 1] : [-1];
    const yLow = Math.max(150, axleY - 120);
    const zRun = -Math.min(330, TH - 420);
    const tailX = XR + 60;
    for (const sd of side) {
      const z0 = sd * (eb.max.z + 10);
      const pts = engFront
        ? [[ec.x + 60, ec.y + 40, z0], [ec.x - 60, ec.y - 140, z0 * 1.05], [eb.min.x - 120, yLow + 40, sd * 260], [WB * 0.45, yLow, zRun + sd * 60], [400, yLow, zRun + sd * 60], [tailX + 220, yLow + 60, zRun + sd * 60], [tailX, yLow + 80, zRun + sd * 80]]
        : [[ec.x + 60, ec.y + 40, z0], [ec.x - 120, ec.y - 60, z0 * 1.1], [Math.min(ec.x - 300, -200), yLow + 120, sd * 300], [tailX + 200, yLow + 160, sd * 380], [tailX, yLow + 170, sd * 380]];
      const c = tubeAlong(pts, 26, ex, 'darkSteel', 60);
      // katalitik konvertör (eğri boyunca %25) ve susturucular
      const put = (t, geom, mat) => {
        const p0 = c.getPointAt(t);
        const tg = c.getTangentAt(t);
        const m = ex.add(geom, mat);
        m.position.copy(p0);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg);
        return m;
      };
      put(0.28, new THREE.CylinderGeometry(70, 70, 280, n(20)), 'steel');
      if (engFront) put(0.62, new THREE.CylinderGeometry(80, 80, 420, n(20)), 'steel');
      const tipM = put(1.0, new THREE.CylinderGeometry(42, 46, 90, n(18), 1, true), 'steel:ds');
      void tipM;
    }
    // arka susturucu (enine kutu)
    const ry = (engFront ? yLow + 60 : yLow + 160);
    const muff = ex.add(new THREE.CylinderGeometry(120, 120, Math.min(900, 2 * TH - 300), n(24)).rotateX(Math.PI / 2), 'steel', { pos: [XR + 320, ry, side.length > 1 ? 0 : zRun * 0.5] });
    muff.scale.set(1, 0.65, 1);
  }
  // Yakıt deposu veya çekiş bataryası
  if (isEV) {
    const bat = M.part('cekisbatarya', `Çekiş bataryası (${engine.batteryKwh} kWh, ${engine.batteryV} V)`, 'Araç tabanına yayılmış lityum-iyon modüller: ağırlık merkezini alçaltır. İnverter bataryanın doğru akımını motor için 3 faz alternatif akıma çevirir; frenlemede rejeneratif şarj olur.', [0, -220, 0]);
    const L = WB - 900;
    bat.add(new THREE.BoxGeometry(L, 120, 2 * TH - 520), 'blue', { pos: [WB / 2, 190, 0] });
    const nx = M.q === 'high' ? 8 : 4;
    for (let i = 0; i < nx; i++) for (const sz of [-1, 1]) bat.add(new THREE.BoxGeometry(L / nx - 30, 20, TH - 330), 'aluDark', { pos: [WB / 2 - L / 2 + (i + 0.5) * (L / nx), 260, sz * (TH - 260) / 2] });
  } else if (!f1) {
    const fuel = M.part('yakitdeposu', 'Yakıt deposu ve yakıt hattı', 'Plastik depo (≈ 50–70 L) arka koltuk altında, çarpışmada korunaklı bölgededir. Depodaki elektrikli pompa yakıtı ince hat ile motordaki yüksek basınç pompasına gönderir.', [0, -200, 0]);
    const fx = layout === 'mid' ? WB - 520 : 420;
    const tank = fuel.add(new THREE.SphereGeometry(1, n(20), n(12)), 'black', { pos: [fx, 270, 60] });
    tank.scale.set(330, 120, 380);
    tubeAlong([[fx + 300, 260, 260], [WB * 0.6, 200, 300], [ec.x, ec.y - 80, eb.max.z]], 6, fuel, 'steel');
  }
  // 12 V akü
  const batt = M.part('aku', '12 V akü', 'Marş motorunu çevirir ve aydınlatma, beyin (ECU) gibi devreleri besler; motor çalışınca alternatör tarafından şarj edilir.', [0, 160, 0]);
  const bx = XF - 450; // motor bölmesinin ön köşesinde
  const bz = -(TH - 330); // varsayılan kameranın uzak tarafı: motoru örtmesin
  batt.add(new THREE.BoxGeometry(240, 180, 170), 'black', { pos: [bx, axleY + 300, bz] });
  batt.add(new THREE.BoxGeometry(30, 20, 30), 'red', { pos: [bx + 70, axleY + 400, bz + 30] });
  batt.add(new THREE.BoxGeometry(30, 20, 30), 'black', { pos: [bx - 70, axleY + 400, bz + 30] });
  // Motor/şanzıman takozları
  if (!isEV) {
    const mounts = M.part('takoz', 'Motor ve şanzıman takozları', 'Kauçuk/hidrolik takozlar güç ünitesini şasiye bağlar; titreşimin kabine geçmesini azaltır ve tork tepkisini taşır.', [0, -120, 0]);
    for (const sz of [-1, 1]) mounts.add(new THREE.CylinderGeometry(40, 40, 60, n(14)), 'rubber', { pos: [ec.x, eb.min.y + 10, sz * (eb.max.z + 30)] });
    if (gbBox) mounts.add(new THREE.CylinderGeometry(40, 40, 60, n(14)), 'rubber', { pos: [(gbBox.min.x + gbBox.max.x) / 2 - 150, gbBox.min.y - 10, 0] });
  }
  // Alt şasiler + süspansiyon (salıncak, yay, amortisör) + direksiyon kutusu
  const sus = M.part('suspansiyon', 'Süspansiyon: salıncaklar, yaylar, amortisörler', 'Her tekerlek alt salıncakla alt şasiye bağlanır. Helezon yay aracın ağırlığını taşır; amortisör (sönümleyici) yayın salınımını yağ direnciyle söndürür. Böylece lastik yolla temasta kalır.', [0, 0, 160]);
  const sub = M.part('altsasi', 'Ön ve arka alt şasi', 'Süspansiyon, motor takozları ve direksiyon kutusunun bağlandığı çelik çerçeve.', [0, -140, 0]);
  for (const ax of [0, WB]) {
    sub.add(new THREE.BoxGeometry(110, 70, 2 * TH - 520), 'black', { pos: [ax + (ax ? -40 : 40), axleY - 110, 0] });
    for (const sz of [-1, 1]) {
      const hz = sz * (TH - 110);
      const iz = sz * (TH - 480);
      rodPart(sus, [ax + 190, axleY - 100, iz], [ax, axleY - 95, hz], 15, 'darkSteel');
      rodPart(sus, [ax - 170, axleY - 100, iz], [ax, axleY - 95, hz], 15, 'darkSteel');
      // amortisör + yay (üst bağlantı gövdede)
      const A = new THREE.Vector3(ax - 20, axleY + 40, sz * (TH - 170));
      const B = new THREE.Vector3(ax - 50, axleY + 430, sz * (TH - 260));
      const len = A.distanceTo(B);
      const g = new THREE.Group();
      g.position.copy(A);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      sus.group.add(g);
      sus.add(new THREE.CylinderGeometry(24, 24, len * 0.55, n(12)), 'darkSteel', { parent: g, pos: [0, len * 0.28, 0] });
      sus.add(new THREE.CylinderGeometry(12, 12, len * 0.5, n(10)), 'steel', { parent: g, pos: [0, len * 0.7, 0] });
      sus.add(springGeom(55, 12, len * 0.62, 6, n(8)), 'red', { parent: g, pos: [0, len * 0.3, 0] });
      sus.add(new THREE.CylinderGeometry(70, 70, 10, n(16)), 'darkSteel', { parent: g, pos: [0, len * 0.3, 0] });
      sus.add(new THREE.CylinderGeometry(70, 70, 10, n(16)), 'darkSteel', { parent: g, pos: [0, len * 0.92, 0] });
      // tekerlek göbeği taşıyıcısı (aks taşıyıcı)
      sus.add(new THREE.BoxGeometry(90, 260, 70), 'castIron', { pos: [ax, axleY - 10, sz * (TH - 150)] });
    }
  }
  const steer = M.part('direksiyon', 'Direksiyon kutusu, rotlar ve direksiyon mili', 'Direksiyon simidinin dönüşü kremayer dişli ile yanal harekete çevrilir; rot kolları ön tekerlekleri döndürür. Elektrikli destek motoru sürücünün kuvvetini azaltır.', [0, 100, 0]);
  const rx = WB - 170;
  steer.add(new THREE.CylinderGeometry(28, 28, 2 * TH - 700, n(14)).rotateX(Math.PI / 2), 'alu', { pos: [rx, axleY + 30, 0] });
  for (const sz of [-1, 1]) rodPart(steer, [rx, axleY + 30, sz * (TH - 350)], [WB - 140, axleY + 10, sz * (TH - 150)], 12, 'steel');
  const swX = f1 ? 2350 : WB - 1250;
  const swY = f1 ? 560 : 820;
  rodPart(steer, [rx - 20, axleY + 40, 120], [swX + 120, swY - 60, 360 * (f1 ? 0 : 1)], 14, 'steel');
  const sw = steer.add(new THREE.TorusGeometry(f1 ? 130 : 185, 18, n(10), n(28)), 'black', { pos: [swX, swY, f1 ? 0 : 360] });
  sw.rotation.y = Math.PI / 2;
  sw.rotation.x = 0.35;
  // Vites kolu ve bağlantısı
  if (!isEV && !f1) {
    const sh = M.part('viteskolu', manual ? 'Vites kolu ve bağlantı çubukları' : 'Vites seçici (P R N D) ve kablosu', manual ? 'Kolun ileri-geri ve sağa-sola hareketi bağlantı çubuklarıyla şanzımandaki vites çatallarını kaydırır.' : 'Seçici kol kablo ile şanzımanın valf gövdesindeki seçici valfi konumlandırır; vitesleri şanzıman beyni (TCU) değiştirir.', [0, 200, 0]);
    const lx = WB - 1050;
    const ly = 520;
    rodPart(sh, [lx, ly, 0], [lx - 30, ly + 180, 0], 10, 'steel');
    sh.add(new THREE.SphereGeometry(30, n(14), n(10)), 'black', { pos: [lx - 30, ly + 195, 0] });
    sh.add(new THREE.BoxGeometry(160, 30, 110), 'black', { pos: [lx, ly - 10, 0] });
    const gt = gbBox ? [Math.max(gbBox.min.x + 120, Math.min(gbBox.max.x - 120, lx)), gbBox.max.y - 10, 0] : [lx, ly - 200, 0];
    tubeAlong([[lx, ly - 20, 0], [(lx + gt[0]) / 2, Math.min(ly - 120, gt[1] + 40), 30], gt], 8, sh, 'steel');
  }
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
    for (const f of fans) f.rotation.x = pt.running ? A.engine * 0.6 : f.rotation.x;
  }
  // kamera odağı: güç ünitesi + tahrik aksı (saydam gövde değil)
  root.updateMatrixWorld(true);
  const focusBox = new THREE.Box3().setFromObject(pwr);
  const nearFront = layout === 'long-fwd' || layout === 'long-front' || layout === 'ev-front';
  for (const w of wheels) if (w.front === nearFront) focusBox.expandByObject(w.spin);
  return { root, parts: M.parts, update, layout, focusBox };
}
