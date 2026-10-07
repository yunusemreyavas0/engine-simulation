// 3D görüntüleyici: sahne, kamera, ışıklar, tema uyumu, yörünge kontrolü (fare + dokunma),
// parça seçimi (raycast), vurgulama, patlatılmış görünüm, kesit düzlemi, saydam/tel kafes, kalite anahtarı.
// Modeller ModelBuilder ile parça parça üretilir (her parça bir sarmalayıcı Group → patlatma ofseti burada uygulanır,
// animasyon iç nesnelerde yapılır).
import * as THREE from '../vendor/three.module.min.js';
import { TH, onThemeChange } from '../core/theme.js';

export { THREE };

const SCENE_BG = { dark: 0x0f151d, light: 0xeef2f6 };
const GRID_COL = { dark: [0x2a3544, 0x1c2430], light: [0xc5ced8, 0xdde3ea] };

// ---------- Malzemeler ----------
export const MATS = {
  steel: { color: 0xa9b3be, metalness: 0.75, roughness: 0.35 },
  darkSteel: { color: 0x5b6470, metalness: 0.7, roughness: 0.45 },
  forged: { color: 0x8d97a3, metalness: 0.8, roughness: 0.3 },
  castIron: { color: 0x6d747c, metalness: 0.4, roughness: 0.75 },
  alu: { color: 0xc8ced6, metalness: 0.5, roughness: 0.45 },
  aluDark: { color: 0x9aa3ad, metalness: 0.5, roughness: 0.5 },
  copper: { color: 0xc8743a, metalness: 0.8, roughness: 0.35 },
  brass: { color: 0xc9a14a, metalness: 0.8, roughness: 0.35 },
  bearing: { color: 0xd7b56d, metalness: 0.8, roughness: 0.3 },
  rubber: { color: 0x22252a, metalness: 0.0, roughness: 0.9 },
  gasket: { color: 0x7a3b2a, metalness: 0.2, roughness: 0.6 },
  black: { color: 0x2b2f35, metalness: 0.3, roughness: 0.6 },
  ceramic: { color: 0xf1efe8, metalness: 0.0, roughness: 0.4 },
  red: { color: 0xc8141c, metalness: 0.45, roughness: 0.35 },
  blue: { color: 0x2f6fd6, metalness: 0.3, roughness: 0.5 },
  orange: { color: 0xe07a2a, metalness: 0.3, roughness: 0.5 },
  green: { color: 0x2f9a5a, metalness: 0.3, roughness: 0.5 },
  magnet: { color: 0x7d8796, metalness: 0.6, roughness: 0.4 },
  oil: { color: 0xb88a2a, metalness: 0.1, roughness: 0.3 },
  gas: { color: 0x3b8bff, metalness: 0.0, roughness: 1.0, transparent: true, opacity: 0.45, depthWrite: false },
  glass: { color: 0x9fc6ff, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.25, depthWrite: false },
};

export function material(key) {
  const d = MATS[key] || MATS.steel;
  return new THREE.MeshStandardMaterial({ ...d });
}

// ---------- Model kurucu ----------
export class ModelBuilder {
  constructor({ quality = 'high' } = {}) {
    this.q = quality;
    this.seg = quality === 'high' ? 1 : 0.5; // eğri bölümlenme çarpanı
    this.root = new THREE.Group();
    this.parts = [];
  }

  // Bölüm sayısı (kaliteye göre)
  n(base) {
    return Math.max(6, Math.round(base * this.seg));
  }

  // Parça: id benzersiz, name listede gruplanır. explode: [x, y, z] patlatma yönü/mesafesi (model birimi)
  part(id, name, desc, explode = [0, 0, 0], opts = {}) {
    const g = new THREE.Group();
    g.name = id;
    g.userData.partId = id;
    (opts.parent || this.root).add(g);
    if (opts.pos) g.position.set(...opts.pos);
    const p = { id, name, desc, group: g, explode: new THREE.Vector3(...explode), mats: {}, list: opts.list !== false, ghost: opts.ghost ?? 1, category: opts.category || '' };
    // anahtar sonuna ':ds' eklenirse iki yüzlü (ör. silindir gömleği içi)
    p.mat = key => {
      if (!p.mats[key]) {
        const [k, flag] = key.split(':');
        const m = material(k);
        if (flag === 'ds') m.side = THREE.DoubleSide;
        m.userData.side = m.side;
        if (p.ghost < 1) { m.transparent = true; m.opacity = p.ghost; m.depthWrite = false; }
        m.userData.baseOpacity = m.opacity;
        m.userData.baseTransparent = m.transparent;
        m.userData.baseDepthWrite = m.depthWrite;
        p.mats[key] = m;
      }
      return p.mats[key];
    };
    // Parçaya mesh ekle (parent: parça grubu veya onun içindeki bir alt grup)
    p.add = (geom, matKey, { pos = null, rot = null, parent = null, name = '' } = {}) => {
      const mesh = new THREE.Mesh(geom, p.mat(matKey));
      if (pos) mesh.position.set(...pos);
      if (rot) mesh.rotation.set(...rot);
      mesh.userData.partId = id;
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      (parent || g).add(mesh);
      return mesh;
    };
    p.sub = (parent = null) => {
      const s = new THREE.Group();
      (parent || g).add(s);
      return s;
    };
    this.parts.push(p);
    return p;
  }

  // Kurulum bitince çağrılır: durağan parçaları birleştir
  finish() {
    mergeStatic(this.root);
    return this.root;
  }
}

// Aynı ebeveyn altında aynı malzemeyi kullanan durağan mesh'leri tek mesh'te birleştirir (çizim çağrısı azalır).
// userData.keep = true olanlar (animasyonla ayrı ayrı hareket edenler) ve InstancedMesh'ler dokunulmaz.
export function mergeStatic(root) {
  const parents = [];
  root.traverse(o => { if (o.children && o.children.length > 1) parents.push(o); });
  let saved = 0;
  for (const par of parents) {
    const groups = new Map();
    for (const ch of par.children) {
      if (!ch.isMesh || ch.isInstancedMesh || ch.userData.keep || ch.children.length) continue;
      const k = ch.material.uuid;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(ch);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const geoms = list.map(m => {
        m.updateMatrix();
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        if (!g.attributes.normal) g.computeVertexNormals();
        g.applyMatrix4(m.matrix);
        return g;
      });
      let n = 0;
      for (const g of geoms) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3);
      const nor = new Float32Array(n * 3);
      let o = 0;
      for (const g of geoms) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      const mesh = new THREE.Mesh(bg, list[0].material);
      mesh.userData.partId = list[0].userData.partId;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      for (const m of list) { par.remove(m); m.geometry.dispose(); }
      par.add(mesh);
      saved += list.length - 1;
    }
  }
  return saved;
}

// ---------- Yörünge kontrolü ----------
class Orbit {
  constructor(camera, el, onTap) {
    this.camera = camera;
    this.el = el;
    this.target = new THREE.Vector3();
    this.theta = 0.7; // azimut
    this.phi = 1.1; // kutup açısı
    this.radius = 10;
    this.goal = { theta: this.theta, phi: this.phi, radius: this.radius, target: this.target.clone() };
    this.minR = 1;
    this.maxR = 1e5;
    this.onTap = onTap;
    this.pointers = new Map();
    this.enabled = true;
    const opt = { passive: false };
    this.h = {
      down: e => this.down(e), move: e => this.move(e), up: e => this.up(e),
      wheel: e => this.wheel(e), ctx: e => e.preventDefault(),
    };
    el.addEventListener('pointerdown', this.h.down, opt);
    window.addEventListener('pointermove', this.h.move, opt);
    window.addEventListener('pointerup', this.h.up, opt);
    window.addEventListener('pointercancel', this.h.up, opt);
    el.addEventListener('wheel', this.h.wheel, opt);
    el.addEventListener('contextmenu', this.h.ctx);
    el.style.touchAction = 'none';
  }

  set(theta, phi, radius, target) {
    Object.assign(this.goal, { theta, phi, radius, target: target.clone() });
    Object.assign(this, { theta, phi, radius });
    this.target.copy(target);
  }

  down(e) {
    if (!this.enabled) return;
    this.el.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, shift: e.shiftKey });
    this.moved = 0;
    if (this.pointers.size === 2) this.pinch = this.pinchState();
  }

  pinchState() {
    const [a, b] = [...this.pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    const h = this.el.clientHeight || 400;
    if (this.pointers.size === 1) {
      if (p.btn === 2 || p.btn === 1 || p.shift) this.pan(dx, dy);
      else {
        this.goal.theta -= (dx / h) * 3.2;
        this.goal.phi = Math.min(Math.PI - 0.05, Math.max(0.05, this.goal.phi - (dy / h) * 3.2));
      }
    } else if (this.pointers.size === 2) {
      const s = this.pinchState();
      if (this.pinch && s.d > 0) {
        // iki parmak: oran yumuşatılır (üs 0,7) → ani yaklaşma olmaz
        this.goal.radius = Math.min(this.maxR, Math.max(this.minR, this.goal.radius * (this.pinch.d / s.d) ** 0.7));
        this.pan(s.cx - this.pinch.cx, s.cy - this.pinch.cy);
      }
      this.pinch = s;
    }
  }

  up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (this.moved < 6 && this.onTap && e.type === 'pointerup') this.onTap(e);
  }

  // Tekerlek / dokunmatik yüzey: yakınlaşma kaydırma miktarıyla orantılı (dokunmatik yüzeyde çok sayıda küçük olay gelir;
  // eskiden her olay sabit %12 yakınlaştırdığı için iki parmakla kaydırırken birden çok fazla yaklaşıyordu)
  wheel(e) {
    if (!this.enabled) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const sens = e.ctrlKey ? 0.004 : 0.0011; // ctrlKey: dokunmatik yüzeyde kıstırma hareketi
    const step = Math.max(-0.1, Math.min(0.1, e.deltaY * unit * sens));
    this.goal.radius = Math.min(this.maxR, Math.max(this.minR, this.goal.radius * Math.exp(step)));
  }

  pan(dx, dy) {
    const h = this.el.clientHeight || 400;
    const scale = (this.goal.radius * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
    this.goal.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
  }

  update(dt = 1 / 60) {
    const k = 1 - Math.exp(-dt * 14);
    this.theta += (this.goal.theta - this.theta) * k;
    this.phi += (this.goal.phi - this.phi) * k;
    this.radius += (this.goal.radius - this.radius) * k;
    this.target.lerp(this.goal.target, k);
    const sp = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sp * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sp * Math.cos(this.theta),
    );
    this.camera.lookAt(this.target);
  }

  dispose() {
    this.el.removeEventListener('pointerdown', this.h.down);
    window.removeEventListener('pointermove', this.h.move);
    window.removeEventListener('pointerup', this.h.up);
    window.removeEventListener('pointercancel', this.h.up);
    this.el.removeEventListener('wheel', this.h.wheel);
    this.el.removeEventListener('contextmenu', this.h.ctx);
  }
}

// ---------- Görüntüleyici ----------
export class Viewer {
  constructor(container, { quality = 'high', onPick = null, orbit = true, fov = 38 } = {}) {
    this.container = container;
    this.quality = quality;
    this.onPick = onPick;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'three-canvas';
    container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: quality === 'high', powerPreference: 'high-performance' });
    this.renderer.localClippingEnabled = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 1, 1e5);
    this.hemi = new THREE.HemisphereLight(0xdfe9ff, 0x2a2f36, 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.position.set(1, 2, 1.4);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight(0xbcd2ff, 0.7);
    this.fill.position.set(-1.5, 0.6, -1);
    this.scene.add(this.fill);
    this.model = null;
    this.parts = [];
    this.explode = 0;
    this.mode = 'normal';
    this.selected = null;
    this.section = { on: false, offset: 0, plane: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0) };
    this.orbit = orbit ? new Orbit(this.camera, this.canvas, e => this.tap(e)) : null;
    this.raycaster = new THREE.Raycaster();
    this.fps = 0;
    this.frames = 0;
    this.fpsT = performance.now();
    this.lastT = performance.now();
    this.unTheme = onThemeChange(() => this.applyTheme());
    this.applyTheme();
    this.applyQuality();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  applyTheme() {
    const t = TH.name === 'light' ? 'light' : 'dark';
    this.scene.background = new THREE.Color(SCENE_BG[t]);
    this.hemi.intensity = t === 'light' ? 1.3 : 1.05;
    this.hemi.groundColor = new THREE.Color(t === 'light' ? 0x9aa3ad : 0x20252c);
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid.material.dispose(); this.grid = null; }
    if (this.gridSize) this.makeGrid();
  }

  makeGrid() {
    const t = TH.name === 'light' ? 'light' : 'dark';
    this.grid = new THREE.GridHelper(this.gridSize, 20, GRID_COL[t][0], GRID_COL[t][1]);
    this.grid.position.y = this.gridY;
    this.scene.add(this.grid);
  }

  applyQuality() {
    const high = this.quality === 'high';
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(window.devicePixelRatio || 1, 1) * 0.75);
    this.renderer.shadowMap.enabled = high;
    this.sun.castShadow = high;
    if (high) {
      this.sun.shadow.mapSize.set(1024, 1024);
    }
    this.resize(true);
  }

  setQuality(q) {
    this.quality = q;
    this.applyQuality();
  }

  resize(force = false) {
    const w = Math.max(50, this.container.clientWidth);
    const h = Math.max(50, this.container.clientHeight);
    if (!force && w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // Modeli yerleştir (eski model atılır)
  setModel(built, { keepView = false } = {}) {
    if (this.model) { this.scene.remove(this.model.root); disposeTree(this.model.root); }
    this.model = built;
    this.parts = built.parts;
    this.scene.add(built.root);
    built.root.updateMatrixWorld(true);
    for (const p of this.parts) p.base = p.group.position.clone();
    const box = new THREE.Box3().setFromObject(built.root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.y, size.z) * 0.62 || 1;
    this.frame = { center, r, box };
    // isteğe bağlı odak kutusu (ör. BİRLİKTE: saydam gövde yerine güç aktarma organlarına yakın başla)
    this.focus = built.focusBox || null;
    this.explodeScale = r * 0.9;
    this.camera.near = r / 200;
    this.camera.far = r * 60;
    this.camera.updateProjectionMatrix();
    // Işık ve gölge kutusu modele göre
    this.sun.position.copy(center).add(new THREE.Vector3(r * 1.2, r * 2.2, r * 1.6));
    this.sun.target.position.copy(center);
    const sc = this.sun.shadow.camera;
    sc.left = -r * 1.6; sc.right = r * 1.6; sc.top = r * 1.6; sc.bottom = -r * 1.6; sc.near = r * 0.2; sc.far = r * 6;
    sc.updateProjectionMatrix();
    this.gridSize = r * 5;
    this.gridY = box.min.y - r * 0.02;
    this.applyTheme();
    if (this.orbit) {
      this.orbit.minR = r * 0.25;
      this.orbit.maxR = r * 8;
      if (!keepView || !this.viewSet) this.resetView();
    }
    this.section.range = r;
    this.applyMode();
    this.setExplode(this.explode);
    this.applySection();
  }

  resetView() {
    if (!this.orbit || !this.frame) return;
    // Uzun modellerde (şanzıman) en büyük boyut yerine boyutların ortalamasıyla daha yakın başla
    const fb = this.focus || this.frame.box;
    const sz = fb.getSize(new THREE.Vector3());
    const fr = Math.max(sz.x, sz.y, sz.z) * 0.62;
    const rr = Math.max(fr * 0.7, ((sz.x + sz.y + sz.z) / 3) * 0.62);
    this.orbit.set(0.75, 1.12, rr * 2.6, fb.getCenter(new THREE.Vector3()));
    this.viewSet = true;
  }

  setExplode(f) {
    this.explode = f;
    for (const p of this.parts) if (p.base) p.group.position.copy(p.base).addScaledVector(p.explode, f * (this.explodeScale || 1) / (this.frame ? this.frame.r : 1));
  }

  forEachMat(fn) {
    for (const p of this.parts) for (const m of Object.values(p.mats)) fn(m, p);
  }

  // mode: 'normal' | 'xray' | 'wire'
  setMode(mode) {
    this.mode = mode;
    this.applyMode();
  }

  applyMode() {
    const sel = this.selected;
    this.forEachMat((m, p) => {
      const isSel = sel && p.name === sel;
      m.wireframe = this.mode === 'wire' && !isSel;
      const ghost = this.focusGhost && this.focusGhost.has(p.name); // seçili parçayı örten parçalar
      if ((this.mode === 'xray' || ghost) && !isSel) {
        m.transparent = true;
        m.opacity = Math.min(m.userData.baseOpacity, 0.16);
        m.depthWrite = false;
      } else {
        m.transparent = m.userData.baseTransparent;
        m.opacity = m.userData.baseOpacity;
        m.depthWrite = m.userData.baseDepthWrite;
      }
      if (m.emissive) {
        m.emissive.setHex(isSel ? 0x2266ff : (m.userData.emissiveBase || 0x000000));
        if (isSel) m.emissiveIntensity = 0.55;
        else if (!m.userData.phaseGlow) m.emissiveIntensity = 0;
      }
      m.needsUpdate = true;
    });
  }

  select(name) {
    this.selected = name;
    if (!name) this.focusGhost = null;
    this.applyMode();
  }

  // Seçilen parçayı görünür bir açıdan göster: parçanın etrafındaki aday kamera yönlerinden ışın atılır, parçayı en az
  // örten yön seçilir (eşitlikte mevcut bakış yönüne yakın olan); kalan örten parçalar seçim süresince saydamlaşır.
  focusPart(name) {
    if (!this.orbit || !this.model || !name) return null;
    const own = this.parts.filter(p => p.name === name && p.group.visible);
    if (!own.length) return null;
    this.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const p of own) p.group.traverse(o => { if (o.isMesh && o.visible) box.expandByObject(o); });
    if (box.isEmpty()) return null;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1e-6);
    const fr = this.frame ? this.frame.r : maxDim;
    const fit = (maxDim / 2) / Math.sin((this.camera.fov * Math.PI) / 360) * 1.35;
    const r = Math.min(fr * 3, Math.max(fit, fr * 0.55));
    const ownIds = new Set(own.map(p => p.id));
    const partOf = o => { let x = o; while (x && x.userData.partId === undefined) x = x.parent; return x ? x.userData.partId : null; };
    const byId = new Map(this.parts.map(p => [p.id, p]));
    // hedef noktalar: merkez + kutunun içe çekilmiş köşegen noktaları
    const pts = [center];
    for (const [a, b, c] of [[1, 1, 1], [-1, -1, 1], [1, -1, -1], [-1, 1, -1]]) pts.push(center.clone().add(new THREE.Vector3(a * size.x, b * size.y, c * size.z).multiplyScalar(0.3)));
    const cur = this.orbit.goal;
    const cands = [[cur.theta, cur.phi]];
    for (const ph of [0.75, 1.1, 1.45, 1.9]) for (let i = 0; i < 8; i++) cands.push([cur.theta + (i / 8) * Math.PI * 2, ph]);
    // uzun parçalar (krank, mil) uç uca değil yandan görülsün
    const sz = [size.x, size.y, size.z];
    const li = sz.indexOf(Math.max(...sz));
    const longAxis = new THREE.Vector3(li === 0 ? 1 : 0, li === 1 ? 1 : 0, li === 2 ? 1 : 0);
    const elongated = Math.max(...sz) > 1.6 * Math.min(...sz.filter(v => v > 1e-6), Infinity);
    const ray = this.raycaster;
    let best = null;
    for (const [th, ph] of cands) {
      const dir = new THREE.Vector3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
      const pos = center.clone().addScaledVector(dir, r);
      let blocked = 0;
      const occ = new Set();
      for (const t of pts) {
        const d = t.clone().sub(pos);
        const dist = d.length();
        ray.set(pos, d.normalize());
        ray.far = dist * 0.98;
        for (const hh of ray.intersectObject(this.model.root, true)) {
          const o = hh.object;
          if (!o.visible || !o.isMesh || !o.material) continue;
          const id = partOf(o);
          if (id === null || ownIds.has(id)) continue;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          if (mats.every(m => m.transparent && m.opacity < 0.5)) continue; // zaten saydam
          blocked++;
          const pp = byId.get(id);
          if (pp) occ.add(pp.name);
        }
      }
      // mevcut bakış yönüne ve rahat bir yükseklik açısına yakınlık küçük bir ek ölçüt
      const dTh = Math.atan2(Math.sin(th - cur.theta), Math.cos(th - cur.theta));
      const endOn = elongated ? Math.abs(dir.dot(longAxis)) * 0.9 : 0;
      const score = blocked + Math.abs(dTh) * 0.15 + Math.abs(ph - 1.05) * 0.2 + endOn;
      if (!best || score < best.score) best = { score, th: cur.theta + dTh, ph, occ, blocked };
    }
    ray.far = Infinity;
    Object.assign(this.orbit.goal, { theta: best.th, phi: best.ph, radius: r, target: center.clone() });
    this.focusGhost = best.blocked > 0 ? best.occ : null;
    this.applyMode();
    return best;
  }

  setSection(on, offset = this.section.offset) {
    this.section.on = on;
    this.section.offset = offset;
    this.applySection();
  }

  applySection() {
    const s = this.section;
    const c = this.frame ? this.frame.center.z : 0;
    s.plane.constant = c + s.offset * (s.range || 1);
    const planes = s.on ? [s.plane] : [];
    this.forEachMat(m => { m.clippingPlanes = planes; m.clipShadows = true; m.side = s.on ? THREE.DoubleSide : (m.userData.side ?? THREE.FrontSide); m.needsUpdate = true; });
  }

  tap(e) {
    if (!this.model) return;
    const r = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const hits = this.raycaster.intersectObject(this.model.root, true).filter(hh => {
      if (!hh.object.visible || !hh.object.isMesh) return false;
      if (this.section.on && this.section.plane.distanceToPoint(hh.point) < 0) return false;
      const m = hh.object.material;
      return !(m.opacity < 0.2 && this.mode !== 'xray');
    });
    let partId = null;
    for (const hh of hits) {
      const p = this.parts.find(pp => pp.id === hh.object.userData.partId);
      if (p && p.list) { partId = p; break; }
    }
    const name = partId ? partId.name : null;
    this.select(name);
    if (this.onPick) this.onPick(name, partId);
  }

  render() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastT) / 1000);
    this.lastT = now;
    if (this.orbit) this.orbit.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.frames++;
    if (now - this.fpsT > 1000) {
      this.fps = (this.frames * 1000) / (now - this.fpsT);
      this.frames = 0;
      this.fpsT = now;
    }
  }

  dispose() {
    this.ro.disconnect();
    this.unTheme();
    if (this.orbit) this.orbit.dispose();
    if (this.model) disposeTree(this.model.root);
    if (this.grid) { this.grid.geometry.dispose(); this.grid.material.dispose(); }
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.canvas.remove();
  }
}

export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
