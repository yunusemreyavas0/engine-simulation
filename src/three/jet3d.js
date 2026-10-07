// Turbofan jet motorunun prosedürel 3D modeli (mm). Eksen X (hava +X yönünde akar), Y yukarı.
// Parçalar: nasel, burun konisi, geniş kirişli burulmuş fan kanatları, çıkış yönlendirici kanatlar (OGV), booster (AB kompresörü),
// 9 kademeli YB kompresörü (rotor + stator), halka yanma odası (yakıt enjektörleri, ateşleyiciler, alev), YB türbini, 4 kademeli AB türbini,
// iç içe iki mil (N1, N2), çekirdek kovanı, egzoz konisi ve nozullar, aksesuar dişli kutusu + marş motoru + yağ tankı, pilon.
// Simülasyonla eş zamanlı: N1 grubu (fan, booster, AB türbini, AB mili) ve N2 grubu (YB kompresörü, YB türbini, YB mili, dişli kutusu).
import { THREE, ModelBuilder } from './viewer.js';
import { merge, cylX, gearGeomX } from './shapes.js';
import { PROFILE } from '../render/jetSection.js';

const TAU = Math.PI * 2;

const lerp = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
};

// Eksen X etrafında döndürülmüş yüzey: pts = [[x, r], ...] (mm)
function latheX(pts, seg) {
  const g = new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(Math.max(0.01, r), x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
}

// Bir kanat sırasını tek geometride birleştir: n kanat, kök/uç yarıçapı, kiriş, kalınlık, açı (kaçıklık), burulma
function bladeRow(n, rIn, rOut, chord, thick, stagger, twist = 0, sections = 4) {
  const geoms = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    for (let k = 0; k < sections; k++) {
      const t0 = k / sections;
      const t1 = (k + 1) / sections;
      const rm = rIn + (rOut - rIn) * (t0 + t1) / 2;
      const b = new THREE.BoxGeometry(chord * (1 - 0.15 * t0), (rOut - rIn) / sections + 0.5, thick);
      b.rotateY(stagger + twist * (t0 + t1) / 2);
      b.translate(0, rm, 0);
      b.rotateX(a);
      geoms.push(b);
    }
  }
  return merge(geoms);
}

// Geniş kirişli fan kanadı: kökten uca kesitler (ince elips "kanat profili"), burulma kökte ≈ 60°, uçta ≈ 25°
function fanBlade(rIn, rOut, chord, q) {
  const ns = q === 'high' ? 12 : 7;
  const np = q === 'high' ? 14 : 8;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= ns; i++) {
    const t = i / ns;
    const r = rIn + (rOut - rIn) * t;
    const c = chord * (0.85 + 0.35 * Math.sin(t * Math.PI * 0.9)); // geniş kiriş, ortada en geniş
    const th = c * (0.09 - 0.06 * t);
    const beta = (60 - 35 * t) * (Math.PI / 180);
    const sweep = 0.12 * c * t * t; // uç geri süpürme
    for (let j = 0; j < np; j++) {
      const u = (j / np) * TAU;
      const px = (c / 2) * Math.cos(u);
      const pz = (th / 2) * Math.sin(u) + 0.04 * c * (1 - (2 * px / c) ** 2); // kamburluk
      pos.push(px * Math.cos(beta) - pz * Math.sin(beta) + sweep, r, px * Math.sin(beta) + pz * Math.cos(beta));
    }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < np; j++) {
    const a = i * np + j;
    const b = i * np + ((j + 1) % np);
    idx.push(a, b, a + np, b, b + np, a + np);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTurbofan3D(J, { quality = 'high' } = {}) {
  const M = new ModelBuilder({ quality });
  const n = k => M.n(k);
  const hq = M.q === 'high';
  const Rn = (J.fanDiameter * 1000) / 2 / 0.885; // nasel dış yarıçapı (fan ucu = 0,885·Rn)
  const L = J.length * 1000 * 1.05;
  const X = x => x * L;
  const P = (prof, xa, xb, steps = 30) => {
    const out = [];
    for (let i = 0; i <= steps; i++) { const x = xa + ((xb - xa) * i) / steps; out.push([X(x), lerp(prof, x) * Rn]); }
    return out;
  };
  const seg = n(64);
  const anim = { n1: [], n2: [], flame: null };
  // ---------- Nasel (dış kaporta + fan kasası) ----------
  const nac = M.part('nasel', 'Nasel (motor kaportası) ve fan kasası', 'Motoru saran aerodinamik kaporta. Giriş dudağı havayı fana düzgün yönlendirir; fan kasası kopan bir kanadı içeride tutacak kadar güçlü (Kevlar sargılı) yapılır.', [0, 0, -900], { ghost: 0.22 });
  const outer = P(PROFILE.nacOut, 0, 0.62);
  const inner = P(PROFILE.nacIn, 0, 0.62).reverse();
  nac.add(latheX([...outer, ...inner, outer[0]], seg), 'alu:ds');
  // ---------- Burun konisi + fan ----------
  const fanP = M.part('fan', `Fan (${J.fanBlades} geniş kirişli kanat)`, `Çapı ${fmtm(J.fanDiameter)} m. Havanın ≈ ${Math.round((J.bypassRatio / (1 + J.bypassRatio)) * 100)}%'ini çekirdeğin etrafından arkaya iter ve itkinin çoğunu üretir. Kanatlar kökten uca burulmuştur: uçta çevresel hız (≈ 430 m/s) kökten çok daha yüksektir.`, [-500, 0, 0]);
  const g1 = fanP.sub();
  anim.n1.push(g1);
  const fx = X(0.1);
  const bl = fanBlade(0.2 * Rn, 0.882 * Rn, 0.2 * Rn, M.q);
  for (let i = 0; i < J.fanBlades; i++) { const m = fanP.add(bl.clone(), 'forged', { parent: g1, pos: [fx, 0, 0] }); m.rotation.x = (i / J.fanBlades) * TAU; m.userData.keep = true; }
  bl.dispose();
  fanP.add(latheX([[X(0.075), 0.2 * Rn], [X(0.125), 0.205 * Rn]], seg), 'forged', { parent: g1 }); // fan diski
  const sp = M.part('spinner', 'Burun konisi (spinner)', 'Fanla birlikte döner; havayı fan kanatlarının köküne düzgün yönlendirir ve buzlanmayı azaltır.', [-700, 0, 0]);
  const gs = sp.sub();
  anim.n1.push(gs);
  sp.add(latheX(P(PROFILE.hub, 0.012, 0.095, 16), seg), 'steel', { parent: gs });
  // ---------- OGV (baypas kanalındaki sabit kanatlar) ----------
  const ogv = M.part('ogv', 'Çıkış yönlendirici kanatlar (OGV)', 'Fan havasının dönme hareketini düzeltip eksenel akışa çevirir; böylece itkiye katkı artar. Aynı zamanda çekirdeği naselle bağlayan taşıyıcıdır.', [0, 0, 0]);
  const ox = X(0.21);
  ogv.add(bladeRow(hq ? 40 : 24, lerp(PROFILE.cowl, 0.21) * Rn, lerp(PROFILE.nacIn, 0.21) * Rn, 0.05 * Rn, 6, 0.15, 0, 1), 'aluDark', { pos: [ox, 0, 0] });
  // ---------- Çekirdek kovanı ----------
  const cowl = M.part('cekirdek', 'Çekirdek kovanı', 'Baypas havası ile sıcak çekirdek akışını ayıran iç kaporta; içinde kompresör, yanma odası ve türbinler bulunur.', [0, 0, 700], { ghost: 0.25 });
  const cOut = P(PROFILE.cowl, 0.18, 0.86);
  const cIn = P(PROFILE.casing, 0.18, 0.86).reverse();
  cowl.add(latheX([...cOut, ...cIn, cOut[0]], seg), 'aluDark:ds');
  // ---------- Booster (AB kompresörü) ----------
  const boo = M.part('booster', `Booster — alçak basınç kompresörü (${J.boosterStages} kademe)`, 'Fanla aynı milde (N1) döner; çekirdeğe giren havayı ilk olarak sıkıştırır. Her kademe bir dönen (rotor) ve bir sabit (stator) kanat sırasıdır.', [-200, 0, 450]);
  const gb = boo.sub();
  anim.n1.push(gb);
  for (let k = 0; k < J.boosterStages; k++) {
    const x = 0.2 + k * 0.025;
    const rI = lerp(PROFILE.hub, x) * Rn;
    const rO = lerp(PROFILE.casing, x) * Rn;
    boo.add(bladeRow(hq ? 60 : 30, rI, rO - 2, 0.035 * Rn, 4, 0.7, -0.3), 'steel', { parent: gb, pos: [X(x), 0, 0] });
    boo.add(cylX(rI, 0.02 * Rn, seg), 'darkSteel', { parent: gb, pos: [X(x), 0, 0] });
    boo.add(bladeRow(hq ? 70 : 34, rI, rO - 2, 0.025 * Rn, 3, -0.5, 0, 1), 'aluDark', { pos: [X(x + 0.012), 0, 0] });
  }
  // ---------- YB kompresörü ----------
  const hpc = M.part('hpc', `Yüksek basınç kompresörü (${J.hpcStages} kademe, basınç oranı ≈ ${Math.round(J.piHpc)})`, 'N2 milinde çok hızlı döner (≈ 15 000 d/dk). Kanatlar arkaya doğru kısalır: hava sıkıştıkça hacmi azalır. Çıkışta hava ≈ 30 kat sıkışmış ve ≈ 600 °C ısınmıştır.', [0, 400, 0]);
  const g2c = hpc.sub();
  anim.n2.push(g2c);
  const hps = M.part('hpcstator', 'YB kompresörü stator kanatları', 'Rotorların arasındaki sabit kanatlar: hızlanan havayı yavaşlatıp basınca çevirir ve sonraki rotora doğru açıyla yönlendirir. Ön sıralar uçuşta açısı ayarlanabilir (değişken statorlar).', [0, 520, 0]);
  for (let k = 0; k < J.hpcStages; k++) {
    const x = 0.3 + (k * 0.19) / J.hpcStages;
    const rI = lerp(PROFILE.hub, x) * Rn;
    const rO = lerp(PROFILE.casing, x) * Rn;
    hpc.add(bladeRow(hq ? 50 : 24, rI, rO - 2, 0.022 * Rn, 3, 0.65, -0.2, 2), 'steel', { parent: g2c, pos: [X(x), 0, 0] });
    hpc.add(cylX(rI, 0.018 * Rn, seg), 'forged', { parent: g2c, pos: [X(x), 0, 0] });
    hps.add(bladeRow(hq ? 60 : 30, rI, rO - 2, 0.016 * Rn, 2.5, -0.55, 0, 1), 'aluDark', { pos: [X(x + 0.01), 0, 0] });
  }
  // ---------- Yanma odası ----------
  const comb = M.part('yanma', 'Halka yanma odası', 'Sıkışmış havanın bir kısmı yakıtla karışıp yanar (≈ 2000 °C); geri kalan hava gömlekteki deliklerden girip gazı türbinin dayanabileceği sıcaklığa soğutur.', [0, -400, 0], { ghost: 0.5 });
  const cx0 = X(0.52);
  const cx1 = X(0.6);
  const rc = lerp(PROFILE.casing, 0.56) * Rn;
  const rh = lerp(PROFILE.hub, 0.56) * Rn;
  comb.add(latheX([[cx0, rh + 6], [cx0 + 20, rc - 6], [cx1, rc - 10], [cx1, rh + 10], [cx0, rh + 6]], seg), 'steel:ds');
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: new THREE.Color(0xff6a20), emissiveIntensity: 0, transparent: true, opacity: 0.55, depthWrite: false });
  flameMat.userData.emissiveBase = 0xff6a20;
  flameMat.userData.phaseGlow = true;
  const flame = new THREE.Mesh(latheX([[cx0 + 25, rh + 14], [cx0 + 50, (rh + rc) / 2 + 8], [cx1 - 10, (rh + rc) / 2], [cx1 - 10, rh + 16]], seg), flameMat);
  flame.userData.partId = 'yanma';
  comb.group.add(flame);
  anim.flame = flameMat;
  const inj = M.part('enjektor', 'Yakıt enjektörleri (20) ve ateşleyiciler', 'Enjektörler yakıtı ince sis halinde püskürtür; çalıştırma sırasında iki ateşleyici (buji gibi) kıvılcımla alevi başlatır, sonra alev kendi kendine sürer.', [0, -520, 0]);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const r = (rh + rc) / 2;
    const m = inj.add(cylX(5, 50, 8), 'brass', { pos: [cx0 - 10, r * Math.cos(a), r * Math.sin(a)] });
    void m;
  }
  for (const a of [0.6, -0.6]) inj.add(new THREE.CylinderGeometry(6, 6, 70, 8), 'ceramic', { pos: [cx0 + 40, (rc + 30) * Math.cos(a), (rc + 30) * Math.sin(a)], rot: [a, 0, 0] });
  // ---------- Türbinler ----------
  const hpt = M.part('hpt', 'Yüksek basınç türbini (1 kademe)', 'En sıcak gazla (≈ 1350 °C) karşılaşır; tek kristal süper alaşım kanatlar içinden soğutma havası geçer. Ürettiği güç YB kompresörünü döndürür.', [0, 300, -300]);
  const g2t = hpt.sub();
  anim.n2.push(g2t);
  const xt = 0.635;
  const rIt = lerp(PROFILE.hub, xt) * Rn;
  const rOt = lerp(PROFILE.casing, xt) * Rn;
  hpt.add(bladeRow(hq ? 70 : 36, rIt, rOt - 2, 0.03 * Rn, 5, -0.9, 0.2, 2), 'castIron', { parent: g2t, pos: [X(xt), 0, 0] });
  hpt.add(cylX(rIt, 0.025 * Rn, seg), 'forged', { parent: g2t, pos: [X(xt), 0, 0] });
  hpt.add(bladeRow(hq ? 40 : 24, rIt, rOt - 2, 0.03 * Rn, 6, 0.8, 0, 1), 'aluDark', { pos: [X(0.62), 0, 0] }); // giriş yönlendiricisi (NGV)
  const lpt = M.part('lpt', `Alçak basınç türbini (${J.lptStages} kademe)`, 'Gazın kalan enerjisinin çoğunu alır ve uzun AB mili üzerinden fanı ve booster\'ı döndürür. Fan büyük güç istediği için çok kademelidir.', [300, 0, -400]);
  const g1t = lpt.sub();
  anim.n1.push(g1t);
  for (let k = 0; k < J.lptStages; k++) {
    const x = 0.665 + k * 0.03;
    const rI = lerp(PROFILE.hub, x) * Rn;
    const rO = lerp(PROFILE.casing, x) * Rn;
    lpt.add(bladeRow(hq ? 60 : 30, rI, rO - 2, 0.03 * Rn, 4, 0.7, 0, 1), 'aluDark', { pos: [X(x), 0, 0] });
    lpt.add(bladeRow(hq ? 70 : 34, rI, rO - 2, 0.028 * Rn, 4, -0.8, 0.25, 2), 'castIron', { parent: g1t, pos: [X(x + 0.013), 0, 0] });
    lpt.add(cylX(rI, 0.02 * Rn, seg), 'forged', { parent: g1t, pos: [X(x + 0.013), 0, 0] });
  }
  // ---------- Miller ----------
  const lps = M.part('abmil', 'Alçak basınç mili (N1)', `Fanı, booster'ı ve AB türbinini birbirine bağlayan uzun, ince mil (en çok ≈ ${J.n1Max} d/dk). YB milinin içinden geçer.`, [0, -250, 0]);
  const g1s = lps.sub();
  anim.n1.push(g1s);
  lps.add(cylX(0.045 * Rn, X(0.7), n(24)), 'steel', { parent: g1s, pos: [X(0.45), 0, 0] });
  const hps2 = M.part('ybmil', 'Yüksek basınç mili (N2)', `YB kompresörünü YB türbinine bağlayan kısa, içi boş mil (en çok ≈ ${J.n2Max} d/dk). İki mil farklı hızlarda döner: her bölüm kendi en verimli hızında çalışır.`, [0, -150, 0]);
  const g2s = hps2.sub();
  anim.n2.push(g2s);
  hps2.add(cylX(0.09 * Rn, X(0.36), n(24), true), 'darkSteel:ds', { parent: g2s, pos: [X(0.47), 0, 0] });
  // ---------- Egzoz konisi ve nozullar ----------
  const ex = M.part('egzoz', 'Egzoz konisi ve çekirdek nozulu', 'Türbinden çıkan sıcak gaz nozulda hızlanıp (≈ 450 m/s) itki üretir. Koni akışı düzenler; nozul alanı motorun çalışma noktasını belirler.', [500, 0, 0]);
  ex.add(latheX(P(PROFILE.hub, 0.78, 0.97, 16), seg), 'castIron');
  // ---------- Aksesuar dişli kutusu, marş motoru, yağ tankı ----------
  const agb = M.part('dislikutusu', 'Aksesuar dişli kutusu', 'YB milinden eğik bir mille güç alır; yakıt pompasını, yağ pompasını, jeneratörü ve hidrolik pompayı döndürür. Çalıştırmada marş motoru bu kutu üzerinden YB milini çevirir.', [0, -350, 0]);
  const yb = -lerp(PROFILE.nacOut, 0.25) * Rn - 70;
  agb.add(new THREE.BoxGeometry(0.42 * Rn, 110, 220), 'aluDark', { pos: [X(0.27), yb, 0] });
  const gearG = [];
  for (let i = 0; i < 4; i++) {
    const g = agb.sub();
    g.position.set(X(0.2) + i * 0.1 * Rn, yb, 120);
    agb.add(gearGeomX(4, 18 + i * 4, 16, { flank: 2 }), 'steel', { parent: g });
    gearG.push(g);
  }
  anim.n2.push(...gearG.map((g, i) => ({ g, k: i % 2 ? -1 : 1 })));
  const st = M.part('mars', 'Hava türbinli marş motoru', 'Yardımcı güç ünitesinden (APU) gelen basınçlı hava küçük bir türbini döndürür; dişli kutusu üzerinden YB milini ≈ %25 devre çıkarır.', [0, -450, 200]);
  st.add(cylX(70, 180, n(20)), 'steel', { pos: [X(0.35), yb, -60] });
  const oil = M.part('yagtanki', 'Yağ tankı', 'Yatakları yağlayan ve soğutan yağın deposu; yağ, ısı değiştiricide yakıtla soğutulur.', [0, -400, -250]);
  oil.add(new THREE.CylinderGeometry(90, 90, 260, n(18)), 'aluDark', { pos: [X(0.17), yb + 40, -170], rot: [0, 0, Math.PI / 2] });
  // ---------- Pilon (kanada bağlantı) ----------
  const py = M.part('pilon', 'Pilon (kanat bağlantısı)', 'Motoru kanada asan taşıyıcı; yakıt, elektrik ve hidrolik hatları buradan geçer. İtki kuvveti bu bağlantılarla uçağa aktarılır.', [0, 500, 0], { ghost: 0.3 });
  py.add(new THREE.BoxGeometry(X(0.55), 0.35 * Rn, 120), 'aluDark', { pos: [X(0.42), Rn * 1.12, 0] });
  M.finish();
  function update({ a1 = 0, a2 = 0, t4 = 300, burning = false } = {}) {
    for (const g of anim.n1) g.rotation.x = a1;
    for (const g of anim.n2) {
      if (g.g) g.g.rotation.x = a2 * 0.5 * g.k;
      else g.rotation.x = a2;
    }
    if (anim.flame) anim.flame.emissiveIntensity = burning ? Math.min(3, Math.max(0, (t4 - 700) / 350)) : 0;
  }
  return { root: M.root, parts: M.parts, update };
}

function fmtm(v) { return String(v).replace('.', ','); }
