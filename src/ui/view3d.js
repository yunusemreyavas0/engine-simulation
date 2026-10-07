// "2D Kesit | 3D Model" sekmesi için 3D panel: görüntüleyici + kontroller + parça listesi + açıklama kartı.
// WebGL bağlamı panel ilk kez görünür olunca oluşturulur; destroy() ile bırakılır.
import { h, setText } from '../core/dom.js';
import { rich } from '../../data/glossary.js';
import { segmented } from './components.js';
import { Viewer } from '../three/viewer.js';

let pref = { mode: '2d', quality: 'high' }; // sayfalar arası tercih (oturum boyunca)
try {
  const q = window.localStorage.getItem('mss-3d-quality');
  if (q === 'low' || q === 'high') pref.quality = q;
  else if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760) pref.quality = 'low'; // telefon/tablet: hızlı
} catch { /* yok say */ }

export function viewModePref() { return pref.mode; }
export function setViewModePref(m) { pref.mode = m; }
// 3D kalite tercihi (oyunlar da kullanır; telefon/tablette varsayılan 'low')
export function qualityPref() { return pref.quality; }

// Sekme düğmeleri: onChange('2d' | '3d')
export function viewTabs(onChange, value = pref.mode) {
  const seg = segmented({
    value, label: 'Görünüm',
    options: [{ value: '2d', label: '2D Kesit' }, { value: '3d', label: '3D Model' }],
    onChange: v => { pref.mode = v; onChange(v); },
  });
  seg.el.classList.add('view-tabs');
  return seg;
}

// opts: { title, build(quality) → model, getState() → update parametresi, hint, extraControls }
export function create3DPanel(opts) {
  const ui = {};
  let viewer = null;
  let model = null;
  let mod = null;
  let failed = false;
  const S = { explode: 0, mode: 'normal', section: false, secOff: 0, phase: true, quality: pref.quality };

  const stage = h('div', { class: 'v3-stage' });
  ui.info = h('div', { class: 'v3-info', hidden: true });
  ui.fps = h('span', { class: 'v3-fps' }, '');
  ui.loading = h('div', { class: 'v3-loading' }, '3D model hazırlanıyor…');
  stage.appendChild(ui.loading);
  stage.appendChild(ui.info);
  stage.appendChild(h('div', { class: 'v3-help' }, 'Sürükle: döndür · Tekerlek/iki parmak: yakınlaştır · Sağ tık/Shift+sürükle: kaydır · Tıkla: parça seç'));

  const explode = h('input', { type: 'range', min: '0', max: '100', step: '1', value: '0', 'aria-label': 'Patlatılmış görünüm' });
  explode.addEventListener('input', () => { S.explode = Number(explode.value) / 100; if (viewer) viewer.setExplode(S.explode); });
  const secOn = h('input', { type: 'checkbox' });
  const secSl = h('input', { type: 'range', min: '-100', max: '100', step: '1', value: '0', 'aria-label': 'Kesit düzlemi konumu' });
  const applySec = () => { S.section = secOn.checked; S.secOff = Number(secSl.value) / 120; if (viewer) viewer.setSection(S.section, S.secOff); };
  secOn.addEventListener('change', applySec);
  secSl.addEventListener('input', applySec);
  const modeSeg = segmented({
    value: S.mode, label: 'Malzeme',
    options: [{ value: 'normal', label: 'Normal' }, { value: 'xray', label: 'Saydam' }, { value: 'wire', label: 'Tel kafes' }],
    onChange: v => { S.mode = v; if (viewer) viewer.setMode(v); },
  });
  const phaseCb = h('input', { type: 'checkbox' });
  phaseCb.checked = true;
  phaseCb.addEventListener('change', () => { S.phase = phaseCb.checked; });
  const qSeg = segmented({
    value: S.quality, label: 'Kalite',
    options: [{ value: 'high', label: 'Yüksek' }, { value: 'low', label: 'Düşük (hızlı)' }],
    onChange: v => {
      S.quality = v; pref.quality = v;
      try { window.localStorage.setItem('mss-3d-quality', v); } catch { /* yok say */ }
      if (viewer) { viewer.setQuality(v); rebuild(true); }
    },
  });
  const resetBtn = h('button', { type: 'button', class: 'btn' }, '⟲ Kamerayı sıfırla');
  resetBtn.addEventListener('click', () => viewer && viewer.resetView());

  const lbl = (t, ...c) => h('label', { class: 'ctrl v3-ctrl' }, h('span', { class: 'lbl' }, t), ...c);
  const controls = h('div', { class: 'controls v3-controls' },
    lbl('Patlatılmış görünüm', explode),
    lbl('Kesit düzlemi', h('span', { class: 'v3-row' }, secOn, secSl)),
    modeSeg.el,
    opts.phaseToggle === false ? null : lbl('4 zaman renkleri', phaseCb),
    qSeg.el,
    h('div', { class: 'ctrl v3-ctrl' }, h('span', { class: 'lbl' }, 'Kamera'), h('span', { class: 'v3-row' }, resetBtn, ui.fps)),
    opts.extraControls || null);

  ui.list = h('div', { class: 'v3-list', role: 'list' });
  const side = h('aside', { class: 'v3-side' }, h('div', { class: 'v3-side-title' }, 'Parçalar'), ui.list);
  const body = h('div', { class: 'v3-body' }, stage, side);
  const el = h('section', { class: 'card v3-card' },
    h('div', { class: 'card-title' }, h('h2', { html: rich(opts.title || '3D model') }), h('span', { class: 'hint', html: rich(opts.hint || 'Prosedürel model (model dosyası yok), simülasyonla eş zamanlı') })),
    controls, body);

  function showInfo(name) {
    const p = model && model.parts.find(pp => pp.name === name);
    for (const it of ui.list.children) it.classList.toggle('on', it.dataset.name === name);
    if (!p) { ui.info.hidden = true; return; }
    const count = model.parts.filter(pp => pp.name === name).length;
    ui.info.hidden = false;
    ui.info.innerHTML = '';
    ui.info.appendChild(h('div', { class: 'v3-info-title' }, name + (count > 1 ? ` (×${count})` : '')));
    ui.info.appendChild(h('div', { class: 'v3-info-body', html: rich(p.desc) }));
  }

  function fillList() {
    ui.list.innerHTML = '';
    const seen = new Map();
    for (const p of model.parts) if (p.list) seen.set(p.name, (seen.get(p.name) || 0) + 1);
    for (const [name, cnt] of seen) {
      const it = h('button', { type: 'button', class: 'v3-item', role: 'listitem', 'data-name': name }, h('span', null, name), cnt > 1 ? h('span', { class: 'tag' }, `×${cnt}`) : null);
      it.addEventListener('click', () => {
        const nm = viewer.selected === name ? null : name;
        viewer.select(nm);
        if (nm) viewer.focusPart(nm); // kamera parçayı görebileceği açıya gider
        showInfo(nm);
      });
      ui.list.appendChild(it);
    }
  }

  function rebuild(keepView = false) {
    if (!viewer) return;
    mod = opts.build(S.quality);
    model = mod;
    viewer.setModel(mod, { keepView });
    viewer.setExplode(S.explode);
    viewer.setMode(S.mode);
    viewer.setSection(S.section, S.secOff);
    fillList();
    showInfo(viewer.selected);
  }

  function ensure() {
    if (viewer || failed) return;
    try {
      viewer = new Viewer(stage, { quality: S.quality, onPick: name => showInfo(name) });
      rebuild();
      ui.loading.remove();
    } catch (err) {
      failed = true;
      ui.loading.textContent = 'Bu tarayıcıda 3D (WebGL) kullanılamıyor. 2D kesit görünümü kullanılabilir.';
      console.warn('3D başlatılamadı:', err);
    }
  }

  let visible = false;
  let fpsT = 0;
  return {
    el,
    setVisible(v) { visible = v; if (v) { ensure(); if (viewer) viewer.resize(true); } },
    // Simülasyonu yeniden kur (ör. motor değişti)
    rebuild,
    draw(dt) {
      if (!visible || !viewer || !mod) return;
      const st = opts.getState();
      mod.update({ ...st, phase: S.phase, dt });
      viewer.render();
      fpsT += dt;
      if (fpsT > 0.5) { fpsT = 0; setText(ui.fps, `${Math.round(viewer.fps)} fps`); }
    },
    get viewer() { return viewer; },
    get state() { return S; },
    destroy() { if (viewer) viewer.dispose(); viewer = null; },
  };
}
