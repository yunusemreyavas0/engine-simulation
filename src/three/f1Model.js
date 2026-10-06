// Formula 1 aracı (2020'ler, temsili) — prosedürel: karbon monokok + burun, yan kutular, motor kapağı + köpekbalığı yüzgeci,
// halo, sürücü kaskı, çok elemanlı ön kanat, arka kanat (DRS kanadı) + kiriş kanat, taban + difüzör, salıncak süspansiyon,
// 18" jant kapaklı tekerlekler. Renk düzeni: gümüş gövde, siyah karbon, turkuaz şeritler. Logo, yazı, numara yoktur.
// Yerel eksen: ileri +X, yukarı +Y, sol +Z; arka aks merkezi orijinde (carModel ile aynı arayüz).
import { THREE } from './viewer.js';
import { TAU, physical, std, loftGeometry, buildWheel, carbonTex, aoTex } from './carParts.js';

// Yuvarlatılmış dikdörtgen kesit (süperelips): merkez (x, yc, zc), yarı genişlik a, yarı yükseklik b
function ring(x, yc, zc, a, b, n, e = 3.2) {
  const out = [];
  for (let j = 0; j < n; j++) {
    const t = (j / n) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    out.push([x, yc + b * Math.sign(s) * Math.abs(s) ** (2 / e), zc + a * Math.sign(c) * Math.abs(c) ** (2 / e)]);
  }
  return out;
}

// Kanat profili (x: kiriş, y: kalınlık), z boyunca span kadar uzatılır; hücum kenarı +X
function airfoil(chord, thick, span, camber = 0.04) {
  const s = new THREE.Shape();
  s.moveTo(chord, 0);
  s.bezierCurveTo(chord * 0.8, thick * 1.2 + camber, chord * 0.3, thick + camber, 0, camber * 0.4);
  s.bezierCurveTo(chord * 0.3, camber * 0.6, chord * 0.8, -thick * 0.4, chord, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, curveSegments: 10 });
  g.translate(-chord, 0, -span / 2);
  return g;
}

function tube(points, r, mat, seg = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 8, false), mat);
}

function rod(a, b, r, mat) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}

export function buildF1Model(st, { quality = 'high', envMap = null } = {}) {
  const hq = quality === 'high';
  const R = st.wheelR;
  const WB = st.wheelbase;
  const xr = -st.rearOverhang;
  const xf = WB + st.frontOverhang;
  const trackH = st.track / 2;
  const n = hq ? 40 : 18;
  const paint = physical(st.color, { metalness: 0.75, roughness: 0.22, envMap }); // gümüş
  const ct = carbonTex();
  const carbon = std(ct ? 0xffffff : 0x15161a, 0.5, 0.35, ct ? { map: ct } : {});
  const black = std(0x0c0d0f, 0.4, 0.5);
  const teal = physical(st.accent || 0x00d2be, { metalness: 0.3, roughness: 0.25 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // ---------- Monokok + burun ----------
  // x boyunca: arka (motor önü) 1.2 → ön perde 3.35 → burun ucu xf − 0.12
  const chassis = [];
  const NS = hq ? 36 : 16;
  const xN = xf - 0.12;
  for (let i = 0; i <= NS; i++) {
    const x = 1.2 + ((xN - 1.2) * i) / NS;
    const k = Math.max(0, (x - 3.35) / (xN - 3.35)); // burunda 0 → 1
    const a = k > 0 ? 0.25 - 0.17 * k ** 0.8 : 0.36 - 0.11 * Math.max(0, (x - 2.4) / 0.95); // yarı genişlik
    const top = k > 0 ? 0.58 - 0.34 * k ** 1.2 : 0.66 - 0.08 * Math.max(0, (x - 2.5) / 0.85);
    const bot = k > 0 ? 0.16 + 0.04 * k : 0.07;
    chassis.push(ring(x, (top + bot) / 2, 0, a, (top - bot) / 2, n));
  }
  body.add(new THREE.Mesh(loftGeometry(chassis), paint));
  // burun ucu turkuaz şerit + burun altı siyah
  const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.012, 0.06), teal);
  noseStripe.position.set(xN - 0.75, 0.47, 0);
  noseStripe.rotation.z = -0.22;
  body.add(noseStripe);
  // kokpit açıklığı (koyu) + kask
  const cockpit = new THREE.Mesh(new THREE.CircleGeometry(1, 28), black);
  cockpit.scale.set(0.42, 0.2, 1);
  cockpit.rotation.x = -Math.PI / 2;
  cockpit.position.set(1.95, 0.667, 0);
  body.add(cockpit);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), physical(0xf2f4f6, { metalness: 0.2, roughness: 0.2 }));
  helmet.position.set(1.82, 0.78, 0);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 10, -0.9, 1.8, 1.1, 0.5), std(0x0a1a2a, 0.9, 0.05));
  visor.position.copy(helmet.position);
  const hstripe = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.012, 6, 24), teal);
  hstripe.position.copy(helmet.position);
  hstripe.rotation.y = Math.PI / 2;
  body.add(helmet, visor, hstripe);
  // ---------- Yan kutular (soğutma girişleri + "kola şişesi" daralma) ----------
  for (const s of [-1, 1]) {
    const pod = [];
    const NP = hq ? 26 : 12;
    for (let i = 0; i <= NP; i++) {
      const x = 0.15 + (2.15 * i) / NP;
      const t = i / NP; // 0 arka → 1 ön (giriş)
      const a = 0.08 + 0.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2);
      const top = 0.3 + 0.28 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2);
      const bot = 0.08 + 0.12 * t ** 3; // ön alt oyuk (undercut)
      const zc = s * (0.3 + a * 0.85);
      pod.push(ring(x, (top + bot) / 2, zc, a, (top - bot) / 2, n, 2.8));
    }
    body.add(new THREE.Mesh(loftGeometry(pod), paint));
    const inlet = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.26), black);
    inlet.rotation.y = Math.PI / 2;
    inlet.position.set(2.302, 0.43, s * 0.54);
    body.add(inlet);
    // turkuaz yan şerit
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.01), teal);
    stripe.position.set(1.35, 0.52, s * 0.72);
    stripe.rotation.z = 0.08;
    body.add(stripe);
  }
  // ---------- Motor kapağı + hava kutusu + köpekbalığı yüzgeci ----------
  const cover = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS; // 0 arka (vites kutusu) → 1 roll hoop
    const x = -0.35 + 1.95 * t;
    const a = 0.1 + 0.17 * t;
    const top = 0.5 + 0.45 * Math.sin(t * Math.PI / 2) ** 1.6;
    cover.push(ring(x, (top + 0.12) / 2, 0, a, (top - 0.12) / 2, n));
  }
  body.add(new THREE.Mesh(loftGeometry(cover), carbon));
  const intake = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateY(Math.PI / 2), black);
  intake.scale.set(1, 0.11, 0.09);
  intake.position.set(1.605, 0.88, 0);
  body.add(intake);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(1.2, 0); finShape.lineTo(0.05, 0.28); finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.008, bevelEnabled: false }), carbon);
  fin.position.set(-0.3, 0.6, -0.004);
  body.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.012), teal);
  finStripe.position.set(0.35, 0.68, 0);
  body.add(finStripe);
  // ---------- Halo ----------
  const haloMat = std(0x16181b, 0.6, 0.35);
  body.add(tube([[1.55, 0.66, 0.34], [1.62, 0.86, 0.34], [2.0, 0.93, 0.25], [2.25, 0.92, 0], [2.0, 0.93, -0.25], [1.62, 0.86, -0.34], [1.55, 0.66, -0.34]], 0.022, haloMat, hq ? 48 : 20));
  body.add(rod([2.25, 0.92, 0], [2.45, 0.66, 0], 0.024, haloMat));
  // Aynalar
  for (const s of [-1, 1]) {
    body.add(rod([2.1, 0.62, s * 0.36], [2.15, 0.76, s * 0.5], 0.008, black));
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.13), paint);
    m.position.set(2.15, 0.78, s * 0.52);
    body.add(m);
  }
  // ---------- Taban + difüzör ----------
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 1.62), carbon);
  floor.position.set(1.25, 0.055, 0);
  body.add(floor);
  for (const s of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.02), carbon);
    edge.position.set(1.0, 0.08, s * 0.81);
    body.add(edge);
  }
  const diff = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 1.0), carbon);
  diff.position.set(xr + 0.33, 0.17, 0);
  diff.rotation.z = -0.32;
  body.add(diff);
  for (let i = -2; i <= 2; i++) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.01), carbon);
    strake.position.set(xr + 0.33, 0.14, i * 0.22);
    body.add(strake);
  }
  // vites kutusu kaplaması + çarpışma yapısı + yağmur lambası
  const gb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.28), carbon);
  gb.position.set(-0.2, 0.3, 0);
  body.add(gb);
  const tailMat = std(0x4a0505, 0.2, 0.3, { emissive: new THREE.Color(0xff1a14), emissiveIntensity: 0.6 });
  const rain = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.12), tailMat);
  rain.position.set(xr + 0.06, 0.32, 0);
  body.add(rain);
  // ---------- Ön kanat (ana düzlem + 3 kanatçık, uç plakaları) ----------
  const fwY = 0.1;
  const fwX = xf - 0.06;
  const main = new THREE.Mesh(airfoil(0.36, 0.02, 1.9, 0.015), carbon);
  main.position.set(fwX, fwY, 0);
  body.add(main);
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) {
      const fl = new THREE.Mesh(airfoil(0.16 - k * 0.02, 0.012, 0.62, 0.01), k === 2 ? teal : paint);
      fl.position.set(fwX - 0.2 - k * 0.07, fwY + 0.05 + k * 0.045, s * (0.62 - k * 0.03));
      fl.rotation.z = 0.25 + k * 0.12;
      fl.rotation.x = s * 0.06;
      body.add(fl);
    }
  }
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.012), carbon);
    ep.position.set(fwX - 0.18, fwY + 0.08, s * 0.95);
    body.add(ep);
    body.add(rod([fwX - 0.25, fwY + 0.03, s * 0.05], [xN - 0.25, 0.22, s * 0.05], 0.012, carbon)); // burun direkleri
  }
  // ---------- Arka kanat + DRS kanadı + kiriş kanat ----------
  const rwX = xr + 0.12;
  const rwY = 0.88;
  const rmain = new THREE.Mesh(airfoil(0.3, 0.03, 0.98, 0.03), carbon);
  rmain.position.set(rwX + 0.1, rwY, 0);
  rmain.rotation.z = 0.12;
  body.add(rmain);
  const drs = new THREE.Mesh(airfoil(0.18, 0.015, 0.98, 0.015), paint);
  drs.position.set(rwX - 0.06, rwY + 0.1, 0);
  drs.rotation.z = 0.5;
  body.add(drs);
  const beam = new THREE.Mesh(airfoil(0.2, 0.015, 0.8, 0.012), carbon);
  beam.position.set(rwX + 0.05, 0.42, 0);
  body.add(beam);
  for (const s of [-1, 1]) {
    const epS = new THREE.Shape();
    epS.moveTo(0, 0); epS.lineTo(0.5, 0.15); epS.lineTo(0.5, 0.62); epS.quadraticCurveTo(0.2, 0.7, 0, 0.6); epS.closePath();
    const ep = new THREE.Mesh(new THREE.ExtrudeGeometry(epS, { depth: 0.012, bevelEnabled: false }), carbon);
    ep.position.set(rwX - 0.24, 0.4, s * 0.49 - 0.006);
    body.add(ep);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.014), teal);
    lip.position.set(rwX, 1.0, s * 0.49);
    body.add(lip);
  }
  body.add(rod([rwX + 0.05, 0.4, 0], [rwX + 0.12, rwY, 0], 0.02, carbon)); // kuğu boynu taşıyıcı
  // ---------- Süspansiyon (salıncaklar + itme çubukları) ----------
  const sus = std(0x1b1d21, 0.6, 0.4);
  for (const [ax, front] of [[0, false], [WB, true]]) {
    for (const s of [-1, 1]) {
      const wz = s * (trackH - 0.12);
      const inX = front ? WB : 0.15;
      const inZ = s * (front ? 0.2 : 0.18);
      for (const [y0, y1] of [[0.42, R + 0.12], [0.16, R - 0.14]]) {
        body.add(rod([inX + 0.18, y0, inZ], [ax, y1, wz], 0.014, sus));
        body.add(rod([inX - 0.22, y0, inZ], [ax, y1, wz], 0.014, sus));
      }
      body.add(rod([inX, front ? 0.55 : 0.2, inZ], [ax, R - 0.1, wz], 0.012, sus));
      body.add(rod([inX - 0.05, 0.3, inZ], [ax - 0.1, R, wz], 0.01, sus)); // rot kolu
    }
  }
  // ---------- Tekerlekler (ön lastik dar) ----------
  const wheels = [];
  const compound = std(0xd51f26, 0.2, 0.5); // yumuşak hamur şeridi (kırmızı)
  for (const [x, front] of [[0, false], [WB, true]]) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, R, s * trackH);
      const w = front ? st.tireW * 0.76 : st.tireW;
      const wh = buildWheel(R, w, 'f1', st.caliper, quality);
      const band = new THREE.Mesh(new THREE.TorusGeometry(R * 0.82, 0.006, 6, hq ? 48 : 24), compound);
      band.position.z = w / 2 + 0.002;
      wh.group.add(band);
      if (s < 0) wh.group.rotation.y = Math.PI;
      const spin = new THREE.Group();
      spin.add(wh.group);
      pivot.add(spin);
      const calHolder = new THREE.Group();
      calHolder.add(wh.caliper);
      if (s < 0) calHolder.rotation.y = Math.PI;
      pivot.add(calHolder);
      root.add(pivot);
      wheels.push({ pivot, spin, front });
    }
  }
  const ao = aoTex();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry((xf - xr) * 1.05, st.width * 1.2), ao ? new THREE.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false, opacity: 0.85 }) : new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set((xr + xf) / 2, 0.012, 0);
  root.add(shadow);
  root.traverse(o => { if (o.isMesh && o !== shadow && !(o.material && o.material.transparent)) { o.castShadow = true; o.receiveShadow = hq; } });
  const holder = new THREE.Group();
  holder.add(root);
  root.rotation.y = Math.PI / 2;
  return {
    group: holder,
    paint,
    setPaint(hex) { paint.color.setHex(hex); },
    setLights() { /* F1'de far yok */ },
    update({ wheelAngle = 0, steer = 0, brake = false, pitch = 0 } = {}) {
      for (const w of wheels) {
        w.spin.rotation.z = -wheelAngle;
        w.pivot.rotation.y = w.front ? steer : 0;
      }
      tailMat.emissiveIntensity = brake ? 3 : 0.6;
      body.rotation.z = pitch * 0.4; // sert süspansiyon
    },
    dispose() { holder.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.map) o.material.dispose(); }); },
  };
}
