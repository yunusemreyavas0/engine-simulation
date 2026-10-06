// Oyun sahneleri (metre): ortak temel (görüntüleyici, gökyüzü kubbesi, ortam yansıması, ton eşleme, sis, güneş/gece,
// seçilen araç modeli, takip kamerası) + sürüş dünyası (3 şeritli sonsuz yol, dokulu asfalt, bariyer, sokak lambaları,
// ağaçlar, dağlar, tabelalar, trafik) + park dünyası (park alanı, çizgiler, kaldırım, binalar, lambalar, park etmiş araçlar).
// Oyun koordinatı (x sağ, y ileri) → Three: (x, 0, −y). Koyu tema = gece (farlar yanar), açık tema = gündüz.
import { THREE, Viewer } from './viewer.js';
import { TH, onThemeChange } from '../core/theme.js';
import { buildCarModel, makeEnvironment } from './carModel.js';
import { carStyleFor, CAR_STYLES, npcVehicle } from '../../data/carStyles.js';
import { VEHICLES } from '../../data/vehicles.js';
import { LANE_W, ROAD_HALF, ROAD_RIGHT, EMERGENCY_X, EMERGENCY_W, RAIL_L, RAIL_R } from '../game/driving.js';

const SKY = {
  light: { top: 0x4f8fd6, horizon: 0xcfe3f5, fog: 0xc6dcef, ground: 0x6f9a5d, hemi: 1.15, sun: 2.6, exposure: 1.0 },
  dark: { top: 0x050a16, horizon: 0x1a2740, fog: 0x101a2b, ground: 0x18241a, hemi: 0.35, sun: 0.35, exposure: 1.15 },
};

// ---------- Prosedürel dokular (tarayıcıda canvas ile) ----------
const TEX = {};
function noiseTexture(key, base, spread, size = 256, rep = [1, 1], extra = null) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const b = new THREE.Color(base);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < size * size; i++) {
    const n = (rnd() - 0.5) * spread + (rnd() - 0.5) * spread * 0.5;
    img.data[i * 4] = Math.max(0, Math.min(255, b.r * 255 + n));
    img.data[i * 4 + 1] = Math.max(0, Math.min(255, b.g * 255 + n));
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, b.b * 255 + n * 0.9));
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (extra) extra(ctx, size, rnd);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  TEX[key] = t;
  return t;
}

const asphaltTex = () => noiseTexture('asphalt', 0x34383e, 34, 256, [2, 60], (ctx, s, rnd) => {
  ctx.strokeStyle = 'rgba(15,17,20,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = rnd() * s; let y = rnd() * s; ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += rnd() * 30; ctx.lineTo(x, y); } ctx.stroke(); }
});
const grassTex = () => noiseTexture('grass', 0x5f8a4c, 46, 256, [90, 90]);
const lotTex = () => noiseTexture('lot', 0x575c63, 30, 256, [10, 16]);
const facadeTex = () => {
  if (TEX.facade) return TEX.facade;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b7a99a'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
    ctx.fillStyle = (x * 7 + y * 3) % 5 === 0 ? '#ffd98a' : '#2c3a4a';
    ctx.fillRect(10 + x * 41, 10 + y * 31, 28, 20);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.facade = t;
  return t;
};

// Lastik dumanı: yumuşak daire dokulu sprite havuzu (patinajda tahrik tekerleklerinden çıkar)
class Smoke {
  constructor(scene, n = 70) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(235,235,235,0.9)');
    g.addColorStop(1, 'rgba(235,235,235,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.tex = new THREE.CanvasTexture(c);
    this.items = [];
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0, color: 0xd9dde2 }));
      sp.visible = false;
      scene.add(sp);
      this.items.push({ sp, age: 1, life: 1, vx: 0, vz: 0 });
    }
    this.next = 0;
    this.acc = 0;
  }

  emit(x, z, vx, vz) {
    const it = this.items[this.next];
    this.next = (this.next + 1) % this.items.length;
    it.age = 0;
    it.life = 1.4 + Math.random() * 0.8;
    it.vx = vx * 0.3 + (Math.random() - 0.5) * 0.8;
    it.vz = vz * 0.3 + (Math.random() - 0.5) * 0.8;
    it.sp.position.set(x, 0.35, z);
    it.sp.visible = true;
  }

  // Kayan orijin değişince parçacıkları kaydır
  shift(dz) { for (const it of this.items) it.sp.position.z += dz; }

  update(dt) {
    for (const it of this.items) {
      if (!it.sp.visible) continue;
      it.age += dt;
      const k = it.age / it.life;
      if (k >= 1) { it.sp.visible = false; continue; }
      it.sp.position.x += it.vx * dt;
      it.sp.position.z += it.vz * dt;
      it.sp.position.y += 0.6 * dt;
      const sc = 0.8 + k * 3.2;
      it.sp.scale.set(sc, sc, sc);
      it.sp.material.opacity = 0.55 * (1 - k);
    }
  }

  dispose() {
    for (const it of this.items) { it.sp.material.dispose(); it.sp.parent && it.sp.parent.remove(it.sp); }
    this.tex.dispose();
  }
}


// Çarpışma parçacıkları: boya/cam/plastik parçaları (balistik + yere sekme), kıvılcımlar ve kısa ışık parlaması
class Debris {
  constructor(scene) {
    this.scene = scene;
    this.n = 70;
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.paint = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.35 });
    this.mesh = new THREE.InstancedMesh(this.geo, this.paint, this.n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3);
    this.items = [];
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.n; i++) { this.items.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: new THREE.Vector3(), life: 0, age: 1 }); this.mesh.setMatrixAt(i, hide); }
    scene.add(this.mesh);
    // kıvılcımlar
    this.sparkN = 60;
    this.sparkPos = new Float32Array(this.sparkN * 3);
    this.sparkVel = new Float32Array(this.sparkN * 3);
    this.sparkAge = new Float32Array(this.sparkN).fill(9);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffc35a, size: 0.12, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.flash = new THREE.PointLight(0xffd9a0, 0, 18, 2);
    scene.add(this.flash);
    this.flashT = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
  }

  // x, z: sahne konumu; colors: parça renkleri; k: şiddet 0…1; vz: ilerleme hızı (sahne z yönünde)
  burst(x, z, colors, k = 1, vz = 0) {
    const c = new THREE.Color();
    const cnt = Math.round(25 + 45 * k);
    for (let i = 0; i < cnt; i++) {
      const it = this.items[i % this.n];
      const glass = i % 4 === 0;
      it.p.set(x + (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.8);
      const sp = (2 + Math.random() * 7) * (0.4 + 0.6 * k);
      const a = Math.random() * Math.PI * 2;
      it.v.set(Math.cos(a) * sp, 2 + Math.random() * 5 * k, Math.sin(a) * sp + vz * 0.4);
      it.w.set(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10);
      const sz = glass ? 0.05 + Math.random() * 0.08 : 0.06 + Math.random() * 0.22;
      it.s.set(sz, glass ? 0.01 : sz * (0.15 + Math.random() * 0.4), sz * (0.5 + Math.random()));
      it.age = 0;
      it.life = 2.5 + Math.random() * 1.5;
      c.setHex(glass ? 0xbfd8e6 : colors[i % colors.length]);
      this.mesh.setColorAt(i % this.n, c);
    }
    this.mesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < this.sparkN; i++) {
      this.sparkAge[i] = Math.random() * 0.1;
      this.sparkPos.set([x, 0.5, z], i * 3);
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 9;
      this.sparkVel.set([Math.cos(a) * sp, 1 + Math.random() * 4, Math.sin(a) * sp + vz * 0.3], i * 3);
    }
    this.flash.position.set(x, 1.2, z);
    this.flashT = 0.25;
  }

  shift(dz) {
    for (const it of this.items) it.p.z += dz;
    for (let i = 0; i < this.sparkN; i++) this.sparkPos[i * 3 + 2] += dz;
    this.flash.position.z += dz;
  }

  update(dt) {
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const it = this.items[i];
      if (it.age >= it.life) continue;
      any = true;
      it.age += dt;
      if (it.age >= it.life) { this.mesh.setMatrixAt(i, hide); continue; }
      it.v.y -= 9.81 * dt;
      it.p.addScaledVector(it.v, dt);
      if (it.p.y < 0.02) { it.p.y = 0.02; it.v.y *= -0.3; it.v.x *= 0.6; it.v.z *= 0.6; it.w.multiplyScalar(0.6); }
      it.r.x += it.w.x * dt; it.r.y += it.w.y * dt; it.r.z += it.w.z * dt;
      const fade = Math.min(1, (it.life - it.age) * 2);
      this.q.setFromEuler(it.r);
      this.m.compose(it.p, this.q, it.s.clone().multiplyScalar(fade));
      this.mesh.setMatrixAt(i, this.m);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
    let sp = false;
    for (let i = 0; i < this.sparkN; i++) {
      if (this.sparkAge[i] > 0.7) { this.sparkPos[i * 3 + 1] = -10; continue; }
      sp = true;
      this.sparkAge[i] += dt;
      this.sparkVel[i * 3 + 1] -= 9.81 * dt;
      for (let j = 0; j < 3; j++) this.sparkPos[i * 3 + j] += this.sparkVel[i * 3 + j] * dt;
      if (this.sparkPos[i * 3 + 1] < 0.02) { this.sparkPos[i * 3 + 1] = 0.02; this.sparkVel[i * 3 + 1] *= -0.4; }
    }
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.sparks.visible = sp;
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = Math.max(0, this.flashT / 0.25) * 80; } else this.flash.intensity = 0;
  }

  dispose() {
    this.scene.remove(this.mesh, this.sparks, this.flash);
    this.geo.dispose(); this.paint.dispose(); this.sparks.geometry.dispose(); this.sparks.material.dispose();
  }
}

export class GameScene {
  constructor(container, { quality = 'high', vehicle = VEHICLES[6], paint = 'auto', time = 'auto' } = {}) {
    this.quality = quality;
    this.timeMode = time; // 'auto' (temaya göre) | 'day' | 'night'
    this.viewer = new Viewer(container, { quality, orbit: false, fov: 55 });
    const v = this.viewer;
    v.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = v.scene;
    this.camera = v.camera;
    this.camera.near = 0.1;
    this.camera.far = 1500;
    this.camera.updateProjectionMatrix();
    this.scene.fog = new THREE.Fog(0xc6dcef, 140, 520);
    // Gökyüzü kubbesi (köşe renkli gradyan) + yıldızlar
    const skyG = new THREE.SphereGeometry(1200, 32, 16);
    skyG.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(skyG.attributes.position.count * 3), 3));
    this.sky = new THREE.Mesh(skyG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
    const starPos = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * 0.9 + 0.08;
      starPos.push(Math.cos(a) * Math.cos(e) * 1100, Math.sin(e) * 1100, Math.sin(a) * Math.cos(e) * 1100);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
    this.scene.add(this.stars);
    v.sun.position.set(30, 60, 20);
    const sc = v.sun.shadow.camera;
    sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 220;
    sc.updateProjectionMatrix();
    if (quality === 'high') v.sun.shadow.mapSize.set(2048, 2048);
    v.sun.shadow.bias = -0.0005;
    this.camPos = new THREE.Vector3(0, 4, 9);
    this.camLook = new THREE.Vector3();
    this.camMode = 'chase';
    this.smoke = new Smoke(this.scene, quality === 'high' ? 80 : 40);
    this.debris = new Debris(this.scene);
    this.shakeT = 0;
    this.setCar(vehicle, paint);
    this.unTheme = onThemeChange(() => this.applyTheme());
    this.applyTheme();
  }

  // Seçilen araca göre oyuncu aracını (yeniden) oluştur
  setCar(vehicle, paint = 'auto') {
    if (this.car) { this.scene.remove(this.car.group); this.car.dispose(); this.removeHeadlights(); }
    this.style = carStyleFor(vehicle, paint);
    this.car = buildCarModel(this.style, { quality: this.quality });
    this.scene.add(this.car.group);
    this.viewer.sun.target = this.car.group;
    this.carKey = `${vehicle && vehicle.id}|${paint}`;
    if (this.night) this.addHeadlights();
  }

  addHeadlights() {
    if (this.quality !== 'high' || this.heads) return;
    this.heads = [];
    for (const s of [-1, 1]) {
      const l = new THREE.SpotLight(0xfff4e0, 60, 70, 0.42, 0.45, 1.6);
      l.position.set(s * 0.6, 0.7, -(this.style.wheelbase + this.style.frontOverhang - 0.2));
      const tgt = new THREE.Object3D();
      tgt.position.set(s * 1.2, 0, -(this.style.wheelbase + 25));
      this.car.group.add(l, tgt);
      l.target = tgt;
      this.heads.push(l, tgt);
    }
  }

  removeHeadlights() {
    if (!this.heads) return;
    for (const o of this.heads) o.parent && o.parent.remove(o);
    this.heads = null;
  }

  // Gündüz/gece seçimi (kurulumdaki "Zaman")
  setTime(mode) {
    if (mode === this.timeMode) return;
    this.timeMode = mode;
    this.applyTheme();
  }

  applyTheme() {
    const t = this.timeMode === 'day' ? 'light' : this.timeMode === 'night' ? 'dark' : TH.name === 'light' ? 'light' : 'dark';
    const P = SKY[t];
    this.night = t === 'dark';
    const cols = this.sky.geometry.attributes.color;
    const pos = this.sky.geometry.attributes.position;
    const ct = new THREE.Color(P.top);
    const ch = new THREE.Color(P.horizon);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 1200;
      const c = y > 0 ? ch.clone().lerp(ct, Math.pow(y, 0.55)) : ch.clone().lerp(new THREE.Color(P.ground), Math.min(1, -y * 6));
      cols.setXYZ(i, c.r, c.g, c.b);
    }
    cols.needsUpdate = true;
    this.stars.visible = this.night;
    this.scene.background = new THREE.Color(P.horizon);
    this.scene.fog.color = new THREE.Color(P.fog);
    this.viewer.hemi.intensity = P.hemi;
    this.viewer.sun.intensity = P.sun;
    this.viewer.sun.color.setHex(this.night ? 0x9bb4ff : 0xfff3e0);
    this.viewer.renderer.toneMappingExposure = P.exposure;
    if (this.envRT) this.envRT.dispose();
    this.envRT = makeEnvironment(this.viewer.renderer, this.night
      ? { top: 0x0b1424, horizon: 0x2a3550, ground: 0x0e1210, sun: 0x8899bb }
      : { top: 0x6aa6e2, horizon: 0xe6eef6, ground: 0x4a5a48, sun: 0xffffff });
    this.scene.environment = this.envRT.texture;
    if (this.car) { this.car.setLights(this.night); if (this.night) this.addHeadlights(); else this.removeHeadlights(); }
    if (this.onTheme) this.onTheme(t);
  }

  // Oyuncu aracını yerleştir ve kamerayı güncelle; pose: arka aks merkezi
  // Çarpışmada kısa kamera sarsıntısı
  shake(t = 0.6) { this.shakeT = t; }

  // Çarpışma efekti: oyun koordinatında (x, y) parça patlaması + kıvılcım + parlama + duman + sarsıntı
  crashFx(x, y, otherColor, k = 1, v = 0) {
    const z = -(y - (this.origin || 0));
    this.debris.burst(x, z, [this.style.color, otherColor, 0x1a1c20, this.style.color], k, -v);
    for (let i = 0; i < 10; i++) this.smoke.emit(x + (Math.random() - 0.5) * 1.5, z + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2, -v * 0.2);
    this.shake(0.5 + 0.6 * k);
  }

  placeCar(pose, { wheelAngle = 0, steer = 0, brake = false, reverse = false, accel = 0, kmh = 0, slip = 0, drive = 'RWD', v = 0 } = {}, dt = 0.016) {
    const g = this.car.group;
    g.position.set(pose.x, 0, -pose.y);
    g.rotation.y = -pose.psi;
    this.car.update({ wheelAngle, steer: -steer, brake, reverse, pitch: Math.max(-0.025, Math.min(0.025, -accel * 0.003)) });
    const s = Math.sin(pose.psi);
    const c = Math.cos(pose.psi);
    const mid = this.style.length / 2 - this.style.rearOverhang;
    const cx = pose.x + s * mid;
    const cz = -(pose.y + c * mid);
    // Gölge kutusu aracı izler
    this.viewer.sun.position.set(cx + 30, 60, cz + 20);
    // Patinajda tahrik tekerleklerinden duman
    this.smoke.update(dt);
    this.debris.update(dt);
    if (Math.abs(slip) > 0.14 && Math.abs(v) > 0.3) {
      this.smoke.acc += dt * (20 + Math.abs(slip) * 60);
      const axes = drive === 'FWD' ? [this.style.wheelbase] : drive === 'AWD' ? [0, this.style.wheelbase] : [0];
      while (this.smoke.acc > 1) {
        this.smoke.acc -= 1;
        for (const ax of axes) for (const side of [-1, 1]) {
          const lx = side * this.style.track / 2;
          this.smoke.emit(pose.x + s * ax + c * lx, -(pose.y + c * ax - s * lx), -s * v, c * v);
        }
      }
    }
    let want;
    let look;
    if (this.camMode === 'top') {
      want = new THREE.Vector3(cx, 22, cz + 0.01);
      look = new THREE.Vector3(cx, 0, cz);
    } else {
      const narrow = this.camera.aspect < 1 ? 1.45 : 1;
      const sz = this.style.length / 4.5;
      const back = (this.camBack || 8.5) * narrow * sz + Math.min(2.5, kmh / 80);
      const up = (this.camUp || 3.4) * narrow * (0.85 + 0.15 * this.style.height / 1.3);
      want = new THREE.Vector3(cx - s * back, up, cz + c * back);
      look = new THREE.Vector3(cx + s * 9, 1.0, cz - c * 9);
    }
    // Hızla görüş açısı hafif genişler (hız hissi)
    const fov = 55 + Math.min(9, Math.max(0, kmh - 40) / 14);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 2); this.camera.updateProjectionMatrix(); }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 6);
    this.snap = false;
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = Math.min(1, this.shakeT * 2) * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * a;
      this.camera.position.y += (Math.random() - 0.5) * a;
    }
    if (this.camMode === 'top') this.camera.up.set(0, 0, -1); else this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.camLook);
    this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.stars.position.copy(this.sky.position);
  }

  render() { this.viewer.render(); }

  dispose() {
    this.unTheme();
    this.smoke.dispose();
    this.debris.dispose();
    if (this.envRT) this.envRT.dispose();
    if (this.car) this.car.dispose();
    this.viewer.dispose();
  }
}

// Trafik/park araçları: rastgele gövde tipi ve renk (düşük ayrıntı, paylaşılan önbellek yok — sayıları az)
const NPC_COLORS = [0x2f6fd6, 0xeef1f4, 0x16181c, 0x2f7a4a, 0xd9a520, 0x9aa1aa, 0x7a1f1f, 0x3b4a66, 0xb8c2cc];
export function npcCar(seed, color = null, vehicleId = null) {
  const v = vehicleId ? VEHICLES.find(x => x.id === vehicleId) : npcVehicle(seed);
  const st = { ...carStyleFor(v), color: color ?? NPC_COLORS[(seed * 7) % NPC_COLORS.length] };
  const m = buildCarModel(st, { quality: 'low' });
  m.style = st;
  return m;
}

// ---------- Sürüş dünyası ----------
export class DriveWorld extends GameScene {
  constructor(container, opts) {
    super(container, opts);
    const S = this.scene;
    const hq = this.quality === 'high';
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 1, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    S.add(this.ground);
    // Banket (yol kenarı açık asfalt şeridi); yol sağa doğru emniyet şeridi kadar geniştir
    const midX = (RAIL_L + RAIL_R) / 2;
    this.shoulder = new THREE.Mesh(new THREE.PlaneGeometry(RAIL_R - RAIL_L + 1.6, 1400), new THREE.MeshStandardMaterial({ color: 0x4a4e54, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
    this.shoulder.rotation.x = -Math.PI / 2;
    this.shoulder.position.set(midX, 0.005, 0);
    this.shoulder.receiveShadow = true;
    S.add(this.shoulder);
    const roadW = ROAD_RIGHT + ROAD_HALF + 0.6;
    this.roadTex = asphaltTex();
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, 1400), new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.88, metalness: 0.0 }));
    this.road.rotation.x = -Math.PI / 2;
    this.road.position.set((ROAD_RIGHT - ROAD_HALF) / 2, 0.01, 0);
    this.road.receiveShadow = true;
    S.add(this.road);
    // Emniyet şeridi: hafif açık ton
    this.emergency = new THREE.Mesh(new THREE.PlaneGeometry(EMERGENCY_W - 0.3, 1400), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.12, roughness: 0.9, depthWrite: false }));
    this.emergency.rotation.x = -Math.PI / 2;
    this.emergency.position.set(EMERGENCY_X, 0.015, 0);
    S.add(this.emergency);
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.55, emissive: new THREE.Color(0x222222) });
    this.white = white;
    this.edges = [];
    // sol kenar, trafik/emniyet şeridi ayrımı (kalın), sağ kenar
    for (const [x, w] of [[-(ROAD_HALF - 0.15), 0.2], [ROAD_HALF, 0.28], [ROAD_RIGHT - 0.15, 0.2]]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(w, 1400), white);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(x, 0.02, 0);
      S.add(edge);
      this.edges.push(edge);
    }
    this.dashStep = 12;
    this.nDash = 80;
    this.dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 3).rotateX(-Math.PI / 2), white, this.nDash * 2);
    S.add(this.dashes);
    // Emniyet şeridi çapraz taramaları (her 24 m)
    this.hatchStep = 24;
    this.nHatch = 30;
    this.hatches = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 2.6).rotateZ(0.9).rotateX(-Math.PI / 2), white, this.nHatch);
    S.add(this.hatches);
    // Çift dalgalı bariyer + direkler
    const rail = new THREE.MeshStandardMaterial({ color: 0xb5bdc6, metalness: 0.85, roughness: 0.3 });
    this.rails = [];
    for (const x of [RAIL_L, RAIL_R]) for (const hgt of [0.52, 0.7]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1400), rail);
      r.position.set(x, hgt, 0);
      r.castShadow = hq;
      S.add(r);
      this.rails.push(r);
    }
    this.postStep = 4;
    this.nPost = 140;
    this.posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), rail, this.nPost * 2);
    S.add(this.posts);
    // Sokak lambaları (sağda, 40 m'de bir)
    this.lampStep = 40;
    this.nLamp = 16;
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x5b636d, metalness: 0.7, roughness: 0.4 });
    this.lampPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 8, 8), lampMat, this.nLamp);
    this.lampArms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.08, 0.12), lampMat, this.nLamp);
    this.lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: new THREE.Color(0xffe1a0), emissiveIntensity: 0.2 });
    this.lampHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.12, 0.28), this.lampHeadMat, this.nLamp);
    S.add(this.lampPoles, this.lampArms, this.lampHeads);
    // Ağaçlar: iğne yapraklı + yuvarlak taçlı; çalılar
    this.treeStep = 7;
    this.nTree = 90;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b3d22, roughness: 1 });
    this.trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6), trunkMat, this.nTree * 2);
    this.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 4.6, hq ? 9 : 6), new THREE.MeshStandardMaterial({ color: 0x2c6331, roughness: 1 }), this.nTree * 2);
    this.blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, hq ? 1 : 0), new THREE.MeshStandardMaterial({ color: 0x3f7d36, roughness: 1, flatShading: true }), this.nTree * 2);
    this.bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshStandardMaterial({ color: 0x4a7f3a, roughness: 1, flatShading: true }), this.nTree * 2);
    for (const m of [this.trunks, this.cones, this.blobs]) m.castShadow = hq;
    S.add(this.trunks, this.cones, this.blobs, this.bushes);
    // Uzak dağlar (ufukta, araçla birlikte ilerler)
    this.mountains = new THREE.Group();
    const mMat = new THREE.MeshStandardMaterial({ color: 0x6b7f95, roughness: 1, flatShading: true });
    const snow = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const hgt = 70 + ((i * 37) % 9) * 14;
      const m = new THREE.Mesh(new THREE.ConeGeometry(110 + (i % 4) * 30, hgt, 6), mMat);
      m.position.set(Math.cos(a) * 720, hgt / 2 - 6, Math.sin(a) * 720);
      this.mountains.add(m);
      if (hgt > 120) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry((110 + (i % 4) * 30) * 0.28, hgt * 0.28, 6), snow);
        cap.position.set(m.position.x, hgt - hgt * 0.14 - 6, m.position.z);
        this.mountains.add(cap);
      }
    }
    S.add(this.mountains);
    // Mesafe tabelaları (her 100 m)
    this.signs = [];
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.15 }));
      m.userData = { canvas: c, tex, km: null };
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), rail);
      pole.position.y = -1.0;
      m.add(pole);
      S.add(m);
      this.signs.push(m);
    }
    // Yeniden kullanılan örnekli parçalar araçla birlikte ilerler: önbellekteki sınır küresi eski konumda kalıp
    // görünüm dışı sayılmasınlar (uzun mesafede çizgilerin/ağaçların kaybolması buydu)
    for (const im of [this.dashes, this.hatches, this.posts, this.lampPoles, this.lampArms, this.lampHeads, this.trunks, this.cones, this.blobs, this.bushes]) im.frustumCulled = false;
    this.origin = 0; // kayan orijin (m): çok uzun mesafede kayan nokta hassasiyeti korunur
    this.trafficMeshes = new Map();
    this.mtx = new THREE.Matrix4();
    this.camBack = 8.6;
    this.camUp = 3.3;
  }

  onTheme(t) {
    if (this.lampHeadMat) this.lampHeadMat.emissiveIntensity = t === 'dark' ? 2.5 : 0.15;
  }

  sync(game, dt) {
    // Kayan orijin: sahne z = −(y − origin); 2 km'de bir kaydırılır, kamera/duman da aynı miktarda kayar
    const org = Math.floor(game.pose.y / 2000) * 2000;
    if (org !== this.origin) {
      const d = org - this.origin;
      this.origin = org;
      this.camPos.z += d; this.camLook.z += d;
      this.smoke.shift(d);
      if (this.debris) this.debris.shift(d);
    }
    const O = this.origin;
    const py = game.pose.y;
    const z0 = -(py - O);
    for (const o of [this.ground, this.shoulder, this.road, this.emergency, ...this.edges, ...this.rails]) o.position.z = z0;
    this.roadTex.offset.y = (py % 1400) / (1400 / 60);
    if (this.ground.material.map) this.ground.material.map.offset.y = (py % 1400) / (1400 / 90);
    this.mountains.position.set(game.pose.x * 0.95, 0, z0);
    const m = this.mtx;
    const base = Math.floor((py - 60) / this.dashStep) * this.dashStep;
    let i = 0;
    for (let k = 0; k < this.nDash; k++) {
      const y = base + k * this.dashStep + 1.5;
      for (const x of [-LANE_W / 2, LANE_W / 2]) { m.makeTranslation(x, 0.02, -(y - O)); this.dashes.setMatrixAt(i++, m); }
    }
    this.dashes.instanceMatrix.needsUpdate = true;
    const hb = Math.floor((py - 60) / this.hatchStep) * this.hatchStep;
    for (let k = 0; k < this.nHatch; k++) { m.makeTranslation(EMERGENCY_X, 0.022, -(hb + k * this.hatchStep - O)); this.hatches.setMatrixAt(k, m); }
    this.hatches.instanceMatrix.needsUpdate = true;
    const pb = Math.floor((py - 40) / this.postStep) * this.postStep;
    i = 0;
    for (let k = 0; k < this.nPost; k++) {
      const y = pb + k * this.postStep;
      for (const x of [RAIL_L - 0.05, RAIL_R + 0.05]) { m.makeTranslation(x, 0.4, -(y - O)); this.posts.setMatrixAt(i++, m); }
    }
    this.posts.instanceMatrix.needsUpdate = true;
    const lb = Math.floor((py - 40) / this.lampStep) * this.lampStep;
    for (let k = 0; k < this.nLamp; k++) {
      const z = -(lb + k * this.lampStep - O);
      const x = RAIL_R + 1.1;
      m.makeTranslation(x, 4, z); this.lampPoles.setMatrixAt(k, m);
      m.makeTranslation(x - 1.05, 7.95, z); this.lampArms.setMatrixAt(k, m);
      m.makeTranslation(x - 2.0, 7.85, z); this.lampHeads.setMatrixAt(k, m);
    }
    this.lampPoles.instanceMatrix.needsUpdate = true;
    this.lampArms.instanceMatrix.needsUpdate = true;
    this.lampHeads.instanceMatrix.needsUpdate = true;
    const tb = Math.floor((py - 60) / this.treeStep);
    i = 0;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < this.nTree; k++) {
      const idx = tb + k;
      for (const s of [-1, 1]) {
        // sin() büyük argümanda hassasiyet kaybeder: dizini sınırlı tut (desen 100 km'de bir tekrar eder)
        const hsh = Math.sin((idx % 15000) * 12.9898 + s * 78.233) * 43758.5453;
        const f = hsh - Math.floor(hsh);
        const g2 = (f * 7.13) % 1;
        const rx = s < 0 ? RAIL_L : RAIL_R;
        const x = rx + s * (4.5 + f * 22);
        const z = -(idx * this.treeStep + f * 4 - O);
        const sc = 0.7 + g2 * 0.7;
        m.makeScale(sc, sc, sc).setPosition(x, 1.2 * sc, z);
        this.trunks.setMatrixAt(i, m);
        if (g2 > 0.45) { m.makeScale(sc, sc, sc).setPosition(x, (2.4 + 2.2) * sc, z); this.cones.setMatrixAt(i, m); this.blobs.setMatrixAt(i, hide); }
        else { m.makeScale(sc, sc * 0.9, sc).setPosition(x, (2.4 + 1.5) * sc, z); this.blobs.setMatrixAt(i, m); this.cones.setMatrixAt(i, hide); }
        const bx = rx + s * (2.2 + g2 * 3);
        m.makeScale(0.6 + f, 0.5 + f * 0.6, 0.6 + f).setPosition(bx, 0.3, z - 3);
        this.bushes.setMatrixAt(i, m);
        i++;
      }
    }
    for (const mm of [this.trunks, this.cones, this.blobs, this.bushes]) mm.instanceMatrix.needsUpdate = true;
    const sb = Math.floor(py / 100) * 100;
    this.signs.forEach((sg, k) => {
      const d = sb + (k + 1) * 100 - 100;
      sg.position.set(RAIL_R + 1.6, 2.2, -(d - O));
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
    // Trafik
    const seen = new Set();
    for (const t of game.traffic) {
      seen.add(t.id);
      let car = this.trafficMeshes.get(t.id);
      if (!car) {
        car = npcCar(t.id, t.color);
        car.setLights(this.night);
        this.scene.add(car.group);
        this.trafficMeshes.set(t.id, car);
      }
      // trafik aracı konumu merkezde: arka aks = merkez − (L/2 − arka çıkıntı)
      const mid = car.style.length / 2 - car.style.rearOverhang;
      car.group.position.set(t.x, 0, -(t.y - mid - O));
      car.group.rotation.y = -(t.psi || 0);
      car.wheel = (car.wheel || 0) + (t.v / car.style.wheelR) * dt * (game.state === 'run' ? 1 : 0);
      car.update({ wheelAngle: car.wheel, brake: false });
    }
    for (const [id, car] of this.trafficMeshes) {
      if (!seen.has(id)) { this.scene.remove(car.group); car.dispose(); this.trafficMeshes.delete(id); }
    }
    const pt = game.pt;
    this.wheelAngle = (this.wheelAngle || 0) + (pt.v / this.style.wheelR) * dt;
    this.placeCar({ x: game.pose.x, y: game.pose.y - O, psi: game.pose.psi }, { wheelAngle: this.wheelAngle, steer: game.delta, brake: pt.brake > 0.05, reverse: pt.gear === 'R' || (pt.isAuto && pt.auto.selector === 'R'), accel: pt.aFilt, kmh: Math.abs(pt.v) * 3.6, slip: pt.lastSlip || 0, drive: pt.veh.drive, v: pt.v }, dt);
  }

  dispose() {
    for (const car of this.trafficMeshes.values()) car.dispose();
    super.dispose();
  }
}

// ---------- Park dünyası ----------
export class ParkWorld extends GameScene {
  constructor(container, opts) {
    super(container, opts);
    this.scene.fog.near = 80;
    this.scene.fog.far = 320;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.lot = new THREE.Mesh(new THREE.PlaneGeometry(44, 76), new THREE.MeshStandardMaterial({ map: lotTex(), roughness: 0.9 }));
    this.lot.rotation.x = -Math.PI / 2;
    this.lot.position.set(1, 0.012, -20);
    this.lot.receiveShadow = true;
    this.scene.add(this.lot);
    // Çevre: binalar, ağaçlar, lambalar (sabit)
    const facade = facadeTex();
    const bMat = new THREE.MeshStandardMaterial({ map: facade, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x55595f, roughness: 0.9 });
    const env = new THREE.Group();
    const bldg = (x, z, w, d, h) => {
      const tex = facade.clone();
      tex.repeat.set(Math.max(1, w / 10), Math.max(1, h / 9));
      tex.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bMat, bMat, roofMat, roofMat, bMat, bMat]);
      m.material = [bMat, bMat, roofMat, roofMat, bMat, bMat].map((mt, i) => (i === 2 || i === 3 ? mt : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })));
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      env.add(m);
    };
    bldg(-30, -20, 14, 40, 18);
    bldg(34, -10, 16, 26, 24);
    bldg(30, -48, 14, 18, 14);
    bldg(-2, -78, 46, 12, 20);
    const trunk = new THREE.MeshStandardMaterial({ color: 0x5b3d22, roughness: 1 });
    const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7d36, roughness: 1, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const x = i % 2 ? -21 : 23;
      const z = 12 - i * 6.5;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.4, 6), trunk);
      t.position.set(x, 1.2, z);
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), leaf);
      c.position.set(x, 3.6, z);
      c.castShadow = true;
      env.add(t, c);
    }
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: new THREE.Color(0xffe1a0), emissiveIntensity: 0.2 });
    const pole = new THREE.MeshStandardMaterial({ color: 0x5b636d, metalness: 0.7, roughness: 0.4 });
    for (const [x, z] of [[-6, 0], [-6, -30], [-6, -55], [12, -15], [12, -45]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7, 8), pole);
      p.position.set(x, 3.5, z);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.3), this.lampMat);
      head.position.set(x + 0.5, 7, z);
      env.add(p, head);
    }
    this.scene.add(env);
    this.items = [];
    this.npcs = [];
    this.camBack = 7.2;
    this.camUp = 4.2;
  }

  onTheme(t) {
    if (this.lampMat) this.lampMat.emissiveIntensity = t === 'dark' ? 2.5 : 0.15;
    for (const c of this.npcs || []) c.setLights(false);
  }

  clearItems() {
    for (const o of this.items) {
      this.scene.remove(o);
      o.traverse(c => { if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => m.dispose()); if (c.geometry) c.geometry.dispose(); });
    }
    for (const c of this.npcs) { this.scene.remove(c.group); c.dispose(); }
    this.items = [];
    this.npcs = [];
  }

  add(o) { this.scene.add(o); this.items.push(o); return o; }

  // Yuva çizgisi (U biçimli, ön tarafı açık) — kutu: { cx, cy, hw, hl, psi }
  slotLines(b, color = 0xf2f4f7, w = 0.12, open = true) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: new THREE.Color(color), emissiveIntensity: 0.08 });
    const seg = (x, z, sx, sz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), m); p.position.set(x, 0.025, z); p.receiveShadow = true; g.add(p); };
    seg(-b.hw, 0, w, b.hl * 2);
    seg(b.hw, 0, w, b.hl * 2);
    seg(0, b.hl, b.hw * 2 + w, w);
    if (!open) seg(0, -b.hl, b.hw * 2 + w, w);
    g.position.set(b.cx, 0, -b.cy);
    g.rotation.y = -b.psi;
    return g;
  }

  load(sc) {
    this.clearItems();
    this.sc = sc;
    const s = sc.slot;
    this.slotMat = new THREE.MeshBasicMaterial({ color: 0x3fcf6e, transparent: true, opacity: 0.25, depthWrite: false });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 2, s.hl * 2).rotateX(-Math.PI / 2), this.slotMat);
    fill.position.set(s.cx, 0.02, -s.cy);
    fill.rotation.y = -s.psi;
    this.add(fill);
    this.add(this.slotLines(s, 0xffd166, 0.14, sc.type !== 'parallel'));
    const arrowShape = new THREE.Shape([new THREE.Vector2(0, 0.9), new THREE.Vector2(-0.45, -0.1), new THREE.Vector2(-0.15, -0.1), new THREE.Vector2(-0.15, -0.8), new THREE.Vector2(0.15, -0.8), new THREE.Vector2(0.15, -0.1), new THREE.Vector2(0.45, -0.1)]);
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 }));
    arrow.position.set(s.cx, 0.03, -s.cy);
    arrow.rotation.y = -s.psi;
    this.add(arrow);
    let k = 0;
    for (const o of sc.obstacles) {
      if (o.kind === 'car') {
        // park etmiş araçlar: kısa gövdeler (engel kutusu 4,4 × 1,86 m içine sığar)
        const c = npcCar(++k, o.color, k % 2 ? 'kompakt' : 'elektrikli');
        // engel kutusu merkezli; model arka aks orijinli → merkeze kaydır
        const mid = c.style.length / 2 - c.style.rearOverhang;
        c.group.position.set(o.cx - Math.sin(o.psi) * mid, 0, -(o.cy - Math.cos(o.psi) * mid));
        c.group.rotation.y = -o.psi;
        c.update({});
        this.scene.add(c.group);
        this.npcs.push(c);
        this.add(this.slotLines({ ...o, hw: s.type === 'parallel' ? 1.2 : Math.min(1.5, s.hw), hl: Math.max(2.75, o.hl + 0.4) }, 0xf2f4f7, 0.12, sc.type !== 'parallel'));
      } else {
        const h2 = o.kind === 'curb' ? 0.16 : 1.3;
        const m = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 2, h2, o.hl * 2), new THREE.MeshStandardMaterial({ color: o.kind === 'curb' ? 0xc4c8cd : 0x9aa2ab, roughness: 0.9 }));
        m.position.set(o.cx, h2 / 2, -o.cy);
        m.rotation.y = -o.psi;
        m.castShadow = true;
        m.receiveShadow = true;
        this.add(m);
        if (o.kind !== 'curb') {
          // duvar üstü sarı-siyah şerit
          const strip = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 2 + 0.02, 0.12, o.hl * 2), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 }));
          strip.position.set(o.cx, h2 - 0.06, -o.cy);
          strip.rotation.y = -o.psi;
          this.add(strip);
        }
      }
    }
    this.snap = true;
  }

  sync(game, dt) {
    const pt = game.pt;
    const ok = game.parkState && game.parkState.inside && game.parkState.angleOk;
    if (this.slotMat) { this.slotMat.color.setHex(ok ? 0x3fcf6e : 0xffd166); this.slotMat.opacity = ok ? 0.45 : 0.22; }
    this.wheelAngle = (this.wheelAngle || 0) + (pt.v / this.style.wheelR) * dt;
    this.placeCar(game.pose, { wheelAngle: this.wheelAngle, steer: game.delta, brake: pt.brake > 0.05, reverse: pt.gear === 'R' || (pt.isAuto && pt.auto.selector === 'R'), accel: pt.aFilt, kmh: Math.abs(pt.v) * 3.6, slip: pt.lastSlip || 0, drive: pt.veh.drive, v: pt.v }, dt);
    if (this.camMode === 'top') {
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

export { CAR_STYLES };
