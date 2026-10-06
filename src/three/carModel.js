// Prosedürel yüksek kaliteli araç modeli (metre). Gövde, boyuna istasyonlardaki kesitlerden örülür (loft):
//  • alt gövde: süperelips kesitler; omuz çizgisi (ışık yakalayan kırım), içe eğik üst (tumblehome), içe çekik eşik,
//    tekerlek hizasında şişkin çamurluklar ve gerçek kemer boşlukları (siyah kemer içi kaplamalı)
//  • cam evi: içe eğimli kesitler, boyalı tavan, A/B/C direkleri, cam dibi çıtası; camın arkasında iç mekân (koltuk, gösterge, direksiyon)
//  • panel aralıkları (kapı, kaput, bagaj), ayrıntılı far/stop grupları (gündüz farı, projektör, LED şerit), petek ızgara, boş plaka
//  • ayrıntılı tekerlekler (carParts.js), yumuşak zemin gölgesi; vernikli metalik boya (ortam yansımasıyla) — logo/amblem yok
// Yerel eksen: ileri +X, yukarı +Y, sol +Z; arka aks merkezi orijinde. Oyunda grup Y'de döndürülür (ileri = −Z).
import { THREE } from './viewer.js';
import { BODY_PROFILES as TYPES, profileAt as interp } from '../../data/carStyles.js';
import { TAU, physical, std, loftGeometry, stripGeometry, buildWheel, honeycombTex, plateTex, aoTex } from './carParts.js';
import { buildF1Model } from './f1Model.js';

const N1 = 4.2; // yatay süperelips üssü (düz yanlar, belirgin kenar)
const N2 = 3.6; // düşey üs

// st: carStyleFor() çıktısı; q: 'high' | 'low'
export function buildCarModel(st, { quality = 'high', envMap = null, lightsOn = false } = {}) {
  if (st.type === 'f1') return buildF1Model(st, { quality, envMap, lightsOn });
  const q = quality;
  const hq = q === 'high';
  const T = TYPES[st.type] || TYPES.hatch;
  const H = st.height;
  const Wd = st.width;
  const xr = -st.rearOverhang;
  const xf = st.wheelbase + st.frontOverhang;
  const Lc = xf - xr;
  const R = st.wheelR;
  const clr = st.clearance;
  const sporty = st.type === 'supercar' || st.type === 'hyper' || st.type === 'coupe';
  const NS = hq ? 90 : 40; // istasyon sayısı
  const NP = hq ? 56 : 24; // kesit nokta sayısı
  const paint = physical(st.color, { envMap, envMapIntensity: 1.0 });
  const paintDS = paint.clone();
  paintDS.side = THREE.DoubleSide;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const axles = [0, st.wheelbase];
  const archR = R + 0.045;
  const flareAmt = sporty ? 0.045 : st.type === 'suv' ? 0.035 : 0.025;
  const halfW = u => (Wd / 2) * (1 - 0.2 * Math.abs(2 * u - 1) ** 5) * (1 - 0.05 * (u > 0.5 ? (u - 0.5) * 2 : 0)) / (1 + flareAmt * 0.6);
  const yIn = st.track / 2 - st.tireW * 0.62 - 0.04; // tekerlek yuvasının iç duvarı
  const smooth = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // gövde alt kenarı (tekerlek kemeri dahil) ve uçlarda yaklaşma açısı
  const endLift = x => { const u = (x - xr) / Lc; return clr + 0.1 * Math.max(0, 0.06 - u) / 0.06 + 0.08 * Math.max(0, u - 0.94) / 0.06; };
  const archZ = x => {
    let zb = 0;
    for (const ax of axles) { const d = Math.abs(x - ax); if (d < archR) zb = Math.max(zb, R + Math.sqrt(archR * archR - d * d) * 0.98); }
    return zb;
  };
  const bottom = x => Math.max(endLift(x), archZ(x));
  // Çamurluk tepesi tekerleğin üstünde kalmalı: alçak kaputlu gövdelerde yanlar kabarır (kaput ortası alçak kalır)
  const fenderBump = x => {
    let b = 0;
    for (const ax of axles) b = Math.max(b, Math.exp(-(((x - ax) / (archR * 1.45)) ** 2)) * Math.max(0, R + archR + 0.08 - interp(T.top, (ax - xr) / Lc) * H));
    return b;
  };
  const station = u => {
    const x = xr + u * Lc;
    const ztc = interp(T.top, u) * H;
    return { x, u, ztc, zt: ztc, w: halfW(u), fb: fenderBump(x), clrX: endLift(x), arch: archZ(x) };
  };
  // Kesitte yanal konuma göre üst ve alt sınır: üstte taç eğrisi + çamurluk kabarıklığı, altta tekerlek yuvası (yalnız yanlarda)
  const bounds = (S, y) => {
    const a = Math.min(1, Math.abs(y) / S.w);
    const zt = S.ztc - 0.045 * a * a * Math.min(1, (S.ztc - clr) / 0.5) + S.fb * smooth(0.42, 0.82, a);
    const zbN = Math.min(S.clrX, zt - 0.08);
    const well = S.arch > S.clrX ? smooth(yIn / S.w, (yIn + 0.06) / S.w, a) : 0;
    const zbW = Math.min(S.clrX + Math.max(0, S.arch - S.clrX) * well, zt - 0.06);
    return { zt, zb: zbN, zbW, zc: (zt + zbN) / 2, hz: (zt - zbN) / 2, well };
  };
  // Yan yüzey biçim çarpanı: üstte içe eğim, omuz kırımı, eşikte içe çekme, çamurluk şişkinliği
  const shapeY = (x, z, zc, hz) => {
    const rel = (z - zc) / hz;
    let f = 1;
    if (rel > 0.55) f *= 1 - 0.07 * ((rel - 0.55) / 0.45);
    f *= 1 + 0.014 * Math.exp(-(((rel - 0.38) / 0.07) ** 2));
    if (rel < -0.55) f *= 1 - 0.06 * ((-0.55 - rel) / 0.45);
    for (const ax of axles) {
      const bump = Math.exp(-(((x - ax) / (archR * 1.25)) ** 2));
      const hw = Math.max(0, Math.min(1, (z - R * 0.7) / (R * 0.8))) * Math.max(0, Math.min(1, (R * 2.5 - z) / (R * 0.7)));
      f *= 1 + flareAmt * bump * hw * (ax > 0 ? 0.8 : 1);
    }
    return f;
  };
  // Kesit noktası: halka parametresi t → [x, z, y]; dark = tekerlek yuvası içi
  const ringPoint = (S, t) => {
    const c = Math.cos(t);
    const s = Math.sin(t);
    let y = S.w * Math.sign(c) * Math.abs(c) ** (2 / N1);
    const B = bounds(S, y);
    let z;
    if (s >= 0) {
      // üst yarı: omuz biçimi yuvadan bağımsız; yalnız yan duvarın alt ucu kemerin üstüne çekilir
      const zN = B.zc + B.hz * s ** (2 / N2);
      const zW = B.zbW + (B.zt - B.zbW) * s ** 3;
      z = Math.max(zN, zW);
    } else {
      const zcL = Math.max(B.zc, B.zbW);
      z = zcL - (zcL - B.zbW) * (-s) ** (2 / N2);
    }
    y *= shapeY(S.x, z, B.zc, B.hz);
    return { p: [S.x, z, y], dark: s < -0.05 && B.well > 0.5 };
  };
  // z yüksekliğinde yan yüzeyin yarı genişliği
  const sideY = (u, z) => {
    const S = station(u);
    const B = bounds(S, S.w);
    const r = Math.max(-0.999, Math.min(0.999, (z - B.zc) / B.hz));
    const s = Math.sign(r) * Math.abs(r) ** (N2 / 2);
    const c = Math.sqrt(Math.max(0, 1 - s * s));
    return S.w * c ** (2 / N1) * shapeY(S.x, z, B.zc, B.hz);
  };
  // Omuz yüksekliği: yan yüzeyin üst kenarı (kemer hattı, far ve stop yüksekliği buna göre)
  const shoulder = u => { const S = station(u); const B = bounds(S, S.w); return B.zc + 0.6 * B.hz; };
  // y yanal konumunda üst yüzey yüksekliği (kaput/bagaj)
  const topZ = (u, y) => {
    const S = station(u);
    const c = Math.min(0.999, (Math.abs(y) / (S.w * 0.95)) ** (N1 / 2));
    const B = bounds(S, y);
    return B.zc + B.hz * Math.sqrt(1 - c * c) ** (2 / N2);
  };
  // ---------- Alt gövde ----------
  const secs = [];
  const cols = [];
  for (let i = 0; i <= NS; i++) {
    const S = station(i / NS);
    const sec = [];
    for (let j = 0; j < NP; j++) {
      const r = ringPoint(S, (j / NP) * TAU);
      sec.push(r.p);
      const k = r.dark ? 0.06 : 1; // tekerlek yuvası koyu
      cols.push(k, k, k);
    }
    secs.push(sec);
  }
  const lowerG = loftGeometry(secs);
  // köşe renkleri: başlık (kapak) noktaları için de beyaz ekle
  const vc = new Float32Array(lowerG.attributes.position.count * 3).fill(1);
  vc.set(cols);
  lowerG.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  const paintVC = paint.clone();
  paintVC.vertexColors = true;
  body.add(new THREE.Mesh(lowerG, paintVC));
  // ---------- Cam evi + tavan ----------
  const [urb, urt, uft, ufb] = T.gh;
  const glass = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: 0x0e151d, metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.9, envMap, envMapIntensity: 1.6, clearcoat: 1, depthWrite: false });
  const gsecs = [];
  const rsecs = [];
  const GN = hq ? 48 : 22;
  const GP = hq ? 18 : 8;
  for (let i = 0; i <= GN; i++) {
    const u = urb + (i / GN) * (ufb - urb);
    const x = xr + u * Lc;
    const zb = Math.min(shoulder(u) + 0.005, interp(T.top, u) * H - 0.012); // cam dibi kemer hattında
    let k;
    if (u < urt) k = Math.sin(((u - urb) / (urt - urb)) * Math.PI / 2);
    else if (u > uft) k = Math.cos(((u - uft) / (ufb - uft)) * Math.PI / 2);
    else k = 1;
    k = Math.max(0.02, k);
    const zr = zb + (H - zb) * k;
    const w0 = sideY(u, zb - 0.01) * 0.985;
    const w1 = halfW(u) * T.tw;
    const sec = [];
    const roof = [];
    for (let j = 0; j <= GP; j++) {
      const s = j / GP; // 0 sağ alt → 0,5 tepe → 1 sol alt
      const side = s < 0.5 ? 1 : -1;
      const ss = s < 0.5 ? s * 2 : (1 - s) * 2;
      const z = zb + (zr - zb) * Math.sin((ss * Math.PI) / 2) ** 0.7;
      const y = side * (w0 + (w1 - w0) * ss ** 1.6) * (ss > 0.97 ? (1 - (ss - 0.97) * 10) : 1);
      sec.push([x, z, y]);
      roof.push([x, z + 0.008, y * 1.003]);
    }
    gsecs.push(sec);
    if (u > urt - 0.02 && u < uft + 0.02) rsecs.push(roof.slice(Math.round(GP * 0.28), Math.round(GP * 0.72) + 1));
  }
  const glassMesh = new THREE.Mesh(loftGeometry(gsecs, false, true), glass);
  glassMesh.renderOrder = 2;
  body.add(glassMesh);
  if (rsecs.length > 2) body.add(new THREE.Mesh(loftGeometry(rsecs, false, false), st.type === 'ev' ? std(0x0d1117, 0.5, 0.1) : paintDS));
  // A, C ve B direkleri (boyalı / siyah şeritler)
  const pillar = (u0, u1) => {
    const ps = [];
    for (let i = 0; i <= 10; i++) {
      const u = u0 + ((u1 - u0) * i) / 10;
      ps.push(gsecs[Math.max(0, Math.min(GN, Math.round(((u - urb) / (ufb - urb)) * GN)))]);
    }
    return ps;
  };
  const ub = urt + (uft - urt) * (st.type === 'hatch' || st.type === 'suv' || st.type === 'ev' || st.type === 'sedan' ? 0.48 : 0.62);
  const pillarBlack = std(0x0e0f12, 0.5, 0.35, { side: THREE.DoubleSide });
  const wideC = st.type === 'hatch' || st.type === 'suv' || st.type === 'ev';
  for (const [u0, u1, mat, frac] of [[uft - 0.005, ufb, paintDS, 0.12], [urb, urt + 0.005, paintDS, wideC ? 0.3 : 0.16], [ub - 0.014, ub + 0.014, pillarBlack, 0.12]]) {
    const strip = pillar(u0, u1).map(sec => {
      const n = Math.max(2, Math.round(GP * frac));
      return [sec.slice(0, n), sec.slice(sec.length - n)];
    });
    for (const side of [0, 1]) body.add(new THREE.Mesh(loftGeometry(strip.map(p => p[side].map(([x, y, z]) => [x, y + 0.004, z * 1.01])), false, false), mat));
  }
  // Tavan kenarı çıtası (yan camların üst çerçevesi)
  if (rsecs.length > 2) for (const side of [0, 1]) {
    const pts = rsecs.map(sec => { const p = side ? sec[sec.length - 1] : sec[0]; return [[p[0], p[1] - 0.025, p[2] * 1.004], [p[0], p[1] + 0.004, p[2] * 1.006]]; });
    body.add(new THREE.Mesh(loftGeometry(pts, false, false), pillarBlack));
  }
  // Cam dibi çıtası (krom/siyah)
  const beltMat = std(sporty ? 0x15171a : 0xb9bec5, 0.9, 0.2, { side: THREE.DoubleSide });
  for (const side of [0, 1]) {
    const pts = gsecs.map(sec => { const p = side ? sec[sec.length - 1] : sec[0]; return [[p[0], p[1] + 0.006, p[2] * 1.012], [p[0], p[1] + 0.03, p[2] * 1.008]]; });
    body.add(new THREE.Mesh(loftGeometry(pts, false, false), beltMat));
  }
  // ---------- İç mekân (camın arkasından görünür) ----------
  if (hq) {
    const inner = std(0x1a1b1f, 0.1, 0.85);
    const zBelt = interp(T.top, (urt + uft) / 2) * H;
    const roofIn = H - 0.07; // tavan iç yüzü
    const zFloor = Math.max(clr + 0.12, zBelt - 0.55);
    const xDash = xr + (ufb - 0.02) * Lc;
    const cabW = halfW((urt + uft) / 2) * T.tw; // kabin iç yarı genişliği (tavan hizası)
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, halfW(ufb) * T.tw * 1.7), inner);
    dash.position.set(xDash - 0.2, zBelt - 0.02, 0);
    body.add(dash);
    const xSeat = xr + (uft - (uft - urt) * 0.32) * Lc;
    const seatZ = zFloor + 0.1;
    const backH = Math.min(0.62, roofIn - 0.2 - seatZ);
    const sy = Math.min(0.36, cabW * 0.55);
    const sw = Math.min(0.46, cabW * 0.75);
    for (const s of [-1, 1]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, sw), inner);
      seat.position.set(xSeat, seatZ, s * sy);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, backH, sw * 0.95), inner);
      back.position.set(xSeat - 0.26, seatZ + backH / 2, s * sy);
      back.rotation.z = 0.2;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.24), inner);
      head.position.set(xSeat - 0.32, Math.min(roofIn - 0.08, seatZ + backH + 0.08), s * sy);
      body.add(seat, back, head);
    }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 24), std(0x0c0c0e, 0.2, 0.6));
    wheel.position.set(xDash - 0.42, zBelt + 0.05, sy);
    wheel.rotation.y = Math.PI / 2;
    wheel.rotation.x = 0.4;
    body.add(wheel);
    if (st.type !== 'supercar' && st.type !== 'hyper' && st.type !== 'coupe') {
      const rh = Math.min(0.5, roofIn - 0.2 - seatZ);
      const rear = new THREE.Mesh(new THREE.BoxGeometry(0.5, rh, cabW * 1.6), inner);
      rear.position.set(xSeat - 0.9, seatZ + rh / 2, 0);
      body.add(rear);
    }
  }
  // ---------- Panel aralıkları ----------
  const gap = std(0x050607, 0.1, 0.9, { side: THREE.DoubleSide });
  const uOf = x => (x - xr) / Lc;
  const vLine = (x, z0, z1) => {
    const u = uOf(x);
    const n = hq ? 12 : 6;
    for (const s of [-1, 1]) {
      const pts = [];
      const offs = [];
      for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; pts.push([x, z, s * (sideY(u, z) + 0.0025)]); offs.push([1, 0, 0]); }
      body.add(new THREE.Mesh(stripGeometry(pts, offs, 0.005), gap));
    }
  };
  const zBeltAt = x => shoulder(uOf(x)) - 0.01;
  const fArch = st.wheelbase - archR - 0.06;
  const rArch = archR + 0.06;
  const xB = xr + ub * Lc;
  const doorLines = st.type === 'supercar' || st.type === 'hyper' || st.type === 'coupe'
    ? [fArch, Math.min(xB + 0.28, rArch + 0.35)]
    : [fArch, xB, Math.max(rArch + 0.05, xB - (fArch - xB) * 0.9)];
  for (const x of doorLines) vLine(x, Math.max(clr + 0.1, bottom(x) + 0.04), zBeltAt(x));
  // kapı alt kenarı
  for (const s of [-1, 1]) {
    const pts = [];
    const offs = [];
    const x0 = doorLines[doorLines.length - 1];
    const x1 = doorLines[0];
    for (let i = 0; i <= 10; i++) { const x = x0 + ((x1 - x0) * i) / 10; const z = clr + 0.13; pts.push([x, z, s * (sideY(uOf(x), z) + 0.0025)]); offs.push([0, 1, 0]); }
    body.add(new THREE.Mesh(stripGeometry(pts, offs, 0.005), gap));
  }
  // kaput çizgileri (çamurluk üstü boyunca) + bagaj kapağı (sedan)
  const hLine = (u0, u1, yFrac) => {
    for (const s of [-1, 1]) {
      const pts = [];
      const offs = [];
      for (let i = 0; i <= 12; i++) { const u = u0 + ((u1 - u0) * i) / 12; const S = station(u); const y = s * S.w * yFrac; pts.push([S.x, topZ(u, y) + 0.003, y]); offs.push([0, 0, 1]); }
      body.add(new THREE.Mesh(stripGeometry(pts, offs, 0.005), gap));
    }
  };
  hLine(ufb + 0.01, 0.975, 0.8);
  if (st.type === 'sedan' || st.type === 'coupe') hLine(0.025, urb - 0.01, 0.78);
  // ---------- Ön yüz: ızgara, hava girişi, ayırıcı ----------
  const black = std(0x101215, 0.4, 0.55);
  const trim = std(0x1b1e22, 0.6, 0.3);
  const chrome = std(0xd6dae0, 0.95, 0.12);
  const front = xf + 0.002;
  const zBotF = bottom(xf - 0.02);
  const zTopF = interp(T.top, 1) * H;
  const ht = honeycombTex();
  const meshMat = ht ? std(0xffffff, 0.5, 0.5, { map: ht }) : black;
  if (st.type === 'ev') {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, Wd * 0.5), meshMat);
    slot.position.set(front, zBotF + 0.1, 0);
    body.add(slot);
  } else {
    const gw = sporty ? Wd * 0.58 : Wd * 0.48;
    const gh = Math.max(0.08, (zTopF - zBotF) * (sporty ? 0.38 : 0.42));
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.012, gh, gw), meshMat);
    grille.position.set(front, zBotF + gh / 2 + 0.07, 0);
    body.add(grille);
    if (!sporty) {
      const surround = new THREE.Mesh(new THREE.BoxGeometry(0.016, gh + 0.02, gw + 0.02), chrome);
      surround.position.copy(grille.position);
      surround.position.x -= 0.004;
      body.add(surround);
    }
  }
  const split = new THREE.Mesh(new THREE.BoxGeometry(sporty ? 0.24 : 0.12, 0.025, Wd * 0.82), trim);
  split.position.set(xf - 0.08, zBotF + 0.012, 0);
  body.add(split);
  // Boş plakalar (yazısız)
  const pt = plateTex();
  const plateMat = pt ? std(0xffffff, 0.1, 0.5, { map: pt }) : std(0xf2f3f0, 0.1, 0.5);
  const plateF = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.115), plateMat);
  plateF.position.set(front + 0.004, zBotF + (st.type === 'ev' ? 0.2 : 0.06), 0);
  plateF.rotation.y = Math.PI / 2;
  if (st.type !== 'supercar' && st.type !== 'hyper') body.add(plateF);
  const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.115), plateMat);
  plateR.position.set(xr - 0.004, clr + 0.34, 0);
  plateR.rotation.y = -Math.PI / 2;
  body.add(plateR);
  // ---------- Farlar ----------
  const headMat = std(0xe8eef6, 0.2, 0.15, { emissive: new THREE.Color(0xf1f6ff), emissiveIntensity: lightsOn ? 2.2 : 0.35 });
  const drlMat = std(0xffffff, 0, 0.3, { emissive: new THREE.Color(0xeaf3ff), emissiveIntensity: 1.6 });
  const housing = std(0x3a3f47, 0.95, 0.18); // krom yansıtıcı
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, envMap, depthWrite: false });
  const amber = std(0x6b3a00, 0.2, 0.4, { emissive: new THREE.Color(0xff8a00), emissiveIntensity: 0.25 });
  // Far grupları ön yüzün üst köşelerinde (ön kapak düzlemine oturur, köşeye doğru hafif geri süpürülür)
  const uH = 1;
  const SH = station(uH);
  const yaw = 0.32;
  const head = st.head || (st.lights === 'round' ? 'arrow' : st.lights); // far biçimi (stop biçiminden ayrı olabilir)
  const lw = head === 'block' ? 0.4 : head === 'round' ? 0.2 : head === 'arrow' ? 0.5 : 0.48;
  const lh = head === 'block' ? 0.12 : head === 'round' ? 0.15 : head === 'arrow' ? 0.075 : 0.085;
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    const zH = Math.min(shoulder(uH) + 0.03, SH.ztc - lh / 2 - 0.025);
    const yH = s * Math.max(0.2 + lw / 2, sideY(uH, zH) - lw / 2 - 0.035);
    g.position.set(xf - 0.035, zH, yH);
    g.rotation.y = -s * yaw * 0.5;
    g.rotation.z = -0.12;
    if (head === 'round') {
      const hs = new THREE.Mesh(new THREE.CylinderGeometry(lh / 2, lh / 2, 0.08, 24).rotateZ(Math.PI / 2), housing);
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(lh * 0.3, lh * 0.3, 0.02, 20).rotateZ(Math.PI / 2), headMat);
      pr.position.x = 0.035;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(lh * 0.42, 0.006, 6, 24).rotateY(Math.PI / 2), drlMat);
      ring.position.x = 0.04;
      g.add(hs, pr, ring);
    } else {
      const hs = new THREE.Mesh(new THREE.BoxGeometry(0.09, lh, lw), housing);
      g.add(hs);
      for (const k of [-0.22, 0.12]) {
        const pr = new THREE.Mesh(new THREE.CylinderGeometry(lh * 0.32, lh * 0.32, 0.02, 16).rotateZ(Math.PI / 2), headMat);
        pr.position.set(0.04, -lh * 0.08, k * lw);
        g.add(pr);
      }
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.012, Math.max(0.008, lh * 0.16), lw * 0.96), drlMat);
      drl.position.set(0.047, lh * 0.36, 0);
      g.add(drl);
      if (head !== 'arrow') {
        const drl2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, lh * 0.8, 0.012), drlMat);
        drl2.position.set(0.047, 0, s * lw * 0.48);
        g.add(drl2);
      }
      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.01, lh * 0.2, lw * 0.25), amber);
      ind.position.set(0.046, -lh * 0.36, -s * lw * 0.33);
      g.add(ind);
    }
    const ln = new THREE.Mesh(head === 'round' ? new THREE.SphereGeometry(lh * 0.55, 18, 10, 0, TAU, 0, Math.PI / 2).rotateZ(-Math.PI / 2) : new THREE.BoxGeometry(0.1, lh * 1.06, lw * 1.03), lens);
    ln.position.x = head === 'round' ? 0.03 : 0.006;
    g.add(ln);
    body.add(g);
  }
  if (st.lights === 'bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, Wd * 0.62), drlMat);
    bar.position.set(xf + 0.012, Math.min(shoulder(uH) + 0.06, SH.ztc - 0.02), 0);
    body.add(bar);
  }
  // ---------- Stop lambaları ----------
  const tailMat = std(0x5a0606, 0.2, 0.35, { emissive: new THREE.Color(0xff1a14), emissiveIntensity: 0.6 });
  const tailHousing = new THREE.MeshPhysicalMaterial({ color: 0x3a0505, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 });
  const uT = 0;
  const ST = station(uT);
  const tailZ = Math.min(shoulder(uT), ST.ztc - 0.06);
  const tailX = xr + 0.012;
  if (st.lights === 'round') {
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const hs = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 24).rotateZ(Math.PI / 2), tailHousing);
      hs.position.set(tailX, tailZ, s * (halfW(uT) - 0.2 - k * 0.19));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 24).rotateY(Math.PI / 2), tailMat);
      ring.position.set(tailX - 0.026, tailZ, hs.position.z);
      body.add(hs, ring);
    }
  } else {
    const bar = st.lights === 'bar' || st.type === 'ev' || st.type === 'hyper';
    const th = st.lights === 'block' ? 0.13 : 0.07;
    const tw = st.lights === 'arrow' ? 0.36 : 0.32;
    for (const s of [-1, 1]) {
      const zc = sideY(uT, tailZ);
      const hs = new THREE.Mesh(new THREE.BoxGeometry(0.05, th, tw), tailHousing);
      hs.position.set(tailX, tailZ, s * (zc - tw / 2 - 0.02));
      hs.rotation.y = s * 0.12;
      body.add(hs);
      for (const dz of [th * 0.3, -th * 0.3]) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, tw * 0.9), tailMat);
        led.position.set(tailX - 0.02, tailZ + dz, hs.position.z);
        led.rotation.y = hs.rotation.y;
        body.add(led);
      }
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, th * 0.75, 0.012), tailMat);
      side.position.set(tailX - 0.02, tailZ, s * (zc - 0.03));
      body.add(side);
    }
    if (bar) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, halfW(uT) * 1.2), tailMat);
      b.position.set(tailX - 0.018, tailZ + 0.02, 0);
      body.add(b);
    }
  }
  // 3. stop lambası (tavan arkası)
  const csl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.3), tailMat);
  csl.position.set(xr + urt * Lc - 0.02, H - 0.02, 0);
  if (st.type !== 'supercar' && st.type !== 'hyper' && st.type !== 'coupe') body.add(csl);
  const revMat = std(0x555555, 0, 0.4, { emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.1), revMat);
    rev.position.set(xr - 0.002, clr + 0.22, s * 0.42);
    body.add(rev);
  }
  // Arka difüzör + egzozlar (elektrikli hariç)
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, Wd * 0.72), black);
  diff.position.set(xr + 0.13, bottom(xr + 0.13) + 0.05, 0);
  body.add(diff);
  if (sporty) for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.012), trim);
    fin.position.set(xr + 0.12, bottom(xr + 0.12) + 0.06, i * Wd * 0.09);
    body.add(fin);
  }
  if (st.type !== 'ev') {
    const exZ = sporty ? [-0.4, -0.25, 0.25, 0.4] : st.type === 'suv' ? [-0.52, 0.52] : st.type === 'sedan' ? [-0.48, 0.48] : [-0.45];
    for (const z of exZ) {
      const r = sporty ? 0.045 : 0.04;
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.14, 20, 1, true).rotateZ(Math.PI / 2), chrome);
      ex.position.set(xr + 0.03, bottom(xr) + 0.075, z);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(r * 0.85, 16).rotateY(-Math.PI / 2), std(0x050505, 0, 1));
      inner.position.set(xr - 0.02, ex.position.y, z);
      body.add(ex, inner);
    }
  }
  // Aynalar (gövde renkli kabuk + siyah ayak + cam)
  for (const s of [-1, 1]) {
    const u = ufb - 0.035;
    const x = xr + u * Lc;
    const z0 = shoulder(u) + 0.02;
    const y0 = sideY(u, z0 - 0.04);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), paint);
    shell.scale.set(0.085, 0.055, 0.1);
    shell.position.set(x, z0 + 0.08, s * (y0 + 0.12));
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.1), black);
    arm.position.set(x + 0.01, z0 + 0.04, s * (y0 + 0.05));
    const mg = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateY(-Math.PI / 2), std(0xaec2d6, 0.95, 0.05));
    mg.scale.set(1, 0.045, 0.085);
    mg.position.set(x - 0.075, z0 + 0.08, s * (y0 + 0.12));
    body.add(shell, arm, mg);
  }
  // Kapı kolları (gömme) ve eşik
  for (const s of [-1, 1]) {
    const handles = doorLines.length > 2 ? [doorLines[0] - 0.22, doorLines[1] - 0.22] : [doorLines[1] - 0.25];
    for (const x of handles) {
      const z = zBeltAt(x) - 0.07;
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.012), st.type === 'sedan' || st.type === 'suv' ? chrome : trim);
      hdl.position.set(x, z, s * (sideY(uOf(x), z) + 0.004));
      body.add(hdl);
    }
    const sx0 = rArch;
    const sx1 = fArch;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0, 0.05, 0.03), trim);
    sill.position.set((sx0 + sx1) / 2, clr + 0.05, s * (sideY(0.5, clr + 0.06) - 0.004));
    body.add(sill);
  }
  if (st.type === 'supercar' || st.type === 'hyper') {
    // arka kanat (kanat profili) + ayaklar
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.12, 0.05, 0.3, 0.015); wingShape.lineTo(0.3, 0.0); wingShape.quadraticCurveTo(0.12, 0.02, 0, -0.01);
    const wg = new THREE.ExtrudeGeometry(wingShape, { depth: Wd * 0.82, bevelEnabled: false, curveSegments: 8 });
    wg.translate(-0.15, 0, -Wd * 0.41);
    const wing = new THREE.Mesh(wg, std(0x141619, 0.5, 0.35));
    wing.rotation.z = Math.PI; // hücum kenarı öne
    wing.position.set(xr + 0.16, interp(T.top, 0.06) * H + 0.16, 0);
    body.add(wing);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.02), trim);
      leg.position.set(xr + 0.16, interp(T.top, 0.06) * H + 0.08, s * Wd * 0.25);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.01), trim);
      ep.position.set(xr + 0.16, interp(T.top, 0.06) * H + 0.17, s * Wd * 0.41);
      body.add(leg, ep);
    }
    // yan hava girişleri
    for (const s of [-1, 1]) {
      const u = 0.38;
      const z = shoulder(u) - 0.2;
      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.03), meshMat);
      sc.position.set(xr + u * Lc, z, s * (sideY(u, z) - 0.008));
      sc.rotation.y = s * 0.12;
      body.add(sc);
    }
  }
  if (st.type === 'suv') {
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry((uft - urt) * Lc * 1.1, 0.03, 0.03), chrome);
      rail.position.set(xr + ((urt + uft) / 2) * Lc, H + 0.025, s * halfW(0.5) * T.tw * 0.9);
      body.add(rail);
    }
  }
  // ---------- Tekerlekler ----------
  const wheels = [];
  const track = st.track;
  for (const [x, front2] of [[0, false], [st.wheelbase, true]]) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, R, s * (track / 2));
      const wh = buildWheel(R, st.tireW, st.rim, st.caliper, q);
      if (s < 0) wh.group.rotation.y = Math.PI;
      const spin = new THREE.Group();
      spin.add(wh.group);
      pivot.add(spin);
      const calHolder = new THREE.Group();
      calHolder.add(wh.caliper);
      if (s < 0) calHolder.rotation.y = Math.PI;
      pivot.add(calHolder);
      root.add(pivot);
      wheels.push({ pivot, spin, front: front2 });
    }
  }
  // Yumuşak zemin gölgesi
  const ao = aoTex();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(Lc * 1.12, Wd * 1.35), ao ? new THREE.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false, opacity: 0.9 }) : new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set((xr + xf) / 2, 0.012, 0);
  root.add(shadow);
  root.traverse(o => { if (o.isMesh && o !== shadow && !(o.material && o.material.transparent)) { o.castShadow = true; o.receiveShadow = hq; } });
  const holder = new THREE.Group();
  holder.add(root);
  root.rotation.y = Math.PI / 2; // +X ileri → −Z
  return {
    group: holder,
    paint,
    setPaint(hex) { paint.color.setHex(hex); paintDS.color.setHex(hex); paintVC.color.setHex(hex); },
    setLights(on) { headMat.emissiveIntensity = on ? 2.4 : 0.35; },
    update({ wheelAngle = 0, steer = 0, brake = false, reverse = false, pitch = 0 } = {}) {
      for (const w of wheels) {
        w.spin.rotation.z = -wheelAngle;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
      tailMat.emissiveIntensity = brake ? 3 : 0.6;
      revMat.emissiveIntensity = reverse ? 1.5 : 0;
      body.rotation.z = pitch;
    },
    dispose() { holder.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.map) o.material.dispose(); }); },
  };
}

// Ortam yansıması için gökyüzü gradyanı (PMREM) — yalnızca çekirdek Three.js ile
export function makeEnvironment(renderer, { top = 0x7fb6ea, horizon = 0xdfeaf5, ground = 0x3a3f45, sun = 0xffffff } = {}) {
  const pm = new THREE.PMREMGenerator(renderer);
  const sc = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const cols = [];
  const ct = new THREE.Color(top);
  const ch = new THREE.Color(horizon);
  const cg = new THREE.Color(ground);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    const c = y >= 0 ? ch.clone().lerp(ct, Math.pow(y, 0.6)) : ch.clone().lerp(cg, Math.min(1, -y * 4));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // güneş + yansımada "stüdyo" ışık şeritleri (boyada uzun parlak çizgiler)
  const s = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: sun }));
  s.position.set(20, 30, 15);
  sc.add(s);
  for (const [x, z] of [[-30, 0], [30, -10]]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(60, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    strip.position.set(x * 0.3, 38, z);
    strip.rotation.x = Math.PI / 2;
    strip.material.color.multiplyScalar(0.9);
    sc.add(strip);
  }
  const rt = pm.fromScene(sc, 0.03);
  pm.dispose();
  geo.dispose();
  return rt;
}
