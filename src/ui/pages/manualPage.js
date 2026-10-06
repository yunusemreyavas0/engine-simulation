// ŞANZIMAN → Manuel: debriyaj, giriş/çıkış milleri, dişliler, senkromeç, vites kolu, diferansiyel.
// Altta gerçek zamanlı güç aktarma simülasyonu çalışır (motor + debriyaj + şanzıman + araç).
import { viewTabs, viewModePref, create3DPanel } from '../view3d.js';
import { buildManual3D, buildAuto3D } from '../../three/gearbox3d.js';
import { feedPowertrain } from '../soundControl.js';
import { h } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { rpmToRadS } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { ENGINES, getEngine } from '../../../data/engines.js';
import { MANUAL_5 } from '../../../data/gearboxes.js';
import { getVehicle } from '../../../data/vehicles.js';
import { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } from '../components.js';
import { hShifter } from '../shifter.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawGearboxSchematic } from '../../render/gearboxSchematic.js';
import { drawGearMesh, drawSynchro, drawDifferential } from '../../render/manualDetails.js';
import { Powertrain, clutchEngagement } from '../../vehicle/powertrain.js';
import { gearRatio, finalDriveRatio, speedFromRpm } from '../../gearbox/manual.js';
import { differentialSpeeds } from '../../gearbox/differential.js';
import { peakTorque } from '../../engine/torqueModel.js';

const VIS = 1 / 40; // dönüş görselinin yavaşlatma katsayısı
const SYNC_OF = { 1: 'S1', 2: 'S1', 3: 'S2', 4: 'S2', 5: 'S3', R: 'SR' };
const SYNC_PAIR = { S1: ['1', '2'], S2: ['3', '4'], S3: ['5', null], SR: ['R', null] };

export function createManualPage() {
  const gb = MANUAL_5;
  const veh = getVehicle('kompakt');
  const S = {
    engineId: '14tsi', speed: 1, paused: false, throttle: 0, clutchRest: 0, brake: 0, clutchHold: false, clutchRamp: 0,
    gasKey: false, brakeKey: false, turn: 0, lastSync: 'S1', lastGear: '1',
    angles: { input: 0, output: 0, ring: 0, idler: 0, wheel: 0, spider: 0, gears: {} },
  };
  let pt = makePt();
  let snap = pt.snapshot();
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function makePt() {
    const p = new Powertrain({ engine: getEngine(S.engineId), gearbox: gb, vehicle: veh });
    p.tcs = true;
    return p;
  }

  function selectGear(g) {
    if (g === pt.gear && !pt.shift) return;
    pt.requestGear(g);
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Şanzıman', title: 'Manuel şanzıman (5 ileri + geri)',
      desc: 'Motorun devrini ve torkunu tekerleklere uygun oranda ileten dişli kutusu. [[debriyaj|Debriyaja]] bas, ' +
        'vitesi seç, [[senkromec]] hızları eşitlesin, debriyajı bırak. Her dişlinin devri gerçek oranlarla hesaplanır.',
    }));
    // ---------- Kontroller ----------
    const thrSl = slider({ label: 'Gaz pedalı', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const clSl = slider({ label: '[[debriyaj|Debriyaj]] pedalı (basılı %)', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.clutchRest = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    ui.holdBtn = h('button', { type: 'button', class: 'btn hold-btn', title: 'Basılı tut: debriyaj tam basılır. Bırakınca yavaşça kalkar.' }, 'Debriyaja bas (C)');
    const hold = on => { S.clutchHold = on; ui.holdBtn.classList.toggle('on', on); };
    ui.holdBtn.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ui.holdBtn.addEventListener(ev, () => hold(false)));
    ui.shifter = hShifter({ onSelect: selectGear });
    const engSel = h('select', { 'aria-label': 'Motor' }, ENGINES.filter(e => e.type !== 'electric').map(e => h('option', { value: e.id }, e.name)));
    engSel.value = S.engineId;
    engSel.addEventListener('change', () => { S.engineId = engSel.value; pt = makePt(); ui.tableKey = null; charts.sr.cacheKey = null; });
    const startBtn = (ui.ign = ignitionButton(() => pt)).el;
    const resetBtn = button('↺ Sıfırla', () => { pt.reset(); });
    ui.speedSeg = segmented({
      label: 'Zaman', value: 1, onChange: v => { S.speed = v; },
      options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }, { value: 0.05, label: '×1/20' }],
    });
    ui.msg = h('div', { class: 'msg-bar' });
    root.appendChild(card({},
      h('div', { class: 'controls' },
        h('div', { class: 'ctrl', style: { flex: '0 0 auto', minWidth: '0' } }, h('span', { class: 'lbl' }, 'Vites kolu (1–5, R, N)'), ui.shifter.el),
        h('div', { class: 'grid', style: { flex: '3 1 420px', gap: '6px' } },
          h('div', { class: 'controls' }, thrSl.el, clSl.el, brSl.el),
          h('div', { class: 'btn-row' }, ui.holdBtn, startBtn, resetBtn,
            h('label', { class: 'lbl', style: { marginLeft: '8px', color: 'var(--muted)', fontSize: '12px' } }, 'Motor: '), engSel, ui.speedSeg.el))),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>W</kbd>/<kbd>↑</kbd> tam gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> basılı tut = debriyaj, ' +
        '<kbd>1</kbd>–<kbd>5</kbd>, <kbd>R</kbd>, <kbd>N</kbd> vites. Kalkış: <kbd>K</kbd> ile motoru çalıştır, C basılıyken 1\'e tak, gazı biraz aç, C\'yi bırak.') }),
      ui.msg));

    // ---------- Şema + göstergeler ----------
    const schCard = card({ title: 'Şanzıman şeması (yandan kesit)', hint: 'Turuncu: güç akışı · sarı: kilitli dişli' });
    const schView = createCanvas(schCard, { aspect: 1.75, minHeight: 330, maxHeight: 520, minWidth: 700 });
    schCard.appendChild(legend([['#5aa9ff', 'Giriş mili ve sabit dişliler'], ['#6c7a8c', 'Boşta dönen dişliler'], ['#ffd166', 'Kilitli dişli / kovan'], ['#7ee0c3', 'Çıkış mili'], ['#e0a458', 'Diferansiyel']]));
    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'ratio', label: 'Toplam oran', unit: '' },
      { key: 'in', label: '[[girismili|Giriş mili]]', unit: 'd/dk' },
      { key: 'out', label: '[[cikismili|Çıkış mili]]', unit: 'd/dk' },
      { key: 'wheel', label: 'Tekerlek', unit: 'd/dk' },
      { key: 'cl', label: 'Debriyaj', unit: '' },
      { key: 'ctq', label: 'Debriyaj torku', unit: 'Nm' },
      { key: 'slip', label: 'Debriyaj kayması', unit: 'd/dk' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'm/s²' },
    ]);
    gCard.appendChild(ui.stats.el);
    ui.view2d = h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, schCard, gCard);
    ui.p3d = create3DPanel({
      title: '3D model — 5 ileri manuel şanzıman',
      phaseToggle: false,
      hint: 'Gerçek diş sayılı evolvent helis dişliler, simülasyonla eş zamanlı',
      build: q => buildManual3D(gb, { quality: q }),
      getState: () => ({ angles: S.angles, engagement: clutchEngagement(pt.clutch), gear: pt.gear, shiftTarget: pt.shift ? pt.shift.target : null, dt: 1 / 60 }),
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

    // ---------- Ayrıntılar ----------
    const meshCard = card({ title: 'Kim kimi sürüyor? (dişliler önden)', hint: '[[disliorani|Oran]] = sürülen / süren · dönüş görseli yavaşlatıldı' });
    const meshView = createCanvas(meshCard, { aspect: 1.55, minHeight: 300, maxHeight: 460, minWidth: 560 });
    const syncCard = card({ title: '[[senkromec|Senkromeç]] (kesit)', hint: 'Vites değiştirirken izle' });
    const syncView = createCanvas(syncCard, { aspect: 1.55, minHeight: 300, maxHeight: 460, minWidth: 480 });
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, meshCard, syncCard));

    const srCard = card({ title: 'Hız – devir diyagramı', hint: 'Her vites bir doğru: n = v · i_toplam / (2π·r) · 60' });
    const srView = createCanvas(srCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    ui.table = h('div');
    const tblCard = card({ title: 'Vites oranları ve hesaplar', hint: `Lastik ${veh.tire[0]}/${veh.tire[1]} R${veh.tire[2]}` }, ui.table);
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, srCard, tblCard));

    const difCard = card({ title: '[[diferansiyel|Diferansiyel]] (üstten)', hint: 'Virajda iç ve dış tekerlek' });
    const turnSl = slider({ label: 'Direksiyon (viraj)', min: -100, max: 100, value: 0, format: v => (v === 0 ? 'düz' : v < 0 ? `sola %${fmt(-v, 0)}` : `sağa %${fmt(v, 0)}`), onInput: v => { S.turn = v / 100; } });
    difCard.appendChild(turnSl.el);
    const difView = createCanvas(difCard, { aspect: 2.2, minHeight: 200, maxHeight: 320 });
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, difCard,
      card({ title: 'Manuel şanzıman nasıl çalışır?' }, infoBox(
        '<b>Debriyaj:</b> Yay baskısıyla diski [[volan|volana]] bastırır. Pedala basınca disk serbest kalır, motor ile şanzıman ayrılır. ' +
        'Yarım basılıyken disk <i>kayar</i>: motor ve giriş mili farklı hızlarda dönerken tork iletilir (ısı oluşur).<br>' +
        '<b>Dişliler:</b> Giriş milindeki dişliler mile sabittir; çıkış milindekiler rulmanlar üzerinde <i>boşta</i> döner. ' +
        'Tüm çiftler sürekli birbirine geçmiş haldedir.<br>' +
        '<b>Senkromeç:</b> Vites kolu [[kavramakovani|kovanı]] iter. Önce pirinç halka dişlinin konisine sürtünerek dişliyi mil hızına getirir, ' +
        'hızlar eşitlenince kovan dişlinin köpek dişlerine geçer ve dişliyi mile kilitler.<br>' +
        '<b>Oranlar:</b> 1. viteste küçük dişli büyüğü çevirir: devir azalır, [[tork]] artar (kalkış için). 6. viteste tersi: yüksek hız, düşük devir.<br>' +
        '<b>[[sontahrik|Son tahrik]]:</b> Çıkış milindeki küçük pinyon diferansiyelin büyük çember dişlisini çevirir; ' +
        'toplam oran = vites oranı × son tahrik oranı.'))));

    charts.sr = new Chart(srView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Motor devri [d/dk]' });
    views = [schView, gaugeView, meshView, syncView, srView, difView, { destroy: () => ui.p3d.destroy() }];
    Object.assign(ui, { schView, gaugeView, meshView, syncView, srView, difView });

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (['1', '2', '3', '4', '5'].includes(k)) selectGear(k);
      else if (k === 'r') selectGear('R');
      else if (k === 'n' || k === '0') selectGear('N');
      else if (k === 'c') hold(true);
      else if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); }
      else if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); }
      else if (e.code === 'Space') { S.paused = !S.paused; e.preventDefault(); }
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'c') hold(false);
      else if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    // Debriyaj: basılı tutulunca hızla basılır, bırakılınca ~1,7 s'de yavaşça kalkar
    S.clutchRamp = S.clutchHold ? Math.min(1, S.clutchRamp + dt * 8) : Math.max(0, S.clutchRamp - dt * 0.6);
    pt.clutch = Math.max(S.clutchRest, S.clutchRamp);
    pt.throttle = S.gasKey ? 1 : S.throttle;
    pt.brake = S.brakeKey ? 1 : S.brake;
    if (!S.paused) pt.step(dt * S.speed);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    if (pt.gear !== 'N') S.lastGear = pt.gear;
    // Görsel dönüş açıları (yavaşlatılmış)
    const k = dt * S.speed * VIS;
    const a = S.angles;
    const wIn = rpmToRadS(snap.inputRpm);
    a.input += wIn * k;
    for (const g of [...gb.gears, gb.reverse]) a.gears[g.name] = (a.gears[g.name] || 0) - wIn * (g.z1 / g.z2) * k;
    a.idler -= wIn * (gb.reverse.z1 / gb.reverse.zIdler) * k;
    a.output += rpmToRadS(snap.outputRpm) * k;
    a.ring += rpmToRadS(snap.wheelRpm) * k;
    a.wheel += rpmToRadS(snap.wheelRpm) * k;
    a.engine = (a.engine || 0) + rpmToRadS(snap.rpm) * k;
  }

  function draw(dt = 1 / 60) {
    if (ui.ign) ui.ign.update();
    if (ui.is3d) ui.p3d.draw(dt);
    const s = snap;
    const e = clutchEngagement(pt.clutch);
    const slipRpm = s.rpm - Math.abs(s.inputRpm);
    const slipping = e > 0.02 && e < 0.999 && Math.abs(slipRpm) > 30 && pt.gear !== 'N' && !s.locked;
    if (!ui.is3d) drawGearboxSchematic(ui.schView, {
      gb, engagement: e, slipping, gear: pt.gear, shift: pt.shift, inputRpm: s.inputRpm, outputRpm: s.outputRpm,
      wheelRpm: s.wheelRpm, engineRpm: s.rpm, running: s.running, kmh: s.kmh, angles: S.angles,
      flow: pt.gear !== 'N' && e > 0.05,
    });
    // Göstergeler
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    const eng = pt.engine;
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: Math.ceil(eng.maxRpm / 1000) * 1000, value: s.rpm, redFrom: eng.redline, majorStep: 1000, minorStep: 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: s.running ? 'motor' : 'MOTOR DURDU', valueText: fmt(s.rpm, 0),
    });
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, {
      min: 0, max: 260, value: Math.abs(s.kmh), majorStep: 40, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3',
    });
    ui.stats.set('gear', pt.shift ? `N→${pt.shift.target}` : pt.gear);
    ui.stats.set('ratio', s.totalRatio ? fmt(Math.abs(s.totalRatio), 2) : '—');
    ui.stats.set('in', fmt(Math.abs(s.inputRpm), 0));
    ui.stats.set('out', fmt(Math.abs(s.outputRpm), 0));
    ui.stats.set('wheel', fmt(Math.abs(s.wheelRpm), 0));
    ui.stats.set('cl', e > 0.999 ? (s.locked || pt.gear === 'N' ? 'bağlı' : 'kayıyor') : e < 0.001 ? 'ayrık' : slipping ? 'kayıyor' : 'kısmen');
    ui.stats.set('ctq', fmt(s.clutchTorque, 0));
    ui.stats.set('slip', pt.gear === 'N' ? '—' : fmt(slipRpm, 0));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('acc', fmt(s.accel, 2));
    ui.shifter.set(pt.gear, pt.shift ? pt.shift.target : null);
    renderMessages();
    // Dişli kavraması
    const showGear = pt.shift ? pt.shift.target : pt.gear !== 'N' ? pt.gear : S.lastGear;
    drawGearMesh(ui.meshView, {
      gb, showGear, inputRpm: s.inputRpm, outputRpm: s.outputRpm, wheelRpm: s.wheelRpm, angles: S.angles,
      engaged: pt.gear === showGear, engineTorque: s.engineTorque,
    });
    drawSynchroView();
    drawSpeedRpm();
    renderTable();
    // Diferansiyel
    const R = S.turn === 0 ? Infinity : Math.sign(S.turn) * (5 + 45 * (1 - Math.abs(S.turn)));
    const d = differentialSpeeds(Math.abs(s.wheelRpm), R);
    S.angles.spider += rpmToRadS(d.spider) * 3 * VIS * (S.paused ? 0 : 1 / 60) * S.speed;
    drawDifferential(ui.difView, { carrierRpm: Math.abs(s.wheelRpm), left: d.left, right: d.right, spider: d.spider, spiderAngle: S.angles.spider });
  }

  function drawSynchroView() {
    const s = snap;
    const tgt = pt.shift ? pt.shift.target : pt.gear !== 'N' ? pt.gear : null;
    const sync = tgt ? SYNC_OF[tgt] : S.lastSync;
    S.lastSync = sync;
    const [left, right] = SYNC_PAIR[sync];
    const pairRpm = n => {
      if (!n) return 0;
      const g = n === 'R' ? gb.reverse : gb.gears.find(x => x.name === n);
      return (Math.abs(s.inputRpm) * g.z1) / g.z2;
    };
    let f = 0;
    let phase = '1) Boşta: dişliler çıkış mili üzerinde serbest dönüyor. Kovan ortada.';
    let color = '#8b98a5';
    if (pt.gear === left) f = -1;
    else if (right && pt.gear === right) f = 1;
    if (f !== 0) { phase = '3) Vites takılı: kovan köpek dişlerine geçti, dişli mile kilitli.'; color = '#3fcf6e'; }
    if (pt.shift && (pt.shift.target === left || pt.shift.target === right)) {
      f = (pt.shift.target === left ? -1 : 1) * (0.3 + 0.45 * (pt.shift.progress || 0));
      phase = '2) Eşitleme: pirinç halka koniye sürtünüyor, dişli mil hızına getiriliyor…';
      color = '#ffb347';
    }
    const tName = tgt || left;
    const dRpm = sync === 'SR' ? null : pairRpm(tName) - Math.abs(s.outputRpm);
    drawSynchro(ui.syncView, {
      leftName: left, rightName: right, f, leftRpm: pairRpm(left), rightRpm: pairRpm(right), shaftRpm: s.outputRpm,
      phase: sync === 'SR' ? (f ? 'Geri vites: senkromeç yok — araç dururken takılır.' : 'Geri vites kavraması (senkromeçsiz)') : phase,
      phaseColor: color, dRpm: f === -1 || f === 1 ? 0 : dRpm,
    });
  }

  function drawSpeedRpm() {
    const ch = charts.sr;
    const eng = pt.engine;
    const r = pt.rw;
    const vMax = Math.ceil(speedFromRpm(gb, '5', eng.redline, r) / 20) * 20;
    ch.set({ xMin: 0, xMax: vMax, yMin: 0, yMax: Math.ceil(eng.maxRpm / 1000) * 1000 });
    ch.render(`${S.engineId}`, ctx => {
      ch.band(ctx, 0, vMax, 'rgba(0,0,0,0)');
      const p = ch.plot;
      ctx.fillStyle = 'rgba(255,92,92,0.10)';
      ctx.fillRect(p.x, ch.ty(ch.o.yMax), p.w, ch.ty(eng.redline) - ch.ty(ch.o.yMax));
      ch.hline(ctx, eng.idleRpm, { color: 'rgba(139,152,165,0.6)', label: 'rölanti' });
      const cols = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
      gb.gears.forEach((g, k) => {
        const v1 = speedFromRpm(gb, g.name, eng.redline, r);
        ch.line(ctx, [0, v1], [0, eng.redline], { color: cols[k], width: 2 });
        ch.text(ctx, g.name, ch.tx(v1) + 3, ch.ty(eng.redline) - 14, { color: cols[k], font: '700 12px system-ui, sans-serif' });
      });
    }, ctx => {
      if (snap.totalRatio) ch.marker(ctx, Math.abs(snap.kmh), snap.rpm, { color: '#fff', label: `${fmt(snap.rpm, 0)} d/dk · ${fmt(Math.abs(snap.kmh), 0)} km/h` });
      else ch.marker(ctx, Math.abs(snap.kmh), snap.rpm, { color: '#8b98a5', r: 4, label: 'boşta' });
    });
  }

  function renderTable() {
    const key = `${S.engineId}|${pt.gear}`;
    if (ui.tableKey === key) return;
    ui.tableKey = key;
    const eng = pt.engine;
    const r = pt.rw;
    const fd = finalDriveRatio(gb);
    const tPk = peakTorque(eng);
    const rows = [...gb.gears, gb.reverse].map(g => {
      const i = gearRatio(g);
      const it = i * fd;
      const v1000 = speedFromRpm(gb, g.name, 1000, r);
      const vMax = Math.abs(speedFromRpm(gb, g.name, eng.redline, r));
      const tw = tPk * it * gb.efficiency;
      return h('tr', { class: pt.gear === g.name ? 'on' : '' },
        h('td', null, g.name), h('td', null, g.name === 'R' ? `${g.z1}→${g.zIdler}→${g.z2}` : `${g.z1}→${g.z2}`),
        h('td', null, fmt(i, 3)), h('td', null, fmt(it, 2)), h('td', null, fmt(Math.abs(v1000), 1)), h('td', null, fmt(vMax, 0)),
        h('td', null, fmt(tw, 0)), h('td', null, fmt(tw / r / 1000, 1)));
    });
    const t = h('table', { class: 'gears' },
      h('tr', null, ...['Vites', 'Dişler', 'Oran', 'Toplam', 'km/h @1000', `km/h @${fmt(eng.redline, 0)}`, 'Tekerlek torku* [Nm]', 'Çekiş* [kN]'].map(x => h('th', null, x))),
      ...rows);
    ui.table.innerHTML = '';
    ui.table.appendChild(h('div', { class: 'hscroll' }, t));
    ui.table.appendChild(h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
      `Son tahrik: ${gb.finalDrive.z2}/${gb.finalDrive.z1} = ${fmt(fd, 3)}. *Motorun en yüksek torkunda (${fmt(tPk, 0)} Nm), ` +
      `%${fmt(gb.efficiency * 100, 0)} verimle. Çekiş = tekerlek torku / lastik yarıçapı (${fmt(r * 1000, 0)} mm). ` +
      'Hız = devir × 2π × r / (60 × toplam oran).') }));
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const key = recent.map(m => m.t).join(',') + pt.engineState + (snap.tcsActive ? 'tcs' : '') + (snap.cut ? 'cut' : '');
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (pt.engineState === 'off') ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Motor kapalı — debriyaja basıp (veya boşa alıp) "Motoru çalıştır" düğmesine tıkla (K).'));
    if (snap.cut) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Devir sınırında: tork yumuşakça azaltılıyor.'));
    if (snap.tcsActive) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Çekiş kontrolü devrede: tekerlek patinajı engelleniyor.'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Manuel şanzıman', mount, update, draw, unmount, state: S, get pt() { return pt; } };
}
