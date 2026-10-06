// BİRLİKTE: seçilen motor + şanzıman + araç tek ekranda. Gaz, fren, debriyaj ve vitesle sür;
// tork eğrisi × vites oranlarının çekiş kuvvetini ve ivmeyi nasıl belirlediğini canlı izle.
import { feedPowertrain } from '../soundControl.js';
import { h } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { G, clamp } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { ENGINES, getEngine } from '../../../data/engines.js';
import { MANUAL_5, AUTOMATICS, EV_REDUCTION } from '../../../data/gearboxes.js';
import { VEHICLES, SURFACES, getVehicle } from '../../../data/vehicles.js';
import { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } from '../components.js';
import { hShifter } from '../shifter.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawRoadScene } from '../../render/roadScene.js';
import { drawRoadRearScene } from '../../render/roadRearScene.js';
import { carStyleFor } from '../../../data/carStyles.js';
import { create3DPanel } from '../view3d.js';
import { buildPowertrain3D } from '../../three/powertrain3d.js';
import { Powertrain, clutchEngagement } from '../../vehicle/powertrain.js';
import { tractionCurves, roadLoadCurve, estimatedTopSpeed, equivalentMass } from '../../vehicle/traction.js';
import { axleLoads } from '../../vehicle/vehicle.js';
import { fullLoadTorque, brakeTorque } from '../../engine/torqueModel.js';
import { motorTorqueLimit, regenTorqueLimit } from '../../engine/electric.js';

const SUGGESTED_VEHICLE = { '14tsi': 'kompakt', '16tdi': 'kompakt', '20tdi': 'sedan', '20tsi': 'kompakt', v6: 'sedan', v8: 'suv', v12: 'spor', w16: 'hiper', ev: 'elektrikli', f1: 'f1',
  '10tsi': 'kompakt', '25tfsi': 'sedan', '30i6': 'sedan', b4: 'coupe', b6: 'coupe', v10: 'spor', v6tdi: 'suv', wankel: 'coupe', hibrit: 'sedan',
};
const GEAR_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#a9e34b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#e599f7'];

export function createCombinedPage() {
  const S = {
    engineId: '14tsi', gbId: 'manuel', vehId: 'kompakt', surface: 'kuru', grade: 0, tcs: true,
    throttle: 0, brake: 0, clutchRest: 0, clutchHold: false, clutchRamp: 0, gasKey: false, brakeKey: false, gasRamp: 0, brakeRamp: 0,
    view: 'side', speed: 1, wheelA: 0, freeA: 0, smoke: [], hist: [], histT: 0, textT: 0,
  };
  let pt = null;
  let snap = null;
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function gearbox() {
    if (getEngine(S.engineId).type === 'electric') return EV_REDUCTION;
    if (S.gbId.startsWith('otomatik')) return AUTOMATICS[Number(S.gbId.slice(8)) || 4];
    return MANUAL_5;
  }

  function rebuild() {
    const mu = SURFACES.find(x => x.id === S.surface).mu;
    pt = new Powertrain({ engine: getEngine(S.engineId), gearbox: gearbox(), vehicle: getVehicle(S.vehId), mu });
    pt.grade = Math.atan(S.grade / 100);
    pt.tcs = S.tcs;
    S.hist = [];
    S.smoke = [];
    S.curves = tractionCurves(pt.engine, pt.gb, pt.veh, pt.rw);
    S.vTop = estimatedTopSpeed(S.curves, pt.veh);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    if (ui.shiftBox) buildShifter();
    for (const c of Object.values(charts)) c.cacheKey = null;
    // 3D güç aktarma modeli yalnızca motor/şanzıman/araç değişince yeniden kurulur
    const key = `${pt.engine.id}|${pt.gb.id || pt.gb.name}|${pt.veh.id}`;
    if (ui.p3d && ui.p3dKey && key !== ui.p3dKey) { ui.p3dKey = key; ui.p3d.rebuild(false); }
    else if (ui.p3d && !ui.p3dKey) { ui.p3dKey = key; ui.p3d.setVisible(true); } // ilk kurulum (pt hazır)
  }

  function buildShifter() {
    const box = ui.shiftBox;
    box.innerHTML = '';
    ui.shifter = null;
    ui.selSeg = null;
    ui.clutchCtrls.style.display = pt.isAuto || pt.isEV ? 'none' : '';
    if (pt.isEV) {
      ui.selSeg = segmented({ value: pt.gear, onChange: v => pt.requestEVSelector(v), options: ['P', 'R', 'N', 'D'].map(p => ({ value: p, label: p })) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D)'), ui.selSeg.el,
        checkboxEl('Tek pedal (gaz bırakınca rejen)', pt.onePedal, v => { pt.onePedal = v; })));
    } else if (pt.isAuto) {
      ui.selSeg = segmented({ value: 'P', onChange: v => pt.requestSelector(v), options: ['P', 'R', 'N', 'D', 'M'].map(p => ({ value: p, label: p })) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D M)'),
        h('div', { class: 'btn-row' }, ui.selSeg.el, button('−', () => pt.manualShift(-1)), button('+', () => pt.manualShift(1)))));
    } else {
      ui.shifter = hShifter({ onSelect: g => pt.requestGear(g) });
      box.appendChild(h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (1–5, R, N)'), ui.shifter.el));
    }
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Birlikte', title: 'Motor + şanzıman + araç',
      desc: 'Seçtiğin motoru, şanzımanı ve aracı birlikte sür. Motor [[tork|torku]] vites oranlarıyla çarpılıp tekerleğe gelir; ' +
        'lastik bunu [[cekis|çekiş kuvvetine]] çevirir; [[aero|hava]] ve [[yuvarlanma|yuvarlanma direnci]] düşülünce kalan kuvvet aracı hızlandırır.',
    }));
    // ---------- Kurulum ----------
    const sel = (opts, value, onChange, label) => {
      const el = h('select', { 'aria-label': label }, opts.map(([v, t]) => h('option', { value: v }, t)));
      el.value = value;
      el.addEventListener('change', () => onChange(el.value));
      return h('div', { class: 'ctrl', style: { flex: '1 1 160px' } }, h('span', { class: 'lbl' }, label), el);
    };
    ui.engSel = sel(ENGINES.map(e => [e.id, e.name]), S.engineId, v => {
      S.engineId = v;
      S.vehId = SUGGESTED_VEHICLE[v] || S.vehId;
      ui.vehSel.querySelector('select').value = S.vehId;
      ui.gbSel.querySelector('select').disabled = getEngine(v).type === 'electric';
      rebuild();
    }, 'Motor');
    ui.gbSel = sel([['manuel', 'Manuel 5 ileri'], ['otomatik4', 'Otomatik 4 ileri'], ['otomatik5', 'Otomatik 5 ileri'], ['otomatik9', 'Otomatik 9 ileri (spor)']], S.gbId, v => { S.gbId = v; rebuild(); }, 'Şanzıman');
    ui.vehSel = sel(VEHICLES.map(v => [v.id, v.name]), S.vehId, v => { S.vehId = v; rebuild(); }, 'Araç');
    const surfSel = sel(SURFACES.map(x => [x.id, `${x.name} (μ ≈ ${fmt(x.mu, 1)})`]), S.surface, v => { S.surface = v; pt.mu = SURFACES.find(x => x.id === v).mu; charts.tr.cacheKey = null; }, 'Yol yüzeyi');
    const gradeSl = slider({ label: 'Yol eğimi', min: -10, max: 20, step: 1, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.grade = v; pt.grade = Math.atan(v / 100); charts.tr.cacheKey = null; } });
    root.appendChild(card({ title: 'Kurulum' }, h('div', { class: 'controls' }, ui.engSel, ui.gbSel, ui.vehSel, surfSel, gradeSl.el,
      h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Yardımcılar'), checkboxEl('ASR (çekiş kontrolü)', S.tcs, v => { S.tcs = v; pt.tcs = v; }))),
    h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' } }, 'Motor değişince uygun bir araç önerilir; istersen değiştirebilirsin (ör. W16 motoru kompakt araca takmak!).')));

    // ---------- Sürüş ----------
    const thrSl = slider({ label: 'Gaz', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    const clSl = slider({ label: '[[debriyaj|Debriyaj]] (basılı %)', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.clutchRest = v / 100; } });
    ui.holdBtn = h('button', { type: 'button', class: 'btn hold-btn', title: 'Basılı tut: debriyaja tam bas. Bırakınca yavaşça kalkar.' }, 'Debriyaj (C)');
    const hold = on => { S.clutchHold = on; ui.holdBtn.classList.toggle('on', on); };
    ui.holdBtn.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ui.holdBtn.addEventListener(ev, () => hold(false)));
    ui.clutchCtrls = h('div', { class: 'controls', style: { flex: '1 1 300px' } }, clSl.el, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, ' '), ui.holdBtn));
    ui.shiftBox = h('div');
    ui.msg = h('div', { class: 'msg-bar' });
    root.appendChild(card({ title: 'Sürüş' },
      h('div', { class: 'controls' }, ui.shiftBox, thrSl.el, brSl.el, ui.clutchCtrls,
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, ' '),
          h('div', { class: 'btn-row' }, (ui.ign = ignitionButton(() => pt)).el, button('↺ Sıfırla', () => rebuild()),
            segmented({ value: 1, onChange: v => { S.speed = v; }, options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }] }).el))),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>V</kbd> yandan/arkadan görünüm, <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> debriyaj (basılı tut), <kbd>1</kbd>–<kbd>5</kbd> <kbd>R</kbd> <kbd>N</kbd> vites (manuel), ' +
        '<kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> (otomatik/elektrikli), <kbd>+</kbd>/<kbd>−</kbd> (M modu).') }),
      ui.msg));

    // ---------- Sahne ----------
    const scCard = card({ title: 'Yol', hint: 'Oklar: araca etki eden kuvvetler (arkadan görünümde uzunluk √F) · <kbd>V</kbd> görünüm' });
    ui.viewSeg = segmented({
      value: S.view, label: 'Görünüm',
      options: [{ value: 'side', label: 'Yandan' }, { value: 'rear', label: 'Arkadan (yol)' }],
      onChange: v => setView(v),
    });
    scCard.appendChild(h('div', { class: 'btn-row', style: { marginBottom: '8px' } }, ui.viewSeg.el));
    const sceneView = createCanvas(scCard, { aspect: 4.4, minHeight: 220, maxHeight: 300 });
    // Arkadan yol görünümü: perspektif için daha yüksek tuval
    const rearView = createCanvas(scCard, { aspect: 2.3, minHeight: 280, maxHeight: 460 });
    rearView.wrap.style.display = 'none';
    root.appendChild(h('div', { style: { marginTop: '14px' } }, scCard));

    // ---------- 3D güç aktarma (2D sahneyle birlikte, aynı simülasyon) ----------
    ui.p3d = create3DPanel({
      title: '3D güç aktarma — motor + şanzıman + tekerlekler',
      hint: '1. ve 2. menüdeki modellerin aynısı, araçtaki yerinde; simülasyonla eş zamanlı (dönüşler 40× yavaşlatılmış)',
      build: q => buildPowertrain3D({ engine: pt.engine, gearbox: pt.gb, vehicle: pt.veh, quality: q }),
      getState: () => ({ pt, snap }),
    });
    root.appendChild(h('div', { style: { marginTop: '14px' } }, ui.p3d.el));

    // ---------- Gösterge + tork zinciri ----------
    const gCard = card({ title: 'Gösterge paneli' });
    const gaugeView = createCanvas(gCard, { height: 200 });
    ui.stats = statRow([
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'tq', label: 'Motor torku', unit: 'Nm' },
      { key: 'pw', label: 'Motor gücü', unit: 'kW' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'fx', label: '[[cekis|Çekiş]]', unit: 'kN' },
      { key: 'lim', label: 'Tutunma sınırı μ·N', unit: 'kN' },
      { key: 'slip', label: '[[patinaj|Kayma]]', unit: '%' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'g' },
      { key: 'extra', label: 'Turbo / batarya', unit: '' },
      { key: 'cl', label: 'Debriyaj / konvertör', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    ui.chain = h('div', { class: 'info' });
    ui.accel = h('div', { class: 'info', style: { marginTop: '10px' } });
    const chCard = card({ title: 'Tork zinciri: motordan yola', hint: 'Canlı hesap' }, ui.chain, ui.accel);
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, gCard, chCard));

    // ---------- Grafikler ----------
    const trCard = card({ title: 'Çekiş kuvveti – hız diyagramı', hint: 'Tork eğrisi × vites oranı ÷ tekerlek yarıçapı' });
    const trView = createCanvas(trCard, { aspect: 1.45, minHeight: 280, maxHeight: 460 });
    trCard.appendChild(legend([['#e6edf3', 'Sürüş direnci (hava + yuvarlanma + eğim)'], ['#ff5c5c', 'Tutunma sınırı μ·N'], ['#fff', 'Şu anki çekiş']]));
    const tqCard = card({ title: 'Motor tork eğrisi', hint: 'Nokta: şu anki devir ve tork' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 280, maxHeight: 460 });
    tqCard.appendChild(legend([['#4fb3ff', 'Tam gaz torku'], ['rgba(79,179,255,0.6)', 'Şu anki gaz'], ['#fff', 'Çalışma noktası']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, trCard, tqCard));
    const hiCard = card({ title: 'Son 30 saniye', hint: 'Vites geçişlerinde devir "testere dişi" çizer' });
    const histView = createCanvas(hiCard, { aspect: 2.0, minHeight: 220, maxHeight: 360 });
    hiCard.appendChild(legend([['#7ee0c3', 'Hız (sol eksen)'], ['#ff9f43', 'Motor devri (sağ eksen)']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, hiCard,
      card({ title: 'İvmeyi ne belirler?' }, infoBox(
        '<b>1) Motor torku:</b> Devire ve gaza bağlıdır (tork eğrisi). Turbolu motorda basınç oluşana kadar tork gecikir ([[turbogecikme]]).<br>' +
        '<b>2) Vites oranı:</b> Tekerlek torku = motor torku × vites oranı × [[sontahrik|son tahrik]] × verim. Küçük vites torku katlar ama hızı sınırlar.<br>' +
        '<b>3) Lastik:</b> Çekiş = tekerlek torku / yarıçap. Ama yol en fazla μ·N kadar kuvvet taşıyabilir; fazlası [[patinaj]] yapar.<br>' +
        '<b>4) Dirençler:</b> Hava direnci hızın karesiyle artar; en yüksek hız, çekişin dirence eşit olduğu yerdir.<br>' +
        '<b>5) Kütle:</b> a = (F_çekiş − F_direnç) / m. Dönen parçalar da hızlanacağı için düşük viteste [[esdegerkutle|eşdeğer kütle]] daha büyüktür.<br>' +
        'Diyagramda her vitesin eğrisi, motorun tork eğrisinin o vitesin oranıyla "yeniden çizilmiş" halidir. Eğriler arası boşluklar, ' +
        'vites değiştirince devrin düşmesinden kaynaklanır.'))));

    charts.tr = new Chart(trView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Çekiş kuvveti [kN]', yTickFormat: v => fmt(v, 0) });
    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]' });
    charts.hi = new Chart(histView, { xLabel: 'Zaman [s]', yLabel: 'Hız [km/h]', y2Label: 'Devir [d/dk]', xMin: -30, xMax: 0, y2Min: 0, y2Max: 8000, xTickFormat: v => fmt(v, 0) });
    views = [sceneView, rearView, gaugeView, trView, tqView, histView];
    Object.assign(ui, { sceneView, rearView, gaugeView });
    rebuild();

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (k === 'v') { setView(S.view === 'side' ? 'rear' : 'side'); return; }
      if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); return; }
      if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); return; }
      if (k === 'c') { hold(true); return; }
      if (pt.isEV) { if (['p', 'r', 'n', 'd'].includes(k)) pt.requestEVSelector(k.toUpperCase()); return; }
      if (pt.isAuto) {
        if (['p', 'r', 'n', 'd', 'm'].includes(k)) pt.requestSelector(k.toUpperCase());
        else if (e.key === '+' || k === 'e') pt.manualShift(1);
        else if (e.key === '-' || k === 'q') pt.manualShift(-1);
        return;
      }
      if (['1', '2', '3', '4', '5'].includes(k)) pt.requestGear(k);
      else if (k === 'r') pt.requestGear('R');
      else if (k === 'n' || k === '0') pt.requestGear('N');
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
      else if (k === 'c') hold(false);
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    S.gasRamp = S.gasKey ? Math.min(1, S.gasRamp + dt * 3) : Math.max(0, S.gasRamp - dt * 6);
    S.brakeRamp = S.brakeKey ? Math.min(1, S.brakeRamp + dt * 4) : Math.max(0, S.brakeRamp - dt * 8);
    S.clutchRamp = S.clutchHold ? Math.min(1, S.clutchRamp + dt * 8) : Math.max(0, S.clutchRamp - dt * 0.6);
    pt.throttle = Math.max(S.throttle, S.gasRamp);
    pt.brake = Math.max(S.brake, S.brakeRamp);
    pt.clutch = Math.max(S.clutchRest, S.clutchRamp);
    const sdt = dt * S.speed;
    pt.step(sdt);
    snap = pt.snapshot();
    S.wheelA += (snap.wheelRpm / 60) * Math.PI * 2 * sdt;
    S.freeA += (snap.v / pt.rw) * sdt;
    // Patinaj dumanı
    const veh = pt.veh;
    const driveX = veh.drive === 'RWD' ? -1.35 : 1.3;
    if (snap.slip > 0.15 && Math.abs(snap.kmh) < 200) {
      for (let k = 0; k < 2; k++) S.smoke.push({ x: driveX + (Math.random() - 0.5) * 0.3, y: 0.15, r: 0.15, a: 0.45 });
      if (veh.drive === 'AWD') S.smoke.push({ x: -1.35, y: 0.15, r: 0.15, a: 0.4 });
    }
    S.smoke.forEach(p => { p.x -= snap.v * sdt + 0.6 * sdt; p.y += 0.5 * sdt; p.r += 0.6 * sdt; p.a -= 0.5 * sdt; });
    S.smoke = S.smoke.filter(p => p.a > 0.02).slice(-120);
    // Geçmiş
    S.histT += sdt;
    if (S.histT >= 0.1) {
      S.histT = 0;
      S.hist.push({ t: snap.time, kmh: Math.abs(snap.kmh), rpm: snap.rpm });
      if (S.hist.length > 320) S.hist.shift();
    }
  }

  function setView(v) {
    S.view = v;
    ui.sceneView.wrap.style.display = v === 'side' ? '' : 'none';
    ui.rearView.wrap.style.display = v === 'rear' ? '' : 'none';
    (v === 'side' ? ui.sceneView : ui.rearView).resize();
    if (ui.viewSeg) ui.viewSeg.set(v);
  }

  // Araç görünümü (araç değişince yeniden hesaplanır)
  function styleOf(veh) {
    if (S.styleFor !== veh) { S.styleFor = veh; S.style = carStyleFor(veh); }
    return S.style;
  }

  function draw(dt = 1 / 60) {
    if (ui.ign) ui.ign.update();
    if (ui.p3d) ui.p3d.draw(dt);
    const s = snap;
    const veh = pt.veh;
    const timer = { ...s.timer, now: s.timer.state === 'run' ? s.time - s.timer.t0 : 0 };
    (S.view === 'rear' ? drawRoadRearScene : drawRoadScene)(S.view === 'rear' ? ui.rearView : ui.sceneView, {
      distance: s.distance, kmh: s.kmh, accel: s.accel, gradeRad: pt.grade, wheelAngleDrive: S.wheelA, wheelAngleFree: S.freeA,
      slip: s.slip, drive: veh.drive, surface: S.surface, timer, tcs: s.tcsActive, brakeOn: pt.brake > 0.02, reverse: s.gear === 'R',
      forces: { traction: s.tractionForce, aero: s.aero, rolling: s.rolling, grade: s.gradeF }, smoke: S.smoke, style: styleOf(veh),
    });
    drawDashboard();
    if (ui.shifter) ui.shifter.set(pt.gear, pt.shift ? pt.shift.target : null);
    if (ui.selSeg) ui.selSeg.set(pt.isAuto ? pt.auto.selector : pt.gear);
    S.textT -= 1;
    if (S.textT <= 0) { S.textT = 6; updateTexts(); }
    renderMessages();
    drawTraction();
    drawTorque();
    drawHistory();
  }

  function drawDashboard() {
    const s = snap;
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 5);
    const e = pt.engine;
    const maxRpm = pt.isEV ? e.maxRpm : Math.ceil(e.maxRpm / 1000) * 1000;
    drawGauge(ctx, gv.width * 0.25, gv.height / 2 + 4, r, {
      min: 0, max: maxRpm, value: s.rpm, redFrom: pt.isEV ? null : e.redline, majorStep: pt.isEV ? 2000 : 1000, minorStep: pt.isEV ? 500 : 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: pt.isEV ? 'motor' : s.running ? 'motor' : 'MOTOR DURDU', valueText: fmt(s.rpm, 0),
    });
    const vMax = Math.max(160, Math.ceil(S.vTop / 40) * 40 + 40);
    drawGauge(ctx, gv.width * 0.75, gv.height / 2 + 4, r, {
      min: 0, max: vMax, value: Math.abs(s.kmh), majorStep: vMax > 300 ? 100 : vMax > 180 ? 40 : 20, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3',
    });
    // Vites göstergesi
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#2a3544';
    ctx.lineWidth = 2;
    const bx = gv.width / 2 - 36;
    ctx.beginPath(); ctx.roundRect(bx, gv.height / 2 - 40, 72, 80, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = s.shift ? '#f5b041' : '#ffd166';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const g = pt.isAuto ? pt.auto.currentGearLabel() : s.shift ? '·' : s.gear;
    ctx.fillText(g.length > 2 ? g.slice(-1) : g, gv.width / 2, gv.height / 2 + 2);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(pt.isAuto ? `kol: ${pt.auto.selector}` : pt.isEV ? 'tek oran' : 'vites', gv.width / 2, gv.height / 2 + 32);
    ctx.textBaseline = 'alphabetic';
  }

  function updateTexts() {
    const s = snap;
    const e = pt.engine;
    ui.stats.set('gear', pt.isAuto ? pt.auto.currentGearLabel() : s.gear);
    ui.stats.set('tq', fmt(s.engineTorque, 0));
    ui.stats.set('pw', fmt(s.enginePower, 0));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('fx', fmt(s.tractionForce / 1000, 2));
    ui.stats.set('lim', fmt(s.tractionLimit / 1000, 2));
    ui.stats.set('slip', fmt(s.slip * 100, 0));
    ui.stats.set('acc', fmt(s.accel / G, 2));
    if (pt.isEV) ui.stats.set('extra', `${fmt(s.pBattery / 1000, 0)} kW · %${fmt(s.soc * 100, 0)}`);
    else if (e.hybrid) ui.stats.set('extra', `EM ${fmt(s.emTorque, 0)} Nm · %${fmt(s.soc * 100, 0)}`);
    else if (e.aspiration === 'turbo') ui.stats.set('extra', `${fmt(s.boostBar, 2)} / ${fmt(s.boostTargetBar, 2)} bar`);
    else ui.stats.set('extra', e.aspiration === 'supercharger' ? 'kompresör' : 'atmosferik');
    const ce = clutchEngagement(pt.clutch);
    if (pt.isEV) ui.stats.set('cl', 'doğrudan');
    else if (pt.isAuto) ui.stats.set('cl', s.tccLocked ? 'kilitli' : s.conv ? `SR ${fmt(Math.max(0, s.conv.sr), 2)} · TR ${fmt(s.conv.tr, 2)}` : '—');
    else ui.stats.set('cl', ce < 0.01 ? 'ayrık' : s.locked ? 'bağlı' : s.gear === 'N' ? 'boşta' : 'kayıyor');

    // Tork zinciri
    const r = pt.rw;
    const i = Math.abs(s.totalRatio || 0);
    const eta = pt.gb.efficiency;
    let html;
    if (!i) {
      html = '<b>Güç iletilmiyor:</b> şanzıman boşta (N/P) ya da vites geçişi sürüyor. Motor torku tekerleğe ulaşmaz.';
    } else {
      let Tin = s.engineTorque;
      let pre = `Motor torku <b>${fmt(s.engineTorque, 0)} Nm</b>`;
      if (pt.isAuto && !s.tccLocked && s.conv) {
        Tin = s.conv.turbine;
        pre += ` → [[torkkonvertoru|konvertör]] (TR ${fmt(s.conv.tr, 2)}) → türbin <b>${fmt(Tin, 0)} Nm</b>`;
      } else if (!pt.isAuto && !pt.isEV && !s.locked) {
        Tin = s.clutchTorque;
        pre += ` → debriyaj kayıyor, iletilen <b>${fmt(Tin, 0)} Nm</b>`;
      }
      const iFd = pt.isEV ? 1 : pt.isAuto ? pt.auto.fd : pt.gb.finalDrive.z2 / pt.gb.finalDrive.z1;
      const iG = i / iFd;
      const Tw = Tin * i * eta;
      html = `${pre}<br>× ${pt.isEV ? 'redüktör' : 'vites oranı'} <b>${fmt(iG, 3)}</b>${pt.isEV ? '' : ` × son tahrik <b>${fmt(iFd, 3)}</b>`} × verim <b>${fmt(eta, 2)}</b>` +
        ` = tekerlek torku <b>${fmt(Tw, 0)} Nm</b><br>÷ lastik yarıçapı <b>${fmt(r, 3)} m</b> = istenen çekiş <b>${fmt(Tw / r / 1000, 2)} kN</b>` +
        `<br>Yolun taşıyabileceği en fazla: μ·N = ${fmt(pt.mu, 1)} × ${fmt(s.loads.drive / 1000, 1)} kN = <b>${fmt(s.tractionLimit / 1000, 2)} kN</b>` +
        (Tw / r > s.tractionLimit * 1.02 ? ' → <span style="color:#ff8a3c"><b>fazlası patinaj yapar!</b></span>' : ' ✓');
    }
    ui.chain.innerHTML = rich(html);
    const m = pt.veh.mass;
    const Fres = s.resistance;
    const meq = equivalentMass(pt.veh, r, e.inertia, pt.isEV ? 0 : pt.gb.inputInertia || 0.06, i);
    ui.accel.innerHTML = rich(`<b>İvme:</b> a = (F_çekiş − F_direnç) / m = (${fmt(s.tractionForce, 0)} − ${fmt(Fres, 0)}) N / ${fmt(m, 0)} kg = ` +
      `<b>${fmt((s.tractionForce - Fres) / m, 2)} m/s²</b> (${fmt((s.tractionForce - Fres) / m / G, 2)} g).<br>` +
      `F_direnç = hava ${fmt(s.aero, 0)} + yuvarlanma ${fmt(s.rolling, 0)} + eğim ${fmt(s.gradeF, 0)} N. ` +
      (i ? `Bu viteste [[esdegerkutle|eşdeğer kütle]] ≈ ${fmt(meq, 0)} kg (dönen parçalar %${fmt((meq / m - 1) * 100, 0)} ekliyor).` : ''));
  }

  function drawTraction() {
    const ch = charts.tr;
    const v = pt.veh;
    const curves = S.curves;
    const vTop = S.vTop;
    const vMaxCurves = Math.max(...curves.map(c => c.points[c.points.length - 1][0]));
    const xMax = Math.ceil(Math.min(vMaxCurves, Math.max(vTop * 1.25, 120)) / 20) * 20;
    const loads0 = axleLoads(v, 0, pt.grade);
    const lim = pt.mu * loads0.drive;
    const fMax = Math.max(...curves.map(c => Math.max(...c.points.map(p => p[1]))));
    const yMax = Math.ceil((Math.max(fMax, lim) * 1.1) / 1000 / 2) * 2;
    ch.set({ xMin: 0, xMax, yMin: 0, yMax });
    ch.render(`${S.engineId}|${S.gbId}|${S.vehId}|${S.surface}|${S.grade}`, ctx => {
      curves.forEach((c, k) => {
        ch.line(ctx, c.points.map(p => p[0]), c.points.map(p => p[1] / 1000), { color: GEAR_COLORS[k % 9], width: 2.2 });
        const last = c.points[Math.min(c.points.length - 1, Math.floor(c.points.length * 0.15))];
        ch.text(ctx, c.name, ch.tx(last[0]) + 3, ch.ty(last[1] / 1000) - 14, { color: GEAR_COLORS[k % 9], font: '700 12px system-ui, sans-serif' });
      });
      const rl = roadLoadCurve(v, xMax, pt.grade);
      ch.line(ctx, rl.map(p => p[0]), rl.map(p => Math.max(0, p[1]) / 1000), { color: '#e6edf3', width: 1.8, dash: [6, 4] });
      ch.hline(ctx, lim / 1000, { color: '#ff5c5c', label: `tutunma sınırı μ·N ≈ ${fmt(lim / 1000, 1)} kN` });
      if (vTop > 0) ch.vline(ctx, vTop, { color: 'rgba(230,237,243,0.5)', label: `tahmini son hız ≈ ${fmt(vTop, 0)} km/h` });
    }, ctx => {
      const sp = Math.abs(snap.kmh);
      const F = Math.max(0, snap.tractionForce);
      const Fr = Math.max(0, snap.resistance);
      ch.vline(ctx, sp, { color: 'rgba(255,255,255,0.25)', dash: [2, 3] });
      if (F > Fr) {
        ctx.strokeStyle = '#7ee0c3';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ch.tx(sp) + 6, ch.ty(Fr / 1000)); ctx.lineTo(ch.tx(sp) + 6, ch.ty(F / 1000)); ctx.stroke();
        ch.text(ctx, 'ivme', ch.tx(sp) + 10, ch.ty((F + Fr) / 2000) - 6, { color: '#7ee0c3' });
      }
      ch.marker(ctx, sp, F / 1000, { color: '#fff', label: `${fmt(F / 1000, 2)} kN` });
    });
  }

  function drawTorque() {
    const ch = charts.tq;
    const e = pt.engine;
    const s = snap;
    if (pt.isEV) {
      ch.set({ xMin: 0, xMax: e.maxRpm, yMin: -e.regenTorque * 1.2, yMax: e.peakTorque * 1.2 });
      ch.render(`ev|${S.engineId}`, ctx => {
        const xs = [];
        for (let n = 0; n <= e.maxRpm; n += 100) xs.push(n);
        ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
        ch.line(ctx, xs, xs.map(n => motorTorqueLimit(e, n)), { color: '#4fb3ff', width: 2.4 });
        ch.line(ctx, xs, xs.map(n => -regenTorqueLimit(e, n)), { color: '#3fcf6e', width: 1.8, dash: [6, 4] });
      }, ctx => ch.marker(ctx, s.rpm, s.engineTorque, { color: '#fff', label: `${fmt(s.engineTorque, 0)} Nm` }));
      return;
    }
    const xs = [];
    for (let n = Math.min(500, e.idleRpm); n <= e.maxRpm; n += 50) xs.push(n);
    const full = xs.map(n => fullLoadTorque(e, n));
    const tMax = Math.max(...full);
    ch.set({ xMin: xs[0], xMax: e.maxRpm, yMin: -tMax * 0.15, yMax: tMax * 1.2 });
    const thrKey = Math.round(pt.throttle * 20);
    ch.render(`${S.engineId}|${thrKey}`, ctx => {
      ch.band(ctx, e.redline, e.maxRpm, 'rgba(255,92,92,0.1)');
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, full, { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, xs, xs.map(n => brakeTorque(e, n, thrKey / 20)), { color: 'rgba(79,179,255,0.6)', width: 1.6, dash: [6, 4] });
    }, ctx => {
      ch.vline(ctx, s.rpm, { color: 'rgba(255,255,255,0.3)' });
      ch.marker(ctx, clamp(s.rpm, xs[0], e.maxRpm), s.engineTorque, { color: '#fff', label: `${fmt(s.engineTorque, 0)} Nm @ ${fmt(s.rpm, 0)}` });
    });
  }

  function drawHistory() {
    const ch = charts.hi;
    const e = pt.engine;
    const hist = S.hist;
    const tNow = snap.time;
    const vMax = Math.max(60, Math.ceil(Math.max(...hist.map(p => p.kmh), 0) / 20) * 20 + 20);
    const rMax = Math.ceil((pt.isEV ? e.maxRpm : e.maxRpm) / 1000) * 1000;
    ch.set({ yMin: 0, yMax: vMax, y2Min: 0, y2Max: rMax });
    ch.render(`${vMax}|${rMax}`, () => {}, ctx => {
      if (hist.length < 2) return;
      ch.line(ctx, hist.map(p => p.t - tNow), hist.map(p => p.kmh), { color: '#7ee0c3', width: 2 });
      ch.line(ctx, hist.map(p => p.t - tNow), hist.map(p => p.rpm), { color: '#ff9f43', width: 1.6, axis2: true });
    });
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const st = pt.engineState;
    const stopped = Math.abs(snap.kmh) < 1;
    const key = recent.map(m => m.t).join(',') + st + stopped + pt.gear + (snap.cut ? 'cut' : '');
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (st === 'off') {
      const txt = pt.isEV ? 'Sistem kapalı — "Hazır konumuna al" düğmesine tıkla (K).'
        : pt.isAuto ? 'Motor kapalı. Başlamak için: K ile motoru çalıştır, frene bas (S), D\'ye al, freni bırak, gaz ver.'
          : 'Motor kapalı. Kalkış: K ile motoru çalıştır, C\'yi basılı tut, 1\'e tak, gazı biraz aç (W), C\'yi bırak.';
      ui.msg.appendChild(h('span', { class: 'msg warn' }, txt));
    } else if (st === 'run' && stopped) {
      if (pt.isAuto && pt.auto.selector === 'P') ui.msg.appendChild(h('span', { class: 'msg ok' }, 'Motor çalışıyor. Frene bas (S), D\'ye al, freni bırak, gaz ver.'));
      if (!pt.isAuto && !pt.isEV && pt.gear === 'N') ui.msg.appendChild(h('span', { class: 'msg ok' }, 'Motor çalışıyor. C\'yi basılı tut, 1\'e tak, gazı biraz aç (W), C\'yi bırak.'));
    }
    if (snap.cut) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Devir sınırında (kırmızı çizgi): motor torku yumuşakça azaltılıyor — vites büyüt!'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    if (ui.p3d) ui.p3d.destroy();
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Birlikte', mount, update, draw, unmount, state: S, get pt() { return pt; }, get p3d() { return ui.p3d; } };
}

function checkboxEl(label, value, onChange) {
  const input = h('input', { type: 'checkbox' });
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center', marginTop: '4px' } }, input, label);
}
