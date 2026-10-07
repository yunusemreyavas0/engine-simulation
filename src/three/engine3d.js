// İçten yanmalı motorun prosedürel 3D modeli (mm). Sıra, V, W, X ve boxer dizilimleri aynı kurucuyla üretilir.
// Parçalar: blok, gömlekler, silindir kapağı, conta, kapak cıvataları, piston + segmanlar + pim, biyel + kapak + cıvatalar +
// yataklar, krank mili + karşı ağırlıklar + ana yataklar, volan (marş dişlisi), eksantrik milleri + kam lobları,
// supaplar + yaylar + tutucular + kovan iticiler, zamanlama zinciri + dişlileri, buji / enjektör / kızdırma bujisi,
// turbo (kompresör + türbin çarkı, wastegate) veya mekanik kompresör, yağ pompası, yağ karteri, manifoldlar.
// update(state): krank açısı, supap kalkmaları, kam dönüşü, zincir, turbo dönüşü ve 4 zaman renkleri simülasyonla eşleşir.
import { THREE, ModelBuilder } from './viewer.js';
import {
  cylX, tubeX, springGeom, gearGeomX, camLobeGeomX, crankWebGeomX, conrodGeom, rodCapGeomX, shellGeomX,
  bladeWheelX, voluteGeomX, beltPath, pathSampler,
} from './shapes.js';
import { cylinderLayout, crankSlider, camLobePhase, engineDims, wrap360 } from '../engine/layout3d.js';
import { intakeLift, exhaustLift } from '../engine/valves.js';
import { STROKES, strokeIndex, cycleAngle } from '../engine/firing.js';

const D2R = Math.PI / 180;
const STROKE_COL = STROKES.map(s => new THREE.Color(s.color));
const FLASH = new THREE.Color(0xffe8a0);

// Sıra çerçevesindeki bir yönü global yöne çevir (explode vektörleri için)
function rowDir(angleDeg, y, z = 0, x = 0) {
  const a = angleDeg * D2R;
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}

export function buildEngine3D(e, { quality = 'high', withAux = true, extra = null } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const d = engineDims(e);
  const { B, r, l, pitch, compH, deck, rodW, pinLen, webT } = d;
  const L = cylinderLayout(e);
  const diesel = e.type === 'diesel';
  const lenX = d.nSlots * pitch;
  const xMin = -lenX / 2;
  const xMax = lenX / 2;
  const mainR = 0.3 * B;
  const pinR = 0.25 * B;
  const cwR = r + 0.35 * B;
  const headH = 1.05 * B;
  const gasketT = 1.5;
  const camR = 0.17 * B;
  const camLift = (e.valves.intakeLift || 9) * 1.0;
  const camY = deck + gasketT + headH * 0.78;
  const camZ = 0.27 * B;
  const valveR = { in: 0.165 * B, ex: 0.145 * B };
  const anim = { cyl: [], cams: [], valves: [], wheels: [], pump: [], chain: null };

  // ---------- Sıra çerçeveleri (silindir ekseni yerel +Y) ----------
  const rowFrames = e.rows.map(row => {
    const g = new THREE.Group();
    g.rotation.x = row.angle * D2R;
    M.root.add(g);
    return g;
  });

  // ---------- Blok, gömlekler, conta, kapak, cıvatalar (sıra başına) ----------
  e.rows.forEach((row, ri) => {
    const fr = rowFrames[ri];
    const cyls = L.filter(c => c.row === ri);
    const x0 = Math.min(...cyls.map(c => c.x)) - pitch / 2 - 6;
    const x1 = Math.max(...cyls.map(c => c.x)) + pitch / 2 + 6;
    const len = x1 - x0;
    const xc = (x0 + x1) / 2;
    const yBot = r * 0.35;
    const blk = M.part(`blok${ri}`, 'Silindir bloğu', 'Silindirlerin açıldığı ana gövde (dökme demir veya alüminyum). İçinden soğutma suyu ve yağ kanalları geçer.', [0, 0, 0], { parent: fr, ghost: 0.22 });
    blk.add(new THREE.BoxGeometry(len, deck - yBot, B * 1.55), 'castIron', { pos: [xc, (deck + yBot) / 2, 0] });
    const lin = M.part(`gomlek${ri}`, 'Silindir gömleği', 'Pistonun içinde kaydığı, aşınmaya dayanıklı silindir yüzeyi.', [0, 0, 0], { parent: fr, ghost: 0.35 });
    for (const c of cyls) lin.add(new THREE.CylinderGeometry(B / 2 + 1.5, B / 2 + 1.5, d.S + compH + 8, n(28), 1, true), 'steel:ds', { pos: [c.x, deck - (d.S + compH + 8) / 2, 0] });
    const gk = M.part(`conta${ri}`, 'Silindir kapak contası', 'Blok ile kapak arasında yanma basıncını, suyu ve yağı sızdırmaz tutan ince çok katmanlı çelik conta.', rowDir(row.angle, 25), { parent: fr });
    gk.add(new THREE.BoxGeometry(len, gasketT, B * 1.55), 'gasket', { pos: [xc, deck + gasketT / 2, 0] });
    const hd = M.part(`kapak${ri}`, 'Silindir kapağı', 'Yanma odasının tavanı; supaplar, eksantrik milleri, buji ve enjektör burada bulunur.', rowDir(row.angle, 60), { parent: fr, ghost: 0.25 });
    hd.add(new THREE.BoxGeometry(len, headH, B * 1.55), 'alu', { pos: [xc, deck + gasketT + headH / 2, 0] });
    const cv = M.part(`ustkapak${ri}`, 'Eksantrik kapağı (üst kapak)', 'Eksantrik millerini örten, yağın dışarı sıçramasını önleyen kapak.', rowDir(row.angle, 140), { parent: fr, ghost: 0.18 });
    cv.add(new THREE.BoxGeometry(len, B * 0.32, B * 1.4), 'black', { pos: [xc, deck + gasketT + headH + B * 0.16, 0] });
    const bolts = M.part(`civata${ri}`, 'Kapak cıvataları', 'Kapağı bloğa çok yüksek kuvvetle sıkan uzun cıvatalar; conta ancak böyle sızdırmaz.', rowDir(row.angle, 110), { parent: fr });
    const bx = [];
    for (let k = 0; k <= cyls.length; k++) bx.push(x0 + 6 + (k * (len - 12)) / cyls.length);
    for (const x of bx) for (const z of [-B * 0.66, B * 0.66]) {
      bolts.add(new THREE.CylinderGeometry(4.5, 4.5, headH + 30, 8), 'darkSteel', { pos: [x, deck + gasketT + headH / 2 - 12, z] });
      bolts.add(new THREE.CylinderGeometry(7.5, 7.5, 6, 6), 'darkSteel', { pos: [x, deck + gasketT + headH + 3, z] });
    }
  });

  // ---------- Piston, segmanlar, pim, biyel, kapak, cıvatalar, yataklar, gaz ----------
  for (const c of L) {
    const fr = rowFrames[c.row];
    const up = rowDir(c.angle, 1);
    const ps = M.part(`piston${c.cyl}`, 'Piston', 'Yanma basıncını karşılayan, silindirde aşağı-yukarı giden parça. Üstündeki çukur yanma odasının bir parçasıdır.', up.map(v => v * 90), { parent: fr });
    const pg = ps.sub();
    const pH = 0.82 * B;
    ps.add(new THREE.CylinderGeometry(B / 2 - 0.4, B / 2 - 0.6, pH, n(28)), 'alu', { parent: pg, pos: [0, compH - pH / 2, 0] });
    const rings = M.part(`segman${c.cyl}`, 'Segmanlar', 'Pistonun etrafındaki yaylı halkalar: üstteki iki tanesi gazı, alttaki yağı sıyırır.', up.map(v => v * 90), { parent: fr });
    const rg = rings.sub();
    [0.07, 0.15, 0.24].forEach((k, i) => rings.add(new THREE.TorusGeometry(B / 2 - 0.3, i === 2 ? 1.3 : 0.9, 6, n(28)), i === 2 ? 'darkSteel' : 'steel', { parent: rg, pos: [0, compH - k * B, 0], rot: [Math.PI / 2, 0, 0] }));
    const pinP = M.part(`pim${c.cyl}`, 'Piston pimi', 'Pistonu biyelin küçük ucuna bağlayan sertleştirilmiş çelik pim.', up.map(v => v * 90).map((v, i) => (i === 0 ? 40 : v)), { parent: fr });
    const pinG = pinP.sub();
    pinP.add(cylX(0.11 * B, 0.78 * B, n(16)), 'steel', { parent: pinG });
    const rod = M.part(`biyel${c.cyl}`, 'Biyel', 'Pistonun doğrusal hareketini krank milinin dönme hareketine çeviren kol.', [0, 0, 0], { parent: fr });
    const rodG = rod.sub();
    rod.add(conrodGeom(l, pinR + 1.5, 0.11 * B + 1, rodW * 0.8), 'forged', { parent: rodG });
    const cap = M.part(`biyelkapak${c.cyl}`, 'Biyel kapağı ve cıvataları', 'Biyelin büyük ucunu krank pimine kapatan yarım parça; iki cıvatayla sıkılır.', up.map(v => v * -50), { parent: fr });
    const capG = cap.sub();
    cap.add(rodCapGeomX(pinR + 1.5, rodW * 0.8), 'forged', { parent: capG });
    for (const s of [-1, 1]) cap.add(new THREE.CylinderGeometry(3.5, 3.5, (pinR + 1.5) * 2.4, 8), 'darkSteel', { parent: capG, pos: [0, -(pinR + 1.5) * 0.4, s * (pinR + 1.5) * 1.42] });
    const brg = M.part(`biyelyatak${c.cyl}`, 'Biyel yatakları', 'Biyel ile krank pimi arasındaki ince yatak kabukları; yağ filmi üzerinde kayarlar.', up.map(v => v * -30).map((v, i) => (i === 0 ? -30 : v)), { parent: fr });
    const brgG = brg.sub();
    brg.add(shellGeomX(pinR, 1.4, rodW * 0.76, true, n(16)), 'bearing', { parent: brgG });
    brg.add(shellGeomX(pinR, 1.4, rodW * 0.76, false, n(16)), 'bearing', { parent: brgG });
    const gas = M.part(`gaz${c.cyl}`, 'Silindir içi gaz (zaman rengi)', 'Mavi: emme, sarı: sıkıştırma, kırmızı: yanma (iş), gri: egzoz. Ateşlemede parlar.', [0, 0, 0], { parent: fr });
    const gasMesh = gas.add(new THREE.CylinderGeometry(B / 2 - 1, B / 2 - 1, 1, n(24)), 'gas');
    gasMesh.userData.keep = true;
    for (const g of [pg, rg, pinG, rodG, capG, brgG]) g.position.x = c.x;
    gasMesh.position.x = c.x;
    anim.cyl.push({ c, pg, rg, pinG, rodG, capG, brgG, gasMesh, gasMat: gas.mat('gas'), crown: ps.mat('alu') });
  }

  // ---------- Krank mili ----------
  const crank = M.part('krank', 'Krank mili', 'Biyellerin bağlandığı dirsekli mil. Karşı ağırlıklar dönen kütleleri dengeler, titreşimi azaltır.', [0, -70, 0]);
  const crankG = crank.sub();
  const slotPhase = [];
  for (let s = 0; s < d.nSlots; s++) {
    const cs = L.filter(c => c.slot === s);
    const sx = (s - (d.nSlots - 1) / 2) * pitch;
    // pimler (silindir başına, ortak fazlı olanlar tek parça görünür)
    for (const c of cs) crank.add(cylX(pinR, rodW * 1.08, n(20)), 'forged', { parent: crankG, pos: [c.x, r * Math.cos(c.phase * D2R), r * Math.sin(c.phase * D2R)] });
    const ph0 = cs[0].phase;
    const ph1 = cs[cs.length - 1].phase;
    slotPhase.push(ph0);
    for (const [side, ph] of [[-1, ph0], [1, ph1]]) {
      const web = crank.add(crankWebGeomX(r, pinR, mainR, cwR, webT), 'forged', { parent: crankG, pos: [sx + side * (pinLen / 2 + webT / 2), 0, 0] });
      web.rotation.x = ph * D2R;
    }
  }
  // ana muylular
  const mainXs = [];
  for (let s = 0; s <= d.nSlots; s++) mainXs.push(xMin + s * pitch);
  const mainW = Math.max(8, pitch - pinLen - 2 * webT);
  for (const x of mainXs) crank.add(cylX(mainR, mainW + 2, n(20)), 'forged', { parent: crankG, pos: [x, 0, 0] });
  crank.add(cylX(mainR * 0.8, 40, n(16)), 'forged', { parent: crankG, pos: [xMax + 20, 0, 0] });

  // ---------- Ana yataklar + kapaklar ----------
  const mb = M.part('anayatak', 'Ana yataklar ve kapakları', 'Krank milini bloğa bağlayan yataklar. Kapaklar alttan cıvatayla sıkılır.', [0, -45, 0]);
  for (const x of mainXs) {
    mb.add(shellGeomX(mainR, 1.6, mainW, false, n(16)), 'bearing', { pos: [x, 0, 0] });
    mb.add(shellGeomX(mainR, 1.6, mainW, true, n(16)), 'bearing', { pos: [x, 0, 0] });
    const capW = mainR * 2.8;
    const g = new THREE.CylinderGeometry(mainR + 9, mainR + 9, mainW, n(18), 1, false, Math.PI / 2, Math.PI);
    g.rotateZ(Math.PI / 2);
    mb.add(g, 'castIron', { pos: [x, 0, 0] });
    for (const s of [-1, 1]) mb.add(new THREE.CylinderGeometry(4, 4, mainR * 2.2, 8), 'darkSteel', { pos: [x, -mainR * 0.6, s * capW * 0.42] });
  }

  // ---------- Volan + marş dişlisi ----------
  const flyR = Math.max(110, B * 1.5);
  const fly = M.part('volan', 'Volan', 'Krank milinin arkasındaki ağır disk: dönüşü düzgünleştirir. Dış çevresindeki dişlere marş motoru kavrar.', [-80, 0, 0]);
  const flyG = fly.sub();
  fly.add(cylX(flyR - 6, 18, n(40)), 'darkSteel', { parent: flyG, pos: [xMin - webT - 26, 0, 0] });
  const ringZ = Math.round((2 * flyR) / 2.5);
  fly.add(gearGeomX(2.5, ringZ, 12, { flank: M.q === 'high' ? 3 : 2 }), 'steel', { parent: flyG, pos: [xMin - webT - 26, 0, 0] });

  // ---------- Kam milleri, supaplar, yaylar, tutucular, iticiler, buji/enjektör ----------
  const durIn = e.valves.ivc - e.valves.ivo;
  const durEx = e.valves.evc - e.valves.evo;
  const cenIn = (e.valves.ivo + e.valves.ivc) / 2;
  const cenEx = (e.valves.evo + e.valves.evc) / 2;
  const nV = e.valvesPerCyl >= 4 ? 2 : 1;
  e.rows.forEach((row, ri) => {
    const fr = rowFrames[ri];
    const cyls = L.filter(c => c.row === ri);
    const x0 = Math.min(...cyls.map(c => c.x)) - pitch / 2;
    const x1 = Math.max(...cyls.map(c => c.x)) + pitch / 2 + 30;
    for (const [kind, zs, cen, dur, lift] of [['in', -camZ, cenIn, durIn, e.valves.intakeLift], ['ex', camZ, cenEx, durEx, e.valves.exhaustLift]]) {
      const camP = M.part(`kam${kind}${ri}`, kind === 'in' ? 'Emme eksantrik mili' : 'Egzoz eksantrik mili', 'Krank milinin yarı hızında döner; kam lobları supapları sırayla iterek açar.', rowDir(row.angle, 120, kind === 'in' ? -20 : 20), { parent: fr });
      const camG = camP.sub();
      camG.position.set(0, camY, zs);
      camP.add(cylX(camR * 0.62, x1 - x0, n(14)), 'forged', { parent: camG, pos: [(x0 + x1) / 2, 0, 0] });
      for (const c of cyls) {
        const ph = camLobePhase(cen, c.offset);
        for (let v = 0; v < nV; v++) {
          const vx = c.x + (nV === 2 ? (v === 0 ? -1 : 1) * B * 0.21 : 0);
          const lobe = camP.add(camLobeGeomX(camR, lift, dur / 2, 0.14 * B, n(40)), 'forged', { parent: camG, pos: [vx, 0, 0] });
          lobe.rotation.x = ph * D2R;
        }
      }
      anim.cams.push(camG);
      // supaplar
      const vp = M.part(`supap${kind}${ri}`, kind === 'in' ? 'Emme supapları' : 'Egzoz supapları', 'Mantar biçimli supaplar yanma odasına gazın girişini/çıkışını açıp kapatır.', rowDir(row.angle, 70, kind === 'in' ? -10 : 10), { parent: fr });
      const sp = M.part(`yay${kind}${ri}`, 'Supap yayları ve tutucuları', 'Yay, supabı kam geçtikten sonra yeniden kapatır; tutucu (kepçe) yayı supap sapına bağlar.', rowDir(row.angle, 95, kind === 'in' ? -14 : 14), { parent: fr });
      const tp = M.part(`itici${kind}${ri}`, 'Kovan iticiler', 'Kam lobunun itmesini supaba aktaran fincan biçimli iticiler.', rowDir(row.angle, 108, kind === 'in' ? -18 : 18), { parent: fr });
      const seatY = deck + gasketT + 2;
      const tappetY = camY - camR - 6;
      const stemLen = tappetY - seatY - 6;
      for (const c of cyls) {
        for (let v = 0; v < nV; v++) {
          const vx = c.x + (nV === 2 ? (v === 0 ? -1 : 1) * B * 0.21 : 0);
          const vz = zs * 0.78;
          const vr = kind === 'in' ? valveR.in : valveR.ex;
          const vg = vp.sub();
          vg.position.set(vx, seatY, vz);
          vp.add(new THREE.CylinderGeometry(vr, vr * 0.45, 3.2, n(18)), kind === 'in' ? 'steel' : 'darkSteel', { parent: vg, pos: [0, 1.6, 0] });
          vp.add(new THREE.CylinderGeometry(3, 3, stemLen, 8), 'steel', { parent: vg, pos: [0, 3 + stemLen / 2, 0] });
          const sg = sp.sub();
          sg.position.set(vx, seatY, vz);
          const springBase = headH * 0.45;
          const springLen = stemLen - springBase - 4;
          const spring = sp.add(springGeom(vr * 0.62, 2.6, springLen, 6, 6), 'steel', { parent: sg, pos: [0, springBase, 0] });
          const ret = sp.add(new THREE.CylinderGeometry(vr * 0.7, vr * 0.55, 3, n(14)), 'darkSteel', { parent: sg, pos: [0, springBase + springLen, 0] });
          const tg = tp.sub();
          tg.position.set(vx, seatY, vz);
          tp.add(new THREE.CylinderGeometry(vr * 0.75, vr * 0.75, 8, n(16)), 'aluDark', { parent: tg, pos: [0, stemLen + 7, 0] });
          spring.userData.keep = true;
          ret.userData.keep = true;
          anim.valves.push({ c, kind, vg, sg, tg, spring, ret, springLen, springBase });
        }
      }
    }
    // buji / enjektör / kızdırma bujisi
    const plugY = deck + gasketT + 4;
    if (!diesel) {
      const bj = M.part(`buji${ri}`, 'Bujiler', 'Sıkıştırılmış hava-yakıt karışımını kıvılcımla tutuşturur (benzinli motor).', rowDir(row.angle, 170), { parent: fr });
      for (const c of cyls) {
        bj.add(new THREE.CylinderGeometry(4.5, 3, 10, 10), 'steel', { pos: [c.x, plugY + 5, 0], parent: bj.group });
        bj.add(new THREE.CylinderGeometry(6, 6, 7, 6), 'darkSteel', { pos: [c.x, plugY + 14, 0] });
        bj.add(new THREE.CylinderGeometry(5, 5, headH * 0.9, 12), 'ceramic', { pos: [c.x, plugY + 18 + headH * 0.45, 0] });
      }
    }
    if (e.injection && !/port enjeksiyon/i.test(e.injection) || diesel) {
      const inj = M.part(`enjektor${ri}`, diesel ? 'Enjektörler (common-rail)' : 'Enjektörler (direkt)', diesel ? 'Yakıtı çok yüksek basınçla (≈2000 bar) doğrudan yanma odasına püskürtür.' : 'Benzini doğrudan silindire püskürtür (direkt enjeksiyon).', rowDir(row.angle, 150, -30), { parent: fr });
      for (const c of cyls) {
        const g = inj.sub();
        if (diesel) { g.position.set(c.x, plugY + 2, 0); } else { g.position.set(c.x, plugY + 2, -B * 0.42); g.rotation.x = -0.9; }
        inj.add(new THREE.CylinderGeometry(3, 2, 10, 10), 'darkSteel', { parent: g, pos: [0, 5, 0] });
        inj.add(new THREE.CylinderGeometry(7, 7, headH * 0.8, 12), 'black', { parent: g, pos: [0, 10 + headH * 0.4, 0] });
        inj.add(new THREE.BoxGeometry(14, 10, 14), 'black', { parent: g, pos: [0, 12 + headH * 0.8, 0] });
      }
    }
    if (diesel) {
      const gp = M.part(`kizdirma${ri}`, 'Kızdırma bujileri', 'Soğuk çalıştırmada yanma odasını ısıtır; dizel yakıt sıkıştırma sıcaklığıyla kendiliğinden tutuşur.', rowDir(row.angle, 160, 30), { parent: fr });
      for (const c of cyls) {
        const g = gp.sub();
        g.position.set(c.x + B * 0.22, plugY + 2, B * 0.1);
        g.rotation.z = 0.35;
        gp.add(new THREE.CylinderGeometry(2.4, 2.4, headH, 8), 'steel', { parent: g, pos: [0, headH / 2, 0] });
        gp.add(new THREE.CylinderGeometry(5, 5, 6, 6), 'darkSteel', { parent: g, pos: [0, headH + 2, 0] });
      }
    }
  });

  // ---------- Zamanlama zinciri ----------
  const chainX = xMax + 14;
  const crankSprR = 0.25 * B + 6;
  const camSprR = crankSprR * 2;
  const tm = M.part('zamanlama', 'Zamanlama zinciri ve dişlileri', 'Krank dişlisi (z) eksantrik dişlilerini (2z) zincirle döndürür: eksantrikler krankın yarı hızında döner.', [90, 0, 0]);
  const chainCircles = [{ y: 0, z: 0, r: crankSprR }];
  const sprZ = Math.round((2 * crankSprR) / 4);
  const crankSpr = tm.sub();
  crankSpr.position.x = chainX;
  tm.add(gearGeomX(4, sprZ, 9, { flank: 2 }), 'steel', { parent: crankSpr });
  const camSprs = [];
  e.rows.forEach((row, ri) => {
    for (const zs of [-camZ, camZ]) {
      const a = row.angle * D2R;
      const y = camY * Math.cos(a) - zs * Math.sin(a);
      const z = camY * Math.sin(a) + zs * Math.cos(a);
      chainCircles.push({ y, z, r: camSprR });
      const g = tm.sub();
      g.position.set(chainX, y, z);
      tm.add(gearGeomX(4, sprZ * 2, 9, { flank: 2 }), 'steel', { parent: g });
      camSprs.push(g);
    }
  });
  // dışbükey sıralama (merkez etrafında açıya göre)
  const cy0 = chainCircles.reduce((s, c) => s + c.y, 0) / chainCircles.length;
  const cz0 = chainCircles.reduce((s, c) => s + c.z, 0) / chainCircles.length;
  chainCircles.sort((p, q) => Math.atan2(q.z - cz0, q.y - cy0) - Math.atan2(p.z - cz0, p.y - cy0));
  const path = beltPath(chainCircles, 3);
  const sampler = pathSampler(path);
  const linkPitch = 8;
  const nLinks = Math.floor(sampler.total / linkPitch);
  const linkGeom = new THREE.BoxGeometry(10, 2.6, linkPitch * 0.85);
  const links = new THREE.InstancedMesh(linkGeom, tm.mat('darkSteel'), nLinks);
  links.userData.partId = 'zamanlama';
  tm.group.add(links);
  anim.chain = { links, sampler, nLinks, linkPitch, x: chainX, step: sampler.total / nLinks };
  anim.crankSpr = crankSpr;
  anim.camSprs = camSprs;

  // ---------- Yağ karteri ve yağ pompası ----------
  const panY = -cwR - 14;
  if (withAux) {
    if (e.layout === 'X') {
      // X dizilimde alt sıralar karterin yerinde: kuru karter — yağ ayrı tanka emilip basınçla geri gönderilir
      const tk = M.part('karter', 'Kuru karter yağ tankı', 'Alt silindir sıraları karterin yerinde olduğundan yağ, emme pompalarıyla motorun dışındaki tanka alınır ve basınç pompasıyla yataklara geri gönderilir (kuru karter).', [160, 0, 0], { ghost: 0.35 });
      tk.add(new THREE.CylinderGeometry(B * 0.55, B * 0.55, deck * 1.4, n(24)), 'aluDark', { pos: [xMax + B * 0.9, 0, 0] });
      tk.add(new THREE.CylinderGeometry(B * 0.12, B * 0.12, B * 0.25, n(12)), 'black', { pos: [xMax + B * 0.9, deck * 0.75, 0] });
    } else {
      const pan = M.part('karter', 'Yağ karteri', 'Motorun altındaki yağ haznesi; yağ pompası yağı buradan emer.', [0, -120, 0], { ghost: 0.25 });
      pan.add(new THREE.BoxGeometry(lenX + 30, 60, Math.max(B * 1.7, 2 * cwR + 30)), 'aluDark', { pos: [0, panY - 10, 0] });
    }
    const op = M.part('yagpompasi', 'Yağ pompası', 'Krank milinden tahrik edilen dişli pompa; yağı basınçla yataklara ve kam millerine gönderir.', [60, -90, 0]);
    const g1 = op.sub();
    const g2 = op.sub();
    const pz = 9;
    const pm = 3;
    const rp = (pm * pz) / 2;
    g1.position.set(xMax - 10, panY + 12, -rp);
    g2.position.set(xMax - 10, panY + 12, rp);
    op.add(gearGeomX(pm, pz, 14, { flank: 3 }), 'steel', { parent: g1 });
    op.add(gearGeomX(pm, pz, 14, { flank: 3 }), 'steel', { parent: g2 });
    g2.rotation.x = Math.PI / pz;
    op.add(new THREE.BoxGeometry(18, rp * 2.8, rp * 5), 'aluDark', { pos: [xMax - 22, panY + 12, 0] });
    anim.pump = [g1, g2];
  }

  // ---------- Aşırı doldurma: turbo(lar) veya mekanik kompresör ----------
  if (withAux && e.aspiration === 'turbo') {
    const nT = Math.max(1, e.turboCount || 1);
    for (let t = 0; t < nT; t++) {
      // Turbo, egzoz tarafında (sıra +z yönü); V/W'de bankların dışında
      const ri = e.rows.length === 1 ? 0 : t % 2 === 0 ? 0 : e.rows.length - 1;
      const ang = e.rows[ri].angle;
      const out = ang === 0 ? 1 : Math.sign(ang);
      const along = nT > 2 ? (t < nT / 2 ? -1 : 1) * lenX * 0.22 : 0;
      const a = ang * D2R;
      const ly = deck * 0.98;
      const lz = out * (B * 1.4 + 45);
      const pos = [along, ly * Math.cos(a) - lz * Math.sin(a) * (ang === 0 ? 1 : 0.35), ly * Math.sin(a) + lz * Math.cos(a)];
      if (ang !== 0) { pos[1] = deck * 0.6; pos[2] = out * (deck * 0.95 + 60); }
      const tr = M.part(`turbo${t}`, 'Turbo şarj ünitesi', 'Egzoz gazı türbin çarkını döndürür; aynı mildeki kompresör çarkı emme havasını sıkıştırır (dakikada 200.000 devire kadar).', [0, 0, out * 140], { pos });
      const R = 0.42 * B;
      tr.add(voluteGeomX(R, R * 0.45), 'castIron', { pos: [-R * 0.9, 0, 0] });
      const cmp = voluteGeomX(R * 1.05, R * 0.5);
      tr.add(cmp, 'alu', { pos: [R * 0.9, 0, 0] });
      tr.add(cylX(R * 0.55, R * 1.1, n(18)), 'darkSteel');
      const wg = tr.sub();
      wg.position.x = -R * 0.9;
      tr.add(bladeWheelX(R * 0.62, R * 0.15, 11, R * 0.35, 0.5), 'steel', { parent: wg });
      const cg = tr.sub();
      cg.position.x = R * 0.9;
      tr.add(bladeWheelX(R * 0.68, R * 0.14, 12, R * 0.4, -0.5), 'alu', { parent: cg });
      tr.add(cylX(3, R * 2.2, 8), 'steel', { parent: wg, pos: [R * 0.9, 0, 0] });
      anim.wheels.push(wg, cg);
      // wastegate: kapak + aktüatör kutusu + çubuk
      const gate = M.part(`wastegate${t}`, 'Wastegate (atık gaz kapağı)', 'Şarj basıncı hedefe ulaşınca egzozun bir kısmını türbinin yanından geçirerek turbo hızını sınırlar.', [0, 60, out * 160], { pos });
      gate.add(new THREE.CylinderGeometry(R * 0.32, R * 0.32, R * 0.5, n(16)), 'brass', { pos: [R * 0.9, R * 1.25, 0] });
      gate.add(new THREE.CylinderGeometry(1.8, 1.8, R * 1.9, 6), 'steel', { pos: [0, R * 1.1, 0], rot: [0, 0, Math.PI / 2] });
      gate.add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, 4, n(12)), 'darkSteel', { pos: [-R * 0.9, R * 0.95, 0] });
    }
  } else if (withAux && e.aspiration === 'supercharger') {
    const sc = M.part('kompresor', 'Mekanik kompresör (Roots)', 'Krank milinden kayışla döner; iki loblu rotor havayı emme manifolduna basar.', [0, 150, 0]);
    // V vadisinin üstünde: banklar ±açıyla eğik olduğundan yükseklik cos(açı) ile azalır
    const va = Math.max(...e.rows.map(rw => Math.abs(rw.angle))) * D2R;
    const hy = (deck + gasketT + headH * 0.35) * Math.cos(va) + B * 0.35;
    sc.add(new THREE.BoxGeometry(lenX * 0.8, B * 0.7, B * 1.0), 'alu', { pos: [0, hy, 0] });
    for (const s of [-1, 1]) {
      const g = sc.sub();
      g.position.set(0, hy, s * B * 0.22);
      const lobes = new THREE.Shape();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const rr = B * 0.13 + B * 0.07 * Math.cos(3 * a);
        if (i === 0) lobes.moveTo(rr * Math.cos(a), rr * Math.sin(a)); else lobes.lineTo(rr * Math.cos(a), rr * Math.sin(a));
      }
      const lg = new THREE.ExtrudeGeometry(lobes, { depth: lenX * 0.75, bevelEnabled: false });
      lg.translate(0, 0, -lenX * 0.375);
      lg.rotateY(Math.PI / 2);
      sc.add(lg, 'steel', { parent: g });
      g.userData.dir = s;
      anim.wheels.push(g);
    }
    anim.roots = true;
  }

  // ---------- Manifoldlar (görsel) ----------
  if (withAux) {
    e.rows.forEach((row, ri) => {
      const fr = rowFrames[ri];
      const cyls = L.filter(c => c.row === ri);
      const im = M.part(`emmeman${ri}`, 'Emme manifoldu', 'Havayı (turbolu motorda sıkıştırılmış havayı) silindirlere dağıtan borular.', rowDir(row.angle, 40, -120), { parent: fr, ghost: 0.5 });
      const ex = M.part(`egzozman${ri}`, 'Egzoz manifoldu', 'Silindirlerden çıkan sıcak gazı toplayıp turboya / egzoz hattına iletir.', rowDir(row.angle, 40, 120), { parent: fr, ghost: 0.6 });
      const yRun = deck + gasketT + headH * 0.42;
      for (const c of cyls) {
        const ri1 = im.add(new THREE.CylinderGeometry(B * 0.13, B * 0.13, B * 0.7, n(12)), 'black', { pos: [c.x, yRun, -B * 1.1] });
        ri1.rotation.x = Math.PI / 2;
        const re = ex.add(new THREE.CylinderGeometry(B * 0.12, B * 0.12, B * 0.6, n(12)), 'castIron', { pos: [c.x, yRun - 6, B * 1.05] });
        re.rotation.x = Math.PI / 2;
      }
      const span = Math.max(...cyls.map(c => c.x)) - Math.min(...cyls.map(c => c.x)) + B;
      const xm = (Math.max(...cyls.map(c => c.x)) + Math.min(...cyls.map(c => c.x))) / 2;
      im.add(cylX(B * 0.28, span, n(18)), 'black', { pos: [xm, yRun + 8, -B * 1.55] });
      ex.add(cylX(B * 0.16, span * 0.9, n(14)), 'castIron', { pos: [xm, yRun - 14, B * 1.45] });
    });
  }

  // ---------- Güncelleme (simülasyonla senkron) ----------
  let wheelAngle = 0;
  function update({ theta = 0, load = 0.5, running = true, phase = true, turboSpeed = 0, dt = 0.016 } = {}) {
    const th = wrap360(theta);
    crankG.rotation.x = th * D2R;
    flyG.rotation.x = th * D2R;
    crankSpr.rotation.x = th * D2R;
    for (const g of camSprs) g.rotation.x = (theta / 2) * D2R;
    for (const a of anim.cyl) {
      const alpha = cycleAngle(theta, a.c.offset);
      const cs = crankSlider(r, l, alpha);
      a.pg.position.y = cs.pistonY;
      a.rg.position.y = cs.pistonY;
      a.pinG.position.y = cs.pistonY;
      for (const g of [a.rodG, a.capG, a.brgG]) {
        g.position.y = cs.pinY;
        g.position.z = cs.pinZ;
        g.rotation.x = cs.rodAngle;
      }
      const top = cs.pistonY + compH;
      const h = Math.max(0.5, deck - top + 2);
      a.gasMesh.scale.y = h;
      a.gasMesh.position.y = top + h / 2;
      const st = strokeIndex(alpha);
      const since = wrap360(alpha - 360);
      const m = a.gasMat;
      if (phase) {
        m.color.copy(STROKE_COL[st]);
        const flash = running && load > 0.02 && st === 2 && since < 45 ? 1 - since / 45 : 0;
        if (flash > 0) m.color.lerp(FLASH, flash * 0.8);
        m.opacity = m.userData.baseOpacity * (0.55 + 0.45 * (st === 2 ? 1 : 0.7));
        a.gasMesh.visible = true;
      } else a.gasMesh.visible = false;
    }
    for (const g of anim.cams) g.rotation.x = (theta / 2) * D2R;
    for (const v of anim.valves) {
      const alpha = cycleAngle(theta, v.c.offset);
      const lift = v.kind === 'in' ? intakeLift(e.valves, alpha) : exhaustLift(e.valves, alpha);
      v.vg.position.y = deck + gasketT + 2 - lift;
      v.tg.position.y = deck + gasketT + 2 - lift;
      // yay sıkışır: alt uç sabit, üst uç supapla iner
      const k = (v.springLen - lift) / v.springLen;
      v.spring.scale.y = k;
      v.ret.position.y = v.springBase + v.springLen - lift;
    }
    // zincir
    const ch = anim.chain;
    const s0 = th * D2R * crankSprR;
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3(1, 1, 1);
    const ax = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < ch.nLinks; i++) {
      const p = ch.sampler.at(s0 + i * ch.step);
      pos.set(ch.x, p.y, p.z);
      q.setFromAxisAngle(ax, Math.PI / 2 - p.ang + Math.PI);
      mtx.compose(pos, q, scl);
      ch.links.setMatrixAt(i, mtx);
    }
    ch.links.instanceMatrix.needsUpdate = true;
    for (const [i, g] of anim.pump.entries()) g.rotation.x = (i === 0 ? 1 : -1) * th * D2R * 1.1 + (i === 1 ? Math.PI / 9 : 0);
    // turbo / kompresör dönüşü (görsel olarak yavaşlatılmış)
    wheelAngle += turboSpeed * dt;
    for (const g of anim.wheels) g.rotation.x = anim.roots ? (g.userData.dir || 1) * th * D2R * 2.5 : wheelAngle;
    if (extraUpdate) extraUpdate({ theta, load, running });
  }

  // Ek parçalar (ör. hibritte elektrik motoru) — kendi güncelleme fonksiyonunu döndürür
  const extraUpdate = extra ? extra(M, { d, xMin, xMax, flyR, panY, webT, cwR }) : null;
  M.finish();
  update({ theta: 0 });
  return { root: M.root, parts: M.parts, update, dims: d };
}
