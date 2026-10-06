// MOTOR → Elektrik motoru sayfası: rotor/stator, dönen manyetik alan, 3 faz akımlar,
// sabit tork / sabit güç bölgeleri, rejeneratif frenleme ve verim haritası.
import { feedSound } from '../soundControl.js';
import { viewTabs, viewModePref, create3DPanel } from '../view3d.js';
import { buildMotor3D } from '../../three/motors3d.js';
import { h } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { rpmToRadS, wrap, TAU, clamp } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { pageHeader, card, slider, statRow, timeControls, infoBox, legend, shouldIgnoreKey } from '../components.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawEvMotor, drawEnergyFlow, PHASE_COLORS } from '../../render/evMotor.js';
import {
  baseSpeedRpm, motorTorqueLimit, regenTorqueLimit, motorOperatingPoint, phaseCurrents, TORQUE_CONSTANT,
} from '../../engine/electric.js';

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.01, label: '×1/100' },
  { value: 0.002, label: '×1/500' },
  { value: 0.0005, label: '×1/2000' },
];

export function createElectricPage(motor) {
  const S = { ready: false, rpmNow: 0, rpm: 3000, pedal: 0.5, speed: 0.002, paused: false, theta: 0, labels: true, t: 0 };
  let op = null;
  let views = [];
  const ui = {};
  const charts = {};
  const iMax = motor.peakTorque / TORQUE_CONSTANT;
  const nBase = baseSpeedRpm(motor);

  function mount(root) {
    root.appendChild(pageHeader({ crumbs: 'Motor', title: motor.fullName, desc: motor.description }));
    const pedalSl = slider({
      label: 'Pedal: gaz (+) / [[rejen|rejeneratif fren]] (−)', min: -100, max: 100, step: 1, value: S.pedal * 100,
      format: v => (v >= 0 ? `gaz %${fmt(v, 0)}` : `rejen %${fmt(-v, 0)}`), onInput: v => { S.pedal = v / 100; },
    });
    const rpmSl = slider({
      label: '[[devir|Devir]] (dinamometre)', min: 0, max: motor.maxRpm, step: 100, value: S.rpm, format: v => `${fmt(v, 0)} d/dk`,
      onInput: v => { S.rpm = v; },
    });
    ui.time = timeControls({ speeds: SPEEDS, speed: S.speed, onSpeed: v => { S.speed = v; }, onPause: p => { S.paused = p; } });
    ui.readyBtn = h('button', { type: 'button', class: 'btn primary', title: 'Elektrikli araçta marş yok: sistem "Hazır" olur (K)' }, '⏻ Hazır konumuna al');
    ui.readyBtn.addEventListener('click', toggleReady);
    root.appendChild(card({}, h('div', { class: 'controls' }, h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Sistem'), ui.readyBtn), pedalSl.el, rpmSl.el, ui.time.el),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'Pedalı sola (eksiye) çekince motor [[rejen|jeneratör]] olur ve bataryayı şarj eder. ' +
        'Devir kaydırıcısı motoru bir [[dinamometre]] üzerinde istenen devirde tutar.') })));

    const motorCard = card({ title: 'Motor kesiti (önden)', hint: '[[stator]] · [[rotor]] · [[donenalan|dönen alan]]' });
    const motorView = createCanvas(motorCard, { aspect: 1.25, minHeight: 360, maxHeight: 640 });
    motorCard.appendChild(legend([[PHASE_COLORS[0], 'A fazı'], [PHASE_COLORS[1], 'B fazı'], [PHASE_COLORS[2], 'C fazı'],
      ['rgb(255,90,70)', 'N kutbu'], ['rgb(70,140,255)', 'S kutbu'], ['#ffd166', 'Manyetik alan']]));

    const gCard = card({ title: 'Göstergeler' });
    const gaugeView = createCanvas(gCard, { height: 180 });
    ui.stats = statRow([
      { key: 'tq', label: '[[tork|Tork]]', unit: 'Nm' },
      { key: 'pm', label: 'Mekanik güç', unit: 'kW' },
      { key: 'pb', label: 'Batarya gücü', unit: 'kW' },
      { key: 'ib', label: 'Batarya akımı', unit: 'A' },
      { key: 'ip', label: 'Faz akımı (tepe)', unit: 'A' },
      { key: 'fe', label: 'Elektriksel frekans', unit: 'Hz' },
      { key: 'eta', label: 'Verim', unit: '%' },
      { key: 'reg', label: 'Bölge', unit: '' },
    ]);
    gCard.appendChild(ui.stats.el);
    const flowCard = card({ title: 'Enerji akışı', hint: `[[inverter]] · ${fmt(motor.batteryV, 0)} V batarya` });
    const flowView = createCanvas(flowCard, { height: 150 });
    ui.view2d = h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, motorCard, h('div', { class: 'grid' }, gCard, flowCard));
    ui.p3d = create3DPanel({
      title: `3D model — ${motor.name}`,
      phaseToggle: false,
      hint: 'Stator, sargılar (faz akımıyla parlar), mıknatıslı rotor, inverter ve redüktör',
      build: q => buildMotor3D(motor, { quality: q }),
      getState: () => {
        const cur = op ? phaseCurrents(motor, S.theta, op.phaseCurrent, op.regen) : { a: 0, b: 0, c: 0 };
        return { theta: S.theta, ready: S.ready, currents: [cur.a, cur.b, cur.c].map(c => c / Math.max(1, iMax)) };
      },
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

    ui.what = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?' }, ui.what));

    const tqCard = card({ title: 'Tork ve güç – devir', hint: '[[sabittork]] → [[sabitguc]]' });
    const tqView = createCanvas(tqCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    tqCard.appendChild(legend([['#4fb3ff', 'En yüksek tork'], ['#ff9f43', 'En yüksek güç'], ['#3fcf6e', 'Rejen sınırı'], ['#fff', 'Çalışma noktası']]));
    const phCard = card({ title: '[[ucfaz|3 fazlı akım]]', hint: 'Bir elektriksel tur = 360°' });
    const phView = createCanvas(phCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    phCard.appendChild(legend([[PHASE_COLORS[0], 'i_A'], [PHASE_COLORS[1], 'i_B'], [PHASE_COLORS[2], 'i_C']]));
    const effCard = card({ title: 'Verim haritası', hint: 'Renk: verim (%)' });
    const effView = createCanvas(effCard, { aspect: 1.45, minHeight: 240, maxHeight: 420 });
    const infoCard = card({ title: 'Elektrik motoru nasıl çalışır?' }, infoBox(
      '<b>1)</b> [[inverter|İnverter]], bataryanın doğru akımını üç fazlı alternatif akıma çevirir.<br>' +
      '<b>2)</b> 120° aralıklı A, B, C bobinlerinden 120° faz farklı akım geçince toplam alan döner ([[donenalan]]). ' +
      'Sağdaki fazör çiziminde sarı ok bu toplamdır ve boyu hep 1,5·I kalır.<br>' +
      `<b>3)</b> [[rotor|Rotordaki]] mıknatıslar dönen alanı takip eder (senkron motor). Bu motorda ${motor.polePairs} kutup çifti var: ` +
      `alan elektriksel olarak bir tur atarken rotor 1/${motor.polePairs} tur döner. f = p·n/60.<br>` +
      `<b>4)</b> ${fmt(nBase, 0)} d/dk'ya ([[temeldevir]]) kadar tork sabittir (akım sınırı); sonra güç sabit kalır ve tork T = P/ω ile düşer.<br>` +
      '<b>5)</b> Sıfır devirde bile tam tork verdiği ve devir aralığı çok geniş olduğu için elektrikli araçlar genellikle ' +
      'tek oranlı bir redüktörle (vites kutusu olmadan) çalışır.'));
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, tqCard, phCard, effCard, infoCard));

    charts.tq = new Chart(tqView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', y2Label: 'Güç [kW]', xMin: 0, xMax: motor.maxRpm, y2Min: -1, y2Max: 1 });
    charts.ph = new Chart(phView, { xLabel: 'Elektriksel açı θe [°]', yLabel: 'Faz akımı [A]', xMin: 0, xMax: 720, xTicks: [0, 90, 180, 270, 360, 450, 540, 630, 720] });
    charts.eff = new Chart(effView, { xLabel: 'Devir [d/dk]', yLabel: 'Tork [Nm]', xMin: 0, xMax: motor.maxRpm, yMin: -motor.regenTorque * 1.1, yMax: motor.peakTorque * 1.1 });
    views = [motorView, gaugeView, flowView, tqView, phView, effView, { destroy: () => ui.p3d.destroy() }];
    Object.assign(ui, { motorView, gaugeView, flowView });
    ui.key = e => { if (!shouldIgnoreKey(e) && e.key.toLowerCase() === 'k') toggleReady(); };
    window.addEventListener('keydown', ui.key);
  }

  function toggleReady() {
    S.ready = !S.ready;
    ui.readyBtn.textContent = S.ready ? '■ Kapat (Hazır)' : '⏻ Hazır konumuna al';
    ui.readyBtn.classList.toggle('danger', S.ready);
    ui.readyBtn.classList.toggle('primary', !S.ready);
  }

  function update(dt) {
    // Hazır değilken inverter akım vermez ve dinamometre de motoru döndürmez
    S.rpmNow += ((S.ready ? S.rpm : 0) - S.rpmNow) * Math.min(1, dt / 0.5);
    op = motorOperatingPoint(motor, S.rpmNow, S.ready ? S.pedal : 0);
    feedSound(motor, { rpm: S.rpmNow, load: Math.abs(S.ready ? S.pedal : 0), state: S.ready ? 'run' : 'off' });
    if (!S.paused) {
      S.theta = wrap(S.theta + rpmToRadS(S.rpmNow) * dt * S.speed, TAU);
      S.t += dt;
    }
  }

  function draw(dt = 1 / 60) {
    if (!op) return;
    const cur = phaseCurrents(motor, S.theta, op.phaseCurrent, op.regen);
    if (ui.is3d) ui.p3d.draw(dt);
    if (!ui.is3d) drawEvMotor(ui.motorView, motor, { thetaMech: S.theta, currents: cur, iMax, showLabels: S.labels });
    drawEnergyFlow(ui.flowView, { pBattery: op.pBattery, pMech: op.pMech, loss: op.loss.total, t: S.t, soc: 0.72 });
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: motor.maxRpm, value: S.rpmNow, majorStep: 2000, minorStep: 500, scaleDiv: 1000, label: '× 1000', unit: S.ready ? 'd/dk' : 'KAPALI', valueText: fmt(S.rpmNow, 0),
    });
    const pMaxKw = motor.peakPowerKw;
    drawGauge(ctx, gv.width * 0.73, gv.height / 2 + 4, r, {
      min: -motor.regenPowerKw, max: pMaxKw, value: op.pMech / 1000, majorStep: 50, minorStep: 10, label: 'Güç',
      unit: 'kW (− = şarj)', valueText: fmt(op.pMech / 1000, 0), color: op.regen ? '#3fcf6e' : '#ff9f43',
    });
    ui.stats.set('tq', fmt(op.torque, 0));
    ui.stats.set('pm', fmt(op.pMech / 1000, 1));
    ui.stats.set('pb', fmt(op.pBattery / 1000, 1));
    ui.stats.set('ib', fmt(op.batteryCurrent, 0));
    ui.stats.set('ip', fmt(op.phaseCurrent, 0));
    ui.stats.set('fe', fmt(op.elecFreq, 0));
    ui.stats.set('eta', op.efficiency > 0 ? fmt(op.efficiency * 100, 1) : '—');
    ui.stats.set('reg', op.region === 'sabittork' ? 'Sabit tork' : 'Sabit güç');
    const key = `${op.region}|${op.regen}|${S.pedal > 0.01}|${S.rpm < 300}|${S.ready}`;
    if (key !== ui.whatKey) {
      ui.whatKey = key;
      let txt;
      if (!S.ready) {
        txt = '<b>Sistem kapalı:</b> Elektrikli araçta marş motoru yoktur. "Hazır konumuna al" (<kbd>K</kbd>) ile inverter ve batarya devreye girer; motor sıfır devirden hemen tork verebilir.';
      } else if (op.regen) {
        txt = '<b>Rejeneratif frenleme:</b> Akım vektörü rotor alanının 90° <i>gerisine</i> alındı; motor tekerleği frenliyor ve ' +
          'bir jeneratör gibi elektrik üretiyor. Enerji akışı ters döndü: tekerlek → motor → inverter → batarya. ' +
          (S.rpm < 300 ? 'Çok düşük devirde üretilecek enerji az olduğu için rejen söner; aracı mekanik fren durdurur.' : '');
      } else if (S.pedal <= 0.01) {
        txt = 'Pedal bırakıldı: motora akım verilmiyor, rotor sadece dönüyor (küçük demir ve sürtünme kayıpları var).';
      } else if (op.region === 'sabittork') {
        txt = `<b>[[sabittork|Sabit tork bölgesi]]:</b> Devir ${fmt(nBase, 0)} d/dk'nın altında. İnverter akımı sınırına kadar artırabilir, ` +
          'bu yüzden en yüksek tork sıfır devirden itibaren hazırdır. Güç devirle doğru orantılı artar (P = T·ω).';
      } else {
        txt = '<b>[[sabitguc|Sabit güç bölgesi]]:</b> Yüksek devirde mıknatısların ürettiği karşı gerilim batarya gerilimine yaklaştı. ' +
          'İnverter "alan zayıflatma" yapar; güç sabit kalır ve tork T = P/ω ile azalır.';
      }
      ui.what.innerHTML = rich(txt);
      ui.what.style.borderLeftColor = op.regen ? 'var(--ok)' : 'var(--accent)';
    }
    drawTorqueChart();
    drawPhaseChart(cur);
    drawEffMap();
  }

  function drawTorqueChart() {
    const ch = charts.tq;
    const yMin = -motor.regenTorque * 1.2;
    const yMax = motor.peakTorque * 1.25;
    const pMax = motor.peakPowerKw * 1.25;
    ch.set({ yMin, yMax, y2Min: (yMin / yMax) * pMax, y2Max: pMax });
    ch.render('static', ctx => {
      ch.band(ctx, 0, nBase, 'rgba(79,179,255,0.07)');
      ch.band(ctx, nBase, motor.maxRpm, 'rgba(255,159,67,0.06)');
      const xs = [];
      for (let n = 0; n <= motor.maxRpm; n += 100) xs.push(n);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      ch.line(ctx, xs, xs.map(n => motorTorqueLimit(motor, n)), { color: '#4fb3ff', width: 2.4 });
      ch.line(ctx, xs, xs.map(n => (motorTorqueLimit(motor, n) * rpmToRadS(n)) / 1000), { color: '#ff9f43', width: 2.4, axis2: true });
      ch.line(ctx, xs, xs.map(n => -regenTorqueLimit(motor, n)), { color: '#3fcf6e', width: 2, dash: [6, 4] });
      ch.vline(ctx, nBase, { color: '#c9d4df', label: `temel devir ${fmt(nBase, 0)}` });
      ch.text(ctx, 'Sabit tork', ch.tx(nBase / 2), ch.plot.y + 18, { align: 'center', color: '#4fb3ff' });
      ch.text(ctx, 'Sabit güç', ch.tx((nBase + motor.maxRpm) / 2), ch.plot.y + 18, { align: 'center', color: '#ff9f43' });
    }, ctx => {
      ch.marker(ctx, S.rpmNow, op.pMech / 1000, { color: '#ff9f43', axis2: true, r: 4 });
      ch.marker(ctx, S.rpmNow, op.torque, { color: '#fff', label: `${fmt(op.torque, 0)} Nm` });
    });
  }

  function drawPhaseChart(cur) {
    const ch = charts.ph;
    const I = Math.max(10, op.phaseCurrent);
    const lim = Math.max(50, iMax * 1.1);
    ch.set({ yMin: -lim, yMax: lim });
    ch.render(`${Math.round(I)}|${op.regen}`, ctx => {
      const xs = [];
      for (let a = 0; a <= 720; a += 3) xs.push(a);
      ch.hline(ctx, 0, { color: 'rgba(139,152,165,0.5)', dash: [] });
      [0, 120, 240].forEach((sh, k) => {
        ch.line(ctx, xs, xs.map(a => op.phaseCurrent * Math.cos(((a - sh) * Math.PI) / 180)), { color: PHASE_COLORS[k], width: 2 });
      });
    }, ctx => {
      const ae = wrap((cur.thetaE * 180) / Math.PI, 360);
      for (const base of [0, 360]) ch.vline(ctx, ae + base, { color: '#fff', dash: base ? [3, 3] : null, width: 1.2 });
      [cur.a, cur.b, cur.c].forEach((v, k) => ch.marker(ctx, ae, v, { color: PHASE_COLORS[k], r: 4 }));
    });
  }

  function drawEffMap() {
    const ch = charts.eff;
    ch.render('static', ctx => {
      const p = ch.plot;
      const nx = 80;
      const ny = 50;
      const cw = p.w / nx;
      const chh = p.h / ny;
      for (let i = 0; i < nx; i++) {
        const n = ((i + 0.5) / nx) * motor.maxRpm;
        for (let j = 0; j < ny; j++) {
          const T = ch.o.yMax - ((j + 0.5) / ny) * (ch.o.yMax - ch.o.yMin);
          const lim = T >= 0 ? motorTorqueLimit(motor, n) : -regenTorqueLimit(motor, n);
          if ((T >= 0 && T > lim) || (T < 0 && T < lim)) continue;
          const pedal = T >= 0 ? T / motorTorqueLimit(motor, n) : T / Math.max(1e-6, regenTorqueLimit(motor, n));
          const o = motorOperatingPoint(motor, n, pedal);
          const e = clamp((o.efficiency - 0.7) / 0.27, 0, 1);
          ctx.fillStyle = `hsl(${220 - 200 * e}, 70%, ${28 + 30 * e}%)`;
          ctx.fillRect(p.x + i * cw, p.y + j * chh, cw + 0.6, chh + 0.6);
        }
      }
      ch.hline(ctx, 0, { color: 'rgba(230,237,243,0.5)', dash: [] });
      ch.text(ctx, 'motor', p.x + p.w - 6, p.y + 6, { align: 'right', color: '#e6edf3' });
      ch.text(ctx, 'jeneratör (rejen)', p.x + p.w - 6, p.y + p.h - 18, { align: 'right', color: '#e6edf3' });
      ch.text(ctx, 'mavi ≤ %70 · kırmızı ≈ %97', p.x + 6, p.y + 6, { color: '#e6edf3' });
    }, ctx => {
      ch.marker(ctx, S.rpmNow, op.torque, { color: '#fff', label: op.efficiency > 0 ? `%${fmt(op.efficiency * 100, 1)}` : '' });
    });
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', ui.key);
  }

  return { title: motor.name, mount, update, draw, unmount, state: S };
}
