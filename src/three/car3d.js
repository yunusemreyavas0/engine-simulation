// Prosedürel 3D araçlar (metre): kırmızı Ferrari tarzı spor coupe (logo/amblem yok) ve basit trafik araçları.
// Yerel eksen: ileri +X, yukarı +Y; oyun sahnesinde grup Y ekseninde döndürülür (ileri = −Z).
import { THREE } from './viewer.js';
import { CAR_DIMS } from '../game/physics.js';

const TAU = Math.PI * 2;

function mat(color, metal = 0.3, rough = 0.5, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
}

// Yan profilden genişlik boyunca çekilmiş gövde (kenarları yuvarlatılmış)
function profileBody(pts, width, bevel = 0.1) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12 });
  g.translate(0, 0, -(width - 2 * bevel) / 2);
  return g;
}

function wheel(r, w, rimColor = 0xd0d4da, spokes = 5, seg = 24) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, seg), mat(0x16181b, 0, 0.9));
  tire.rotation.x = Math.PI / 2;
  g.add(tire);
  const rimM = mat(rimColor, 0.85, 0.25);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w + 0.01, seg), mat(0x2a2d31, 0.6, 0.4));
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  for (let i = 0; i < spokes; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.25, r * 0.13, 0.03), rimM);
    sp.rotation.z = (i / spokes) * Math.PI;
    sp.position.z = w / 2 + 0.005;
    g.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.15, r * 0.15, w + 0.04, 12), rimM);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, r * 0.32, 0.05), mat(0xd8a20d, 0.4, 0.4));
  cal.position.set(r * 0.25, r * 0.28, w / 2 - 0.06);
  g.add(cal);
  return g;
}

// Gövdeyi yuvarlat: üst kısım içe (cam evi daralır), alt eşik hafif içe, ön/arka uçlar daralır (üstten bakışta)
function shapeCoupe(g, L2) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const ty = y > 0.55 ? 1 - 0.42 * ((y - 0.55) / 0.66) ** 1.25 : y < 0.34 ? 0.9 + 0.1 * (y / 0.34) : 1;
    const tx = 1 - 0.2 * (Math.abs(x) / L2) ** 5;
    p.setZ(i, p.getZ(i) * ty * tx);
  }
  g.computeVertexNormals();
  return g;
}

// Kırmızı spor coupe. Dönen: { group, update({ wheelAngle, steer, brake, reverse }) }
export function buildCoupe3D({ color = 0xc8141c, quality = 'high' } = {}) {
  const D = CAR_DIMS;
  const L2 = D.length / 2;
  const W = D.width;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = mat(color, 0.55, 0.28);
  // Yan profil (x ileri, y yukarı), tekerlek yuvaları için alt kenarda girintiler
  const rx = -1.38;
  const fx = 1.27;
  const wr = 0.335;
  const arch = (cx, from, to, n = 10) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      out.push([cx + Math.cos(a) * (wr + 0.06), 0.12 + Math.sin(a) * (wr + 0.08)]);
    }
    return from < to ? out : out.reverse();
  };
  const prof = [
    [-L2 + 0.05, 0.2], [-L2 - 0.02, 0.48], [-L2 + 0.02, 0.74], [-L2 + 0.22, 0.83], [-1.55, 0.88], [-1.15, 0.92],
    [-0.62, 1.16], [0.05, 1.21], [0.55, 1.12], [1.0, 0.9], [1.6, 0.78], [2.05, 0.7], [L2, 0.5], [L2 - 0.05, 0.24], [L2 - 0.4, 0.13],
    ...arch(fx, 1, 0), [-0.7, 0.13], ...arch(rx, 1, 0), [-L2 + 0.4, 0.14],
  ];
  const bodyMesh = new THREE.Mesh(shapeCoupe(profileBody(prof, W, 0.12), L2), paint);
  body.add(bodyMesh);
  // Cam ev (daha dar)
  const glass = mat(0x0e141c, 0.2, 0.08, { transparent: true, opacity: 0.88 });
  const gh = [[-1.12, 0.93], [-0.6, 1.14], [0.05, 1.19], [0.52, 1.11], [0.95, 0.91], [0.3, 0.9], [-0.7, 0.9]];
  const ghost = new THREE.Mesh(shapeCoupe(profileBody(gh, W * 0.93, 0.06), L2), glass);
  ghost.position.y = 0.012;
  body.add(ghost);
  // Yan hava girişi, eşik, ön splitter, arka difüzör
  const black = mat(0x15171a, 0.3, 0.6);
  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.05), black);
    intake.position.set(-0.75, 0.5, s * (W / 2 + 0.005));
    body.add(intake);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.06), black);
    sill.position.set(-0.05, 0.19, s * (W / 2 - 0.02));
    body.add(sill);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.14), paint);
    mirror.position.set(0.72, 0.98, s * (W / 2 + 0.03));
    body.add(mirror);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, W * 0.92), black);
  splitter.position.set(L2 - 0.12, 0.15, 0);
  body.add(splitter);
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, W * 0.8), black);
  diff.position.set(-L2 + 0.18, 0.2, 0);
  body.add(diff);
  // Işıklar
  const tailMat = mat(0x8a0b0b, 0.2, 0.4, { emissive: new THREE.Color(0xff1a1a), emissiveIntensity: 0.35 });
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), tailMat);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(-L2 + 0.02, 0.68, s * (W / 2 - 0.22 - k * 0.22));
    body.add(tl);
  }
  const revMat = mat(0x666666, 0, 0.4, { emissive: new THREE.Color(0xffffff), emissiveIntensity: 0 });
  const rev = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.28), revMat);
  rev.position.set(-L2 + 0.0, 0.45, 0);
  body.add(rev);
  const headMat = mat(0xdde6f0, 0.2, 0.2, { emissive: new THREE.Color(0xeaf3ff), emissiveIntensity: 0.6 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.32), headMat);
    hl.position.set(L2 - 0.32, 0.64, s * (W / 2 - 0.32));
    hl.rotation.z = -0.35;
    body.add(hl);
  }
  // Egzozlar
  const chrome = mat(0xc9ced6, 0.9, 0.2);
  for (const z of [-0.42, -0.28, 0.28, 0.42]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12), chrome);
    ex.rotation.z = Math.PI / 2;
    ex.position.set(-L2 + 0.02, 0.28, z);
    body.add(ex);
  }
  // Tekerlekler
  const wheels = [];
  for (const [x, front] of [[rx, false], [fx, true]]) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, wr, s * (1.74 / 2));
      const wg = wheel(wr, 0.27, 0xd0d4da, 5, quality === 'high' ? 28 : 16);
      if (s < 0) wg.rotation.y = Math.PI;
      const spin = new THREE.Group();
      spin.add(wg);
      pivot.add(spin);
      root.add(pivot);
      wheels.push({ pivot, spin, front, side: s });
    }
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  // Yerel +X ileri → oyunda ileri −Z
  const holder = new THREE.Group();
  holder.add(root);
  root.rotation.y = Math.PI / 2;
  // Arka aks merkezi oyun pozunun referansı: gövdeyi ileri kaydır (arka aks x = rx → 0)
  root.position.z = rx; // ileri −Z: arka aks orijine gelsin
  return {
    group: holder,
    update({ wheelAngle = 0, steer = 0, brake = false, reverse = false, pitch = 0 } = {}) {
      for (const w of wheels) {
        w.spin.rotation.z = -wheelAngle;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
      tailMat.emissiveIntensity = brake ? 1.6 : 0.35;
      revMat.emissiveIntensity = reverse ? 1.2 : 0;
      body.rotation.z = pitch;
    },
    dispose() { holder.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}

// Basit trafik aracı (paylaşılan geometri, renk başına malzeme)
const TRAFFIC_GEOM = {};
export function buildTrafficCar(color, len = 4.4, width = 1.85) {
  if (!TRAFFIC_GEOM.body) {
    TRAFFIC_GEOM.body = profileBody([[-2.2, 0.25], [-2.2, 0.8], [-1.6, 0.9], [-1.1, 1.42], [0.6, 1.45], [1.2, 0.95], [2.2, 0.8], [2.2, 0.25]], 1.85, 0.08);
    TRAFFIC_GEOM.glass = profileBody([[-1.55, 0.93], [-1.05, 1.38], [0.55, 1.41], [1.1, 0.96]], 1.6, 0.03);
    TRAFFIC_GEOM.tire = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateX(Math.PI / 2);
    TRAFFIC_GEOM.light = new THREE.BoxGeometry(0.03, 0.12, 0.3);
  }
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  inner.rotation.y = Math.PI / 2;
  const body = new THREE.Mesh(TRAFFIC_GEOM.body, mat(color, 0.4, 0.4));
  body.scale.set(len / 4.4, 1, width / 1.85);
  inner.add(body);
  inner.add(new THREE.Mesh(TRAFFIC_GEOM.glass, mat(0x111820, 0.2, 0.1)));
  const tm = mat(0x16181b, 0, 0.9);
  for (const x of [-1.35, 1.35]) for (const s of [-1, 1]) {
    const t = new THREE.Mesh(TRAFFIC_GEOM.tire, tm);
    t.position.set(x, 0.33, s * 0.8);
    inner.add(t);
  }
  const red = mat(0x880000, 0, 0.5, { emissive: new THREE.Color(0xff2020), emissiveIntensity: 0.6 });
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(TRAFFIC_GEOM.light, red);
    l.position.set(-2.21, 0.72, s * 0.65);
    inner.add(l);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.sharedGeom = true; } });
  return g;
}
