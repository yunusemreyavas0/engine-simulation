// Prosedürel yüksek kaliteli araç modeli (metre). Gövde, boyuna istasyonlardaki kesitlerden örülür (loft):
//  • alt gövde: süperelips kesitler (yuvarlak omuzlar), alt kenar tekerlek hizasında kemer biçiminde yükselir (çamurluk kemerleri)
//  • cam evi: içe eğimli (tumblehome) kesitler, tavan paneli boyalı
//  • çok kollu jantlar, fren diskleri ve kaliperler, lastik yanakları, farlar/stoplar (yanabilir), ayna, ızgara, difüzör, egzoz
//  • vernikli metalik boya (ortam yansımasıyla) — logo/amblem yok
// Yerel eksen: ileri +X, yukarı +Y, sağ −Z… ; arka aks merkezi orijinde. Oyunda grup Y'de döndürülür (ileri = −Z).
import { THREE } from './viewer.js';

const TAU = Math.PI * 2;

// Gövde tipleri: alt gövde üst çizgisi (u: 0 arka → 1 ön, değer: yükseklik oranı), cam evi noktaları (arka dip, arka üst, ön üst, ön dip)
const TYPES = {
  hatch: { top: [[0, 0.62], [0.08, 0.66], [0.3, 0.66], [0.62, 0.64], [0.78, 0.6], [0.95, 0.52], [1, 0.42]], gh: [0.03, 0.13, 0.52, 0.75], tw: 0.7 },
  sedan: { top: [[0, 0.6], [0.1, 0.66], [0.28, 0.67], [0.64, 0.65], [0.8, 0.61], [0.96, 0.52], [1, 0.44]], gh: [0.2, 0.34, 0.56, 0.77], tw: 0.7 },
  suv: { top: [[0, 0.6], [0.08, 0.63], [0.6, 0.63], [0.8, 0.6], [0.95, 0.55], [1, 0.47]], gh: [0.04, 0.1, 0.58, 0.77], tw: 0.76 },
  supercar: { top: [[0, 0.56], [0.12, 0.66], [0.4, 0.66], [0.58, 0.54], [0.82, 0.42], [0.96, 0.33], [1, 0.27]], gh: [0.2, 0.38, 0.56, 0.72], tw: 0.62 },
  hyper: { top: [[0, 0.6], [0.15, 0.68], [0.42, 0.67], [0.62, 0.55], [0.86, 0.44], [0.97, 0.36], [1, 0.3]], gh: [0.22, 0.4, 0.57, 0.73], tw: 0.62 },
  ev: { top: [[0, 0.6], [0.08, 0.66], [0.6, 0.65], [0.8, 0.6], [0.95, 0.54], [1, 0.46]], gh: [0.05, 0.18, 0.56, 0.77], tw: 0.72 },
  coupe: { top: [[0, 0.58], [0.1, 0.67], [0.4, 0.67], [0.62, 0.62], [0.85, 0.55], [0.97, 0.47], [1, 0.4]], gh: [0.15, 0.32, 0.5, 0.67], tw: 0.66 },
};

function interp(pts, u) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) {
      const [u0, v0] = pts[i - 1];
      const [u1, v1] = pts[i];
      const t = (u - u0) / (u1 - u0);
      const s = t * t * (3 - 2 * t); // yumuşak geçiş
      return v0 + (v1 - v0) * s;
    }
  }
  return pts[pts.length - 1][1];
}

// Kesit listesinden örülmüş yüzey (kapalı/açık halka) — sections: [[ [x,y,z]... ], ...] eşit nokta sayılı
function loftGeometry(sections, closedRing = true, caps = true) {
  const ns = sections.length;
  const np = sections[0].length;
  const pos = [];
  for (const sec of sections) for (const p of sec) pos.push(p[0], p[1], p[2]);
  const idx = [];
  const ringN = closedRing ? np : np - 1;
  for (let i = 0; i < ns - 1; i++) {
    for (let j = 0; j < ringN; j++) {
      const a = i * np + j;
      const b = i * np + ((j + 1) % np);
      const c = (i + 1) * np + j;
      const d = (i + 1) * np + ((j + 1) % np);
      idx.push(a, c, b, b, c, d);
    }
  }
  if (caps) {
    for (const [si, flip] of [[0, true], [ns - 1, false]]) {
      const sec = sections[si];
      let cx = 0; let cy = 0; let cz = 0;
      for (const p of sec) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const ci = pos.length / 3;
      pos.push(cx / np, cy / np, cz / np);
      for (let j = 0; j < ringN; j++) {
        const a = si * np + j;
        const b = si * np + ((j + 1) % np);
        if (flip) idx.push(ci, a, b); else idx.push(ci, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function physical(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, ...opts });
}

function std(color, metal = 0.3, rough = 0.5, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
}

// Jant: style 'five' | 'ten' | 'y' | 'turbine' | 'aero'
function buildWheel(R, W, style, caliperColor, q) {
  const g = new THREE.Group();
  const seg = q === 'high' ? 40 : 22;
  const rimR = R * 0.7;
  // Lastik: yuvarlatılmış yanak profili (döndürülmüş)
  const prof = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI;
    prof.push(new THREE.Vector2(R - (R - rimR) * 0.5 + Math.cos(a) * (R - rimR) * 0.5, Math.sin(a) * W * 0.5));
  }
  const tireG = new THREE.LatheGeometry(prof, seg);
  tireG.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(tireG, std(0x141518, 0, 0.92)));
  const rimMat = std(style === 'aero' ? 0x9aa1aa : 0xc9ced5, 0.9, 0.22);
  const darkRim = std(0x2a2d31, 0.7, 0.35);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, W * 0.92, seg, 1, true).rotateX(Math.PI / 2), darkRim);
  g.add(barrel);
  // Fren diski + kaliper (iç tarafta)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, 0.028, seg).rotateX(Math.PI / 2), std(0x6f757d, 0.8, 0.35));
  disc.position.z = -W * 0.12;
  g.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(rimR * 0.42, rimR * 0.34, 0.07), std(caliperColor, 0.4, 0.35));
  cal.position.set(rimR * 0.5, rimR * 0.36, -W * 0.08);
  cal.rotation.z = 0.6;
  cal.userData.noSpin = true;
  // Kollar (ön yüzde)
  const face = W * 0.42;
  const spokes = new THREE.Group();
  const addSpoke = (ang, w, len, thick = 0.035) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, len, thick), rimMat);
    b.position.set(Math.cos(ang) * len / 2, Math.sin(ang) * len / 2, face);
    b.rotation.z = ang - Math.PI / 2;
    spokes.add(b);
  };
  const L = rimR * 0.98;
  if (style === 'five') for (let i = 0; i < 5; i++) addSpoke((i / 5) * TAU, rimR * 0.2, L);
  else if (style === 'ten') for (let i = 0; i < 10; i++) addSpoke((i / 10) * TAU, rimR * 0.1, L);
  else if (style === 'y') for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; addSpoke(a, rimR * 0.13, L * 0.55); addSpoke(a + 0.22, rimR * 0.09, L); addSpoke(a - 0.22, rimR * 0.09, L); }
  else if (style === 'turbine') for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; const b = new THREE.Mesh(new THREE.BoxGeometry(rimR * 0.12, L * 0.9, 0.03), rimMat); b.position.set(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5, face); b.rotation.z = a - Math.PI / 2 + 0.45; spokes.add(b); }
  else {
    // aero: kapalı disk + ince oluklar
    const d = new THREE.Mesh(new THREE.CylinderGeometry(L, L, 0.03, seg).rotateX(Math.PI / 2), rimMat);
    d.position.z = face;
    spokes.add(d);
    for (let i = 0; i < 6; i++) addSpoke((i / 6) * TAU, rimR * 0.05, L * 0.9, 0.04);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.18, rimR * 0.2, 0.06, 16).rotateX(Math.PI / 2), rimMat);
  hub.position.z = face;
  spokes.add(hub);
  g.add(spokes);
  return { group: g, caliper: cal };
}

// st: carStyleFor() çıktısı; q: 'high' | 'low'
export function buildCarModel(st, { quality = 'high', envMap = null, lightsOn = false } = {}) {
  const q = quality;
  const T = TYPES[st.type] || TYPES.hatch;
  const H = st.height;
  const Wd = st.width;
  const xr = -st.rearOverhang;
  const xf = st.wheelbase + st.frontOverhang;
  const Lc = xf - xr;
  const R = st.wheelR;
  const clr = st.clearance;
  const NS = q === 'high' ? 64 : 34; // istasyon sayısı
  const NP = q === 'high' ? 36 : 20; // kesit nokta sayısı
  const paint = physical(st.color, { envMap, envMapIntensity: 1.0 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const axles = [0, st.wheelbase];
  const archR = R + 0.05;
  const halfW = u => (Wd / 2) * (1 - 0.18 * Math.abs(2 * u - 1) ** 5) * (1 - 0.05 * (u > 0.5 ? (u - 0.5) * 2 : 0));
  const bottom = x => {
    let zb = clr;
    // uçlarda alt kenar hafif yükselir (yaklaşma açısı)
    const u = (x - xr) / Lc;
    zb += 0.1 * Math.max(0, 0.06 - u) / 0.06 + 0.08 * Math.max(0, u - 0.94) / 0.06;
    for (const ax of axles) {
      const d = Math.abs(x - ax);
      if (d < archR) zb = Math.max(zb, R + Math.sqrt(archR * archR - d * d) * 0.98);
    }
    return zb;
  };
  // ---------- Alt gövde ----------
  const secs = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS;
    const x = xr + u * Lc;
    const zt = interp(T.top, u) * H;
    const zb = Math.min(bottom(x), zt - 0.12);
    const w = halfW(u);
    const zc = (zb + zt) / 2;
    const hz = (zt - zb) / 2;
    const sec = [];
    for (let j = 0; j < NP; j++) {
      const t = (j / NP) * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      // süperelips: yanlar dolgun, köşeler yumuşak; üst yüzey ortada kabarık (kaput/tavan "taç" eğrisi)
      let y = w * Math.sign(c) * Math.abs(c) ** (2 / 3.0);
      let z = zc + hz * Math.sign(s) * Math.abs(s) ** (2 / 2.6);
      if (s > 0) z -= 0.05 * (y / w) ** 2 * Math.min(1, hz / 0.25);
      // omuz üstü hafif içe (tumblehome)
      if (z > zc + hz * 0.55) y *= 1 - 0.07 * ((z - zc - hz * 0.55) / (hz * 0.45));
      sec.push([x, z, y]);
    }
    secs.push(sec);
  }
  const lower = new THREE.Mesh(loftGeometry(secs), paint);
  body.add(lower);
  // ---------- Cam evi + tavan ----------
  const [urb, urt, uft, ufb] = T.gh;
  const glass = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: 0x0b1118, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.9, envMap, envMapIntensity: 1.4, clearcoat: 1 });
  const gsecs = [];
  const rsecs = [];
  const GN = q === 'high' ? 40 : 22;
  const GP = q === 'high' ? 14 : 8;
  for (let i = 0; i <= GN; i++) {
    const u = urb + (i / GN) * (ufb - urb);
    const x = xr + u * Lc;
    const zb = interp(T.top, u) * H - 0.01;
    let k;
    if (u < urt) k = Math.sin(((u - urb) / (urt - urb)) * Math.PI / 2);
    else if (u > uft) k = Math.cos(((u - uft) / (ufb - uft)) * Math.PI / 2);
    else k = 1;
    k = Math.max(0.02, k);
    const zr = zb + (H - zb) * k;
    const w0 = halfW(u) * 0.93;
    const w1 = halfW(u) * T.tw;
    const sec = [];
    const roof = [];
    for (let j = 0; j <= GP; j++) {
      const s = j / GP; // 0 sağ alt → 0,5 tepe → 1 sol alt
      const side = s < 0.5 ? 1 : -1;
      const ss = s < 0.5 ? s * 2 : (1 - s) * 2; // 0 alt, 1 tepe
      const z = zb + (zr - zb) * Math.sin((ss * Math.PI) / 2) ** 0.7;
      const y = side * (w0 + (w1 - w0) * ss ** 1.6) * (ss > 0.97 ? (1 - (ss - 0.97) * 10) : 1);
      sec.push([x, z, y]);
      roof.push([x, z + 0.008, y * 1.003]);
    }
    gsecs.push(sec);
    if (u > urt - 0.02 && u < uft + 0.02) rsecs.push(roof.slice(Math.round(GP * 0.3), Math.round(GP * 0.7) + 1));
  }
  body.add(new THREE.Mesh(loftGeometry(gsecs, false, true), glass));
  const paintDS = paint.clone();
  paintDS.side = THREE.DoubleSide;
  if (rsecs.length > 2) body.add(new THREE.Mesh(loftGeometry(rsecs, false, false), paintDS));
  // A ve C direkleri (boyalı ince şeritler)
  const pillar = (u0, u1) => {
    const ps = [];
    for (let i = 0; i <= 8; i++) {
      const u = u0 + ((u1 - u0) * i) / 8;
      const idxs = Math.round(((u - urb) / (ufb - urb)) * GN);
      const sec = gsecs[Math.max(0, Math.min(GN, idxs))];
      ps.push(sec);
    }
    return ps;
  };
  // B direği (yan camları ayırır) — orta istasyon çevresi
  const ub = urt + (uft - urt) * (st.type === 'hatch' || st.type === 'suv' || st.type === 'ev' || st.type === 'sedan' ? 0.48 : 0.62);
  const pillarList = [[uft - 0.005, ufb], [urb, urt + 0.005], [ub - 0.012, ub + 0.012]];
  for (const [u0, u1] of pillarList) {
    const strip = pillar(u0, u1).map(sec => {
      const r = sec.slice(0, Math.max(2, Math.round(GP * 0.12)));
      const l = sec.slice(sec.length - Math.max(2, Math.round(GP * 0.12)));
      return [r, l];
    });
    for (const side of [0, 1]) {
      const g = loftGeometry(strip.map(p => p[side].map(([x, y, z]) => [x, y + 0.004, z * 1.01])), false, false);
      body.add(new THREE.Mesh(g, paintDS));
    }
  }
  // Cam dibi çıtası (kemer hattı boyunca siyah şerit)
  const beltTrim = std(0x15171a, 0.6, 0.3);
  for (const side of [0, 1]) {
    const pts = gsecs.map(sec => { const p = side ? sec[sec.length - 1] : sec[0]; return [[p[0], p[1] + 0.012, p[2] * 1.012], [p[0], p[1] + 0.045, p[2] * 1.008]]; });
    body.add(new THREE.Mesh(loftGeometry(pts, false, false), new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide })));
  }
  void beltTrim;
  // ---------- Ayrıntılar ----------
  const black = std(0x101215, 0.4, 0.55);
  const trim = std(0x1b1e22, 0.6, 0.3);
  const front = xf - 0.02;
  const zTopF = interp(T.top, 0.985) * H;
  const zBotF = bottom(xf - 0.02);
  // Izgara / ön hava girişi
  const sporty = st.type === 'supercar' || st.type === 'hyper' || st.type === 'coupe';
  const gw = st.type === 'ev' ? Wd * 0.45 : sporty ? Wd * 0.62 : Wd * 0.5;
  const gh = Math.max(0.08, (zTopF - zBotF) * (st.type === 'ev' ? 0.25 : 0.45));
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, gh, gw), black);
  grille.position.set(front - 0.01, zBotF + gh / 2 + 0.06, 0);
  body.add(grille);
  if (sporty) {
    const split = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, Wd * 0.86), trim);
    split.position.set(front - 0.08, zBotF + 0.015, 0);
    body.add(split);
  }
  // Farlar
  const headMat = std(0xdfe8f2, 0.2, 0.15, { emissive: new THREE.Color(0xf1f6ff), emissiveIntensity: lightsOn ? 2.2 : 0.35 });
  const lightW = st.lights === 'bar' ? Wd * 0.8 : st.lights === 'block' ? 0.32 : 0.36;
  const headY = interp(T.top, 0.965) * H - 0.05;
  const headX = xr + 0.968 * Lc;
  if (st.lights === 'bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, lightW), headMat);
    bar.position.set(headX + 0.02, headY, 0);
    body.add(bar);
  }
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, st.lights === 'block' ? 0.09 : 0.045, st.lights === 'bar' ? 0.2 : lightW), headMat);
    hl.position.set(headX - 0.03, headY - 0.01, s * (halfW(0.965) - (st.lights === 'bar' ? 0.16 : lightW / 2 + 0.08)));
    hl.rotation.z = -0.35;
    if (st.lights === 'arrow') hl.rotation.y = s * 0.35;
    body.add(hl);
  }
  // Stop lambaları
  const tailMat = std(0x7a0909, 0.2, 0.35, { emissive: new THREE.Color(0xff1a14), emissiveIntensity: 0.5 });
  const tailY = interp(T.top, 0.03) * H - 0.07;
  const tailX = xr + 0.012 * Lc;
  if (st.lights === 'round') {
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20).rotateZ(Math.PI / 2), tailMat);
      tl.position.set(tailX - 0.01, tailY, s * (halfW(0.02) - 0.2 - k * 0.2));
      body.add(tl);
    }
  } else {
    const bar = st.lights === 'bar' || st.type === 'ev' || st.type === 'hyper';
    if (bar) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, halfW(0.02) * 1.85), tailMat);
      b.position.set(tailX - 0.01, tailY, 0);
      body.add(b);
    }
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, st.lights === 'block' ? 0.14 : 0.07, 0.38), tailMat);
      tl.position.set(tailX, tailY, s * (halfW(0.02) - 0.24));
      if (st.lights === 'arrow') tl.rotation.x = s * 0.3;
      body.add(tl);
    }
  }
  const revMat = std(0x555555, 0, 0.4, { emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
  const rev = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.22), revMat);
  rev.position.set(xr + 0.01, clr + 0.25, 0);
  body.add(rev);
  // Arka difüzör + egzozlar (elektrikli hariç)
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, Wd * 0.7), black);
  diff.position.set(xr + 0.12, bottom(xr + 0.12) + 0.05, 0);
  body.add(diff);
  if (st.type !== 'ev') {
    const chrome = std(0xc9ced6, 0.95, 0.15);
    const exZ = sporty ? [-0.38, -0.22, 0.22, 0.38] : st.type === 'suv' ? [-0.5, 0.5] : [-0.45];
    for (const z of exZ) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 16).rotateZ(Math.PI / 2), chrome);
      ex.position.set(xr + 0.03, bottom(xr) + 0.08, z);
      body.add(ex);
    }
  }
  // Aynalar
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.15), paint);
    m.position.set(xr + (ufb - 0.035) * Lc, interp(T.top, ufb) * H + 0.07, s * (halfW(ufb) + 0.06));
    body.add(m);
    const glassM = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.12), std(0x9fb4c8, 0.9, 0.05));
    glassM.position.set(m.position.x - 0.09, m.position.y, m.position.z);
    body.add(glassM);
  }
  // Yan eşik ve kapı çizgisi
  for (const s of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(st.wheelbase - 2 * archR - 0.05, 0.06, 0.04), trim);
    sill.position.set(st.wheelbase / 2, clr + 0.05, s * (halfW(0.5) - 0.01));
    body.add(sill);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02), trim);
    handle.position.set(xr + (urt + uft) * 0.5 * Lc, interp(T.top, 0.5) * H - 0.08, s * (halfW(0.5) + 0.004));
    body.add(handle);
  }
  if (st.type === 'supercar' || st.type === 'hyper') {
    // arka kanat
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, Wd * 0.8), trim);
    wing.position.set(xr + 0.12, interp(T.top, 0.06) * H + 0.14, 0);
    body.add(wing);
    for (const s of [-1, 1]) {
      const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.02), trim);
      st2.position.set(xr + 0.14, interp(T.top, 0.06) * H + 0.07, s * Wd * 0.25);
      body.add(st2);
    }
    // yan hava girişleri
    for (const s of [-1, 1]) {
      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.04), black);
      sc.position.set(xr + 0.42 * Lc, interp(T.top, 0.42) * H - 0.25, s * (halfW(0.42) - 0.005));
      body.add(sc);
    }
  }
  if (st.type === 'suv') {
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry((uft - urt) * Lc, 0.03, 0.03), trim);
      rail.position.set(xr + (urt + uft) / 2 * Lc, H + 0.02, s * halfW(0.5) * T.tw * 0.9);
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
  // Gölge için sahte zemin gölgesi (düşük kalitede gerçek gölge yok)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(Lc * 1.05, Wd * 1.08), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set((xr + xf) / 2, 0.012, 0);
  root.add(shadow);
  root.traverse(o => { if (o.isMesh && o !== shadow) { o.castShadow = true; o.receiveShadow = q === 'high'; } });
  const holder = new THREE.Group();
  holder.add(root);
  root.rotation.y = Math.PI / 2; // +X ileri → −Z
  return {
    group: holder,
    paint,
    setPaint(hex) { paint.color.setHex(hex); paintDS.color.setHex(hex); },
    setLights(on) { headMat.emissiveIntensity = on ? 2.2 : 0.35; },
    update({ wheelAngle = 0, steer = 0, brake = false, reverse = false, pitch = 0 } = {}) {
      for (const w of wheels) {
        w.spin.rotation.z = -wheelAngle;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
      tailMat.emissiveIntensity = brake ? 2.4 : 0.5;
      revMat.emissiveIntensity = reverse ? 1.5 : 0;
      body.rotation.z = pitch;
    },
    dispose() { holder.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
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
  const s = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: sun }));
  s.position.set(20, 30, 15);
  sc.add(s);
  const rt = pm.fromScene(sc, 0.03);
  pm.dispose();
  geo.dispose();
  return rt;
}
