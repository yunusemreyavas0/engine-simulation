// Araç modelleri için ortak parçalar: malzemeler, prosedürel dokular, loft yüzeyi, ayrıntılı tekerlek (lastik + jant + fren).
// Birim metre. Logo, amblem, marka yazısı yoktur. Dokular yalnızca tarayıcıda (canvas) üretilir; Node testlerinde düz renk kullanılır.
import { THREE } from './viewer.js';

export const TAU = Math.PI * 2;

export function physical(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, ...opts });
}

export function std(color, metal = 0.3, rough = 0.5, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
}

// Canvas dokusu (önbellekli); Node'da null
const TEX = {};
export function canvasTex(key, w, h, draw, repeat = null) {
  if (typeof document === 'undefined') return null;
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  TEX[key] = t;
  return t;
}

// Petek ızgara dokusu
export const honeycombTex = () => canvasTex('honeycomb', 128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#08090b'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3a3e45'; ctx.lineWidth = 3;
  const r = 10;
  for (let y = 0, row = 0; y < h + r; y += r * 1.5, row++) {
    for (let x = (row % 2) * r * 0.866; x < w + r; x += r * 1.732) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      ctx.closePath(); ctx.stroke();
    }
  }
}, [6, 2]);

// Delikli fren diski dokusu
export const discTex = () => canvasTex('disc', 128, 128, (ctx, w) => {
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  g.addColorStop(0, '#5b6067'); g.addColorStop(0.45, '#8a9097'); g.addColorStop(1, '#6d737a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  ctx.fillStyle = '#2a2d31';
  ctx.beginPath(); ctx.arc(64, 64, 26, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b1d20';
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; const rr = 34 + (i % 3) * 9; ctx.beginPath(); ctx.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 2.2, 0, TAU); ctx.fill(); }
});

// Boş plaka (AB tipi: solda mavi şerit; yazı yok)
export const plateTex = () => canvasTex('plate', 256, 56, (ctx, w, h) => {
  ctx.fillStyle = '#f4f5f2'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1f3fa6'; ctx.fillRect(0, 0, 26, h);
  ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
});

// Yumuşak zemin gölgesi (ortam kapanması hissi)
export const aoTex = () => canvasTex('ao', 128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.6, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});

// Karbon fiber dokusu (F1)
export const carbonTex = () => canvasTex('carbon', 64, 64, (ctx, w, h) => {
  ctx.fillStyle = '#121315'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = ((x + y) / 8) % 2 ? '#1d1f23' : '#0c0d0f';
    ctx.fillRect(x, y, 8, 4); ctx.fillStyle = ((x + y) / 8) % 2 ? '#0c0d0f' : '#1d1f23'; ctx.fillRect(x, y + 4, 8, 4);
  }
}, [8, 8]);

// Kesit listesinden örülmüş yüzey — sections: eşit nokta sayılı [x, y, z] halkaları
export function loftGeometry(sections, closedRing = true, caps = true) {
  const ns = sections.length;
  const np = sections[0].length;
  const pos = [];
  const uv = [];
  for (let i = 0; i < ns; i++) for (let j = 0; j < np; j++) { const p = sections[i][j]; pos.push(p[0], p[1], p[2]); uv.push(i / (ns - 1), j / (np - 1)); }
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
      uv.push(0.5, 0.5);
      for (let j = 0; j < ringN; j++) {
        const a = si * np + j;
        const b = si * np + ((j + 1) % np);
        if (flip) idx.push(ci, a, b); else idx.push(ci, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// İnce şerit (panel aralığı, çıta): pts boyunca, her noktada "off" vektörü yönünde ±w/2 genişlik
export function stripGeometry(pts, offs, w) {
  const secs = pts.map((p, i) => {
    const o = offs[i];
    return [[p[0] - o[0] * w / 2, p[1] - o[1] * w / 2, p[2] - o[2] * w / 2], [p[0] + o[0] * w / 2, p[1] + o[1] * w / 2, p[2] + o[2] * w / 2]];
  });
  return loftGeometry(secs, false, false);
}

// Konik (radyal) jant kolu: iç yarıçap r0 → dış r1, genişlik w0 → w1, kalınlık t; yüz ekseni +Z
function spokeGeometry(r0, r1, w0, w1, t, sweep = 0) {
  const s = new THREE.Shape();
  s.moveTo(r0, -w0 / 2);
  s.quadraticCurveTo((r0 + r1) / 2, -w1 / 2 + sweep, r1, -w1 / 2 + sweep * 1.6);
  s.lineTo(r1, w1 / 2 + sweep * 1.6);
  s.quadraticCurveTo((r0 + r1) / 2, w1 / 2 + sweep, r0, w0 / 2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * 0.25, bevelSize: Math.min(w1, w0) * 0.12, bevelSegments: 1, curveSegments: 6 });
  return g;
}

// Ayrıntılı tekerlek. Eksen +Z (dış yüz +Z tarafında), merkez orijinde. style: five | ten | y | turbine | aero | f1
// Dönen grup (lastik + jant + disk) ve dönmeyen kaliper ayrı döndürülür.
export function buildWheel(R, W, style, caliperColor, q = 'high') {
  const hq = q === 'high';
  const g = new THREE.Group();
  const seg = hq ? 48 : 24;
  const lowProfile = style === 'f1' ? 0.62 : 0.72;
  const rimR = R * lowProfile;
  // Lastik: yuvarlatılmış omuz + hafif şişkin yanak
  const prof = [];
  const sh = Math.min(0.045, (R - rimR) * 0.45);
  const hw = W / 2;
  const add = (r, z) => prof.push(new THREE.Vector2(r, z));
  add(rimR + 0.004, -hw * 0.9);
  for (let i = 1; i <= 4; i++) { const t = i / 4; add(rimR + (R - sh - rimR) * t, -hw * (0.9 + 0.1 * Math.sin(t * Math.PI / 2)) - 0.006 * Math.sin(t * Math.PI)); }
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); add(R - sh + Math.sin(a) * sh, -hw + sh - Math.cos(a) * sh); }
  add(R, hw - sh);
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); add(R - sh + Math.cos(a) * sh, hw - sh + Math.sin(a) * sh); }
  for (let i = 3; i >= 0; i--) { const t = i / 4; add(rimR + (R - sh - rimR) * t, hw * (0.9 + 0.1 * Math.sin(t * Math.PI / 2)) + 0.006 * Math.sin(t * Math.PI)); }
  const tireG = new THREE.LatheGeometry(prof, seg);
  tireG.rotateX(Math.PI / 2);
  const rubber = std(0x18191c, 0, 0.88);
  g.add(new THREE.Mesh(tireG, rubber));
  const f1 = style === 'f1';
  const rimCol = style === 'aero' ? 0x8e959e : style === 'turbine' ? 0x2b2f35 : f1 ? 0x1b1d21 : style === 'y' ? 0x26292e : 0xc4c9d0;
  const rimMat = std(rimCol, 0.92, style === 'turbine' || style === 'y' || f1 ? 0.35 : 0.2);
  const darkRim = std(0x24272b, 0.7, 0.4, { side: THREE.DoubleSide });
  // Jant gövdesi (namlu) + parlak dudak
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, W * 0.9, seg, 1, true).rotateX(Math.PI / 2), darkRim));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.004, 0.011, 8, seg), std(f1 ? 0x2a2d31 : 0xdfe3e8, 0.95, 0.12));
  lip.position.z = hw * 0.86;
  g.add(lip);
  // Çanak (kolların arkasında koyu derinlik)
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.97, rimR * 0.3, W * 0.35, seg, 1, true).rotateX(-Math.PI / 2), darkRim);
  dish.position.z = hw * 0.5;
  g.add(dish);
  // Fren diski (delikli)
  const dt = discTex();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.8, rimR * 0.8, 0.03, seg).rotateX(Math.PI / 2), dt ? std(0xffffff, 0.7, 0.4, { map: dt }) : std(0x7a8088, 0.8, 0.35));
  disc.position.z = hw * 0.15;
  g.add(disc);
  // Kollar
  const face = hw * 0.5; // kol göbeği içeride, dış uçlar dudağa doğru (çanak)
  const t = 0.03;
  const spokes = new THREE.Group();
  const L = rimR * 0.985;
  const addSpoke = (ang, r0, r1, w0, w1, sweep = 0, dishTilt = 0.12) => {
    const s = new THREE.Mesh(spokeGeometry(r0, r1, w0, w1, t, sweep), rimMat);
    const piv = new THREE.Group();
    piv.rotation.z = ang;
    s.rotation.y = -dishTilt; // çanak: dış uç dışarıda
    s.position.z = -t / 2;
    piv.add(s);
    spokes.add(piv);
  };
  const hubR = rimR * 0.2;
  if (style === 'five') for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; addSpoke(a - 0.13, hubR, L, rimR * 0.16, rimR * 0.1); addSpoke(a + 0.13, hubR, L, rimR * 0.16, rimR * 0.1); }
  else if (style === 'ten') for (let i = 0; i < 10; i++) addSpoke((i / 10) * TAU, hubR, L, rimR * 0.15, rimR * 0.09);
  else if (style === 'y') for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; addSpoke(a, hubR, L * 0.55, rimR * 0.2, rimR * 0.16); addSpoke(a + 0.17, L * 0.5, L, rimR * 0.1, rimR * 0.08); addSpoke(a - 0.17, L * 0.5, L, rimR * 0.1, rimR * 0.08); }
  else if (style === 'turbine') for (let i = 0; i < 12; i++) addSpoke((i / 12) * TAU, hubR, L, rimR * 0.13, rimR * 0.12, rimR * 0.12, 0.1);
  else if (style === 'f1') {
    // F1: karbon jant kapağı + ince kollar
    for (let i = 0; i < 10; i++) addSpoke((i / 10) * TAU, hubR, L, rimR * 0.08, rimR * 0.05, 0, 0.05);
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.96, L * 0.96, 0.008, seg).rotateX(Math.PI / 2), std(0x15171a, 0.4, 0.35, { transparent: true, opacity: 0.88 }));
    cover.position.z = face + 0.03;
    spokes.add(cover);
  } else {
    // aero: kapalı disk + 5 heykelsi oluk
    const d = new THREE.Mesh(new THREE.CylinderGeometry(L, L * 0.96, 0.03, seg).rotateX(Math.PI / 2), rimMat);
    d.position.z = 0.0;
    spokes.add(d);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; const sl = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, rimR * 0.12, 0.01), std(0x1b1d21, 0.5, 0.5)); sl.position.set(Math.cos(a) * L * 0.6, Math.sin(a) * L * 0.6, 0.018); sl.rotation.z = a + 0.5; spokes.add(sl); }
  }
  // Göbek + bijon somunları
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR * 1.12, 0.05, 20).rotateX(Math.PI / 2), rimMat);
  hub.position.z = 0.012;
  spokes.add(hub);
  const nutMat = std(0xd5d9de, 0.95, 0.15);
  const nuts = f1 ? 1 : 5;
  for (let i = 0; i < nuts; i++) {
    const a = (i / nuts) * TAU;
    const n = new THREE.Mesh(new THREE.CylinderGeometry(f1 ? hubR * 0.55 : 0.011, f1 ? hubR * 0.55 : 0.011, 0.02, 6).rotateX(Math.PI / 2), f1 ? std(0xd8a20d, 0.6, 0.3) : nutMat);
    n.position.set(f1 ? 0 : Math.cos(a) * hubR * 0.62, f1 ? 0 : Math.sin(a) * hubR * 0.62, 0.042);
    spokes.add(n);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(hubR * 0.4, hubR * 0.4, 0.012, 20).rotateX(Math.PI / 2), std(0x1c1e22, 0.6, 0.3));
  cap.position.z = 0.045;
  if (!f1) spokes.add(cap);
  spokes.position.z = face;
  g.add(spokes);
  // Kaliper: disk kenarını saran yay biçimli gövde (dönmez)
  const cs = new THREE.Shape();
  const ri = rimR * 0.62;
  const ro = rimR * 0.9;
  cs.absarc(0, 0, ro, -0.55, 0.55, false);
  cs.absarc(0, 0, ri, 0.55, -0.55, true);
  const calG = new THREE.ExtrudeGeometry(cs, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 10 });
  calG.translate(0, 0, -0.035);
  const cal = new THREE.Mesh(calG, std(caliperColor, 0.35, 0.3));
  cal.rotation.z = 0.9;
  cal.position.z = hw * 0.15 + 0.01;
  return { group: g, caliper: cal };
}
