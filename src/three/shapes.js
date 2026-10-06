// Prosedürel geometri yardımcıları (model dosyası yok). Birimler: mm.
// Eksen kuralı: "X" ile biten yardımcılar ekseni X yönünde olan döner parçalar üretir.
import { THREE } from './viewer.js';
import { gearOutline, gearRadii, ringGearOutline } from '../core/gearProfile.js';

const TAU = Math.PI * 2;

// X eksenli silindir (mil, muylu, pim)
export function cylX(r, len, seg = 24, open = false) {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open);
  g.rotateZ(Math.PI / 2);
  return g;
}

// X eksenli boru (iç ve dış yarıçap)
export function tubeX(rIn, rOut, len, seg = 32) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, TAU, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

// Yay (helis): yarıçap r, tel kalınlığı t, boy L, sarım n — Y ekseninde, alt uç y=0
export function springGeom(r, t, L, n, seg = 8) {
  const pts = [];
  const N = Math.max(24, Math.round(n * 14));
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * n * TAU;
    pts.push(new THREE.Vector3(r * Math.cos(a), (i / N) * L, r * Math.sin(a)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, t / 2, seg, false);
}

// Evolvent dişli (eksen Z, merkez z=0). helixDeg ≠ 0 → helis dişli (eksen boyunca burulur)
export function gearGeom(m, z, width, { helixDeg = 0, bore = 0, flank = 5, hub = 0 } = {}) {
  const pts = gearOutline(m, z, { flank, tip: 2, root: 2 });
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  if (bore > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, bore, 0, TAU, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -width / 2);
  if (helixDeg) {
    const { r } = gearRadii(m, z);
    const k = Math.tan((helixDeg * Math.PI) / 180) / r;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const a = p.getZ(i) * k;
      p.setXY(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    }
    g.computeVertexNormals();
  }
  if (hub > 0) g.userData.hub = hub;
  return g;
}

// Dişliyi X eksenine çevir
export function gearGeomX(m, z, width, opts) {
  const g = gearGeom(m, z, width, opts);
  g.rotateY(Math.PI / 2);
  return g;
}

// İç dişli (çember dişli): iç profil + dış daire, eksen Z
export function ringGearGeom(m, z, width, outerR, { flank = 4 } = {}) {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, outerR, 0, TAU, false);
  const inner = ringGearOutline(m, z, { flank, tip: 2, root: 2 });
  outer.holes.push(new THREE.Path(inner.slice().reverse().map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(outer, { depth: width, bevelEnabled: false, curveSegments: 48 });
  g.translate(0, 0, -width / 2);
  return g;
}

// Kam lobu profili (eksen X): temel daire rb, kalkma h, açısal süre (kam derecesi, tam genişlik)
export function camLobeGeomX(rb, h, durCamDeg, width, n = 48) {
  const s = new THREE.Shape();
  const half = (durCamDeg / 2) * (Math.PI / 180);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    let d = Math.atan2(Math.sin(a), Math.cos(a)); // −π..π, burun a=0
    const lift = Math.abs(d) < half ? h * Math.cos((Math.PI * d) / (2 * half)) ** 2 : 0;
    const r = rb + lift;
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
  g.translate(0, 0, -width / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

// Krank kolu (web) + karşı ağırlık: kol pime doğru (+Y), karşı ağırlık ters yönde yarım disk. Eksen X.
export function crankWebGeomX(throwR, pinR, mainR, cwR, thick) {
  const s = new THREE.Shape();
  // Karşı ağırlık yayı (alt), kol (üst, pime doğru)
  s.moveTo(-mainR * 1.15, 0);
  s.absarc(0, 0, cwR, Math.PI, TAU, false);
  s.lineTo(mainR * 1.15, 0);
  s.lineTo(pinR * 1.25, throwR);
  s.absarc(0, throwR, pinR * 1.25, 0, Math.PI, false);
  s.lineTo(-mainR * 1.15, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 1, curveSegments: 18 });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

// Biyel gövdesi (I kesitli görünüm): küçük uç (y=L) ile büyük uç (y=0) arası, kalınlık X yönünde
export function conrodGeom(L, bigR, smallR, thick) {
  const s = new THREE.Shape();
  const wb = bigR * 1.3;
  const ws = smallR * 1.35;
  // Büyük ucun üst yarısı (alt yarı biyel kapağında): yatak deliği alt kenardan açılır
  s.moveTo(-wb, 0);
  s.lineTo(-bigR, 0);
  s.absarc(0, 0, bigR, Math.PI, 0, true);
  s.lineTo(wb, 0);
  s.quadraticCurveTo(wb, bigR * 1.4, ws, L * 0.62);
  s.lineTo(ws, L);
  s.absarc(0, L, ws, 0, Math.PI, false);
  s.lineTo(-ws, L * 0.62);
  s.quadraticCurveTo(-wb, bigR * 1.4, -wb, 0);
  const hole2 = new THREE.Path();
  hole2.absarc(0, L, smallR, 0, TAU, true);
  s.holes.push(hole2);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

// Biyel kapağı (büyük ucun alt yarısı), eksen X
export function rodCapGeomX(bigR, thick) {
  const s = new THREE.Shape();
  const wb = bigR * 1.25;
  s.absarc(0, 0, wb + bigR * 0.15, Math.PI, TAU, false);
  s.lineTo(wb, 0);
  s.absarc(0, 0, bigR, 0, Math.PI, true);
  s.lineTo(-wb - bigR * 0.15, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

// Yatak kabuğu (yarım halka), eksen X; upper: üst yarı mı
export function shellGeomX(r, t, w, upper = true, seg = 20) {
  const g = new THREE.CylinderGeometry(r + t, r + t, w, seg, 1, true, upper ? -Math.PI / 2 : Math.PI / 2, Math.PI);
  g.rotateZ(Math.PI / 2);
  return g;
}

// Kanatlı çark (türbin/kompresör): yarıçap R, göbek r0, kanat sayısı n, eksen X
export function bladeWheelX(R, r0, n, width, twist = 0.6) {
  const geoms = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.BoxGeometry(width, R - r0, Math.max(0.6, R * 0.05));
    b.translate(0, (R + r0) / 2, 0);
    b.rotateY(twist);
    b.rotateX((i / n) * TAU);
    geoms.push(b);
  }
  const hub = new THREE.CylinderGeometry(r0, r0 * 1.4, width * 1.1, 20);
  hub.rotateZ(Math.PI / 2);
  geoms.push(hub);
  return merge(geoms);
}

// Basit geometri birleştirme (aynı öznitelikler: position, normal, uv)
export function merge(geoms) {
  const list = geoms.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  list.forEach(g => g.dispose());
  geoms.forEach(g => g.dispose());
  return out;
}

// Salyangoz gövde (türbin/kompresör gövdesi): artan yarıçaplı yarım torus, eksen X
export function voluteGeomX(R, tube, turns = 0.85) {
  const pts = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * turns * TAU;
    const rr = R * (0.85 + 0.25 * (i / N));
    pts.push(new THREE.Vector3(0, rr * Math.cos(a), rr * Math.sin(a)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, N, tube, 12, false);
  return g;
}

// Zincir/kayış yolu: dişli merkezleri ve yarıçapları (YZ düzleminde) etrafında dışbükey kapalı yol örnekleri
export function beltPath(circles, step = 4) {
  // circles: [{y, z, r}] saat yönü sırasıyla; dış teğetler + yaylar
  const pts = [];
  const n = circles.length;
  const tang = [];
  for (let i = 0; i < n; i++) {
    const a = circles[i];
    const b = circles[(i + 1) % n];
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const d = Math.hypot(dy, dz);
    const ang = Math.atan2(dz, dy);
    const off = Math.acos(Math.max(-1, Math.min(1, (a.r - b.r) / d)));
    const t = ang - off; // dış teğet normal açısı
    tang.push({ a: t, p1: [a.y + a.r * Math.cos(t), a.z + a.r * Math.sin(t)], p2: [b.y + b.r * Math.cos(t), b.z + b.r * Math.sin(t)] });
  }
  for (let i = 0; i < n; i++) {
    const c = circles[i];
    const tIn = tang[(i - 1 + n) % n].a;
    const tOut = tang[i].a;
    let a0 = tIn;
    let a1 = tOut;
    while (a1 > a0) a1 -= TAU;
    const arcN = Math.max(2, Math.round(((a0 - a1) * c.r) / step));
    for (let k = 0; k <= arcN; k++) {
      const a = a0 + ((a1 - a0) * k) / arcN;
      pts.push([c.y + c.r * Math.cos(a), c.z + c.r * Math.sin(a)]);
    }
    const [y1, z1] = tang[i].p1;
    const [y2, z2] = tang[i].p2;
    const L = Math.hypot(y2 - y1, z2 - z1);
    const ln = Math.max(1, Math.round(L / step));
    for (let k = 1; k < ln; k++) pts.push([y1 + ((y2 - y1) * k) / ln, z1 + ((z2 - z1) * k) / ln]);
  }
  return pts;
}

// Kapalı yol üzerinde s mesafesindeki nokta ve teğet
export function pathSampler(pts) {
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[pts.length];
  return {
    total,
    at(s) {
      s = ((s % total) + total) % total;
      let lo = 0;
      let hi = pts.length;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
      const a = pts[lo];
      const b = pts[(lo + 1) % pts.length];
      const t = (s - cum[lo]) / Math.max(1e-9, cum[lo + 1] - cum[lo]);
      return { y: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    },
  };
}
