// ŞANZIMAN → Otomatik: tork konvertörü, Ravigneaux planet seti, kavramalar/frenler, hidrolik mantık,
// vites geçiş haritası ve evreleri; ayrıca tek planet seti laboratuvarı.
import { viewTabs, viewModePref, create3DPanel } from '../view3d.js';
import { buildManual3D, buildAuto3D } from '../../three/gearbox3d.js';
import { feedPowertrain } from '../soundControl.js';
import { h } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { rpmToRadS } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { ENGINES, getEngine } from '../../../data/engines.js';
import { AUTO_4, AUTOMATICS } from '../../../data/gearboxes.js';
import { getVehicle } from '../../../data/vehicles.js';
import { pageHeader, card, slider, segmented, statRow, infoBox, button, legend, shouldIgnoreKey, ignitionButton } from '../components.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawTorqueConverter, drawAutoElements, drawRavigneaux, drawHydraulics, drawSimplePlanet, drawRearSets, MEMBER_COLORS } from '../../render/autoDetails.js';
import { Powertrain } from '../../vehicle/powertrain.js';
import { elementNames, upshiftRpm, downshiftRpmInLower, shiftSpeedKmh, topGear } from '../../gearbox/automatic.js';
import { navigate } from '../../core/router.js';
import { ravigneauxPlanetSpins, simplePlanetRatio, simplePlanetSpin } from '../../gearbox/planetary.js';

const MAP_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#a9e34b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa'];
import { torqueRatio } from '../../gearbox/torqueConverter.js';

const VIS = 1 / 40;
const LAB = { zs: 30, zp: 21, zr: 72 };
const LAB_NAMES = { s: 'güneş', c: 'taşıyıcı', r: 'çember' };

export function createAutomaticPage(speeds = 4) {
  const gb = AUTOMATICS[speeds] || AUTO_4;
  const veh = getVehicle('kompakt');
  const S = {
    engineId: '20tdi', speed: 1, paused: false, throttle: 0, brake: 0, gasKey: false, brakeKey: false, anim: 0,
    ang: { S1: 0, S2: 0, C: 0, R: 0, long: 0, short: 0 },
    lab: { input: 's', held: 'r', ang: { s: 0, c: 0, r: 0, p: 0 } },
  };
  let pt = makePt();
  let snap = pt.snapshot();
  let views = [];
  const ui = {};
  const charts = {};
  let keyDown = null;
  let keyUp = null;

  function makePt() {
    return new Powertrain({ engine: getEngine(S.engineId), gearbox: gb, vehicle: veh });
  }

  function selector(pos) {
    pt.requestSelector(pos);
  }

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Şanzıman', title: `Otomatik şanzıman (${gb.speeds} ileri, tork konvertörlü)`,
      desc: 'Debriyaj yerine yağla çalışan bir [[torkkonvertoru|tork konvertörü]], dişliler yerine bir [[ravigneaux|Ravigneaux planet seti]] ' +
        've hangi parçanın döneceğine/duracağına karar veren [[kavramaok|kavramalar]] ile [[fren|frenler]]. ' +
        'Vitesleri [[tcu]] ve [[valfgovdesi|hidrolik valf gövdesi]] değiştirir.',
    }));
    const thrSl = slider({ label: 'Gaz pedalı', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.throttle = v / 100; } });
    const brSl = slider({ label: 'Fren', min: 0, max: 100, value: 0, format: v => `%${fmt(v, 0)}`, onInput: v => { S.brake = v / 100; } });
    ui.sel = segmented({
      value: 'P', onChange: v => selector(v),
      options: ['P', 'R', 'N', 'D', 'M'].map(p => ({ value: p, label: p, title: { P: 'Park', R: 'Geri', N: 'Boş', D: 'Sürüş (otomatik)', M: 'Manuel mod (+/−)' }[p] })),
    });
    const minus = button('− (küçült)', () => pt.manualShift(-1));
    const plus = button('+ (büyüt)', () => pt.manualShift(1));
    const engSel = h('select', { 'aria-label': 'Motor' }, ENGINES.filter(e => e.type !== 'electric').map(e => h('option', { value: e.id }, e.name)));
    engSel.value = S.engineId;
    engSel.addEventListener('change', () => { S.engineId = engSel.value; pt = makePt(); charts.map.cacheKey = null; charts.conv.cacheKey = null; });
    ui.speedSeg = segmented({ label: 'Zaman', value: 1, onChange: v => { S.speed = v; }, options: [{ value: 1, label: '×1' }, { value: 0.25, label: '×1/4' }, { value: 0.05, label: '×1/20' }] });
    ui.msg = h('div', { class: 'msg-bar' });
    const variant = segmented({
      label: 'Şanzıman tipi', value: gb.speeds, onChange: v => navigate(`sanziman/otomatik/${v}`),
      options: [{ value: 4, label: '4 ileri' }, { value: 5, label: '5 ileri' }, { value: 9, label: '9 ileri (spor)' }],
    });
    root.appendChild(card({},
      h('div', { class: 'controls' }, variant.el, thrSl.el, brSl.el,
        h('div', { class: 'ctrl', style: { flex: '0 1 auto' } }, h('span', { class: 'lbl' }, 'Vites kolu (P R N D M)'),
          h('div', { class: 'btn-row' }, ui.sel.el, minus, plus))),
      h('div', { class: 'btn-row', style: { marginTop: '10px' } }, (ui.ign = ignitionButton(() => pt)).el, button('↺ Sıfırla', () => pt.reset()),
        h('span', { class: 'lbl', style: { marginLeft: '8px', color: 'var(--muted)', fontSize: '12px' } }, 'Motor:'), engSel, ui.speedSeg.el),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Klavye: <kbd>K</kbd> motoru çalıştır/durdur, <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> vites kolu, ' +
        'M modunda <kbd>+</kbd>/<kbd>−</kbd>. Başlamak için: <kbd>K</kbd> ile motoru çalıştır, frene bas (S), D\'ye al, freni bırak — araç sürünür; gaz ver.') }),
      ui.msg));

    // Tork konvertörü + göstergeler
    const tcCard = card({ title: '[[torkkonvertoru|Tork konvertörü]] (yarım kesit)', hint: '[[pompa|pompa]] · [[turbin|türbin]] · [[statortk|stator]]' });
    const tcView = createCanvas(tcCard, { aspect: 1.7, minHeight: 300, maxHeight: 460, minWidth: 460 });
    tcCard.appendChild(legend([['#ff9f43', 'Pompa (motora bağlı)'], ['#5aa9ff', 'Türbin (şanzımana)'], ['#7ee0c3', 'Stator'], ['#ffd166', 'Yağ akışı / kilitleme']]));
    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'sel', label: 'Vites kolu', unit: '' },
      { key: 'gear', label: 'Vites', unit: '' },
      { key: 'turb', label: '[[turbin|Türbin]] devri', unit: 'd/dk' },
      { key: 'sr', label: '[[kayma|Hız oranı]] SR', unit: '' },
      { key: 'tr', label: 'Tork oranı TR', unit: '' },
      { key: 'tcc', label: '[[kilitleme|Kilitleme]]', unit: '' },
      { key: 'lp', label: 'Hat basıncı', unit: 'bar' },
      { key: 'wtq', label: 'Tekerlek torku', unit: 'Nm' },
      { key: 'acc', label: '[[ivme|İvme]]', unit: 'm/s²' },
      { key: 'ratio', label: 'Toplam oran', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    ui.view2d = h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, tcCard, gCard);
    ui.p3d = create3DPanel({
      title: `3D model — ${gb.speeds} ileri otomatik şanzıman`,
      phaseToggle: false,
      hint: 'Gerçek diş sayılı evolvent helis dişliler, simülasyonla eş zamanlı',
      build: q => buildAuto3D(gb, { quality: q }),
      getState: () => ({ ang: S.ang, pressures: pt.auto.elementPressures(), solenoids: pt.auto.solenoids(), locked: snap ? snap.tccLocked : false, tccCap: snap ? snap.tccCap / Math.max(1, pt.tccMax) : 0 }),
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

    // Elemanlar + planet seti
    const elCard = card({ title: 'Kavramalar ve frenler', hint: 'Hangi eleman neyi bağlıyor/tutuyor?' });
    const nRear = (gb.rearSets || []).length;
    const elView = createCanvas(elCard, { height: 320 + nRear * 74, minWidth: 480 });
    const rvCard = card({ title: '[[ravigneaux|Ravigneaux planet seti]] (önden)', hint: 'Dönüş görseli yavaşlatıldı' });
    const rvView = createCanvas(rvCard, { aspect: 1.9, minHeight: 260, maxHeight: 400, minWidth: 460 });
    rvCard.appendChild(legend([[MEMBER_COLORS.S1, 'Büyük güneş S1'], [MEMBER_COLORS.S2, 'Küçük güneş S2'], [MEMBER_COLORS.C, 'Taşıyıcı C'], [MEMBER_COLORS.R, 'Çember R (çıkış)'], ['#5aa9ff', 'GİRİŞ'], ['#ff6b6b', 'SABİT']]));
    let rsView = null;
    if (nRear) {
      const rsCard = card({ title: 'Arka planet setleri (önden)', hint: 'Seri bağlı: önceki setin çıkışı → sonraki setin çemberi' });
      rsView = createCanvas(rsCard, { aspect: nRear > 1 ? 2.4 : 1.6, minHeight: 220, maxHeight: 340, minWidth: 420 });
      rsCard.appendChild(legend([[MEMBER_COLORS.R, 'Çember (giriş)'], [MEMBER_COLORS.S1, 'Güneş'], [MEMBER_COLORS.C, 'Taşıyıcı (çıkış)']]));
      rvCard.appendChild(h('div', { style: { marginTop: '10px' } }, rsCard));
    }
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, elCard, rvCard));

    // Hidrolik + tablo
    const hyCard = card({ title: 'Sadeleştirilmiş hidrolik', hint: '[[solenoid|Solenoidler]] · [[valfgovdesi|valf gövdesi]]' });
    const hyView = createCanvas(hyCard, { aspect: 1.8, minHeight: 260, maxHeight: 380, minWidth: 560 });
    ui.table = h('div');
    ui.phase = h('div', { class: 'info', style: { marginTop: '10px' } });
    const tbCard = card({ title: 'Eleman tablosu (hangi viteste ne devrede?)', hint: '● devrede' }, ui.table, ui.phase);
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, hyCard, tbCard));

    // Grafikler
    const mapCard = card({ title: '[[vitesharitasi|Vites geçiş haritası]]', hint: 'Düz: büyütme · kesikli: küçültme' });
    const mapView = createCanvas(mapCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    const cvCard = card({ title: 'Tork konvertörü karakteristiği', hint: 'Durma (SR=0) → kavrama noktası' });
    const cvView = createCanvas(cvCard, { aspect: 1.5, minHeight: 260, maxHeight: 420 });
    cvCard.appendChild(legend([['#ff9f43', 'Tork oranı TR'], ['#7ee0c3', 'Verim η = TR·SR'], ['#fff', 'Çalışma noktası']]));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, mapCard, cvCard));

    // Planet laboratuvarı + bilgi
    const labCard = card({ title: 'Planet dişli laboratuvarı (tek set)', hint: 'Bir elemanı giriş yap, birini tut' });
    const labIn = segmented({ label: 'Giriş', value: 's', onChange: v => { S.lab.input = v; }, options: [{ value: 's', label: 'Güneş' }, { value: 'c', label: 'Taşıyıcı' }, { value: 'r', label: 'Çember' }] });
    const labHeld = segmented({ label: 'Sabit tutulan', value: 'r', onChange: v => { S.lab.held = v; }, options: [{ value: 's', label: 'Güneş' }, { value: 'c', label: 'Taşıyıcı' }, { value: 'r', label: 'Çember' }] });
    labCard.appendChild(h('div', { class: 'controls' }, labIn.el, labHeld.el));
    const labView = createCanvas(labCard, { aspect: 1.7, minHeight: 260, maxHeight: 380 });
    labCard.appendChild(h('p', { style: { margin: '6px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
      'Willis denklemi: Zs·ωs + Zr·ωr = (Zs + Zr)·ωc. Bir eleman tutulup (ω=0) biri döndürülünce üçüncüsünün hızı bu denklemden bulunur. ' +
      'İki eleman birbirine bağlanırsa set kilitlenir ve oran 1:1 olur.') }));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, labCard,
      card({ title: 'Otomatik şanzıman nasıl çalışır?' }, infoBox(
        '<b>Tork konvertörü:</b> Motora bağlı [[pompa]] yağı fırlatır, yağ [[turbin|türbini]] çevirir. Araç dururken türbin durabilir, motor çalışmaya devam eder ' +
        '(debriyaja gerek yok). Kalkışta [[statortk|stator]] yağı yönlendirerek torku ~2 katına çıkarır. Hızlar yaklaşınca ' +
        '[[kilitleme|kilitleme kavraması]] kapanır ve kayıp ortadan kalkar.<br>' +
        '<b>Planet seti:</b> Dişliler hep birbirine geçiktir. Farklı oranlar, hangi elemanın girişe bağlandığı ([[kavramaok|kavrama]]) ve hangisinin ' +
        'tutulduğu ([[fren]]) değiştirilerek elde edilir.<br>' +
        '<b>Vites geçişi:</b> Bir eleman bırakılırken diğeri uygulanır (kavramadan kavramaya). 1→2\'de [[tekyon|tek yönlü kavrama]] kendiliğinden boşa çıkar.<br>' +
        '<b>Hidrolik:</b> Pompa basınçlı yağ üretir; [[tcu]] solenoidlerle hangi kanala yağ gideceğini seçer; basınç kavrama pistonlarını iter.'))));

    charts.map = new Chart(mapView, { xLabel: 'Araç hızı [km/h]', yLabel: 'Gaz pedalı [%]', yMin: 0, yMax: 100 });
    charts.conv = new Chart(cvView, { xLabel: 'Hız oranı SR = n_türbin / n_pompa', yLabel: 'TR ve η', xMin: 0, xMax: 1.02, yMin: 0, yMax: 2.2, yTickFormat: v => fmt(v, 1), xTickFormat: v => fmt(v, 1) });
    views = [tcView, gaugeView, elView, rvView, hyView, mapView, cvView, labView, { destroy: () => ui.p3d.destroy() }];
    Object.assign(ui, { tcView, gaugeView, elView, rvView, hyView, labView, rsView });
    if (rsView) views.push(rsView);

    keyDown = e => {
      if (shouldIgnoreKey(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { pt.toggleEngine(); return; }
      if (['p', 'r', 'n', 'd', 'm'].includes(k)) selector(k.toUpperCase());
      else if (e.key === '+' || k === 'e') pt.manualShift(1);
      else if (e.key === '-' || k === 'q') pt.manualShift(-1);
      else if (k === 'w' || e.key === 'ArrowUp') { S.gasKey = true; e.preventDefault(); }
      else if (k === 's' || e.key === 'ArrowDown') { S.brakeKey = true; e.preventDefault(); }
    };
    keyUp = e => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') S.gasKey = false;
      else if (k === 's' || e.key === 'ArrowDown') S.brakeKey = false;
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
  }

  function update(dt) {
    pt.throttle = S.gasKey ? 1 : S.throttle;
    pt.brake = S.brakeKey ? 1 : S.brake;
    if (!S.paused) pt.step(dt * S.speed);
    snap = pt.snapshot();
    feedPowertrain(pt, snap);
    S.anim += dt * S.speed;
    // Planet elemanlarının görsel açıları
    const sp = pt.auto.memberSpeeds(snap.turbineRpm, snap.outputRpm);
    S.speeds = sp;
    const k = dt * S.speed * VIS;
    for (const m of ['S1', 'S2', 'C', 'R']) S.ang[m] += rpmToRadS(sp[m] || 0) * k;
    for (const rs of gb.rearSets || []) {
      for (const m of [rs.s, rs.c, rs.r]) S.ang[m] = (S.ang[m] || 0) + rpmToRadS(sp[m] || 0) * k;
      S.ang[`p:${rs.c}`] = (S.ang[`p:${rs.c}`] || 0) + rpmToRadS(simplePlanetSpin(rs.zs, rs.zp, sp[rs.s] || 0, sp[rs.c] || 0)) * k;
    }
    // 3D için ek açılar: pompa (motor), türbin, stator, çıkış pinyonu, diferansiyel
    S.ang.pump = (S.ang.pump || 0) + rpmToRadS(snap.rpm) * k;
    S.ang.turb = (S.ang.turb || 0) + rpmToRadS(snap.turbineRpm) * k;
    S.ang.stator = (S.ang.stator || 0) + (snap.conv && snap.conv.sr > gb.converter.couplingSR ? rpmToRadS(snap.turbineRpm) * 0.8 * k : 0);
    S.ang.out = (S.ang.out || 0) + rpmToRadS(snap.outputRpm) * k;
    S.ang.diff = (S.ang.diff || 0) + rpmToRadS(snap.wheelRpm) * k;
    const spins = ravigneauxPlanetSpins(gb.teeth, sp);
    S.ang.long += rpmToRadS(spins.long) * k;
    S.ang.short += rpmToRadS(spins.short) * k;
    // Laboratuvar
    const res = simplePlanetRatio(LAB.zs, LAB.zr, S.lab.input, S.lab.held);
    S.lab.res = res;
    if (res) {
      const w = 0.6 * dt; // görsel giriş hızı
      S.lab.ang.s += res.speeds.s * w;
      S.lab.ang.c += res.speeds.c * w;
      S.lab.ang.r += res.speeds.r * w;
      S.lab.ang.p += simplePlanetSpin(LAB.zs, LAB.zp, res.speeds.s, res.speeds.c) * w;
    }
  }

  function draw(dt = 1 / 60) {
    if (ui.ign) ui.ign.update();
    if (ui.is3d) ui.p3d.draw(dt);
    const s = snap;
    const a = pt.auto;
    const conv = s.conv || { sr: 0, tr: 2, eff: 0 };
    const slip = Math.max(0, s.rpm - Math.abs(s.turbineRpm));
    if (!ui.is3d) drawTorqueConverter(ui.tcView, {
      pumpRpm: s.rpm, turbineRpm: Math.abs(s.turbineRpm), sr: s.tccLocked ? 1 : Math.max(0, conv.sr), tr: s.tccLocked ? 1 : conv.tr,
      eff: s.tccLocked ? 1 : conv.eff, locked: s.tccLocked, tccCap: s.tccCap, tccMax: pt.tccMax, flow: Math.min(1, slip / 1500 + (s.rpm > 300 ? 0.1 : 0)),
      anim: S.anim, SRc: gb.converter.couplingSR,
    });
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    const eng = pt.engine;
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: Math.ceil(eng.maxRpm / 1000) * 1000, value: s.rpm, redFrom: eng.redline, majorStep: 1000, minorStep: 250, scaleDiv: 1000,
      label: '× 1000 d/dk', unit: 'motor', valueText: fmt(s.rpm, 0),
    });
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, { min: 0, max: 260, value: Math.abs(s.kmh), majorStep: 40, minorStep: 10, label: 'Hız', unit: 'km/h', valueText: fmt(Math.abs(s.kmh), 0), color: '#7ee0c3' });
    ui.stats.set('sel', a.selector);
    ui.stats.set('gear', a.currentGearLabel());
    ui.stats.set('turb', fmt(Math.abs(s.turbineRpm), 0));
    ui.stats.set('sr', s.tccLocked ? '1,00' : fmt(Math.max(0, conv.sr), 2));
    ui.stats.set('tr', s.tccLocked ? '1,00' : fmt(conv.tr, 2));
    ui.stats.set('tcc', s.tccLocked ? 'kilitli' : s.tccCap > 5 ? 'kapanıyor' : 'açık');
    ui.stats.set('lp', fmt(a.linePressure(pt.throttle), 1));
    ui.stats.set('wtq', fmt(s.wheelTorque, 0));
    ui.stats.set('acc', fmt(s.accel, 2));
    ui.stats.set('ratio', s.totalRatio ? fmt(Math.abs(s.totalRatio), 2) : '—');
    ui.sel.set(a.selector);
    renderMessages();
    const pressures = a.elementPressures();
    // F yalnız 1. viteste ve çekişteyken kilitli (motor freni yaparken serbest kalır)
    if (pressures.F > 0 && s.engineTorque < 0) pressures.F = 0.3;
    drawAutoElements(ui.elView, { pressures, speeds: S.speeds, gearLabel: a.currentGearLabel(), rear: gb.rearSets });
    if (ui.rsView) drawRearSets(ui.rsView, { sets: gb.rearSets, angles: S.ang, speeds: S.speeds, pressures });
    const key = a.selector === 'D' || a.selector === 'M' ? a.gear : a.selector;
    const els = gb.shiftTable[key] || [];
    const held = [];
    const inputs = [];
    els.forEach(e => {
      if (e === 'K1') inputs.push('S2');
      if (e === 'K2') inputs.push('S1');
      if (e === 'K3') inputs.push('C');
      if (e === 'B1' || e === 'F') held.push('C');
      if (e === 'B2') held.push('S1');
    });
    drawRavigneaux(ui.rvView, { teeth: gb.teeth, angles: S.ang, held, inputs, speeds: S.speeds });
    drawHydraulics(ui.hyView, {
      selector: a.selector, linePressure: a.linePressure(pt.throttle), pressures, solenoids: a.solenoids(), tcc: a.tccCmd,
      elements: elementNames(gb).filter(e => e !== 'F'),
      throttle: pt.throttle, kmh: Math.abs(s.kmh), flowAnim: S.anim,
    });
    renderTable();
    drawShiftMap();
    drawConvChart(conv, s.tccLocked);
    const lr = S.lab.res;
    drawSimplePlanet(ui.labView, {
      ...LAB, angles: S.lab.ang, input: S.lab.input, held: S.lab.held, output: lr ? lr.output : null, ratio: lr ? lr.ratio : null,
      formula: lr ? labFormula(S.lab.input, S.lab.held) : '',
    });
  }

  function labFormula(inp, held) {
    const zs = LAB.zs;
    const zr = LAB.zr;
    const f = {
      'sr': `1 + Zr/Zs = 1 + ${zr}/${zs}`, 'rs': `1 + Zs/Zr = 1 + ${zs}/${zr}`, 'sc': `−Zr/Zs = −${zr}/${zs}`,
      'rc': `−Zs/Zr = −${zs}/${zr}`, 'cr': `Zs/(Zs+Zr) = ${zs}/${zs + zr}`, 'cs': `Zr/(Zs+Zr) = ${zr}/${zs + zr}`,
    }[inp + held];
    return `${LAB_NAMES[inp]} → ${LAB_NAMES[['s', 'c', 'r'].find(m => m !== inp && m !== held)]}: ${f}`;
  }

  function renderTable() {
    const a = pt.auto;
    const cur = a.selector === 'D' || a.selector === 'M' ? String(a.gear) : a.selector;
    const to = a.shift ? String(a.shift.to) : null;
    const key = `${cur}|${to}|${a.shiftPhase().name}`;
    if (key === ui.tableKey) return;
    ui.tableKey = key;
    const rowsDef = ['P', 'R', 'N', ...gb.forwardGears.map(String)];
    const ELS = elementNames(gb);
    const t = h('table', { class: 'gears' },
      h('tr', null, h('th', null, 'Konum'), ...ELS.map(e => h('th', null, e)), h('th', null, 'Oran')),
      ...rowsDef.map(rw => {
        const els = gb.shiftTable[rw] || [];
        const ratio = a.ratios[rw];
        const cls = rw === cur ? 'on' : rw === to ? 'on' : '';
        return h('tr', { class: cls },
          h('td', null, rw), ...ELS.map(e => h('td', { style: { textAlign: 'center' } }, els.includes(e) ? '●' : '')),
          h('td', null, ratio ? fmt(Math.abs(ratio), 3) + (ratio < 0 ? ' (ters)' : '') : '—'));
      }));
    ui.table.innerHTML = '';
    ui.table.appendChild(h('div', { class: 'hscroll' }, t));
    let html;
    if (a.shift) {
      const ph = a.shiftPhase().name;
      const from = gb.shiftTable[a.shift.from];
      const tto = gb.shiftTable[a.shift.to];
      const on = tto.filter(e => !from.includes(e)).join(', ');
      const off = from.filter(e => !tto.includes(e)).join(', ');
      const step = (n, txt) => `<span style="color:${ph === n ? 'var(--hi)' : 'var(--muted)'}">${ph === n ? '▶ ' : ''}${txt}</span>`;
      html = `<b>Vites geçişi ${a.shift.from} → ${a.shift.to}:</b> ${on} uygulanıyor, ${off} bırakılıyor.<br>` +
        step('doldurma', `1) Doldurma: ${on} kavramasının pistonuna yağ doluyor.`) + '<br>' +
        step('tork', `2) Tork fazı: tork ${off}'den ${on}'e aktarılıyor.`) + '<br>' +
        step('atalet', '3) Atalet fazı: motor ve türbin devri yeni orana iniyor (motor torku kısa süre azaltılır).');
    } else {
      const els = gb.shiftTable[cur] || [];
      html = els.length
        ? gb.speeds !== 4 ? `<b>${cur}. vites:</b> ${els.map(e => `${e} (${gb.gearset.elements[e].desc})`).join(' + ')} devrede. Toplam oran ${fmt(a.ratios[cur], 3)} = ön set × arka set(ler).`
        : `<b>${cur}. vites:</b> ${els.map(e => `${e}`).join(' + ')} devrede. ${cur === '3' ? 'Giriş iki elemana birden bağlı → set kilitli, oran 1:1 (direkt).' : cur === '4' ? 'Taşıyıcı giriş, büyük güneş sabit → çember daha hızlı döner (overdrive).' : cur === '1' ? 'Küçük güneş giriş, taşıyıcı tek yönlü kavramayla tutuluyor.' : cur === '2' ? 'Küçük güneş giriş, büyük güneş frenle tutuluyor.' : 'Büyük güneş giriş, taşıyıcı tutuluyor → çember ters döner.'}`
        : `<b>${cur}:</b> Hiçbir kavrama devrede değil, güç iletilmiyor.${cur === 'P' ? ' Park mandalı çıkış milini mekanik olarak kilitler.' : ''}`;
    }
    ui.phase.innerHTML = rich(html);
  }

  function drawShiftMap() {
    const ch = charts.map;
    const eng = pt.engine;
    const a = pt.auto;
    const r = pt.rw;
    const vMax = Math.ceil(shiftSpeedKmh(eng.redline, a.ratios[topGear(gb)], a.fd, r) / 20) * 20;
    ch.set({ xMin: 0, xMax: Math.min(vMax, 300) });
    ch.render(S.engineId, ctx => {
      const thr = [];
      for (let t = 0; t <= 1.0001; t += 0.05) thr.push(t);
      for (let g = 1; g < topGear(gb); g++) {
        const up = thr.map(t => shiftSpeedKmh(upshiftRpm(gb, eng, t), a.ratios[g], a.fd, r));
        const dn = thr.map(t => shiftSpeedKmh(downshiftRpmInLower(gb, eng, t), a.ratios[g], a.fd, r));
        ch.line(ctx, up, thr.map(t => t * 100), { color: MAP_COLORS[(g - 1) % 8], width: 2.2 });
        ch.line(ctx, dn, thr.map(t => t * 100), { color: MAP_COLORS[(g - 1) % 8], width: 1.5, dash: [5, 4] });
        ch.text(ctx, `${g}→${g + 1}`, ch.tx(up[up.length - 1]) + 2, ch.ty(100) + 2, { color: MAP_COLORS[(g - 1) % 8], font: '700 11px system-ui, sans-serif' });
      }
    }, ctx => {
      ch.marker(ctx, Math.abs(snap.kmh), pt.throttle * 100, { color: '#fff', label: `${a.currentGearLabel()}. vites` });
    });
  }

  function drawConvChart(conv, locked) {
    const ch = charts.conv;
    const cv = pt.conv;
    ch.render(`${S.engineId}`, ctx => {
      const xs = [];
      for (let x = 0; x <= 1.0001; x += 0.01) xs.push(x);
      ch.line(ctx, xs, xs.map(x => torqueRatio(cv, x)), { color: '#ff9f43', width: 2.2 });
      ch.line(ctx, xs, xs.map(x => torqueRatio(cv, x) * x), { color: '#7ee0c3', width: 2.2 });
      ch.vline(ctx, cv.SRc, { color: '#c9d4df', label: 'kavrama noktası' });
      ch.text(ctx, 'tork artırma bölgesi', ch.tx(cv.SRc / 2), ch.plot.y + 6, { align: 'center', color: '#ff9f43' });
    }, ctx => {
      const sr = locked ? 1 : Math.max(0, Math.min(1, conv.sr || 0));
      ch.marker(ctx, sr, locked ? 1 : conv.tr || torqueRatio(cv, sr), { color: '#fff', label: locked ? 'kilitli (1:1)' : `TR ${fmt(conv.tr || 0, 2)}` });
      ch.marker(ctx, sr, locked ? 1 : conv.eff || 0, { color: '#7ee0c3', r: 4 });
    });
  }

  function renderMessages() {
    const now = pt.time;
    const recent = pt.messages.filter(m => now - m.t < 4);
    const key = recent.map(m => m.t).join(',') + (snap.tcsActive ? 'tcs' : '') + pt.engineState;
    if (key === ui.msgKey) return;
    ui.msgKey = key;
    ui.msg.innerHTML = '';
    recent.slice(-2).forEach(m => ui.msg.appendChild(h('span', { class: `msg ${m.level}` }, m.text)));
    if (pt.engineState === 'off') ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Motor kapalı — vites kolu P veya N\'deyken "Motoru çalıştır" düğmesine tıkla (K).'));
    if (snap.tcsActive) ui.msg.appendChild(h('span', { class: 'msg warn' }, 'Çekiş kontrolü devrede.'));
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
  }

  return { title: 'Otomatik şanzıman', mount, update, draw, unmount, state: S, get pt() { return pt; } };
}
