// Şanzımanların prosedürel 3D modelleri (mm). Tüm dişliler gerçek diş sayılı evolvent (helis) dişlilerdir.
//  Manuel 5+R: volan, debriyaj diski (yaylı göbek), baskı plakası, diyafram yayı, kapak, debriyaj rulmanı + çatal,
//   giriş/çıkış milleri, geri vites ara mili + dişlisi, senkromeçler (göbek, manşon, senkron halkaları), vites çatalları ve
//   rayları, son tahrik pinyonu + taç dişli, diferansiyel (uydu ve yan dişliler), gövde.
//  Otomatik 4/5/9: tork konvertörü (pompa, türbin, stator, kilitleme kavraması), yağ pompası (gerotor), kavrama paketleri,
//   fren paketleri / bant, Ravigneaux + arka planet setleri (güneş, uydu + taşıyıcı, çember), tek yönlü kavrama,
//   valf gövdesi + solenoidler, son tahrik + diferansiyel, gövde.
import { THREE, ModelBuilder } from './viewer.js';
import { cylX, tubeX, gearGeomX, springGeom } from './shapes.js';
import { centerDistance } from '../core/gearProfile.js';
import { ringGearOutline } from '../core/gearProfile.js';

const TAU = Math.PI * 2;
const HELIX = 24;
const TO_X = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

// X eksenli iç dişli (çember)
function ringGearX(m, z, w, outerR, flank = 3) {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, outerR, 0, TAU, false);
  outer.holes.push(new THREE.Path(ringGearOutline(m, z, { flank, tip: 2, root: 2 }).reverse().map(([a, b]) => new THREE.Vector2(a, b))));
  const g = new THREE.ExtrudeGeometry(outer, { depth: w, bevelEnabled: false, curveSegments: 48 });
  g.translate(0, 0, -w / 2);
  g.applyMatrix4(TO_X);
  return g;
}

// Konik (yaklaşık konik dişli) — X ekseninde, dişleri basit kanatlarla
function bevelX(r0, r1, len, z, seg = 20) {
  const g = new THREE.CylinderGeometry(r1, r0, len, Math.max(seg, z), 1);
  g.rotateZ(Math.PI / 2);
  return g;
}

function sleeveGeom(r, w, seg = 32) {
  const s = new THREE.Shape();
  s.moveTo(r - 6, -w / 2);
  s.lineTo(r + 7, -w / 2);
  s.lineTo(r + 7, -w * 0.2);
  s.lineTo(r + 3, -w * 0.2);
  s.lineTo(r + 3, w * 0.2);
  s.lineTo(r + 7, w * 0.2);
  s.lineTo(r + 7, w / 2);
  s.lineTo(r - 6, w / 2);
  const g = new THREE.LatheGeometry(s.getPoints().map(p => new THREE.Vector2(p.x, p.y)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
}

// ===================== MANUEL =====================
export function buildManual3D(gb, { quality = 'high' } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const fl = M.q === 'high' ? 4 : 2;
  const A = 78; // giriş–çıkış mili eksen mesafesi
  const OUT = [-A, 0]; // çıkış mili (y, z)
  const W = 18;
  const SW = 26;
  const GAP = 5;
  // X yerleşimi: son tahrik pinyonu, R, 1, S1, 2, 3, S2, 4, 5, S3
  const order = ['FD', 'R', '1', 'S1', '2', '3', 'S2', '4', '5', 'S3'];
  const X = {};
  let x = 0;
  for (const k of order) {
    const w = k.startsWith('S') ? SW : k === 'FD' ? 26 : W;
    X[k] = x + w / 2;
    x += w + GAP;
  }
  const xEnd = x;
  const anim = { inGears: [], idlers: {}, sleeves: [], rails: [] };

  // ---------- Debriyaj ----------
  const cx = -70;
  const flyR = 135;
  const fly = M.part('volan', 'Volan', 'Motor krank miline bağlı ağır disk. Debriyaj diski buna bastırılınca motor torku şanzımana geçer.', [-160, 0, 0]);
  const flyG = fly.sub();
  flyG.position.x = cx - 40;
  fly.add(cylX(flyR - 6, 24, n(48)), 'darkSteel', { parent: flyG });
  fly.add(gearGeomX(2.5, Math.round((2 * flyR) / 2.5), 12, { flank: 2 }), 'steel', { parent: flyG, pos: [-4, 0, 0] });
  const disc = M.part('debriyajdiski', 'Debriyaj diski', 'İki yüzü sürtünme balatalı disk; giriş miline kanallı (splined) göbekle bağlı. Göbekteki yaylar titreşimi süzer.', [-110, 0, 0]);
  const discG = disc.sub();
  disc.add(tubeX(70, 112, 9, n(48)), 'gasket', { parent: discG });
  disc.add(tubeX(28, 72, 3, n(36)), 'steel', { parent: discG });
  disc.add(cylX(28, 18, n(20)), 'darkSteel', { parent: discG });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const s = disc.add(springGeom(5, 2, 20, 4, 5), 'steel', { parent: discG, pos: [0, 46 * Math.cos(a), 46 * Math.sin(a)] });
    s.rotation.x = a + Math.PI / 2;
  }
  const pp = M.part('baskiplaka', 'Baskı plakası', 'Diyafram yayının kuvvetiyle debriyaj diskini volana bastıran dökme demir halka.', [-70, 0, 0]);
  const ppG = pp.sub();
  pp.add(tubeX(72, 118, 14, n(48)), 'castIron', { parent: ppG });
  const dia = M.part('diyafram', 'Diyafram yayı', 'Tabak biçimli yay: parmaklarına debriyaj rulmanı bastırınca baskı plakası geri çekilir ve disk serbest kalır.', [-40, 0, 0]);
  const diaG = dia.sub();
  dia.add(tubeX(92, 118, 3, n(48)), 'steel', { parent: diaG });
  const fingers = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const f = dia.add(new THREE.BoxGeometry(2.5, 56, 10), 'steel', { parent: diaG });
    f.position.set(-6, 64 * Math.cos(a), 64 * Math.sin(a));
    f.rotation.x = a;
    f.userData.keep = true;
    fingers.push({ f, a });
  }
  const cover = M.part('kapak', 'Debriyaj kapağı', 'Baskı plakasını ve diyafram yayını taşıyan, volana cıvatalanan sac kapak.', [-20, 0, 0], { ghost: 0.35 });
  const coverG = cover.sub();
  cover.add(tubeX(118, 126, 42, n(48)), 'steel', { parent: coverG, pos: [-8, 0, 0] });
  const rb = M.part('rulman', 'Debriyaj rulmanı ve çatalı', 'Pedala basınca çatal rulmanı diyafram parmaklarına iter (debriyaj ayrılır).', [0, 80, 0]);
  const rbG = rb.sub();
  rb.add(new THREE.TorusGeometry(30, 7, 10, n(28)), 'steel', { parent: rbG, rot: [0, Math.PI / 2, 0] });
  rb.add(new THREE.BoxGeometry(8, 150, 16), 'darkSteel', { parent: rbG, pos: [6, 60, 0] });
  // ---------- Miller ----------
  const sh = M.part('girismili', 'Giriş mili', 'Debriyaj diskinden tahrik alır; üzerindeki sabit dişliler (her vites için bir tane) birlikte döner.', [0, 60, 0]);
  const inG = sh.sub();
  sh.add(cylX(14, xEnd + 140, n(20)), 'forged', { parent: inG, pos: [(xEnd - 140) / 2 + 20, 0, 0] });
  const os = M.part('cikismili', 'Çıkış mili', 'Boşta dönen vites dişlileri ve senkromeç göbekleri bu mil üzerindedir; son tahrik pinyonu ile diferansiyele bağlanır.', [0, -40, 0]);
  const outG = os.sub();
  outG.position.set(0, OUT[0], OUT[1]);
  os.add(cylX(16, xEnd + 30, n(20)), 'forged', { parent: outG, pos: [xEnd / 2, 0, 0] });
  // ---------- Vites dişlileri ----------
  const gp = M.part('disliler_in', 'Giriş mili dişlileri (sabit)', 'Giriş miline sabit helis dişliler: her biri çıkış milindeki eşiyle sürekli kavraşır.', [0, 70, 0]);
  const gi = M.part('disliler_out', 'Çıkış mili dişlileri (boşta)', 'Çıkış mili üzerinde rulmanla serbest dönen dişliler. Senkromeç manşonu bağlayınca mile kilitlenir.', [0, -60, 0]);
  for (const g of gb.gears) {
    const mt = (2 * A) / (g.z1 + g.z2);
    const g1 = gp.sub();
    g1.position.x = X[g.name];
    gp.add(gearGeomX(mt, g.z1, W, { helixDeg: HELIX, flank: fl }), 'steel', { parent: g1 });
    anim.inGears.push(g1);
    const g2 = gi.sub();
    g2.position.set(X[g.name], OUT[0], OUT[1]);
    gi.add(gearGeomX(mt, g.z2, W, { helixDeg: -HELIX, flank: fl }), 'steel', { parent: g2 });
    gi.add(tubeX(18, mt * g.z2 * 0.22 + 18, 5, n(28)), 'darkSteel', { parent: g2, pos: [X[g.name] > X[syncOf(g.name)] ? -W / 2 - 2 : W / 2 + 2, 0, 0] });
    anim.idlers[g.name] = { g: g2, z: g.z2 };
  }
  // Geri vites: giriş z1, ara dişli, çıkış z2 (ara dişli yön değiştirir)
  const r = gb.reverse;
  const mtR = (2 * A) / (r.z1 + r.z2) * 1.0;
  const d1 = centerDistance(mtR, r.z1, r.zIdler);
  const d2 = centerDistance(mtR, r.zIdler, r.z2);
  // Ara dişli ekseni: giriş (0,0) ve çıkış (−A,0) millerine d1 ve d2 uzaklıkta (iki çemberin kesişimi)
  const yIdl = (d2 * d2 - d1 * d1 - A * A) / (2 * A);
  const zIdl = Math.sqrt(Math.max(0, d1 * d1 - yIdl * yIdl));
  const rg = M.part('geri', 'Geri vites dişlileri ve ara dişli', `Giriş (${r.z1}) → ara dişli (${r.zIdler}) → çıkış (${r.z2}). Ara dişli dönüş yönünü ters çevirir: araç geri gider.`, [0, 0, 90]);
  const rIn = rg.sub(); rIn.position.x = X.R;
  rg.add(gearGeomX(mtR, r.z1, W, { flank: fl }), 'steel', { parent: rIn });
  anim.inGears.push(rIn);
  const rId = rg.sub(); rId.position.set(X.R, yIdl, zIdl);
  rg.add(gearGeomX(mtR, r.zIdler, W, { flank: fl }), 'steel', { parent: rId });
  rg.add(cylX(10, 60, n(14)), 'forged', { parent: rId });
  const rOut = rg.sub(); rOut.position.set(X.R, OUT[0], OUT[1]);
  rg.add(gearGeomX(mtR, r.z2, W, { flank: fl }), 'steel', { parent: rOut });
  anim.idlers.R = { g: rOut, z: r.z2 };
  anim.revIdler = rId;
  anim.revIdlerZ = r.zIdler;
  // ---------- Senkromeçler + çatallar + raylar ----------
  const SYN = { S1: ['1', '2'], S2: ['3', '4'], S3: ['5', null], SR: ['R', null] };
  const syncX = { S1: X.S1, S2: X.S2, S3: X.S3, SR: X.R - W / 2 - GAP - 1 };
  const syP = M.part('senkromec', 'Senkromeçler (göbek, manşon, senkron halkaları)', 'Göbek çıkış miline sabittir. Manşon vites dişlisine doğru kayar; önce pirinç senkron halkası sürtünmeyle hızları eşitler, sonra dişler kavrar.', [0, -110, 0]);
  const fkP = M.part('catal', 'Vites çatalları ve rayları', 'Vites kolu rayı kaydırır; ray üzerindeki çatal manşonu iter. Her senkromeç için bir ray/çatal vardır.', [0, -40, -90]);
  ['S1', 'S2', 'S3', 'SR'].forEach((name, i) => {
    const sxp = syncX[name];
    const hubR = 30;
    const hub = syP.sub(); hub.position.set(sxp, OUT[0], OUT[1]);
    if (name !== 'SR') syP.add(gearGeomX(1.5, 40, SW * 0.55, { flank: 2 }), 'darkSteel', { parent: hub });
    const sleeve = syP.sub(); sleeve.position.set(sxp, OUT[0], OUT[1]);
    syP.add(sleeveGeom(hubR + 4, SW * 0.7, n(36)), 'steel', { parent: sleeve });
    for (const s of [-1, 1]) {
      if (SYN[name][s < 0 ? 0 : 1] === null) continue;
      syP.add(new THREE.CylinderGeometry(hubR - 1, hubR + 2, 4, n(28)).rotateZ(Math.PI / 2), 'brass', { parent: hub, pos: [s * (SW * 0.42), 0, 0] });
    }
    // ray + çatal
    const railZ = -70 - i * 4;
    const railY = OUT[0] + 40 + i * 13;
    const rail = fkP.sub();
    rail.position.set(0, 0, 0);
    fkP.add(cylX(5, xEnd + 40, 10), 'forged', { parent: rail, pos: [xEnd / 2, railY, railZ] });
    const arm = new THREE.BoxGeometry(6, Math.abs(railZ) - hubR - 4, 10);
    fkP.add(arm, 'darkSteel', { parent: rail, pos: [sxp, railY - 8, (railZ + (-hubR - 10)) / 2] });
    const forkRing = new THREE.TorusGeometry(hubR + 9, 3, 6, n(20), Math.PI);
    fkP.add(forkRing, 'darkSteel', { parent: rail, pos: [sxp, OUT[0], OUT[1]], rot: [0, Math.PI / 2, Math.PI / 2] });
    anim.sleeves.push({ name, sleeve, hub, rail, pair: SYN[name], off: 0, x: sxp });
  });
  // ---------- Son tahrik + diferansiyel ----------
  const fd = gb.finalDrive;
  const mtF = 3.6;
  const aF = centerDistance(mtF, fd.z1, fd.z2);
  const DIF = [OUT[0] - aF * 0.6, aF * 0.8];
  const fdP = M.part('sontahrik', 'Son tahrik pinyonu ve taç dişli', `Pinyon (${fd.z1} diş) taç dişliyi (${fd.z2} diş) döndürür: oran ${(fd.z2 / fd.z1).toFixed(2)}.`, [0, -80, 60]);
  const pin = fdP.sub(); pin.position.set(X.FD, OUT[0], OUT[1]);
  fdP.add(gearGeomX(mtF, fd.z1, 26, { helixDeg: HELIX, flank: fl }), 'steel', { parent: pin });
  const crown = fdP.sub(); crown.position.set(X.FD, DIF[0], DIF[1]);
  fdP.add(gearGeomX(mtF, fd.z2, 24, { helixDeg: -HELIX, flank: fl }), 'steel', { parent: crown });
  const df = M.part('diferansiyel', 'Diferansiyel (uydu ve yan dişliler)', 'Taç dişliye bağlı kutunun içindeki uydu dişliler, virajda iç ve dış tekerleğin farklı hızda dönmesini sağlar.', [0, -120, 120]);
  const dfG = df.sub(); dfG.position.set(X.FD, DIF[0], DIF[1]);
  df.add(new THREE.SphereGeometry(52, n(20), n(14)), 'castIron', { parent: dfG, pos: [-34, 0, 0] });
  const spid = df.sub(dfG);
  spid.position.x = -34;
  for (const s of [-1, 1]) {
    const sg = df.add(bevelX(14, 22, 16, 10, n(14)), 'steel', { parent: spid, pos: [0, s * 30, 0] });
    sg.rotation.z = s * Math.PI / 2;
    df.add(bevelX(26, 16, 18, 16, n(16)), 'steel', { parent: dfG, pos: [-34 + s * 28, 0, 0], rot: [0, s > 0 ? 0 : Math.PI, 0] });
  }
  const axP = M.part('aks', 'Aks milleri', 'Diferansiyel yan dişlilerinden tekerleklere giden mil (sol ve sağ).', [0, -140, 150]);
  for (const s of [-1, 1]) axP.add(cylX(14, 160, n(14)), 'forged', { pos: [X.FD - 34 + s * 110, DIF[0], DIF[1]] });
  // ---------- Gövde ----------
  const hs = M.part('govde', 'Şanzıman gövdesi (çan muhafazası dahil)', 'Alüminyum döküm gövde: milleri yataklar, içinde dişli yağı bulunur.', [0, 0, 0], { ghost: 0.14 });
  hs.add(new THREE.BoxGeometry(xEnd + 30, A + 120, 150), 'alu', { pos: [xEnd / 2, -A / 2, 0] });
  const bell = new THREE.CylinderGeometry(150, 130, 90, n(40), 1, true);
  bell.rotateZ(Math.PI / 2);
  hs.add(bell, 'alu:ds', { pos: [cx - 10, 0, 0] });
  M.finish();

  function syncOf(name) { return name === '1' || name === '2' ? 'S1' : name === '3' || name === '4' ? 'S2' : 'S3'; }

  function update({ angles = {}, engagement = 1, gear = 'N', shiftTarget = null, dt = 0.016 } = {}) {
    const a = angles;
    flyG.rotation.x = a.engine || 0;
    ppG.rotation.x = a.engine || 0;
    diaG.rotation.x = a.engine || 0;
    coverG.rotation.x = a.engine || 0;
    discG.rotation.x = a.input || 0;
    inG.rotation.x = a.input || 0;
    for (const g of anim.inGears) g.rotation.x = a.input || 0;
    outG.rotation.x = a.output || 0;
    pin.rotation.x = a.output || 0;
    for (const [name, it] of Object.entries(anim.idlers)) it.g.rotation.x = ((a.gears && a.gears[name]) || 0) + Math.PI / it.z;
    anim.revIdler.rotation.x = (a.idler || 0) + Math.PI / anim.revIdlerZ;
    crown.rotation.x = -(a.ring || 0) + Math.PI / fd.z2;
    dfG.rotation.x = -(a.ring || 0);
    // Debriyaj: basınca (engagement → 0) rulman ve parmaklar ileri, baskı plakası geri (görsel olarak ×3 abartılı)
    const free = 1 - Math.max(0, Math.min(1, engagement));
    rbG.position.x = cx + 8 - free * 9;
    ppG.position.x = cx - 15 + free * 4;
    discG.position.x = cx - 26 + free * 1.5;
    diaG.position.x = cx - 2;
    for (const { f } of fingers) f.rotation.z = -free * 0.25;
    // Senkromeç manşonları
    const k = 1 - Math.exp(-dt * 10);
    for (const s of anim.sleeves) {
      let target = 0;
      const want = shiftTarget || gear;
      if (s.pair[0] === want) target = -1;
      else if (s.pair[1] === want) target = 1;
      // Sol (−X) dişli pair[0]: 1, 3, 5 ve R'nin konumuna göre yön
      const leftGear = s.pair[0];
      const leftX = leftGear === 'R' ? X.R : X[leftGear];
      const dirToFirst = Math.sign(leftX - s.x) || -1;
      const tOff = target === 0 ? 0 : (target === -1 ? dirToFirst : -dirToFirst) * 9;
      s.off += (tOff - s.off) * k;
      s.sleeve.position.x = s.x + s.off;
      s.sleeve.rotation.x = a.output || 0;
      s.hub.rotation.x = a.output || 0;
      s.rail.position.x = s.off;
    }
  }
  update({});
  return { root: M.root, parts: M.parts, update };
}

// ===================== OTOMATİK =====================
export function buildAuto3D(gb, { quality = 'high' } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const fl = M.q === 'high' ? 3 : 2;
  const mP = 1.6;
  const t = gb.teeth;
  const anim = { packs: [], sets: [] };
  // ---------- Tork konvertörü ----------
  const tcX = -120;
  const TR = 125;
  const tc = M.part('konvertor_kapak', 'Tork konvertörü gövdesi', 'Motor volanına bağlı, yağla dolu kapalı gövde. İçinde pompa, türbin ve stator bulunur.', [-150, 0, 0], { ghost: 0.18 });
  const tcG = tc.sub();
  const shell = new THREE.SphereGeometry(TR, n(40), n(16), 0, TAU, Math.PI * 0.18, Math.PI * 0.64);
  shell.scale(0.42, 1, 1);
  shell.rotateZ(Math.PI / 2);
  tc.add(shell, 'steel:ds', { parent: tcG, pos: [tcX, 0, 0] });
  const blades = (R0, R1, nB, w, side) => {
    const geoms = [];
    for (let i = 0; i < nB; i++) {
      const b = new THREE.BoxGeometry(w, R1 - R0, 1.6);
      b.translate(side * w * 0.5, (R0 + R1) / 2, 0);
      b.rotateY(side * 0.35);
      b.rotateX((i / nB) * TAU);
      geoms.push(b);
    }
    return geoms;
  };
  const mk = (id, name, desc, side, mat, ex) => {
    const p = M.part(id, name, desc, ex);
    const g = p.sub();
    g.position.x = tcX + side * 12;
    const tor = new THREE.TorusGeometry(TR * 0.62, TR * 0.28, 10, n(40), TAU);
    tor.rotateY(Math.PI / 2);
    tor.scale(0.55, 1, 1);
    const half = p.add(tor, mat + ':ds', { parent: g });
    half.material.transparent = true;
    half.material.opacity = 0.55;
    half.material.userData.baseOpacity = 0.55;
    half.material.userData.baseTransparent = true;
    for (const b of blades(TR * 0.4, TR * 0.88, 24, 22, side)) p.add(b, mat, { parent: g });
    return g;
  };
  const pumpG = mk('pompa', 'Pompa (çark)', 'Konvertör gövdesine bağlı, motorla döner; yağı dışa doğru fırlatır.', 1, 'orange', [-60, 0, 0]);
  const turbG = mk('turbin', 'Türbin', 'Pompanın fırlattığı yağla döner; şanzıman giriş miline bağlıdır.', -1, 'blue', [-110, 0, 0]);
  const stP = M.part('stator', 'Stator (tek yönlü kavramalı)', 'Türbinden dönen yağı yeniden yönlendirerek torku ~2 katına çıkarır; hızlar eşitlenince serbest döner.', [-85, 0, 60]);
  const stG = stP.sub();
  stG.position.x = tcX;
  stP.add(tubeX(26, 44, 18, n(24)), 'green', { parent: stG });
  for (const b of blades(44, 64, 15, 16, 1)) stP.add(b, 'green', { parent: stG });
  const lu = M.part('kilitleme', 'Kilitleme kavraması', 'Yeterli hızda yağ basıncıyla türbini gövdeye kilitler: kayma biter, verim artar.', [-200, 0, 0]);
  const luG = lu.sub();
  luG.position.x = tcX - TR * 0.42 + 8;
  lu.add(tubeX(40, TR * 0.85, 6, n(40)), 'gasket', { parent: luG });
  // ---------- Yağ pompası (gerotor) ----------
  const opX = tcX + 70;
  const op = M.part('yagpompasi', 'Yağ pompası (gerotor)', 'Konvertör göbeğiyle döner; iç dişli dış halkanın içinde yuvarlanarak hat basıncını üretir.', [-30, -60, 0]);
  const opIn = op.sub(); opIn.position.set(opX, -4, 0);
  const opOut = op.sub(); opOut.position.set(opX, 0, 0);
  op.add(gearGeomX(4, 9, 14, { flank: 2 }), 'steel', { parent: opIn });
  op.add(ringGearX(4, 10, 14, 32, 2), 'darkSteel', { parent: opOut });
  op.add(cylX(46, 6, n(32)), 'aluDark', { pos: [opX + 12, 0, 0] });
  // ---------- Giriş mili ----------
  const inP = M.part('girismili', 'Giriş (türbin) mili', 'Türbinden kavrama paketlerine torku taşıyan mil.', [0, 40, 0]);
  const inG = inP.sub();
  // ---------- Kavrama paketleri K1-K3 ----------
  let x = opX + 40;
  const els = gb.gearset.elements;
  const packR = 70;
  const pack = (name, xc, R, desc, kind) => {
    const p = M.part(`pk_${name}`, `${kind === 'brake' ? 'Fren paketi' : 'Kavrama paketi'} ${name}`, `${desc}. Basınçlı yağ pistonu plakaları sıkıştırınca ${kind === 'brake' ? 'eleman gövdeye kilitlenir (durur)' : 'iki eleman birlikte döner'}. Yeşil = devrede.`, [0, kind === 'brake' ? 120 : 90, 0], { ghost: 0.5 });
    const g = p.sub(); g.position.x = xc;
    const plates = [];
    for (let i = 0; i < 7; i++) {
      const fr = i % 2 === 0;
      const pl = p.add(tubeX(R - 20, R, 2.2, n(36)), fr ? 'gasket' : 'steel', { parent: g, pos: [(i - 3) * 4.2, 0, 0] });
      pl.userData.keep = true;
      plates.push({ pl, i });
    }
    p.add(tubeX(R + 2, R + 6, 36, n(40)), kind === 'brake' ? 'castIron:ds' : 'aluDark:ds', { parent: g });
    const piston = p.add(tubeX(R - 22, R - 2, 5, n(36)), 'brass', { parent: g, pos: [-18, 0, 0] });
    piston.userData.keep = true;
    anim.packs.push({ name, g, plates, piston, p });
    return g;
  };
  const kGroups = {};
  for (const k of ['K1', 'K2', 'K3']) { kGroups[k] = pack(k, x, packR - (k === 'K3' ? 0 : 6), els[k].desc, 'clutch'); x += 46; }
  // ---------- Ravigneaux seti ----------
  const rvX = x + 30;
  const zr = t.ring;
  const rRing = (mP * zr) / 2;
  const rLong = (mP * (t.sunLarge + t.pinionLong)) / 2;
  const rShort = (mP * (t.sunSmall + t.pinionShort)) / 2;
  const dLS = (mP * (t.pinionShort + t.pinionLong)) / 2;
  const phi = Math.acos((rLong * rLong + rShort * rShort - dLS * dLS) / (2 * rLong * rShort));
  const rv = M.part('rv_ring', 'Çember dişli (Ravigneaux)', `İç dişli çember (${zr} diş); uzun uydu dişlilerle kavraşır. 4 ileride çıkış elemanıdır.`, [0, 0, 130]);
  const ringG = rv.sub(); ringG.position.x = rvX;
  rv.add(ringGearX(mP, zr, 26, rRing + 10, fl), 'steel', { parent: ringG });
  const s1P = M.part('rv_s1', 'Büyük güneş dişlisi (S1)', `${t.sunLarge} diş; uzun uydularla kavraşır.`, [-60, 0, 0]);
  const s1G = s1P.sub(); s1G.position.x = rvX - 4;
  s1P.add(gearGeomX(mP, t.sunLarge, 20, { flank: fl }), 'steel', { parent: s1G });
  s1P.add(cylX(14, 60, n(16)), 'forged', { parent: s1G, pos: [-36, 0, 0] });
  const s2P = M.part('rv_s2', 'Küçük güneş dişlisi (S2)', `${t.sunSmall} diş; kısa uydularla kavraşır.`, [-100, 0, 0]);
  const s2G = s2P.sub(); s2G.position.x = rvX + 26;
  s2P.add(gearGeomX(mP, t.sunSmall, 18, { flank: fl }), 'darkSteel', { parent: s2G });
  const cP = M.part('rv_carrier', 'Uydu dişliler ve taşıyıcı', `3 uzun (${t.pinionLong} diş) + 3 kısa (${t.pinionShort} diş) uydu ortak taşıyıcıda; kısa uydu küçük güneş ile uzun uydu arasında.`, [0, 0, -130]);
  const cG = cP.sub(); cG.position.x = rvX;
  const longs = [];
  const shorts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const lg = cP.sub(cG); lg.position.set(14, rLong * Math.cos(a), rLong * Math.sin(a));
    cP.add(gearGeomX(mP, t.pinionLong, 56, { flank: fl }), 'steel', { parent: lg });
    longs.push(lg);
    const sg = cP.sub(cG); sg.position.set(26, rShort * Math.cos(a + phi), rShort * Math.sin(a + phi));
    cP.add(gearGeomX(mP, t.pinionShort, 18, { flank: fl }), 'aluDark', { parent: sg });
    shorts.push(sg);
  }
  for (const s of [-1, 1]) cP.add(tubeX(18, rLong + 14, 4, n(36)), 'darkSteel', { parent: cG, pos: [14 + s * 33, 0, 0] });
  anim.rv = { ringG, s1G, s2G, cG, longs, shorts };
  // ---------- B1 (bant/fren), B2, F ----------
  x = rvX + 70;
  const bGroups = {};
  bGroups.B1 = pack('B1', x, rRing + 26, els.B1.desc, 'brake'); x += 46;
  bGroups.B2 = pack('B2', x, packR + 10, els.B2.desc, 'brake'); x += 46;
  const fP = M.part('tekyon', 'Tek yönlü kavrama (F)', 'Taşıyıcının yalnız bir yönde dönmesine izin verir (makaralı/sprag). 1. viteste otomatik kilitlenir.', [0, -100, 0]);
  fP.add(tubeX(48, 66, 16, n(36)), 'darkSteel', { pos: [rvX - 40, 0, 0] });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; fP.add(new THREE.BoxGeometry(14, 6, 4), 'steel', { pos: [rvX - 40, 57 * Math.cos(a), 57 * Math.sin(a)], rot: [a + 0.4, 0, 0] }); }
  // ---------- Arka planet setleri ----------
  for (const rs of gb.rearSets || []) {
    const zs = rs.zs;
    const zrr = rs.zr;
    const zp = rs.zp;
    const m2 = (2 * rRing) / zrr * 0.92;
    const xs = x + 30;
    const rP = M.part(`set_${rs.c}`, `${rs.name}: güneş ${zs} – uydu ${zp} – çember ${zrr}`, `Basit planet seti. ${rs.brake} güneşi tutunca oran 1 + ${zrr}/${zs} = ${(1 + zrr / zs).toFixed(2)} (azaltma), ${rs.lock} kilitleyince 1 : 1.`, [0, 0, 130]);
    const sG = rP.sub(); sG.position.x = xs;
    rP.add(gearGeomX(m2, zs, 20, { flank: fl }), 'steel', { parent: sG });
    const riG = rP.sub(); riG.position.x = xs;
    rP.add(ringGearX(m2, zrr, 22, (m2 * zrr) / 2 + 9, fl), 'steel', { parent: riG });
    const caG = rP.sub(); caG.position.x = xs;
    const pins = [];
    const rpl = (m2 * (zs + zp)) / 2;
    const np = zp < 15 ? 4 : 3;
    for (let i = 0; i < np; i++) {
      const a = (i / np) * TAU;
      const pg = rP.sub(caG); pg.position.set(0, rpl * Math.cos(a), rpl * Math.sin(a));
      rP.add(gearGeomX(m2, zp, 20, { flank: fl }), 'aluDark', { parent: pg });
      pins.push(pg);
    }
    rP.add(tubeX(14, rpl + 12, 4, n(32)), 'darkSteel', { parent: caG, pos: [14, 0, 0] });
    anim.sets.push({ rs, sG, riG, caG, pins, zs, zp });
    x = xs + 40;
    bGroups[rs.brake] = pack(rs.brake, x, (m2 * zs) / 2 + 30, els[rs.brake].desc, 'brake'); x += 44;
    kGroups[rs.lock] = pack(rs.lock, x, (m2 * zs) / 2 + 26, els[rs.lock].desc, 'clutch'); x += 44;
  }
  const xEnd = x + 20;
  inP.add(cylX(13, xEnd - tcX, n(18)), 'forged', { parent: inG, pos: [(xEnd + tcX) / 2, 0, 0] });
  // ---------- Çıkış, son tahrik, diferansiyel ----------
  const fd = gb.finalDrive;
  const mtF = 3.6;
  const aF = centerDistance(mtF, fd.z1, fd.z2);
  const fdP = M.part('sontahrik', 'Son tahrik pinyonu ve taç dişli', `Çıkış pinyonu (${fd.z1} diş) → taç dişli (${fd.z2} diş): oran ${(fd.z2 / fd.z1).toFixed(2)}.`, [80, 0, 0]);
  const outPin = fdP.sub(); outPin.position.set(xEnd + 10, 0, 0);
  fdP.add(gearGeomX(mtF, fd.z1, 24, { helixDeg: HELIX, flank: fl }), 'steel', { parent: outPin });
  const crown = fdP.sub(); crown.position.set(xEnd + 10, -aF * 0.7, aF * 0.714);
  fdP.add(gearGeomX(mtF, fd.z2, 22, { helixDeg: -HELIX, flank: fl }), 'steel', { parent: crown });
  const df = M.part('diferansiyel', 'Diferansiyel', 'Taç dişliye bağlı kutu; uydu dişlileri sağ ve sol tekerleğe torku paylaştırır.', [120, -60, 80]);
  df.add(new THREE.SphereGeometry(48, n(18), n(12)), 'castIron', { pos: [xEnd - 22, -aF * 0.7, aF * 0.714] });
  for (const s of [-1, 1]) df.add(cylX(13, 150, n(14)), 'forged', { pos: [xEnd - 22 + s * 100, -aF * 0.7, aF * 0.714] });
  // ---------- Valf gövdesi + solenoidler ----------
  const vb = M.part('valfgovdesi', 'Valf gövdesi', 'Şanzımanın "hidrolik beyni": kanallar ve sürgülü valfler yağı hangi kavrama/frene göndereceğini belirler.', [0, -160, 0]);
  const vbY = -(rRing + 70);
  vb.add(new THREE.BoxGeometry(xEnd - tcX - 120, 26, 150), 'aluDark', { pos: [(xEnd + tcX) / 2 + 30, vbY, 0] });
  for (let i = 0; i < 8; i++) vb.add(cylX(4, xEnd - tcX - 160, 8), 'steel', { pos: [(xEnd + tcX) / 2 + 30, vbY + 14, -60 + i * 17] });
  const solP = M.part('solenoidler', 'Solenoidler', 'TCU\'nun elektrik sinyaliyle açılıp kapanan elektro-mıknatıslı valfler. Parlayan = etkin.', [0, -200, 0]);
  const sols = [];
  const names = gb.speeds === 4 || !gb.speeds ? ['S1', 'S2'] : Object.keys(els).filter(e => e !== 'F');
  names.forEach((nm, i) => {
    const sg = solP.sub();
    sg.position.set(tcX + 120 + i * 34, vbY - 22, 40);
    solP.add(new THREE.CylinderGeometry(9, 9, 26, n(14)), 'black', { parent: sg });
    const tip = solP.add(new THREE.CylinderGeometry(5, 5, 8, n(10)), 'copper', { parent: sg, pos: [0, -16, 0] });
    tip.userData.keep = true;
    const mat = tip.material.clone();
    mat.userData = { ...tip.material.userData, emissiveBase: 0x39ff8a, phaseGlow: true };
    mat.emissive = new THREE.Color(0x39ff8a);
    mat.emissiveIntensity = 0;
    tip.material = mat;
    solP.mats[`sol${i}`] = mat;
    sols.push({ name: nm, mat });
  });
  // ---------- Gövde ----------
  const hs = M.part('govde', 'Şanzıman gövdesi', 'Alüminyum döküm gövde ve yağ karteri.', [0, 0, 0], { ghost: 0.12 });
  hs.add(new THREE.BoxGeometry(xEnd - tcX + 60, 2 * (rRing + 50), 2 * (rRing + 50)), 'alu', { pos: [(xEnd + tcX) / 2 + 20, -10, 0] });
  M.finish();

  const GREEN = new THREE.Color(0x2bd46a);
  function update({ ang = {}, pressures = {}, solenoids = [], locked = false, tccCap = 0 } = {}) {
    pumpG.rotation.x = ang.pump || 0;
    tcG.rotation.x = ang.pump || 0;
    turbG.rotation.x = ang.turb || 0;
    inG.rotation.x = ang.turb || 0;
    luG.rotation.x = locked ? ang.pump || 0 : ang.turb || 0;
    luG.position.x = tcX - TR * 0.42 + 8 - (locked ? 6 : 0) * Math.min(1, tccCap || 1);
    stG.rotation.x = ang.stator || 0;
    opIn.rotation.x = ang.pump || 0;
    opOut.rotation.x = (ang.pump || 0) * 0.9;
    const rv = anim.rv;
    rv.ringG.rotation.x = (ang.R || 0) + Math.PI / zr;
    rv.s1G.rotation.x = ang.S1 || 0;
    rv.s2G.rotation.x = ang.S2 || 0;
    rv.cG.rotation.x = ang.C || 0;
    for (const lg of rv.longs) lg.rotation.x = (ang.long || 0) - (ang.C || 0);
    for (const sg of rv.shorts) sg.rotation.x = (ang.short || 0) - (ang.C || 0);
    for (const s of anim.sets) {
      s.sG.rotation.x = ang[s.rs.s] || 0;
      s.riG.rotation.x = ang[s.rs.r] || 0;
      s.caG.rotation.x = ang[s.rs.c] || 0;
      for (const pg of s.pins) pg.rotation.x = (ang[`p:${s.rs.c}`] || 0) - (ang[s.rs.c] || 0);
    }
    outPin.rotation.x = ang.out || 0;
    crown.rotation.x = -(ang.diff || 0);
    for (const pk of anim.packs) {
      const p = Math.max(0, Math.min(1, pressures[pk.name] || 0));
      for (const { pl, i } of pk.plates) pl.position.x = (i - 3) * (4.2 - 1.6 * p);
      pk.piston.position.x = -18 + 5 * p;
      for (const m of Object.values(pk.p.mats)) {
        if (!m.emissive) continue;
        m.emissive.copy(GREEN);
        m.emissiveIntensity = 0.5 * p;
        m.userData.phaseGlow = true;
        m.userData.emissiveBase = 0x2bd46a;
      }
    }
    for (const s of sols) {
      const on = solenoids.find(o => o.name === s.name);
      s.mat.emissiveIntensity = on && on.on ? 1 : 0;
    }
  }
  update({});
  return { root: M.root, parts: M.parts, update };
}
