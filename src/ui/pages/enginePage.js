// MOTOR sayfası (içten yanmalı motorlar): kesit, silindir dizilimi, ateşleme sırası,
// göstergeler ve grafikler (P-V, P-α, tork/güç, anlık tork). Motor bir dinamometrede
// çalışıyormuş gibi düşünülür: devri kullanıcı seçer, gaz pedalı yükü (torku) belirler.
import { feedSound } from '../soundControl.js';
import { viewTabs, viewModePref, create3DPanel } from '../view3d.js';
import { buildMotor3D } from '../../three/motors3d.js';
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
import { drawWankelSection, drawWankelLayout } from '../../render/wankelSection.js';
import { geometryOf, engineOperatingPoint, fullLoadTorque, brakeTorque, powerKw, maxManifoldPressure } from '../../engine/torqueModel.js';
import { computeCycle, pressureAt, R_AIR } from '../../engine/cycle.js';
import { gasTorque, inertiaTorque, meanPistonSpeed, cylinderVolume } from '../../engine/kinematics.js';
import { cylinderOffsets, cycleAngle, strokeIndex, firingStatus, firingInterval, STROKES } from '../../engine/firing.js';
import { intakeLift, exhaustLift } from '../../engine/valves.js';
import { assistTorque } from '../../engine/hybrid.js';
import { tankResistance, tractiveForce, tractionLimit, maxSpeedOnGrade, maxGradePct, fuelRate, rangeKm, powerToWeight, stepTank } from '../../vehicle/tank.js';
import { drawTankScene } from '../../render/tankScene.js';

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.1, label: '×1/10' },
  { value: 0.02, label: '×1/50' },
  { value: 0.005, label: '×1/200' },
];

const LAYOUT_NAME = { inline: 'Sıra ([[sira]])', V: 'V ([[vmotor]])', W: 'W ([[wmotor]])', X: 'X ([[xmotor]])', boxer: '[[boxer|Boxer]] (karşılıklı)', wankel: '[[wankel|Wankel]] (döner, pistonsuz)' };
const ASP_NAME = {
  turbo: 'Turbo ([[turbo]])', supercharger: 'Mekanik kompresör ([[kompresor]])', na: 'Yok — [[atmosferik]]',
};

export function createEnginePage(engine) {
  const geo = geometryOf(engine);
  const offsets = cylinderOffsets(engine);
  const isW = engine.type === 'wankel';
  const csr = engine.cycleShaftRatio || 1; // Wankel: mil açısı = 1,5 × çevrim açısı
  const unitName = isW ? 'odacık' : 'silindir';
  const S = {
    rpm: Math.max(engine.idleRpm, 1500),
    load: 0.6,
    tankGrade: 10, // tank kartı: arazi eğimi [%]
    tankSim: { v: 0, dist: 0, phase: 0, smoke: [], smokeT: 0 },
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
      // Wankel: çevrim açısındaki tork × dα/dφ (= 1/1,5) → eksantrik mil torku
      single[a] = (gasTorque(geo, th, cycle.P[a]) + (S.inertia ? inertiaTorque(geo, th, omega) : 0)) / csr;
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
    ui.cylSel = segmented({ options: cylOpts, value: S.cyl, onChange: v => { S.cyl = v; }, label: isW ? 'Kesitte gösterilen odacık (rotor yüzü)' : 'Kesitte gösterilen silindir' });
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
    const secCard = card({ title: 'Kesit görünümü', hint: isW ? 'Rotor, [[epitrokoid]] gövde içinde döner' : 'Gerçek ölçülerle (çap, strok, biyel)' });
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
    const layoutView = createCanvas(fireCard, { height: isW ? 220 : Math.min(330, 70 + engine.rows.length * 85), minWidth: 340 });
    layoutView.canvas.style.cursor = 'pointer';
    layoutView.canvas.title = `Kesitte göstermek için bir ${unitName}a tıkla`;
    layoutView.canvas.addEventListener('click', e => {
      const r = layoutView.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const hit = layoutBoxes.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) { S.cyl = hit.cyl; ui.cylSel.set(hit.cyl); }
    });
    fireCard.appendChild(h('p', { style: { margin: '6px 0 0', fontSize: '12px', color: 'var(--muted)' } },
      isW ? 'Her rotorun 3 yüzü 3 ayrı odacıktır; renkler o anki zamanı gösterir. Bir odacığa tıklayarak kesitte göster.'
        : 'Renkler her silindirin o anki zamanını gösterir. Bir silindire tıklayarak kesitte göster.'));

    // 2D kesit ↔ 3D model sekmesi (2D görünüm olduğu gibi korunur)
    ui.view2d = h('div', { class: 'grid grid-main', style: { marginTop: '14px' } },
      secCard,
      h('div', { class: 'grid' }, gaugeCard, fireCard, boostCard));
    ui.p3d = create3DPanel({
      title: `3D model — ${engine.name}`,
      build: q => buildMotor3D(engine, { quality: q }),
      getState: () => ({
        theta: S.deg, load: S.load, running: S.eng === 'run',
        turboSpeed: S.eng === 'run' ? 8 + 40 * (engine.boostBar ? clamp(op.boostBar / engine.boostBar, 0, 1) : 0) * Math.min(1, S.speed * 20) : 0,
      }),
    });
    ui.view3d = h('div', { style: { marginTop: '14px' } }, ui.p3d.el);
    const setView = v => {
      ui.view2d.style.display = v === '2d' ? '' : 'none';
      ui.view3d.style.display = v === '3d' ? '' : 'none';
      ui.p3d.setVisible(v === '3d');
      ui.is3d = v === '3d';
    };
    ui.tabs = viewTabs(setView);
    root.appendChild(h('div', { class: 'view-tab-row' }, ui.tabs.el));
    root.appendChild(ui.view2d);
    root.appendChild(ui.view3d);
    setView(viewModePref());

    // ---------- Ne oluyor? ----------
    ui.whatBox = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?', cls: 'what-card' }, ui.whatBox));

    // ---------- Grafikler ----------
    const pvCard = card({ title: '[[pv|P-V diyagramı]]', hint: 'Döngünün alanı = bir çevrimdeki iş' });
    const pvView = createCanvas(pvCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    pvCard.appendChild(legend([...STROKES.map(s => [s.color, s.name])]));
    const paCard = card({ title: isW ? 'Odacık basıncı – çevrim açısı' : 'Silindir basıncı – krank açısı', hint: isW ? 'Taralı: port açıklığı' : 'Taralı: supap kalkması' });
    const paView = createCanvas(paCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    paCard.appendChild(legend([['#ff8a5c', 'Basınç'], ['#3b8bff', isW ? 'Emme portu açıklığı' : 'Emme supabı'], ['#9aa5b1', isW ? 'Egzoz portu açıklığı' : 'Egzoz supabı'], ['#fff6a8', engine.type === 'diesel' ? 'Püskürtme' : 'Kıvılcım']]));
    const tqCard = card({ title: '[[tork|Tork]] ve [[guc|güç]] eğrisi', hint: 'Düz: tam gaz · kesikli: şu anki gaz' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    tqCard.appendChild(legend([['#4fb3ff', 'Tork (sol eksen)'], ['#ff9f43', 'Güç (sağ eksen)'], ['#ffffff', 'Çalışma noktası']]));
    const itCard = card({ title: isW ? '[[anliktork|Anlık eksantrik mil torku]]' : '[[anliktork|Anlık krank torku]]', hint: isW ? 'Tüm odacıkların toplamı' : 'Tüm silindirlerin toplamı' });
    const itView = createCanvas(itCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    itCard.appendChild(legend([['#7ee0c3', 'Toplam'], ['rgba(255,138,92,0.7)', `Tek silindir (${S.cyl})`], ['#e6edf3', 'Ortalama']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, pvCard, paCard, tqCard, itCard));

    // ---------- Hibrit ----------
    let hyView = null;
    if (engine.hybrid) {
      const hy = engine.hybrid;
      const hyCard = card({ title: '[[hibrit|Hibrit]]: benzinli motor + elektrik motoru', hint: 'İki tork aynı milde toplanır' });
      hyView = createCanvas(hyCard, { aspect: 2.4, minHeight: 220, maxHeight: 360 });
      hyCard.appendChild(legend([['#4fb3ff', 'Benzinli motor (tam gaz)'], ['#7ee0c3', 'Elektrik motoru (en çok)'], ['#ffd36b', 'Toplam'], ['#ffffff', 'Şu anki gazda toplam']]));
      hyCard.appendChild(h('p', { class: 'info', style: { marginTop: '8px' }, html: rich(
        `Elektrik motoru (${hy.peakPowerKw} kW, ${hy.peakTorque} Nm) sıfır devirden itibaren tam tork verir; benzinli motorun zayıf olduğu düşük devirde ` +
        `toplam torku neredeyse ikiye katlar. Frenlerken ve yavaşlarken elektrik motoru jeneratör olur ve en çok ${hy.regenPowerKw} kW ile ` +
        `${fmt(hy.batteryKwh, 1)} kWh'lik bataryayı şarj eder ([[rejen|rejeneratif fren]]). BİRLİKTE sayfasında bataryanın dolup boşalmasını görebilirsin.`) }));
      root.appendChild(h('div', { class: 'grid', style: { marginTop: '14px' } }, hyCard));
      charts.hy = new Chart(hyView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]' });
    }

    // ---------- Tank uygulaması (yalnız tank motorunda) ----------
    let tankView = null;
    if (engine.tank) {
      const tk = engine.tank;
      const tkCard = card({ title: 'Tank uygulaması: yokuş tırmanma simülasyonu', hint: `${tk.massT} tonluk ana muharebe tankı (temsili) · motor gücü yukarıdaki gaz/devir ayarından` });
      ui.tankGrade = slider({ label: 'Arazi eğimi', min: 0, max: 70, step: 1, value: S.tankGrade, format: v => `%${v} (${fmt((Math.atan(v / 100) * 180) / Math.PI, 0)}°)`, onInput: v => { S.tankGrade = v; } });
      tkCard.appendChild(h('div', { class: 'controls' }, ui.tankGrade.el,
        h('p', { class: 'info', style: { flex: '2 1 320px', margin: 0, fontSize: '13px' }, html: rich(
          'Motoru çalıştır, gazı ve devri ayarla: güç (P = T·ω) paletlere aktarılır. Çekiş kuvveti F = P·η / v; ' +
          'yavaşken paletin zemine tutunması (μ·m·g·cos θ) sınırlar. Direnç = yuvarlanma + eğim (m·g·sin θ) + hava.') })));
      tankView = createCanvas(tkCard, { aspect: 2.6, minHeight: 240, maxHeight: 380 });
      ui.tankStats = statRow([
        { key: 'pw', label: 'Güç / ağırlık', unit: 'kW/t' },
        { key: 'hp', label: 'Güç / ağırlık', unit: 'hp/t' },
        { key: 'vmax', label: 'Bu eğimde en yüksek hız', unit: 'km/h' },
        { key: 'trac', label: 'Çekiş kuvveti', unit: 'kN' },
        { key: 'lim', label: 'Tutunma sınırı', unit: 'kN' },
        { key: 'fuel', label: 'Yakıt tüketimi', unit: 'L/sa' },
        { key: 'range', label: 'Menzil (bu hızla)', unit: 'km' },
        { key: 'heat', label: 'Soğutmaya giden ısı', unit: 'kW' },
      ]);
      tkCard.appendChild(ui.tankStats.el);
      tkCard.appendChild(h('div', { class: 'info', style: { marginTop: '8px' }, html: rich(
        `<b>Neden X16?</b> Tankın motor bölmesi küçük ve alçak olmalıdır; dört sıralı X dizilim 16 silindiri kısa bir blokta toplar. ` +
        `≈ ${fmt(geo.vdTotal * 1000, 0)} L hacim ve ${tk.massT} t araç için ≈ ${fmt(powerToWeight(tk, engine.ratedPower.kw).hpPerT, 0)} hp/t güç/ağırlık sağlar. ` +
        `Paletler basıncı geniş alana yayar (≈ 0,9 bar, bir insanın ayak basıncı kadar); bu yüzden yumuşak zeminde batmaz ve ` +
        `tutunma izin verdiği sürece ≈ %${fmt(maxGradePct(tk), 0)} eğime tırmanabilir. Yakıt deposu ≈ ${tk.fuelL} L; ` +
        `dizelin özgül yakıt tüketimi ≈ ${tk.bsfc} g/kWh. Motorun ürettiği gücün kabaca bir o kadarı da ısı olarak radyatörlerden atılır.`) }));
      root.appendChild(h('div', { class: 'grid', style: { marginTop: '14px' } }, tkCard));
    }

    // ---------- Bilgi ----------
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
      card({ title: 'Teknik özellikler' }, specTable(engine, geo)),
      card({ title: 'Bu sayfada neler var?' }, infoBox(
        '<b>Kesit:</b> Pistonun konumu krank-biyel formülüyle hesaplanır: x = r(1−cosθ) + l − √(l² − r²sin²θ). ' +
        '[[eksantrik|Eksantrik mili]] krankın yarı hızında döner ve [[supap|supapları]] iter.<br>' +
        '<b>P-V diyagramı:</b> Sıkıştırma ve genleşme [[politropik]] (P·Vⁿ = sabit), yanma [[wiebe]] eğrisiyle hesaplanır. ' +
        'Büyük döngünün alanı iş, altta kalan küçük döngü [[pompalama]] kaybıdır (gazı azaltınca büyür).<br>' +
        '<b>Tork-güç:</b> P = T·ω. Tork eğrisi temsili üretici verisidir; çevrim modeli bu torku verecek şekilde ayarlanır.<br>' +
        '<b>Anlık tork:</b> Her silindirin gaz kuvveti × dx/dθ toplamı. Silindir sayısı arttıkça dalgalanma azalır.' +
        (isW ? '<br><b>Wankel modeli:</b> Her rotor yüzü ayrı bir odacıktır (2 rotor × 3 = 6 odacık). Bir odacığın 4 zamanı eksantrik milin 3 turunda (1080°) tamamlanır; ' +
          'bu yüzden grafikler "çevrim açısı" (0–720°) ile çizilir ve mil torku = odacık torku × 2/3 olur.' : '')))));

    // Grafik nesneleri
    charts.pv = new Chart(pvView, { xLabel: 'Hacim V [cm³]', yLabel: 'Basınç P [bar]', yTickFormat: v => fmt(v, v < 1 ? 1 : 0) });
    charts.pa = new Chart(paView, {
      xLabel: 'Çevrim açısı α [°]  (0 = emme ÜÖN, 360 = ateşleme ÜÖN)', yLabel: 'Basınç [bar]', xMin: 0, xMax: 720,
      xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720], y2Min: 0, y2Max: 40, y2Label: 'Supap kalkması [mm]',
      y2TickFormat: v => (v <= 12 ? fmt(v, 0) : ''),
    });
    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', y2Label: 'Güç [kW]', y2Min: 0, y2Max: 1 });
    charts.it = new Chart(itView, { xLabel: isW ? 'Çevrim açısı α [°]  (mil açısı = 1,5·α)' : 'Krank açısı [°]', yLabel: 'Tork [Nm]', xMin: 0, xMax: 720, xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720] });

    views = [sectionView, gaugeView, boostView, layoutView, pvView, paView, tqView, itView];
    views.push({ destroy: () => ui.p3d.destroy() });
    if (hyView) views.push(hyView);
    if (tankView) views.push(tankView);
    ui.tankView = tankView;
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
    feedSound(engine, { rpm: S.rpmNow, load: S.eng === 'run' ? S.load : 0, throttle: S.load, state: S.eng, boost: engine.boostBar && op ? op.boostBar / engine.boostBar : 0 });
    if (ui.ignBtn) {
      const t = S.eng === 'run' ? '■ Motoru durdur' : S.eng === 'crank' ? '… Marş çeviriyor' : '▶ Motoru çalıştır';
      if (ui.ignBtn.textContent !== t) { ui.ignBtn.textContent = t; ui.ignBtn.classList.toggle('danger', S.eng === 'run'); ui.ignBtn.classList.toggle('primary', S.eng !== 'run'); }
    }
    if (!S.paused) {
      S.deg = wrap(S.deg + ((S.rpmNow / 60) * 360 * dt * S.speed) / csr, 720);
      const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
      const spin = S.eng !== 'run' ? S.rpmNow * 2.5 : engine.aspiration === 'supercharger' ? S.rpmNow * 2.5 : 30000 + 170000 * Math.sqrt(boostFrac);
      S.turboAngle += (spin / 60) * Math.PI * 2 * dt * S.speed * (engine.aspiration === 'supercharger' || S.eng !== 'run' ? 1 : 0.05);
    }
  }

  function draw(dt = 1 / 60) {
    if (!cycle) return;
    const alpha = selAlpha();
    if (ui.is3d) ui.p3d.draw(dt);
    // 2D kesit sekmesi gizliyken onun tuvalleri çizilmez (performans)
    if (ui.is3d) { /* 3D açık */ } else if (isW) {
      drawWankelSection(ui.views.sectionView, engine, { globalDeg: S.deg, cylNo: S.cyl, cycle, load: S.load, showLabels: S.labels, running: S.eng === 'run' });
      layoutBoxes = drawWankelLayout(ui.views.layoutView, engine, { globalDeg: S.deg, selected: S.cyl });
    } else {
      drawEngineSection(ui.views.sectionView, engine, geo, { alpha, cycle, load: S.load, showLabels: S.labels, cylNo: S.cyl, running: S.eng === 'run' });
      layoutBoxes = drawEngineLayout(ui.views.layoutView, engine, geo, { globalDeg: S.deg, selected: S.cyl });
    }
    if (!ui.is3d) { drawGauges(alpha); drawBoostPanel(); }
    updateTexts(alpha);
    drawPV(alpha);
    drawPA(alpha);
    drawTorque();
    drawInstant();
    if (charts.hy) drawHybrid();
    if (ui.tankView) drawTank(dt);
  }

  // Tank simülasyonu: motor gücü (çalışıyorsa) paletlere; hız güç dengesiyle değişir
  function drawTank(dt) {
    const tk = engine.tank;
    const P = S.eng === 'run' && op ? Math.max(0, op.power) : 0;
    const T = S.tankSim;
    T.v = stepTank(tk, T.v, P, S.tankGrade, Math.min(dt, 0.05));
    T.dist += T.v * dt;
    T.phase += T.v * dt;
    const res = tankResistance(tk, T.v, S.tankGrade);
    const trac = P > 0 ? tractiveForce(tk, P, T.v) : 0;
    // egzoz dumanı (yük arttıkça koyulaşır)
    T.smokeT += dt * (P > 0 ? 6 + 20 * S.load : 0);
    while (T.smokeT > 1) { T.smokeT -= 1; T.smoke.push({ x: -2.6, y: 2.0, r: 0.15, a: 0.25 + 0.3 * S.load, vx: -0.6 - T.v * 0.3, vy: 0.8 }); }
    for (const p of T.smoke) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 0.22; p.a *= Math.exp(-dt * 1.8); }
    T.smoke = T.smoke.filter(p => p.a > 0.02).slice(-60);
    drawTankScene(ui.tankView, { gradePct: S.tankGrade, v: T.v, distance: T.dist, trackPhase: T.phase, forces: { trac, grade: res.grade, roll: res.roll, aero: res.aero }, running: S.eng === 'run', smoke: T.smoke });
    T.textT = (T.textT || 0) - dt;
    if (T.textT <= 0) {
      T.textT = 0.25;
      const st = ui.tankStats;
      const pw = powerToWeight(tk, P);
      st.set('pw', fmt(pw.kwPerT, 1));
      st.set('hp', fmt(pw.hpPerT, 1));
      st.set('vmax', fmt(maxSpeedOnGrade(tk, P, S.tankGrade), 1));
      st.set('trac', fmt(trac / 1000, 0));
      st.set('lim', fmt(tractionLimit(tk, S.tankGrade) / 1000, 0));
      st.set('fuel', fmt(fuelRate(tk, P), 0));
      const kmh = Math.abs(T.v) * 3.6;
      st.set('range', kmh > 1 && P > 0 ? fmt(rangeKm(tk, P, kmh), 0) : '—');
      st.set('heat', fmt(P * 0.9, 0));
    }
  }

  function drawHybrid() {
    const ch = charts.hy;
    const hy = engine.hybrid;
    const rpms = [];
    for (let n = 0; n <= engine.maxRpm; n += 50) rpms.push(n);
    const ice = rpms.map(n => (n < engine.idleRpm ? NaN : fullLoadTorque(engine, n)));
    const em = rpms.map(n => assistTorque(hy, n, 1));
    const tot = rpms.map((n, i) => (Number.isNaN(ice[i]) ? em[i] : ice[i] + em[i]));
    const now = rpms.map(n => (n < engine.idleRpm ? assistTorque(hy, n, S.load) : brakeTorque(engine, n, S.load) + assistTorque(hy, n, S.load)));
    ch.set({ xMin: 0, xMax: engine.maxRpm, yMin: Math.min(0, ...now) * 1.1, yMax: Math.max(...tot) * 1.15 });
    ch.render(`${S.load}`, ctx => {
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, rpms, em, { color: '#7ee0c3', width: 2, fill: 'rgba(126,224,195,0.12)' });
      ch.line(ctx, rpms.filter((n, i) => !Number.isNaN(ice[i])), ice.filter(v => !Number.isNaN(v)), { color: '#4fb3ff', width: 2 });
      ch.line(ctx, rpms, tot, { color: '#ffd36b', width: 2.4 });
      ch.line(ctx, rpms, now, { color: '#ffffff', width: 1.4, dash: [6, 4] });
    }, ctx => {
      const t = brakeTorque(engine, S.rpm, S.load) + assistTorque(hy, S.rpm, S.load);
      ch.marker(ctx, S.rpm, t, { color: '#ffd36b', label: `${fmt(t, 0)} Nm (EM ${fmt(assistTorque(hy, S.rpm, S.load), 0)})` });
    });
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
    ui.stats.set('sp', isW ? '—' : fmt(meanPistonSpeed(geo, S.rpm), 1));

    const fs = firingStatus(engine, S.deg);
    for (const [c, el] of Object.entries(ui.chipEls)) {
      el.classList.toggle('fire', Number(c) === fs.firing);
      el.classList.toggle('next', Number(c) === fs.next);
    }
    setText(ui.fireText, `Şu an iş yapan (en son ateşlenen) ${unitName}: ${fs.firing} · sıradaki: ${fs.next}. ` +
      (isW ? `Ateşleme aralığı: 720° / ${engine.cylinders} = ${fmt(firingInterval(engine), 0)}° çevrim açısı = ${fmt(firingInterval(engine) * csr, 0)}° eksantrik mil açısı (mil her turda 2 ateşleme).`
        : `Ateşleme aralığı: 720° / ${engine.cylinders} = ${fmt(firingInterval(engine), 0)}° krank açısı.`));

    const st = strokeIndex(alpha);
    const key = `${st}|${S.cyl}|${Math.round(op.map / 2e3)}|${Math.round(cycle.pMax / 1e5)}|${S.eng}`;
    if (ui.whatKey !== key) {
      ui.whatKey = key;
      const pre = S.eng === 'off' ? '<b>Motor kapalı:</b> "Motoru çalıştır" düğmesine (veya <kbd>K</kbd>) bas. Aşağıdaki grafikler motor çalışınca seçilen devir ve gazda olacak durumu gösterir.<br>'
        : S.eng === 'crank' ? `<b>Marş:</b> Elektrikli marş motoru ${isW ? 'eksantrik mili' : 'volanı'} yaklaşık 200 d/dk ile çeviriyor; ${engine.type === 'diesel' ? 'dizelde sıkıştırma sıcaklığı yakıtı tutuşturacak kadar artınca' : 'buji ateşlemeye başlayınca'} motor kendi kendine çalışır.<br>` : '';
      ui.whatBox.innerHTML = rich(pre + (isW ? wankelStrokeText(engine, st, S.cyl, op, cycle) : strokeText(engine, st, S.cyl, op, cycle)));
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
  if (engine.type === 'wankel') return wankelSpecTable(engine);
  const rows = [
    ['Silindir dizilimi', LAYOUT_NAME[engine.layout] + (engine.bankAngle ? ` — ${engine.bankAngle}°` : '')],
    ...(engine.hybrid ? [['[[hibrit|Hibrit]] elektrik motoru', `${fmt(engine.hybrid.peakPowerKw, 0)} kW / ${fmt(engine.hybrid.peakTorque, 0)} Nm, batarya ${fmt(engine.hybrid.batteryKwh, 1)} kWh (${engine.hybrid.batteryV} V)`]] : []),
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

function wankelSpecTable(engine) {
  const rows = [
    ['Motor tipi', LAYOUT_NAME.wankel],
    ['Rotor sayısı', `${engine.rotors} (her rotorda 3 yüz = 3 odacık)`],
    ['[[hacim|Motor hacmi]]', `${fmt(engine.rotors * engine.chamberCc, 0)} cm³ (odacık başına ${engine.chamberCc} cm³; 4 zamanlı eşdeğeri ≈ ${fmt(engine.vdTotalEq / 1000, 1)} L)`],
    ['[[sikistirma|Sıkıştırma oranı]]', `${fmt(engine.compressionRatio, 1)} : 1`],
    ['Ateşleme', `Her rotor eksantrik milin her turunda 1 kez ateşler; iki rotor 180° faz farklı (odacık sırası ${engine.firingOrder.join('-')})`],
    ['Gaz yolları', 'Supap yok — gövdedeki emme/egzoz portları rotor köşeleri geçtikçe açılır/kapanır'],
    ['Yakıt sistemi', engine.injection],
    ['Dişli oranı', 'Rotor iç dişlisi : sabit dişli = 3 : 2 → rotor 1 tur döner, eksantrik mil 3 tur'],
    ['En yüksek tork', `${fmt(engine.ratedTorque.nm, 0)} Nm @ ${engine.ratedTorque.rpm} d/dk`],
    ['En yüksek güç', `${fmt(engine.ratedPower.kw, 0)} kW (${fmt(engine.ratedPower.kw * 1.35962, 0)} PS) @ ${engine.ratedPower.rpm} d/dk`],
    ['[[rolanti|Rölanti]] / [[redline|kırmızı çizgi]]', `${fmt(engine.idleRpm, 0)} / ${fmt(engine.redline, 0)} d/dk`],
    ['Model notu', 'Odacık hacmi, aynı hacim değişimini veren sanal bir pistonla hesaplanır (sinüs biçimli hacim eğrisi).'],
  ];
  const t = h('table', { class: 'spec' });
  rows.forEach(([k, v]) => t.appendChild(h('tr', null, h('td', { html: rich(k) }), h('td', { html: rich(v) }))));
  return h('div', null, t, h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--warn)' } },
    '≈ Değerler gerçeğe yakın, temsili değerlerdir; belirli bir motorun resmi verisi değildir.'));
}

function wankelStrokeText(engine, st, cyl, op, cycle) {
  const head = `<b>Odacık ${cyl} — ${STROKES[st].name}:</b> `;
  if (st === 0) {
    return head + 'Rotor dönerken bu yüzün önündeki odacık büyüyor ve <b>emme portu</b> önünden geçiyor; taze hava-yakıt karışımı dolar ' +
      `(emme basıncı ${fmt(op.map / 1e5, 2)} bar). Supap yoktur: portu rotorun köşesi (apeks) açıp kapatır.`;
  }
  if (st === 1) {
    return head + `Odacık gövdenin dar bölgesine (bujiler tarafına) taşınırken küçülüyor: karışım yaklaşık ${fmt(engine.compressionRatio, 1)} kat sıkışır. ` +
      `Ölü noktadan ${fmt(engine.combustion.sparkAdvance, 0)}° (çevrim açısı) önce iki [[buji]] sırayla çakar.`;
  }
  if (st === 2) {
    return head + `Yanan gazın basıncı (en çok ≈${fmt(cycle.pMax / 1e5, 0)} bar) rotor yüzünü iter. Rotor merkezi milin dışında (eksantrik) olduğu için ` +
      'bu kuvvet eksantrik mil üzerinde [[tork]] oluşturur. Diğer iki yüz aynı anda emme ve egzoz yapar — bu yüzden Wankel çok düzgün çalışır.';
  }
  return head + 'Odacık tekrar küçülürken <b>egzoz portu</b> açık; yanmış gazlar dışarı itilir. Ardından aynı yüz yeniden emme yapar. ' +
    'Rotor bir tam tur attığında her yüzü 1 çevrim tamamlar; eksantrik mil ise 3 tur döner.';
}
