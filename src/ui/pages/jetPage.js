// 1. menü: Jet motoru (turbofan) — çalıştırma sırası, gaz kolu, irtifa ve Mach; 2D kesit + hava akışı, göstergeler,
// istasyon sıcaklık/basınç grafiği, T-s (Brayton) diyagramı, itki–gaz eğrisi, enerji dağılımı; 3D model; jet sesi.
import { feedSound } from '../soundControl.js';
import { viewTabs, viewModePref, create3DPanel } from '../view3d.js';
import { buildTurbofan3D } from '../../three/jet3d.js';
import { h, setText } from '../../core/dom.js';
import { createCanvas } from '../../core/canvas.js';
import { fmt } from '../../core/format.js';
import { rpmToRadS } from '../../core/math.js';
import { rich } from '../../../data/glossary.js';
import { pageHeader, card, slider, statRow, infoBox, legend, shouldIgnoreKey } from '../components.js';
import { Chart } from '../../render/chart.js';
import { drawGauge } from '../../render/gauge.js';
import { drawJetSection, tempColor } from '../../render/jetSection.js';
import { JetEngine, jetCycle, steadyT4, n1Target, entropy, isa, CPA, CPG } from '../../engine/jet.js';

const VIS = 1 / 40; // dönüş görseli yavaşlatma (diğer menülerle aynı)
const CORE = ['0', '2', '13', '25', '3', '4', '45', '5', '9'];

export function createJetPage(J) {
  const ui = {};
  const charts = {};
  let views = [];
  let keyHandler = null;
  const je = new JetEngine(J);
  const S = { throttle: 0, alt: 0, mach: 0, labels: true, flow: true, a1: 0, a2: 0, parts: [], textT: 0, is3d: false };
  for (let i = 0; i < 170; i++) S.parts.push({ x: Math.random() * 1.15 - 0.05, rf: Math.random(), byp: i % 100 < 60, sg: i % 2 ? 1 : -1 });
  const thrustMax = jetCycle(J, { n1f: 1, t4: steadyT4(J, 1) }).thrust;

  function mount(root) {
    root.appendChild(pageHeader({ crumbs: 'Motor', title: J.fullName, desc: J.description }));
    // ---------- Kontroller ----------
    ui.startBtn = h('button', { type: 'button', class: 'btn primary ign-btn', title: 'Çalıştır / durdur (kısayol: K)' }, '▶ Motoru çalıştır');
    ui.startBtn.addEventListener('click', () => je.toggle());
    ui.thr = slider({ label: 'Gaz kolu (rölanti → kalkış)', min: 0, max: 100, step: 1, value: 0, format: v => (v === 0 ? 'rölanti' : v === 100 ? 'kalkış (TOGA)' : `%${v}`), onInput: v => { S.throttle = v / 100; } });
    ui.alt = slider({ label: 'İrtifa ([[isa|standart atmosfer]])', min: 0, max: 12000, step: 100, value: 0, format: v => `${fmt(v, 0)} m (FL${String(Math.round(v * 3.281 / 100)).padStart(3, '0')})`, onInput: v => { S.alt = v; } });
    ui.mach = slider({ label: 'Uçuş hızı (Mach)', min: 0, max: 0.85, step: 0.01, value: 0, format: v => `M ${fmt(v, 2)} (${fmt(v * isa(S.alt).a * 3.6, 0)} km/h)`, onInput: v => { S.mach = v; } });
    const cb = (label, key) => {
      const i = h('input', { type: 'checkbox' });
      i.checked = S[key];
      i.addEventListener('change', () => { S[key] = i.checked; });
      return h('label', { class: 'btn', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, i, label);
    };
    ui.msg = h('div', { class: 'info', style: { marginTop: '8px' } });
    root.appendChild(card({ cls: 'controls-card' },
      h('div', { class: 'controls' },
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Çalıştırma'), ui.startBtn),
        ui.thr.el, ui.alt.el, ui.mach.el,
        h('div', { class: 'ctrl', style: { flex: '0 0 auto' } }, h('span', { class: 'lbl' }, 'Görünüm'), h('div', { class: 'btn-row' }, cb('İstasyon etiketleri', 'labels'), cb('Hava akışı', 'flow')))),
      h('p', { class: 'game-keys', html: rich('<kbd>K</kbd> çalıştır/durdur · <kbd>↑</kbd>/<kbd>↓</kbd> gaz kolu · Gerçekte çalıştırma ≈ 40–60 s sürer; burada hızlandırılmıştır.') }),
      ui.msg));
    // ---------- 2D ----------
    const secCard = card({ title: 'Kesit görünümü', hint: 'Renk = gaz sıcaklığı · mavi: N1 mili, turuncu: N2 mili · hava akışı 160× yavaş' });
    const secView = createCanvas(secCard, { aspect: 2.05, minHeight: 300, maxHeight: 560 });
    secCard.appendChild(legend([['#3b8bff', '≈ −40 °C'], ['#7ee0c3', '≈ 150 °C'], ['#ffd36b', '≈ 380 °C'], ['#ff9f43', '≈ 680 °C'], ['#ff5a3c', '≈ 1000 °C'], ['#ffece0', '≈ 1400 °C']]));
    const gCard = card({ title: 'Kokpit göstergeleri' });
    const gView = createCanvas(gCard, { aspect: 1.25, minHeight: 260, maxHeight: 420 });
    ui.stats = statRow([
      { key: 'F', label: '[[itki|İtki]]', unit: 'kN' },
      { key: 'fb', label: 'Fanın itki payı', unit: '%' },
      { key: 'md', label: 'Hava debisi', unit: 'kg/s' },
      { key: 'bpr', label: '[[baypas|Baypas oranı]]', unit: '' },
      { key: 'opr', label: '[[opr|OPR]]', unit: '' },
      { key: 't4', label: 'Türbin girişi (T4)', unit: '°C' },
      { key: 'tsfc', label: '[[tsfc|TSFC]]', unit: 'g/(kN·s)' },
      { key: 'eth', label: 'Isıl verim', unit: '%' },
      { key: 'ep', label: 'İtme verimi', unit: '%' },
    ]);
    gCard.appendChild(ui.stats.el);
    ui.view2d = h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, secCard, gCard);
    ui.p3d = create3DPanel({
      title: `3D model — ${J.name}`,
      phaseToggle: false,
      hint: 'Prosedürel model (model dosyası yok); fan, kompresör ve türbinler N1/N2 ile eş zamanlı döner · Kesit düzlemiyle içine bak',
      build: q => buildTurbofan3D(J, { quality: q }),
      getState: () => ({ a1: S.a1, a2: S.a2, t4: je.cyc.st[4].T, burning: je.cyc.burning }),
    });
    ui.view3d = h('div', { style: { marginTop: '14px' } }, ui.p3d.el);
    const setView = v => {
      ui.view2d.style.display = v === '2d' ? '' : 'none';
      ui.view3d.style.display = v === '3d' ? '' : 'none';
      ui.p3d.setVisible(v === '3d');
      S.is3d = v === '3d';
    };
    ui.tabs = viewTabs(setView);
    root.appendChild(h('div', { class: 'view-tab-row' }, ui.tabs.el));
    root.appendChild(ui.view2d);
    root.appendChild(ui.view3d);
    setView(viewModePref());
    // ---------- Ne oluyor ----------
    ui.what = h('div', { class: 'info' });
    root.appendChild(card({ title: 'Şu an ne oluyor?', cls: 'what-card' }, ui.what));
    // ---------- Grafikler ----------
    const stCard = card({ title: 'İstasyonlarda sıcaklık ve basınç', hint: 'Çekirdek akışı boyunca (0 ortam → 9 nozul çıkışı)' });
    const stView = createCanvas(stCard, { aspect: 1.9, minHeight: 220, maxHeight: 340 });
    stCard.appendChild(legend([['#ff9f43', 'Toplam sıcaklık [°C]'], ['#4fb3ff', 'Toplam basınç [bar]']]));
    const tsCard = card({ title: 'T-s diyagramı ([[brayton|Brayton çevrimi]])', hint: 'Pistonlu motordaki P-V döngüsünün gaz türbinindeki karşılığı' });
    const tsView = createCanvas(tsCard, { aspect: 1.9, minHeight: 220, maxHeight: 340 });
    tsCard.appendChild(legend([['#ffd36b', 'Çevrim'], ['rgba(139,152,165,0.8)', 'Sabit basınç eğrileri (ortam ve kompresör çıkışı)']]));
    const thCard = card({ title: '[[itki|İtki]] ve yakıt – gaz kolu', hint: 'Seçilen irtifa ve hızda kararlı çalışma' });
    const thView = createCanvas(thCard, { aspect: 1.9, minHeight: 220, maxHeight: 340 });
    thCard.appendChild(legend([['#3fcf6e', 'İtki [kN]'], ['#ff9f43', 'Yakıt [kg/sa]']]));
    const enCard = card({ title: 'Enerji nereye gidiyor?', hint: 'Yakıtın kimyasal gücü = jetin kinetik gücü + egzozdaki ısı' });
    const enView = createCanvas(enCard, { aspect: 1.9, minHeight: 220, maxHeight: 340 });
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } }, stCard, tsCard, thCard, enCard));
    // ---------- Bilgi ----------
    root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
      card({ title: 'Teknik özellikler' }, specTable()),
      card({ title: 'Jet motoru nasıl çalışır?' }, infoBox(
        '<b>1. Emme ve fan:</b> Dev fan havayı emer. Havanın ≈ ' + Math.round((J.bypassRatio / (1 + J.bypassRatio)) * 100) + '\'i [[baypas]] kanalından arkaya itilir ' +
        '(yavaş ama çok hava → verimli itki), kalanı çekirdeğe girer.<br>' +
        '<b>2. Sıkıştırma:</b> Booster ve 9 kademeli [[kompresor|kompresör]] havayı ≈ 30 kat sıkıştırır; hava ≈ 550 °C ısınır.<br>' +
        '<b>3. Yanma:</b> [[yanmaodasi|Yanma odasında]] yakıt sürekli yanar; basınç neredeyse sabit, sıcaklık ≈ 1350 °C.<br>' +
        '<b>4. Genişleme:</b> Sıcak gaz önce YB türbinini (kompresörü döndürür), sonra AB türbinini (fanı döndürür) çevirir, ' +
        'kalan basınç [[nozul|nozulda]] hıza dönüşür.<br>' +
        '<b>İtki:</b> F = ṁ<sub>çekirdek</sub>·(v_9 − v_0) + ṁ<sub>baypas</sub>·(v_{19} − v_0). Uçuş hızı arttıkça itki azalır; yükseldikçe hava seyrekleşir, debi ve itki düşer ' +
        'ama soğuk hava sayesinde verim artar.'))));
    root.appendChild(h('div', { class: 'grid', style: { marginTop: '14px' } },
      card({ title: 'Pistonlu motorla karşılaştırma' }, infoBox(
        'Pistonlu motorda emme, sıkıştırma, yanma ve egzoz <b>aynı silindirde, sırayla</b> olur (4 zaman, 720°). Jet motorunda bu dört iş ' +
        '<b>aynı anda ve sürekli</b>, motorun farklı bölümlerinde yapılır: fan/kompresör = sıkıştırma, yanma odası = yanma, türbin + nozul = genişleme ve egzoz. ' +
        'Bu yüzden jet motoru çok büyük güç yoğunluğuna sahiptir: kalkışta bu motorun fanı ≈ ' + fmt(J.fanDiameter, 2) + ' m çapında, ' +
        'toplam ≈ 20 MW güç taşır; ' + fmt(J.dryMass, 0) + ' kg kütlesine göre bir otomobil motorundan kat kat güçlüdür. ' +
        'Pilot devir yerine [[n1n2|N1]] yüzdesini ve [[egt|EGT]] sıcaklığını izler; türbin kanatları erime sıcaklıklarının üzerinde çalışır ve içten havayla soğutulur.'))));
    // grafik nesneleri
    charts.st = new Chart(stView, { xLabel: 'İstasyon', yLabel: 'Sıcaklık [°C]', y2Label: 'Basınç [bar]', xMin: 0, xMax: CORE.length - 1, xTicks: CORE.map((_, i) => i), xTickFormat: i => CORE[i] || '', yMin: -60, yMax: 1500, y2Min: 0, y2Max: 40 });
    charts.ts = new Chart(tsView, { xLabel: 'Özgül entropi farkı s − s₀ [J/(kg·K)]', yLabel: 'Sıcaklık [K]', xMin: -100, xMax: 1300, yMin: 150, yMax: 1800 });
    charts.th = new Chart(thView, { xLabel: 'Gaz kolu [%]', yLabel: 'İtki [kN]', y2Label: 'Yakıt [kg/sa]', xMin: 0, xMax: 100, yMin: 0, yMax: 140, y2Min: 0, y2Max: 6000 });
    ui.views = { secView, gView, stView, tsView, thView, enView };
    views = [secView, gView, stView, tsView, thView, enView, { destroy: () => ui.p3d.destroy() }];
    keyHandler = e => {
      if (shouldIgnoreKey(e)) return;
      if (e.key.toLowerCase() === 'k') je.toggle();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        S.throttle = Math.max(0, Math.min(1, S.throttle + (e.key === 'ArrowUp' ? 0.05 : -0.05)));
        ui.thr.set(Math.round(S.throttle * 100));
      }
    };
    window.addEventListener('keydown', keyHandler);
  }

  function specTable() {
    const c = jetCycle(J, { n1f: 1, t4: steadyT4(J, 1) });
    const rows = [
      ['Tür', 'İki milli, yüksek [[baypas|baypaslı]] [[turbofan]]'],
      ['Fan çapı / kanat', `${fmt(J.fanDiameter, 2)} m · ${J.fanBlades} geniş kirişli kanat`],
      ['Kademeler', `Fan + ${J.boosterStages} booster + ${J.hpcStages} YB kompresörü · ${J.hptStages} YB türbini + ${J.lptStages} AB türbini`],
      ['Baypas oranı', fmt(J.bypassRatio, 1)],
      ['Toplam basınç oranı (kalkış)', fmt(c.pr.opr, 1)],
      ['Hava debisi (kalkış)', `${fmt(J.massFlow, 0)} kg/s`],
      ['Kalkış itkisi (deniz seviyesi)', `${fmt(c.thrust / 1000, 1)} kN (≈ ${fmt(c.thrust / 9.81 / 1000, 1)} ton)`],
      ['Türbin giriş sıcaklığı (en çok)', `${fmt(J.t4Max - 273.15, 0)} °C`],
      ['Mil devirleri (%100)', `N1 ${fmt(J.n1Max, 0)} d/dk · N2 ${fmt(J.n2Max, 0)} d/dk`],
      ['Kuru kütle', `${fmt(J.dryMass, 0)} kg`],
      ['Yakıt', 'Jet A-1 (kerosen), alt ısıl değer 43,2 MJ/kg'],
    ];
    return h('table', { class: 'spec' }, rows.map(([k, v]) => h('tr', null, h('th', { html: rich(k) }), h('td', { html: rich(v) }))));
  }

  function update(dt) {
    je.throttle = S.throttle;
    je.alt = S.alt;
    je.mach = S.mach;
    je.step(Math.min(dt, 0.05));
    S.a1 += rpmToRadS(je.n1 * J.n1Max) * dt * VIS;
    S.a2 += rpmToRadS(je.n2 * J.n2Max) * dt * VIS;
    const c = je.cyc;
    feedSound(J, {
      rpm: je.n1 * J.n1Max, boost: je.n2, load: Math.max(0, c.thrust) / thrustMax, throttle: c.burning ? 1 : 0,
      state: je.state === 'starter' ? 'crank' : je.n1 > 0.015 || je.state !== 'off' ? 'run' : 'off',
    });
  }

  function draw(dt = 1 / 60) {
    const c = je.cyc;
    // düğme
    const label = je.state === 'off' ? '▶ Motoru çalıştır' : je.state === 'starter' ? '⏳ Marş…' : je.state === 'lightoff' ? '🔥 Ateşleme…' : '■ Motoru durdur';
    if (ui.startBtn.textContent !== label) ui.startBtn.textContent = label;
    if (S.is3d) ui.p3d.draw(dt);
    else {
      drawJetSection(ui.views.secView, { cyc: c, J, a1: S.a1, a2: S.a2, parts: S.parts, dt, labels: S.labels, flow: S.flow, burning: c.burning });
      drawGaugesPanel(c);
    }
    drawStations(c);
    drawTS(c);
    drawThrust(c);
    drawEnergy(c);
    S.textT -= dt;
    if (S.textT <= 0) { S.textT = 0.2; updateTexts(c); }
  }

  function drawGaugesPanel(c) {
    const v = ui.views.gView;
    const ctx = v.begin('#151b23');
    const r = Math.min(v.width / 4 - 8, v.height / 4 - 8);
    const g = (x, y, o) => drawGauge(ctx, x, y, r, o);
    const pct = t => fmt(t, 0);
    g(v.width * 0.27, v.height * 0.27, { min: 0, max: 110, value: je.n1 * 100, redFrom: 104, majorStep: 20, minorStep: 5, label: 'N1 (fan)', unit: '%', valueText: fmt(je.n1 * 100, 1), tickFormat: pct, color: '#4fb3ff' });
    g(v.width * 0.73, v.height * 0.27, { min: 0, max: 110, value: je.n2 * 100, redFrom: 104, majorStep: 20, minorStep: 5, label: 'N2 (çekirdek)', unit: '%', valueText: fmt(je.n2 * 100, 1), tickFormat: pct, color: '#ff9f43' });
    g(v.width * 0.27, v.height * 0.75, { min: 0, max: 1100, value: c.st[5].T - 273.15, redFrom: 950, majorStep: 200, minorStep: 50, label: 'EGT', unit: '°C', valueText: fmt(c.st[5].T - 273.15, 0), tickFormat: pct, color: '#ff5a3c' });
    g(v.width * 0.73, v.height * 0.75, { min: 0, max: 6, value: (c.fuel * 3600) / 1000, majorStep: 1, minorStep: 0.25, label: 'Yakıt akışı', unit: 't/sa', valueText: fmt(c.fuel * 3600, 0) + ' kg/sa', tickFormat: pct, color: '#7ee0c3' });
  }

  function drawStations(c) {
    const ch = charts.st;
    ch.render('st', () => {}, ctx => {
      const xs = CORE.map((_, i) => i);
      ch.line(ctx, xs, CORE.map(k => c.st[k].T - 273.15), { color: '#ff9f43', width: 2.4 });
      ch.line(ctx, xs, CORE.map(k => c.st[k].p / 1e5), { color: '#4fb3ff', width: 2.4, axis2: true });
      CORE.forEach((k, i) => ch.marker(ctx, i, c.st[k].T - 273.15, { color: tempColor(c.st[k].T), r: 4 }));
      ch.text(ctx, `baypas çıkışı (19): ${fmt(c.st[19].T - 273.15, 0)} °C, ${fmt(c.st[19].v, 0)} m/s`, ch.plot.x + 6, ch.plot.y + 4, { color: '#9fb0c2' });
      ch.text(ctx, `çekirdek çıkışı (9): ${fmt(c.st[9].v, 0)} m/s`, ch.plot.x + 6, ch.plot.y + 18, { color: '#9fb0c2' });
    });
  }

  function drawTS(c) {
    const ch = charts.ts;
    const pts = CORE.map(k => {
      const sd = c.st[k];
      const hot = ['4', '45', '5', '9'].includes(k) && c.burning;
      return [entropy(sd.T, sd.p, hot ? CPG : CPA), sd.T, k];
    });
    const key = `${Math.round(c.amb.p)}|${Math.round(c.st[3].p / 1e4)}`;
    ch.render(key, ctx => {
      // sabit basınç eğrileri: T(s) = Tref·exp((s + R ln(p/pref))/cp)
      for (const p of [c.amb.p, c.st[3].p]) {
        const xs = [];
        const ys = [];
        for (let s = -100; s <= 1300; s += 20) { xs.push(s); ys.push(288.15 * Math.exp((s + 287 * Math.log(p / 101325)) / CPA)); }
        ch.line(ctx, xs, ys, { color: 'rgba(139,152,165,0.55)', width: 1, dash: [4, 4] });
      }
    }, ctx => {
      ch.line(ctx, pts.map(p => p[0]), pts.map(p => p[1]), { color: '#ffd36b', width: 2.4 });
      for (const [x, y, k] of pts) ch.marker(ctx, x, y, { color: tempColor(y), r: 4, label: k });
    });
  }

  function drawThrust(c) {
    const ch = charts.th;
    const key = `${S.alt}|${S.mach}`;
    if (key !== ui.thKey) {
      ui.thKey = key;
      ui.thCurve = [];
      for (let t = 0; t <= 100; t += 5) {
        const n1 = n1Target(J, t / 100);
        const cc = jetCycle(J, { n1f: n1, t4: steadyT4(J, n1), mach: S.mach, alt: S.alt });
        ui.thCurve.push([t, cc.thrust / 1000, cc.fuel * 3600]);
      }
    }
    ch.render(key, ctx => {
      ch.line(ctx, ui.thCurve.map(p => p[0]), ui.thCurve.map(p => p[1]), { color: '#3fcf6e', width: 2.4 });
      ch.line(ctx, ui.thCurve.map(p => p[0]), ui.thCurve.map(p => p[2]), { color: '#ff9f43', width: 2.4, axis2: true });
    }, ctx => {
      if (je.state === 'off') return;
      ch.vline(ctx, S.throttle * 100, { color: 'rgba(255,255,255,0.35)' });
      ch.marker(ctx, S.throttle * 100, Math.max(0, c.thrust / 1000), { color: '#3fcf6e', label: `${fmt(c.thrust / 1000, 1)} kN` });
      ch.marker(ctx, S.throttle * 100, c.fuel * 3600, { color: '#ff9f43', axis2: true, label: `${fmt(c.fuel * 3600, 0)} kg/sa` });
    });
  }

  function drawEnergy(c) {
    const v = ui.views.enView;
    const ctx = v.begin('#151b23');
    const fuelP = c.fuel * J.lhv;
    const mg = c.mc * (1 + c.f);
    const dKE = Math.max(0, 0.5 * (mg * c.st[9].v ** 2 + c.mb * c.st[19].v ** 2 - c.mdot * c.V0 ** 2));
    const thrP = Math.max(0, c.thrust * c.V0);
    const heat = Math.max(0, fuelP - dKE);
    const items = [
      ['Yakıtın kimyasal gücü', fuelP, '#ff9f43'],
      ['Jetin kinetik gücü (artış)', dKE, '#4fb3ff'],
      ['Uçağa itki gücü (F·v)', thrP, '#3fcf6e'],
      ['Egzozla atılan ısı', heat, '#ff5a3c'],
    ];
    const max = Math.max(1, fuelP);
    const x0 = Math.min(220, v.width * 0.42);
    const bw = v.width - x0 - 80;
    const bh = Math.min(26, (v.height - 40) / items.length - 10);
    ctx.font = '12px system-ui, sans-serif';
    items.forEach(([t, val, col], i) => {
      const y = 20 + i * (bh + 14);
      ctx.fillStyle = '#c9d4df'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(t, x0 - 8, y + bh / 2);
      ctx.fillStyle = 'rgba(139,152,165,0.18)'; ctx.fillRect(x0, y, bw, bh);
      ctx.fillStyle = col; ctx.fillRect(x0, y, (bw * val) / max, bh);
      ctx.fillStyle = '#e6edf3'; ctx.textAlign = 'left';
      ctx.fillText(`${fmt(val / 1e6, 1)} MW`, x0 + Math.max(4, (bw * val) / max + 6), y + bh / 2);
    });
    ctx.fillStyle = '#8b98a5'; ctx.textAlign = 'left';
    ctx.fillText(c.V0 > 1 ? `Toplam verim %${fmt(c.etaO * 100, 1)} (ısıl %${fmt(c.etaTh * 100, 0)} × itme %${fmt(c.etaP * 100, 0)})` : 'Uçak dururken itki gücü sıfırdır (Mach kaydırıcısını artır).', 10, v.height - 12);
  }

  function updateTexts(c) {
    const st = ui.stats;
    st.set('F', fmt(Math.max(0, c.thrust) / 1000, 1));
    st.set('fb', c.thrust > 100 ? fmt((100 * c.Fbyp) / c.thrust, 0) : '—');
    st.set('md', fmt(c.mdot, 0));
    st.set('bpr', fmt(c.bpr, 1));
    st.set('opr', fmt(c.pr.opr, 1));
    st.set('t4', fmt(c.st[4].T - 273.15, 0));
    st.set('tsfc', c.tsfc > 0 ? fmt(c.tsfc * 1e6, 1) : '—');
    st.set('eth', c.fuel > 0 ? fmt(c.etaTh * 100, 0) : '—');
    st.set('ep', c.V0 > 1 && c.fuel > 0 ? fmt(c.etaP * 100, 0) : '—');
    ui.msg.innerHTML = rich(je.message);
    const amb = c.amb;
    let t;
    if (je.state === 'off' && je.n1 < 0.01) t = 'Motor kapalı. <b>Motoru çalıştır</b> düğmesine bas (veya <kbd>K</kbd>): önce marş motoru [[n1n2|N2]] milini döndürür, %20 civarında yakıt ve ateşleyiciler açılır.';
    else if (je.state === 'starter') t = `Marş: hava türbinli marş motoru YB milini döndürüyor (N2 %${fmt(je.n2 * 100, 0)}). Kompresör havayı sıkıştırmaya başladı ama henüz yanma yok; fan (N1 %${fmt(je.n1 * 100, 0)}) hava akışıyla yavaşça dönüyor.`;
    else if (je.state === 'lightoff') t = `Ateşleme: yanma odasına yakıt püskürtüldü ve tutuştu (T4 ≈ ${fmt(c.st[4].T - 273.15, 0)} °C). Türbin artık kendi gücüyle kompresörü döndürüyor; marş motoru devreden çıkıyor, motor rölantiye çıkıyor.`;
    else if (je.state === 'off') t = `Yakıt kesildi: yanma bitti, miller sürtünme ve hava direnciyle yavaşlıyor (N1 %${fmt(je.n1 * 100, 0)}, N2 %${fmt(je.n2 * 100, 0)}).`;
    else {
      t = `Fan ${fmt(je.n1 * J.n1Max, 0)} d/dk ile dönüyor (N1 %${fmt(je.n1 * 100, 0)}) ve saniyede <b>${fmt(c.mdot, 0)} kg</b> hava çekiyor; bunun ${fmt(c.bpr, 1)} katı baypas kanalından geçip ` +
        `<b>itkinin %${fmt(c.thrust > 100 ? (100 * c.Fbyp) / c.thrust : 0, 0)}'ini</b> üretiyor. Çekirdekte hava ${fmt(c.pr.opr, 1)} kat sıkışıp ${fmt(c.st[3].T - 273.15, 0)} °C'ye ısınıyor, ` +
        `yanma odasında ${fmt(c.st[4].T - 273.15, 0)} °C'ye çıkıyor; türbinlerden sonra egzoz ${fmt(c.st[5].T - 273.15, 0)} °C ([[egt|EGT]]). ` +
        `Toplam [[itki]] <b>${fmt(Math.max(0, c.thrust) / 1000, 1)} kN</b> (≈ ${fmt(Math.max(0, c.thrust) / 9810, 1)} ton), yakıt ${fmt(c.fuel * 3600, 0)} kg/sa.`;
      if (S.alt > 500) t += ` ${fmt(S.alt, 0)} m'de hava ${fmt(amb.T - 273.15, 0)} °C ve yoğunluk deniz seviyesinin %${fmt((amb.rho / 1.225) * 100, 0)}'i: aynı devirde daha az hava → daha az itki, ama soğuk hava verimi artırır.`;
      if (S.mach > 0.05) t += ` Uçuş hızı ${fmt(c.V0 * 3.6, 0)} km/h: giren hava zaten hızlı olduğu için net itki azalır, ama itme verimi %${fmt(c.etaP * 100, 0)}'e çıkar.`;
    }
    ui.what.innerHTML = rich(t);
  }

  function unmount() {
    views.forEach(v => v.destroy());
    window.removeEventListener('keydown', keyHandler);
  }

  return { title: J.name, mount, update, draw, unmount, get engine() { return je; } };
}
