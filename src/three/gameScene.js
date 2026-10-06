// Oyun sahneleri (metre): ortak temel (görüntüleyici, gökyüzü, sis, ışık, oyuncu aracı, takip kamerası)
// + sürüş dünyası (3 şeritli sonsuz yol, bariyer, direkler, ağaçlar, trafik) + park dünyası (park alanı, çizgiler, duvar).
// Oyun koordinatı (x sağ, y ileri) → Three: (x, 0, −y).
import { THREE, Viewer } from './viewer.js';
import { TH, onThemeChange } from '../core/theme.js';
import { buildCoupe3D, buildTrafficCar } from './car3d.js';
import { LANE_W, ROAD_HALF, RAIL_X } from '../game/driving.js';
import { CAR_DIMS } from '../game/physics.js';

const SKY = { dark: 0x1b2533, light: 0xbfdcf5 };
const GRASS = { dark: 0x22301f, light: 0x7fa86a };

export class GameScene {
  constructor(container, { quality = 'high' } = {}) {
    this.viewer = new Viewer(container, { quality, orbit: false, fov: 55 });
    const v = this.viewer;
    this.scene = v.scene;
    this.camera = v.camera;
    this.camera.near = 0.1;
    this.camera.far = 900;
    this.camera.updateProjectionMatrix();
    this.scene.fog = new THREE.Fog(0xbfdcf5, 120, 420);
    this.car = buildCoupe3D({ quality });
    this.scene.add(this.car.group);
    v.sun.position.set(30, 60, 20);
    v.sun.target = this.car.group;
    const sc = v.sun.shadow.camera;
    sc.left = -25; sc.right = 25; sc.top = 25; sc.bottom = -25; sc.near = 1; sc.far = 200;
    sc.updateProjectionMatrix();
    this.camPos = new THREE.Vector3(0, 4, 9);
    this.camLook = new THREE.Vector3();
    this.camMode = 'chase';
    this.unTheme = onThemeChange(() => this.applyTheme());
    this.applyTheme();
  }

  applyTheme() {
    const t = TH.name === 'light' ? 'light' : 'dark';
    this.scene.background = new THREE.Color(SKY[t]);
    this.scene.fog.color = new THREE.Color(SKY[t]);
    this.viewer.hemi.intensity = t === 'light' ? 1.25 : 0.75;
    this.viewer.sun.intensity = t === 'light' ? 2.4 : 1.2;
    if (this.ground) this.ground.material.color.setHex(GRASS[t]);
    if (this.onTheme) this.onTheme(t);
  }

  // Oyuncu aracını yerleştir ve kamerayı güncelle; pose: arka aks merkezi
  placeCar(pose, { wheelAngle = 0, steer = 0, brake = false, reverse = false, accel = 0 } = {}, dt = 0.016) {
    const g = this.car.group;
    g.position.set(pose.x, 0, -pose.y);
    g.rotation.y = -pose.psi;
    this.car.update({ wheelAngle, steer: -steer, brake, reverse, pitch: Math.max(-0.03, Math.min(0.03, -accel * 0.004)) });
    const s = Math.sin(pose.psi);
    const c = Math.cos(pose.psi);
    const mid = CAR_DIMS.length / 2 - CAR_DIMS.rearOverhang;
    const cx = pose.x + s * mid;
    const cz = -(pose.y + c * mid);
    let want;
    let look;
    if (this.camMode === 'top') {
      want = new THREE.Vector3(cx, 22, cz + 0.01);
      look = new THREE.Vector3(cx, 0, cz);
    } else {
      // Dikey (telefon) ekranda kamera biraz daha geride ve yüksekte
      const narrow = this.camera.aspect < 1 ? 1.45 : 1;
      const back = (this.camBack || 8.5) * narrow;
      const up = (this.camUp || 3.4) * narrow;
      want = new THREE.Vector3(cx - s * back, up, cz + c * back);
      look = new THREE.Vector3(cx + s * 9, 1.0, cz - c * 9);
    }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 6);
    this.snap = false;
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (this.camMode === 'top') this.camera.up.set(0, 0, -1); else this.camera.up.set(0, 1, 0);
  }

  render() { this.viewer.render(); }

  dispose() {
    this.unTheme();
    this.viewer.dispose();
  }
}

// ---------- Sürüş dünyası ----------
export class DriveWorld extends GameScene {
  constructor(container, opts) {
    super(container, opts);
    const S = this.scene;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: GRASS.light, roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    S.add(this.ground);
    const roadW = ROAD_HALF * 2 + 1.6;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, 900), new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.9 }));
    this.road.rotation.x = -Math.PI / 2;
    this.road.position.y = 0.01;
    this.road.receiveShadow = true;
    S.add(this.road);
    const white = new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.6 });
    for (const s of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 900), white);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(s * (ROAD_HALF - 0.15), 0.02, 0);
      S.add(edge);
      this[`edge${s}`] = edge;
    }
    // Kesikli şerit çizgileri (3 m çizgi, 9 m boşluk)
    this.dashStep = 12;
    this.nDash = 70;
    this.dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 3).rotateX(-Math.PI / 2), white, this.nDash * 2);
    S.add(this.dashes);
    // Bariyerler + direkler
    const rail = new THREE.MeshStandardMaterial({ color: 0xa9b1bb, metalness: 0.7, roughness: 0.35 });
    this.rails = [];
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 900), rail);
      r.position.set(s * RAIL_X, 0.6, 0);
      r.castShadow = true;
      S.add(r);
      this.rails.push(r);
    }
    this.postStep = 4;
    this.nPost = 120;
    this.posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.75, 0.1), rail, this.nPost * 2);
    S.add(this.posts);
    // Ağaçlar (gövde + taç), konumlar dizinden türetilir (tekrarlanabilir)
    this.treeStep = 9;
    this.nTree = 60;
    this.trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x5b3d22, roughness: 1 }), this.nTree * 2);
    this.crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 1 }), this.nTree * 2);
    this.trunks.castShadow = true;
    this.crowns.castShadow = true;
    S.add(this.trunks, this.crowns);
    // Mesafe tabelaları (her 100 m)
    this.signs = [];
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const tex = new THREE.CanvasTexture(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: tex }));
      m.userData = { canvas: c, tex, km: null };
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), rail);
      pole.position.y = -1.0;
      m.add(pole);
      S.add(m);
      this.signs.push(m);
    }
    this.trafficMeshes = new Map();
    this.mtx = new THREE.Matrix4();
    this.camBack = 9.2;
    this.camUp = 3.7;
  }

  sync(game, dt) {
    const py = game.pose.y;
    const z0 = -py;
    this.ground.position.z = z0;
    this.road.position.z = z0;
    for (const s of [-1, 1]) this[`edge${s}`].position.z = z0;
    for (const r of this.rails) r.position.z = z0;
    const m = this.mtx;
    // şerit çizgileri
    const base = Math.floor((py - 60) / this.dashStep) * this.dashStep;
    let i = 0;
    for (let k = 0; k < this.nDash; k++) {
      const y = base + k * this.dashStep + 1.5;
      for (const x of [-LANE_W / 2, LANE_W / 2]) { m.makeTranslation(x, 0.02, -y); this.dashes.setMatrixAt(i++, m); }
    }
    this.dashes.instanceMatrix.needsUpdate = true;
    // direkler
    const pb = Math.floor((py - 40) / this.postStep) * this.postStep;
    i = 0;
    for (let k = 0; k < this.nPost; k++) {
      const y = pb + k * this.postStep;
      for (const s of [-1, 1]) { m.makeTranslation(s * (RAIL_X + 0.06), 0.37, -y); this.posts.setMatrixAt(i++, m); }
    }
    this.posts.instanceMatrix.needsUpdate = true;
    // ağaçlar
    const tb = Math.floor((py - 60) / this.treeStep);
    i = 0;
    for (let k = 0; k < this.nTree; k++) {
      const idx = tb + k;
      for (const s of [-1, 1]) {
        const h = Math.sin(idx * 12.9898 + s * 78.233) * 43758.5453;
        const f = h - Math.floor(h);
        const x = s * (RAIL_X + 4 + f * 16);
        const y = idx * this.treeStep + f * 5;
        const sc = 0.75 + f * 0.6;
        m.makeScale(sc, sc, sc).setPosition(x, 1.1 * sc, -y);
        this.trunks.setMatrixAt(i, m);
        m.makeScale(sc, sc, sc).setPosition(x, (2.2 + 2.1) * sc, -y);
        this.crowns.setMatrixAt(i, m);
        i++;
      }
    }
    this.trunks.instanceMatrix.needsUpdate = true;
    this.crowns.instanceMatrix.needsUpdate = true;
    // tabelalar
    const sb = Math.floor(py / 100) * 100;
    this.signs.forEach((sg, k) => {
      const d = sb + (k + 1) * 100 - 100;
      sg.position.set(RAIL_X + 1.5, 2.2, -d);
      if (sg.userData.km !== d) {
        sg.userData.km = d;
        const ctx = sg.userData.canvas.getContext('2d');
        ctx.fillStyle = '#1f6f3a'; ctx.fillRect(0, 0, 128, 64);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(3, 3, 122, 58);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d} m`, 64, 34);
        sg.userData.tex.needsUpdate = true;
      }
    });
    // trafik
    const seen = new Set();
    for (const t of game.traffic) {
      seen.add(t.id);
      let mesh = this.trafficMeshes.get(t.id);
      if (!mesh) { mesh = buildTrafficCar(t.color, t.len, t.width); this.scene.add(mesh); this.trafficMeshes.set(t.id, mesh); }
      mesh.position.set(t.x, 0, -t.y);
    }
    for (const [id, mesh] of this.trafficMeshes) {
      if (!seen.has(id)) {
        this.scene.remove(mesh);
        mesh.traverse(o => { if (o.material) o.material.dispose(); });
        this.trafficMeshes.delete(id);
      }
    }
    const pt = game.pt;
    this.wheelAngle = (this.wheelAngle || 0) + (pt.v / 0.335) * dt;
    this.placeCar(game.pose, { wheelAngle: this.wheelAngle, steer: game.delta, brake: pt.brake > 0.05, reverse: pt.gear === 'R', accel: pt.aFilt }, dt);
  }
}

// ---------- Park dünyası ----------
export class ParkWorld extends GameScene {
  constructor(container, opts) {
    super(container, opts);
    this.scene.fog.near = 60;
    this.scene.fog.far = 220;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: GRASS.light, roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.lot = new THREE.Mesh(new THREE.PlaneGeometry(40, 70), new THREE.MeshStandardMaterial({ color: 0x353a41, roughness: 0.95 }));
    this.lot.rotation.x = -Math.PI / 2;
    this.lot.position.set(1, 0.01, -20);
    this.lot.receiveShadow = true;
    this.scene.add(this.lot);
    this.items = [];
    this.camBack = 7;
    this.camUp = 4.2;
  }

  clearItems() {
    for (const o of this.items) {
      this.scene.remove(o);
      o.traverse(c => { if (c.material && !c.userData.shared) c.material.dispose(); if (c.geometry && !c.userData.sharedGeom) c.geometry.dispose(); });
    }
    this.items = [];
  }

  add(o) { this.scene.add(o); this.items.push(o); return o; }

  // Yuva çizgisi (U biçimli, ön tarafı açık) — kutu: { cx, cy, hw, hl, psi }
  slotLines(b, color = 0xf2f4f7, w = 0.12, open = true) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color });
    const seg = (x, z, sx, sz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), m); p.position.set(x, 0.025, z); g.add(p); };
    // yerel: ileri −Z (ψ yönü), sağ +X
    seg(-b.hw, 0, w, b.hl * 2);
    seg(b.hw, 0, w, b.hl * 2);
    seg(0, b.hl, b.hw * 2 + w, w); // arka (yuvanın dibi)
    if (!open) seg(0, -b.hl, b.hw * 2 + w, w);
    g.position.set(b.cx, 0, -b.cy);
    g.rotation.y = -b.psi;
    return g;
  }

  load(sc) {
    this.clearItems();
    this.sc = sc;
    // Hedef yuva: yeşil yarı saydam zemin + çizgiler
    const s = sc.slot;
    this.slotMat = new THREE.MeshBasicMaterial({ color: 0x3fcf6e, transparent: true, opacity: 0.25, depthWrite: false });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 2, s.hl * 2).rotateX(-Math.PI / 2), this.slotMat);
    fill.position.set(s.cx, 0.02, -s.cy);
    fill.rotation.y = -s.psi;
    this.add(fill);
    this.add(this.slotLines(s, 0xffd166, 0.14, sc.type === 'parallel' ? false : true));
    // Yön oku (hedef: aracın burnu bu yöne)
    // Ok ucu şekilde +y'de; rotateX(−90°) sonrası −Z'ye (aracın ileri yönü) bakar
    const arrowShape = new THREE.Shape([new THREE.Vector2(0, 0.9), new THREE.Vector2(-0.45, -0.1), new THREE.Vector2(-0.15, -0.1), new THREE.Vector2(-0.15, -0.8), new THREE.Vector2(0.15, -0.8), new THREE.Vector2(0.15, -0.1), new THREE.Vector2(0.45, -0.1)]);
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 }));
    arrow.position.set(s.cx, 0.03, -s.cy);
    arrow.rotation.y = -s.psi;
    this.add(arrow);
    for (const o of sc.obstacles) {
      if (o.kind === 'car') {
        const c = buildTrafficCar(o.color);
        c.position.set(o.cx, 0, -o.cy);
        c.rotation.y = -o.psi;
        this.add(c);
        this.add(this.slotLines({ ...o, hw: s.type === 'parallel' ? 1.2 : Math.min(1.5, s.hw), hl: Math.max(2.75, o.hl + 0.4) }, 0xf2f4f7, 0.12, sc.type !== 'parallel'));
      } else {
        const h2 = o.kind === 'curb' ? 0.16 : 1.3;
        const m = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 2, h2, o.hl * 2), new THREE.MeshStandardMaterial({ color: o.kind === 'curb' ? 0xb9bec5 : 0x8d96a1, roughness: 0.9 }));
        m.position.set(o.cx, h2 / 2, -o.cy);
        m.rotation.y = -o.psi;
        m.castShadow = true;
        m.receiveShadow = true;
        this.add(m);
      }
    }
    this.snap = true;
  }

  sync(game, dt) {
    const pt = game.pt;
    const ok = game.parkState && game.parkState.inside && game.parkState.angleOk;
    if (this.slotMat) { this.slotMat.color.setHex(ok ? 0x3fcf6e : 0xffd166); this.slotMat.opacity = ok ? 0.45 : 0.22; }
    this.wheelAngle = (this.wheelAngle || 0) + (pt.v / 0.335) * dt;
    this.placeCar(game.pose, { wheelAngle: this.wheelAngle, steer: game.delta, brake: pt.brake > 0.05, reverse: pt.gear === 'R' || (pt.isAuto && pt.auto.selector === 'R'), accel: pt.aFilt }, dt);
    if (this.camMode === 'top') {
      // Üstten: araç ile yuvanın ortası, aradaki mesafeye göre yükseklik
      const s = game.sc.slot;
      const mx = (this.car.group.position.x + s.cx) / 2;
      const mz = (this.car.group.position.z - s.cy) / 2;
      const d = Math.hypot(this.car.group.position.x - s.cx, this.car.group.position.z + s.cy);
      const hgt = Math.max(14, d * 1.25 + 8) * (this.camera.aspect < 1 ? 1.6 : 1);
      this.camPos.set(mx, hgt, mz + 0.01);
      this.camLook.set(mx, 0, mz);
      this.camera.position.copy(this.camPos);
      this.camera.up.set(0, 0, -1);
      this.camera.lookAt(this.camLook);
    }
  }
}
