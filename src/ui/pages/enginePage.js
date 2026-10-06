// MOTOR sayfası (içten yanmalı motorlar): kesit, silindir dizilimi, ateşleme sırası,
// göstergeler ve grafikler (P-V, P-α, tork/güç, anlık tork). Motor bir dinamometrede
// çalışıyormuş gibi düşünülür: devri kullanıcı seçer, gaz pedalı yükü (torku) belirler.
import { h, setText } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { degToRad, wrap, rpmToRadS, P_ATM, clamp } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { pageHeader, card, slider, segmented, statRow, timeControls, infoBox, legend, shouldIgnoreKey } from '../components.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawEngineSection } from '../../render/engineSection.js';
import { drawEngineLayout } from '../../render/engineLayout.js';
import { drawBoost } from '../../render/boost.js';
import { geometryOf, engineOperatingPoint, fullLoadTorque, brakeTorque, powerKw, maxManifoldPressure } from '../../engine/torqueModel.js';
import { computeCycle, pressureAt, R_AIR } from '../../engine/cycle.js';
import { gasTorque, inertiaTorque, meanPistonSpeed, cylinderVolume } from '../../engine/kinematics.js';
import { cylinderOffsets, cycleAngle, strokeIndex, firingStatus, firingInterval, STROKES } from '../../engine/firing.js';
import { intakeLift, exhaustLift } from '../../engine/valves.js';

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.1, label: '×1/10' },
  { value: 0.02, label: '×1/50' },
  { value: 0.005, label: '×1/200' },
];

const LAYOUT_NAME = { inline: 'Sıra ([[sira]])', V: 'V ([[vmotor]])', W: 'W ([[wmotor]])' };
const ASP_NAME = {
  turbo: 'Turbo ([[turbo]])', supercharger: 'Mekanik kompresör ([[kompresor]])', na: 'Yok — [[atmosferik]]',
};

export function createEnginePage(engine) {
  const geo = geometryOf(engine);
  const offsets = cylinderOffsets(engine);
  const S = {
    rpm: Math.max(engine.idleRpm, 1500),
    load: 0.6,
    deg: 0, // genel krank açısı (0–720)
    speed: 0.02,
    paused: false,
    cyl: engine.firingOrder[0],
    labels: true,
    inertia: false,
    logPV: false,
    turboAngle: 0,
    eng: 'off', // kontak: 'off' | 'crank' | 'run'
    rpmNow: 0, // anlık (animasyon) devri
    crankT: 0,
  };
  let cycle = null;
  let op = null;
  let torqueSum = null; // anlık toplam tork (720 eleman)
  let torqueSingle = null;
  let dirty = true;
  let views = [];
  let charts = {};
  let ui = {};
  let keyHandler = null;
  let layoutBoxes = [];

  function recompute() {
    op = engineOperatingPoint(engine, S.rpm, S.load);
    cycle = computeCycle(geo, engine, { mapPa: op.map, exhPa: op.exh, targetImep: op.imep, step: 1 });
    const omega = rpmToRadS(S.rpm);
    const single = new Float64Array(720);
    for (let a = 0; a < 720; a++) {
      const th = degToRad(a);
      single[a] = gasTorque(geo, th, cycle.P[a]) + (S.inertia ? inertiaTorque(geo, th, omega) : 0);
    }
    const sum = new Float64Array(720);
    for (let g = 0; g < 720; g++) {
      let t = 0;
      for (const c of engine.firingOrder) t += single[Math.round(wrap(g - offsets[c], 720)) % 720];
      sum[g] = t;
    }
    torqueSingle = single;
    torqueSum = sum;
    dirty = false;
  }

  function selAlpha() {
    return cycleAngle(S.deg, offsets[S.cyl]);
  }

  function stepTo(delta) {
    S.deg = wrap(S.deg + delta, 720);
    ui.time.setPaused(true);
    S.paused = true;
  }

  function nextStroke() {
    const a = selAlpha();
    const rest = 180 - (a % 180);
    stepTo(rest < 0.5 ? 180 : rest);
  }

  function mount(root) {
    root.appendChild(pageHeader({ crumbs: 'Motor', title: engine.fullName, desc: engine.description }));

    // ---------- Kontroller ----------
    const loadSl = slider({
      label: 'Gaz pedalı (yük)', min: 0, max: 100, step: 1, value: S.load * 100, format: v => `%${fmt(v, 0)}`,
      onInput: v => { S.load = v / 100; dirty = true; },
    });
    const rpmSl = slider({
      label: '[[devir|Devir]] (dinamometre)', min: engine.idleRpm, max: engine.maxRpm, step: 50, value: S.rpm, format: v => `${fmt(v, 0)} d/dk`,
      onInput: v => { S.rpm = v; dirty = true; },
    });
    ui.time = timeControls({
      speeds: SPEEDS, speed: S.speed, onSpeed: v => { S.speed = v; }, onPause: p => { S.paused = p; },
      steps: [
        { label: '◀ 5°', onClick: () => stepTo(-5) },
        { label: '5° ▶', onClick: () => stepTo(5) },
        { label: 'Sonraki zaman ⏭', onClick: nextStroke },
      ],
    });
    ui.ignBtn = h('button', { type: 'button', class: 'btn primary', title: 'Kontak (K)' }, '▶ Motoru çalıştır');
    ui.ignBtn.addEventListener('click', toggleEngine);
    const cylOpts = [...engine.firingOrder].sort((a, b) => a - b).map(c => ({ value: c, label: String(c) }));
    ui.cylSel = segmented({ options: cylOpts, value: S.cyl, onChange: v => { S.cyl = v; }, label: 'Kesitte gösterilen silindir' });
    const toggles = h('div', { class: 'ctrl', style: { flex: '1 1 260px' } },
      h('span', { class: 'lbl' }, 'Görünüm'),
      h('div', { class: 'btn-row' },
        checkbox('Etiketler', S.labels, v => { S.labels = v; }),
        checkbox('Atalet kuvvetleri', S.inertia, v => { S.inertia = v; dirty = true; }, 'Anlık tork grafiğine piston/biyel kütlesinin atalet torkunu ekler'),
        checkbox('P-V log-log', S.logPV, v => { S.logPV = v; charts.pv.cacheKey = null; }, 'Logaritmik eksende politropik eğriler düz çizgi olur')));
    root.appendChild(card({ cls: 'controls-card' },
      h('div', { class: 'controls' }, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Kontak'), ui.ignBtn), loadSl.el, rpmSl.el, ui.time.el),
      h('div', { class: 'controls', style: { marginTop: '10px' } }, ui.cylSel.el, toggles),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'İpucu: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>Boşluk</kbd> duraklat/devam, <kbd>←</kbd>/<kbd>→</kbd> 5° adım. Motor bir [[dinamometre]] üzerindeymiş gibi: devri sen seçersin, gaz pedalı torku belirler.') })));

    // ---------- Kesit + sağ sütun ----------
    const secCard = card({ title: 'Kesit görünümü', hint: 'Gerçek ölçülerle (çap, strok, biyel)' });
    const sectionView = createCanvas(secCard, { aspect: 0.72, minHeight: 440, maxHeight: 900 });
    secCard.appendChild(legend(STROKES.map(s => [s.color, s.name])));

    const gaugeCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gaugeCard, { height: 190 });
    ui.stats = statRow([
      { key: 'tq', label: '[[tork|Tork]]', unit: 'Nm' },
      { key: 'pw', label: '[[guc|Güç]]', unit: 'kW' },
      { key: 'ps', label: 'Güç', unit: 'PS' },
      { key: 'imep', label: '[[imep|IMEP]]', unit: 'bar' },
      { key: 'bmep', label: '[[bmep|BMEP]]', unit: 'bar' },
      { key: 'fmep', label: '[[surtunme|Sürtünme]]', unit: 'bar' },
      { key: 'pmax', label: 'Tepe basınç', unit: 'bar' },
      { key: 'tgas', label: 'Gaz sıcaklığı', unit: '°C' },
      { key: 'eta', label: 'İndike verim', unit: '%' },
      { key: 'lam', label: 'λ (hava/yakıt)', unit: '' },
      { key: 'fuel', label: 'Yakıt / çevrim', unit: 'mg' },
      { key: 'sp', label: 'Ort. piston hızı', unit: 'm/s' },
    ]);
    gaugeCard.appendChild(ui.stats.el);

    const boostCard = card({ title: 'Aşırı doldurma', hint: engine.aspiration === 'na' ? '' : '[[sarjbasinci|Şarj basıncı]]' });
    const boostView = createCanvas(boostCard, { height: 120 });

    const fireCard = card({ title: '[[atesleme|Ateşleme sırası]]' });
    ui.chips = h('div', { class: 'chips' });
    ui.chipEls = {};
    engine.firingOrder.forEach((c, i) => {
      const el = h('span', { class: 'chip' }, String(c));
      ui.chipEls[c] = el;
      ui.chips.appendChild(el);
      if (i < engine.firingOrder.length - 1) ui.chips.appendChild(h('span', { class: 'arrow' }, '→'));
    });
    ui.fireText = h('p', { style: { margin: '6px 0 0', fontSize: '13px' } });
    fireCard.appendChild(ui.chips);
    fireCard.appendChild(ui.fireText);
    const layoutView = createCanvas(fireCard, { height: Math.min(330, 70 + engine.rows.length * 85), minWidth: 340 });
    layoutView.canvas.style.cursor = 'pointer';
    layoutView.canvas.title = 'Kesitte göstermek için bir silindire tıkla';
    layoutView.canvas.addEventListener('click', e => {
      const r = layoutView.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const hit = layoutBoxes.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) { S.cyl = hit.cyl; ui.cylSel.set(hit.cyl); }
    });
    fireCard.appendChild(h('p', { style: { margin: '6px 0 0', fontSize: '12px', color: 'var(--muted)' } },
      'Renkler her silindirin o anki zamanını gösterir. Bir silindire tıklayarak kesitte göster.'));

    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } },
      secCard,
      h('div', { class: 'grid' }, gaugeCard, fireCard, boostCard)));

    // ---------- Ne oluyor? ----------
    ui.whatBox = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?', cls: 'what-card' }, ui.whatBox));

    // ---------- Grafikler ----------
    const pvCard = card({ title: '[[pv|P-V diyagramı]]', hint: 'Döngünün alanı = bir çevrimdeki iş' });
    const pvView = createCanvas(pvCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    pvCard.appendChild(legend([...STROKES.map(s => [s.color, s.name])]));
    const paCard = card({ title: 'Silindir basıncı – krank açısı', hint: 'Taralı: supap kalkması' });
    const paView = createCanvas(paCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    paCard.appendChild(legend([['#ff8a5c', 'Basınç'], ['#3b8bff', 'Emme supabı'], ['#9aa5b1', 'Egzoz supabı'], ['#fff6a8', engine.type === 'diesel' ? 'Püskürtme' : 'Kıvılcım']]));
    const tqCard = card({ title: '[[tork|Tork]] ve [[guc|güç]] eğrisi', hint: 'Düz: tam gaz · kesikli: şu anki gaz' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    tqCard.appendChild(legend([['#4fb3ff', 'Tork (sol eksen)'], ['#ff9f43', 'Güç (sağ eksen)'], ['#ffffff', 'Çalışma noktası']]));
    const itCard = card({ title: '[[anliktork|Anlık krank torku]]', hint: 'Tüm silindirlerin toplamı' });
    const itView = createCanvas(itCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    itCard.appendChild(legend([['#7ee0c3', 'Toplam'], ['rgba(255,138,92,0.7)', `Tek silindir (${S.cyl})`], ['#e6edf3', 'Ortalama']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, pvCard, paCard, tqCard, itCard));

    // ---------- Bilgi ----------
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
      card({ title: 'Teknik özellikler' }, specTable(engine, geo)),
      card({ title: 'Bu sayfada neler var?' }, infoBox(
        '<b>Kesit:</b> Pistonun konumu krank-biyel formülüyle hesaplanır: x = r(1−cosθ) + l − √(l² − r²sin²θ). ' +
        '[[eksantrik|Eksantrik mili]] krankın yarı hızında döner ve [[supap|supapları]] iter.<br>' +
        '<b>P-V diyagramı:</b> Sıkıştırma ve genleşme [[politropik]] (P·Vⁿ = sabit), yanma [[wiebe]] eğrisiyle hesaplanır. ' +
        'Büyük döngünün alanı iş, altta kalan küçük döngü [[pompalama]] kaybıdır (gazı azaltınca büyür).<br>' +
        '<b>Tork-güç:</b> P = T·ω. Tork eğrisi temsili üretici verisidir; çevrim modeli bu torku verecek şekilde ayarlanır.<br>' +
        '<b>Anlık tork:</b> Her silindirin gaz kuvveti × dx/dθ toplamı. Silindir sayısı arttıkça dalgalanma azalır.'))));

    // Grafik nesneleri
    charts.pv = new Chart(pvView, { xLabel: 'Hacim V [cm³]', yLabel: 'Basınç P [bar]', yTickFormat: v => fmt(v, v < 1 ? 1 : 0) });
    charts.pa = new Chart(paView, {
      xLabel: 'Çevrim açısı α [°]  (0 = emme ÜÖN, 360 = ateşleme ÜÖN)', yLabel: 'Basınç [bar]', xMin: 0, xMax: 720,
      xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720], y2Min: 0, y2Max: 40, y2Label: 'Supap kalkması [mm]',
      y2TickFormat: v => (v <= 12 ? fmt(v, 0) : ''),
    });
    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', y2Label: 'Güç [kW]', y2Min: 0, y2Max: 1 });
    charts.it = new Chart(itView, { xLabel: 'Krank açısı [°]', yLabel: 'Tork [Nm]', xMin: 0, xMax: 720, xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720] });

    views = [sectionView, gaugeView, boostView, layoutView, pvView, paView, tqView, itView];
    ui.views = { sectionView, gaugeView, boostView, layoutView };

    keyHandler = e => {
      if (shouldIgnoreKey(e)) return;
      if (e.code === 'Space') { e.preventDefault(); S.paused = !S.paused; ui.time.setPaused(S.paused); }
      if (e.key.toLowerCase() === 'k') toggleEngine();
      if (e.code === 'ArrowRight') { e.preventDefault(); stepTo(5); }
      if (e.code === 'ArrowLeft') { e.preventDefault(); stepTo(-5); }
    };
    window.addEventListener('keydown', keyHandler);
  }

  function toggleEngine() {
    if (S.eng === 'off') { S.eng = 'crank'; S.crankT = 0; } else { S.eng = 'off'; }
  }

  function update(dt) {
    if (dirty) recompute();
    // Kontak: marşta ~200 d/dk, sonra dinamometre devrine çıkış; kapalıyken yavaşça durur
    if (S.eng === 'crank') {
      S.crankT += dt;
      S.rpmNow += (200 - S.rpmNow) * Math.min(1, dt / 0.12);
      if (S.crankT > (engine.type === 'diesel' ? 1.4 : 0.8)) S.eng = 'run';
    } else if (S.eng === 'run') S.rpmNow += (S.rpm - S.rpmNow) * Math.min(1, dt / 0.4);
    else S.rpmNow = Math.max(0, S.rpmNow - dt * Math.max(300, S.rpmNow * 1.5));
    if (ui.ignBtn) {
      const t = S.eng === 'run' ? '■ Motoru durdur' : S.eng === 'crank' ? '… Marş çeviriyor' : '▶ Motoru çalıştır';
      if (ui.ignBtn.textContent !== t) { ui.ignBtn.textContent = t; ui.ignBtn.classList.toggle('danger', S.eng === 'run'); ui.ignBtn.classList.toggle('primary', S.eng !== 'run'); }
    }
    if (!S.paused) {
      S.deg = wrap(S.deg + (S.rpmNow / 60) * 360 * dt * S.speed, 720);
      const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
      const spin = S.eng !== 'run' ? S.rpmNow * 2.5 : engine.aspiration === 'supercharger' ? S.rpmNow * 2.5 : 30000 + 170000 * Math.sqrt(boostFrac);
      S.turboAngle += (spin / 60) * Math.PI * 2 * dt * S.speed * (engine.aspiration === 'supercharger' || S.eng !== 'run' ? 1 : 0.05);
    }
  }

  function draw() {
    if (!cycle) return;
    const alpha = selAlpha();
    drawEngineSection(ui.views.sectionView, engine, geo, { alpha, cycle, load: S.load, showLabels: S.labels, cylNo: S.cyl, running: S.eng === 'run' });
    layoutBoxes = drawEngineLayout(ui.views.layoutView, engine, geo, { globalDeg: S.deg, selected: S.cyl });
    drawGauges(alpha);
    drawBoostPanel();
    updateTexts(alpha);
    drawPV(alpha);
    drawPA(alpha);
    drawTorque();
    drawInstant();
  }

  function drawGauges() {
    const v = ui.views.gaugeView;
    const ctx = v.begin('#151b23');
    const r = Math.min(v.height / 2 - 6, v.width / 4 - 8);
    const maxK = Math.ceil(engine.maxRpm / 1000);
    drawGauge(ctx, v.width * 0.27, v.height / 2 + 4, r, {
      min: 0, max: maxK * 1000, value: S.rpmNow, redFrom: engine.redline, majorStep: 1000, minorStep: 250,
      scaleDiv: 1000, label: '× 1000', unit: S.eng === 'off' ? 'MOTOR KAPALI' : S.eng === 'crank' ? 'marş' : 'd/dk', valueText: fmt(S.rpmNow, 0),
    });
    const maxMap = Math.max(2, Math.ceil(maxManifoldPressure(engine) / 1e5 + 0.4));
    drawGauge(ctx, v.width * 0.73, v.height / 2 + 4, r, {
      min: 0, max: maxMap, value: op.map / 1e5, majorStep: 0.5, minorStep: 0.1, label: 'Emme basıncı',
      unit: 'bar (mutlak)', valueText: fmt(op.map / 1e5, 2), tickFormat: t => fmt(t, Number.isInteger(t) ? 0 : 1), color: '#7ee0c3',
    });
  }

  function drawBoostPanel() {
    const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
    drawBoost(ui.views.boostView, {
      angle: S.turboAngle,
      boostBar: op.boostBar,
      maxBoost: engine.boostBar,
      aspiration: engine.aspiration,
      count: engine.turboCount,
      turboRpm: engine.aspiration === 'turbo' ? 30000 + 170000 * Math.sqrt(boostFrac) : engine.aspiration === 'supercharger' ? S.rpm * 2.5 : undefined,
    });
  }

  function updateTexts(alpha) {
    const P = pressureAt(cycle, alpha);
    const V = cylinderVolume(geo, degToRad(alpha));
    const inClosed = alpha >= engine.valves.ivc && alpha <= engine.valves.evo;
    const T = inClosed ? (P * V) / (cycle.airMass * R_AIR) : null;
    ui.stats.set('tq', fmt(op.torque, 0));
    ui.stats.set('pw', fmt(op.power, 1));
    ui.stats.set('ps', fmt(op.power * 1.35962, 0));
    ui.stats.set('imep', fmt(cycle.imep / 1e5, 1));
    ui.stats.set('bmep', fmt(op.bmep / 1e5, 1));
    ui.stats.set('fmep', fmt(op.fmep / 1e5, 2));
    ui.stats.set('pmax', fmt(cycle.pMax / 1e5, 0));
    ui.stats.set('tgas', T ? fmt(T - 273, 0) : '—');
    ui.stats.set('eta', fmt(cycle.efficiency * 100, 1));
    ui.stats.set('lam', Number.isFinite(cycle.lambda) && cycle.lambda < 20 ? fmt(cycle.lambda, 2) : '∞ (yakıt kesik)');
    ui.stats.set('fuel', fmt(cycle.fuelMass * 1e6, 1));
    ui.stats.set('sp', fmt(meanPistonSpeed(geo, S.rpm), 1));

    const fs = firingStatus(engine, S.deg);
    for (const [c, el] of Object.entries(ui.chipEls)) {
      el.classList.toggle('fire', Number(c) === fs.firing);
      el.classList.toggle('next', Number(c) === fs.next);
    }
    setText(ui.fireText, `Şu an iş yapan (en son ateşlenen) silindir: ${fs.firing} · sıradaki: ${fs.next}. ` +
      `Ateşleme aralığı: 720° / ${engine.cylinders} = ${fmt(firingInterval(engine), 0)}° krank açısı.`);

    const st = strokeIndex(alpha);
    const key = `${st}|${S.cyl}|${Math.round(op.map / 2e3)}|${Math.round(cycle.pMax / 1e5)}|${S.eng}`;
    if (ui.whatKey !== key) {
      ui.whatKey = key;
      const pre = S.eng === 'off' ? '<b>Motor kapalı:</b> "Motoru çalıştır" düğmesine (veya <kbd>K</kbd>) bas. Aşağıdaki grafikler motor çalışınca seçilen devir ve gazda olacak durumu gösterir.<br>'
        : S.eng === 'crank' ? `<b>Marş:</b> Elektrikli marş motoru volanı yaklaşık 200 d/dk ile çeviriyor; ${engine.type === 'diesel' ? 'dizelde sıkıştırma sıcaklığı yakıtı tutuşturacak kadar artınca' : 'buji ateşlemeye başlayınca'} motor kendi kendine çalışır.<br>` : '';
      ui.whatBox.innerHTML = rich(pre + strokeText(engine, st, S.cyl, op, cycle));
      ui.whatBox.style.borderLeftColor = STROKES[st].color;
    }
  }

  function drawPV(alpha) {
    const ch = charts.pv;
    const vMin = geo.vc * 1e6;
    const vMax = (geo.vc + geo.vd) * 1e6;
    const pMaxBar = Math.max(10, cycle.pMax / 1e5);
    if (S.logPV) ch.set({ logX: true, logY: true, xMin: vMin * 0.85, xMax: vMax * 1.15, yMin: 0.2, yMax: pMaxBar * 1.6, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, v < 1 ? 1 : 0) });
    else ch.set({ logX: false, logY: false, xMin: 0, xMax: vMax * 1.05, yMin: 0, yMax: pMaxBar * 1.1, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, 0) });
    const key = `${S.rpm}|${S.load}|${S.logPV}`;
    ch.render(key, ctx => {
      for (let k = 0; k < 4; k++) {
        const xs = [];
        const ys = [];
        for (let a = k * 180; a <= (k + 1) * 180; a++) { xs.push(cycle.V[a] * 1e6); ys.push(Math.max(0.21, cycle.P[a] / 1e5)); }
        ch.line(ctx, xs, ys, { color: STROKES[k].color, width: 2.2 });
      }
      ch.hline(ctx, P_ATM / 1e5, { color: 'rgba(126,224,195,0.6)', label: 'Atmosfer (1 bar)' });
      ch.text(ctx, `IMEP ${fmt(cycle.imep / 1e5, 1)} bar · İş ${fmt(cycle.w, 0)} J/çevrim`, ch.plot.x + ch.plot.w - 4, ch.plot.y + 18, { align: 'right', color: '#c9d4df' });
    }, ctx => {
      const V = cylinderVolume(geo, degToRad(alpha)) * 1e6;
      const P = Math.max(0.21, pressureAt(cycle, alpha) / 1e5);
      ch.marker(ctx, V, P, { color: STROKES[strokeIndex(alpha)].color, label: `${fmt(P, 1)} bar` });
    });
  }

  function drawPA(alpha) {
    const ch = charts.pa;
    const pMaxBar = Math.max(10, cycle.pMax / 1e5);
    ch.set({ yMin: 0, yMax: pMaxBar * 1.1 });
    ch.render(`${S.rpm}|${S.load}`, ctx => {
      STROKES.forEach((s, k) => ch.band(ctx, k * 180, (k + 1) * 180, `${s.color}14`));
      const xs = [];
      const yi = [];
      const ye = [];
      for (let a = 0; a <= 720; a += 2) { xs.push(a); yi.push(intakeLift(engine.valves, a)); ye.push(exhaustLift(engine.valves, a)); }
      ch.line(ctx, xs, yi, { color: '#3b8bff', width: 1.5, axis2: true, fill: 'rgba(59,139,255,0.15)' });
      ch.line(ctx, xs, ye, { color: '#9aa5b1', width: 1.5, axis2: true, fill: 'rgba(154,165,177,0.15)' });
      const xa = [];
      const pa = [];
      for (let a = 0; a <= 720; a++) { xa.push(a); pa.push(cycle.P[a] / 1e5); }
      ch.line(ctx, xa, pa, { color: '#ff8a5c', width: 2.2 });
      const c = engine.combustion;
      const ign = engine.type === 'diesel' ? 360 + c.soc - c.injectionAdvance : 360 - c.sparkAdvance;
      ch.vline(ctx, ign, { color: '#fff6a8', dash: [2, 3], label: engine.type === 'diesel' ? 'püskürtme' : 'kıvılcım' });
      STROKES.forEach((s, k) => ch.text(ctx, s.name, ch.tx(k * 180 + 90), ch.plot.y + 4, { align: 'center', color: s.color }));
    }, ctx => {
      ch.vline(ctx, alpha, { color: '#ffffff', dash: null, width: 1.5 });
      ch.marker(ctx, alpha, pressureAt(cycle, alpha) / 1e5, { color: '#ff8a5c', r: 4 });
    });
  }

  function drawTorque() {
    const ch = charts.tq;
    const rpms = [];
    for (let n = engine.idleRpm; n <= engine.maxRpm; n += 50) rpms.push(n);
    const full = rpms.map(n => fullLoadTorque(engine, n));
    const part = rpms.map(n => brakeTorque(engine, n, S.load));
    const pFull = rpms.map((n, i) => powerKw(full[i], n));
    const pPart = rpms.map((n, i) => powerKw(part[i], n));
    const tMax = Math.max(...full);
    const tMin = Math.min(0, ...part);
    const pMax = Math.max(...pFull);
    ch.set({ xMin: engine.idleRpm, xMax: engine.maxRpm, yMin: tMin * 1.15, yMax: tMax * 1.2, y2Min: (tMin * 1.15 / (tMax * 1.2)) * pMax * 1.2, y2Max: pMax * 1.2 });
    ch.render(`${S.load}`, ctx => {
      ch.band(ctx, engine.redline, engine.maxRpm, 'rgba(255,92,92,0.10)');
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, rpms, full, { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, rpms, pFull, { color: '#ff9f43', width: 2.4, axis2: true });
      ch.line(ctx, rpms, part, { color: '#4fb3ff', width: 1.6, dash: [6, 4] });
      ch.line(ctx, rpms, pPart, { color: '#ff9f43', width: 1.6, dash: [6, 4], axis2: true });
      ch.text(ctx, 'kırmızı çizgi', ch.tx(engine.redline) + 3, ch.plot.y + ch.plot.h - 16, { color: '#ff7b7b' });
    }, ctx => {
      ch.vline(ctx, S.rpm, { color: 'rgba(255,255,255,0.35)' });
      ch.marker(ctx, S.rpm, op.power, { color: '#ff9f43', axis2: true, label: `${fmt(op.power, 0)} kW` });
      ch.marker(ctx, S.rpm, op.torque, { color: '#4fb3ff', label: `${fmt(op.torque, 0)} Nm` });
    });
  }

  function drawInstant() {
    const ch = charts.it;
    let lo = Infinity;
    let hi = -Infinity;
    let mean = 0;
    for (let g = 0; g < 720; g++) {
      lo = Math.min(lo, torqueSum[g], torqueSingle[g]);
      hi = Math.max(hi, torqueSum[g], torqueSingle[g]);
      mean += torqueSum[g];
    }
    mean /= 720;
    const span = Math.max(50, hi - lo);
    ch.set({ yMin: lo - span * 0.08, yMax: hi + span * 0.12 });
    ch.render(`${S.rpm}|${S.load}|${S.inertia}|${S.cyl}`, ctx => {
      const xs = Array.from({ length: 721 }, (_, i) => i);
      const off = offsets[S.cyl];
      const single = xs.map(g => torqueSingle[Math.round(wrap(g - off, 720)) % 720]);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, single, { color: 'rgba(255,138,92,0.55)', width: 1.2 });
      ch.line(ctx, xs, xs.map(g => torqueSum[g % 720]), { color: '#7ee0c3', width: 2.2 });
      ch.hline(ctx, mean, { color: '#e6edf3', label: `ortalama ${fmt(mean, 0)} Nm (indike)` });
      ch.text(ctx, `Dalgalanma: ${fmt(Math.min(...torqueSum), 0)} … ${fmt(Math.max(...torqueSum), 0)} Nm`, ch.plot.x + 6, ch.plot.y + 4, { color: '#c9d4df' });
    }, ctx => {
      ch.vline(ctx, S.deg, { color: '#ffffff', dash: null, width: 1.5 });
      ch.marker(ctx, S.deg, torqueSum[Math.floor(S.deg) % 720], { color: '#7ee0c3', r: 4 });
    });
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyHandler);
  }

  return { title: engine.name, mount, update, draw, unmount, state: S };
}

function checkbox(label, value, onChange, title = '') {
  const input = h('input', { type: 'checkbox' });
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'btn', title, style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, input, label);
}

function specTable(engine, geo) {
  const rows = [
    ['Silindir dizilimi', LAYOUT_NAME[engine.layout] + (engine.bankAngle ? ` — ${engine.bankAngle}°` : '')],
    ['Silindir sayısı', String(engine.cylinders)],
    ['[[hacim|Motor hacmi]]', `${fmt(geo.vdTotal * 1e6, 0)} cm³`],
    ['[[cap|Çap]] × [[strok|strok]]', `${fmt(engine.bore, 1)} × ${fmt(engine.stroke, 1)} mm ${engine.bore > engine.stroke ? '(kısa strok)' : engine.bore < engine.stroke ? '(uzun strok)' : '(kare)'}`],
    ['[[biyel|Biyel]] boyu / λ = r/l', `${fmt(engine.conrod, 0)} mm / ${fmt(geo.lambda, 3)}`],
    ['[[sikistirma|Sıkıştırma oranı]]', `${fmt(engine.compressionRatio, 1)} : 1`],
    ['[[atesleme|Ateşleme sırası]]', engine.firingOrder.join('-')],
    ['Aşırı doldurma', ASP_NAME[engine.aspiration] + (engine.turboCount > 1 ? ` × ${engine.turboCount}` : '') + (engine.boostBar ? ` (en çok ≈ +${fmt(engine.boostBar, 1)} bar)` : '')],
    ['Yakıt sistemi', engine.injection],
    ['Supap', `${engine.valvesPerCyl} supap/silindir, çift üstten eksantrik`],
    ['En yüksek tork', `${fmt(engine.ratedTorque.nm, 0)} Nm @ ${engine.ratedTorque.rpm} d/dk`],
    ['En yüksek güç', `${fmt(engine.ratedPower.kw, 0)} kW (${fmt(engine.ratedPower.kw * 1.35962, 0)} PS) @ ${engine.ratedPower.rpm} d/dk`],
    ['[[rolanti|Rölanti]] / [[redline|kırmızı çizgi]]', `${fmt(engine.idleRpm, 0)} / ${fmt(engine.redline, 0)} d/dk`],
    ['Supap zamanlaması', `Emme açılır ${fmt(-engine.valves.ivo, 0)}° ÜÖN önce, kapanır ${fmt(engine.valves.ivc - 180, 0)}° AÖN sonra; egzoz açılır ${fmt(540 - engine.valves.evo, 0)}° AÖN önce, kapanır ${fmt(engine.valves.evc - 720, 0)}° ÜÖN sonra`],
  ];
  const t = h('table', { class: 'spec' });
  rows.forEach(([k, v]) => t.appendChild(h('tr', null, h('td', { html: rich(k) }), h('td', { html: rich(v) }))));
  return h('div', null, t, h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--warn)' } },
    '≈ Değerler gerçeğe yakın, temsili değerlerdir; belirli bir motorun resmi verisi değildir.'));
}

function strokeText(engine, st, cyl, op, cycle) {
  const diesel = engine.type === 'diesel';
  const mapBar = fmt(op.map / 1e5, 2);
  const cr = fmt(engine.compressionRatio, 1);
  const c = engine.combustion;
  const head = `<b>Silindir ${cyl} — ${STROKES[st].name}:</b> `;
  if (st === 0) {
    return head + 'Piston [[uon|ÜÖN]]\'den [[aon|AÖN]]\'ye iniyor, [[supap|emme supabı]] açık. Silindir taze hava ile doluyor ' +
      `(emme basıncı ${mapBar} bar${op.map > 1.02e5 ? ' — atmosferin üstünde, çünkü havayı ' + (engine.aspiration === 'supercharger' ? '[[kompresor]]' : '[[turbo]]') + ' sıkıştırıyor' : op.map < 0.95e5 && !diesel ? ' — [[kelebek|gaz kelebeği]] kısık olduğu için vakum var' : ''}). ` +
      (diesel ? 'Dizelde sadece hava emilir; yakıt daha sonra püskürtülecek.' : 'Direkt enjeksiyonda [[enjektor]] benzini bu sırada doğrudan silindire püskürtür.') +
      ` Emme supabı AÖN'den ${fmt(engine.valves.ivc - 180, 0)}° sonra kapanır: hava ataleti sayesinde biraz daha dolgu girer.`;
  }
  if (st === 1) {
    return head + 'İki supap da kapalı, piston yukarı çıkıyor. Gaz yaklaşık ' + cr + ' kat sıkışıyor ([[sikistirma]]); ' +
      '[[politropik]] sıkıştırmada basınç da sıcaklık da artar. ' +
      (diesel
        ? `Hava 600 °C'nin üstüne ısınır. ÜÖN'den ≈${fmt(c.injectionAdvance - c.soc, 0)}° önce [[enjektor]] yakıtı çok yüksek basınçla püskürtür; yakıt kendiliğinden tutuşur (buji yok).`
        : `ÜÖN'den ${fmt(c.sparkAdvance, 0)}° önce [[buji]] kıvılcım çakar (ateşleme avansı): alevin yayılması zaman aldığından erken ateşlenir.`);
  }
  if (st === 2) {
    return head + `Yanan gazın basıncı (en çok ≈${fmt(cycle.pMax / 1e5, 0)} bar, ÜÖN'den ${fmt(cycle.alphaPMax - 360, 0)}° sonra) pistonu aşağı itiyor. ` +
      'Motor <b>yalnızca bu zamanda</b> iş üretir; [[biyel]] bu itmeyi [[krank]] milinde [[tork|torka]] çevirir. ' +
      `Diğer üç zamanı ${engine.cylinders > 1 ? 'diğer silindirlerin iş zamanları ve ' : ''}[[volan]]ın ataleti taşır.`;
  }
  return head + `[[supap|Egzoz supabı]] AÖN'den ${fmt(540 - engine.valves.evo, 0)}° önce açıldı; basınç hızla düştü. Piston yukarı çıkarak yanmış gazları dışarı itiyor. ` +
    (engine.aspiration === 'turbo' ? 'Bu sıcak gaz [[turbo]] türbinini döndürür; türbin de kompresörle emme havasını sıkıştırır.' : 'Gazlar egzoz manifoldu ve katalizörden geçerek dışarı atılır.') +
    ' ÜÖN civarında emme ve egzoz supabı kısa bir süre birlikte açıktır (supap bindirmesi).';
}
