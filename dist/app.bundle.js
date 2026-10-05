// OTOMATİK ÜRETİLDİ — elle düzenlemeyin. Kaynak: src/ ve data/. Yenilemek için: node tools/bundle.mjs
(function () {
"use strict";
const __defs = {};
const __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id];
  const ex = {};
  __cache[id] = ex;
  __defs[id](ex, __require);
  return ex;
}
__defs["src/core/dom.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "h", { enumerable: true, get: () => h });
Object.defineProperty(__exports, "clear", { enumerable: true, get: () => clear });
Object.defineProperty(__exports, "setText", { enumerable: true, get: () => setText });
// Küçük DOM yardımcıları (çerçeve kullanmadan eleman üretmek için).

// h('div', { class: 'card', onclick: fn }, 'metin', çocukEleman)
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) appendChildren(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// Metni yalnızca değiştiyse günceller (her karede DOM yazmamak için).
function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

};
__defs["src/core/router.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "parseHash", { enumerable: true, get: () => parseHash });
Object.defineProperty(__exports, "onRouteChange", { enumerable: true, get: () => onRouteChange });
Object.defineProperty(__exports, "navigate", { enumerable: true, get: () => navigate });
// URL karma (hash) tabanlı basit yönlendirici: #/motor/14tsi gibi.

function parseHash(hash) {
  const clean = (hash || '').replace(/^#\/?/, '');
  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  return { section: parts[0] || '', sub: parts[1] || '', parts };
}

function onRouteChange(handler) {
  const run = () => handler(parseHash(location.hash));
  window.addEventListener('hashchange', run);
  run();
}

function navigate(path) {
  location.hash = path.startsWith('#') ? path : `#/${path}`;
}

};
__defs["src/core/loop.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "setActivePage", { enumerable: true, get: () => setActivePage });
// Tek animasyon döngüsü. Etkin sayfanın update(dt) ve draw() yöntemlerini çağırır.

let active = null;
let last = 0;
let running = false;

function setActivePage(page) {
  active = page;
  last = 0;
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
}

function frame(t) {
  const dt = last ? Math.min((t - last) / 1000, 0.1) : 0; // sekme geri gelince büyük sıçrama olmasın
  last = t;
  if (active) {
    try {
      if (active.update) active.update(dt);
      if (active.draw) active.draw();
    } catch (err) {
      console.error(err);
      active = null; // sonsuz hata döngüsünü engelle
    }
  }
  requestAnimationFrame(frame);
}

};
__defs["data/engines.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "getEngine", { enumerable: true, get: () => getEngine });
Object.defineProperty(__exports, "ENGINES", { enumerable: true, get: () => ENGINES });
// Motor verileri — gerçeğe yakın TEMSİLİ (yaklaşık) değerlerdir.
// Birimler: çap/strok/biyel [mm], tork [Nm], güç [kW], devir [d/dk], basınç artışı [bar, gösterge].
// Tork eğrisi: tam gazda (tam yük) motor milindeki tork; noktalar arası doğrusal ara değerleme yapılır.
// Açılar "çevrim açısı" α cinsindendir: α=0 emme başı ÜÖN, 360 ateşleme ÜÖN'ü, 720 = çevrim sonu.

const SI_COMBUSTION = { soc: -15, duration: 50, wiebeA: 5, wiebeM: 2, sparkAdvance: 22 };
const DIESEL_COMBUSTION = { soc: -6, duration: 50, wiebeA: 5, wiebeM: 1.2, injectionAdvance: 10 };
const SI_VALVES = { ivo: -10, ivc: 230, evo: 500, evc: 730, intakeLift: 9.5, exhaustLift: 9.0 };
const DIESEL_VALVES = { ivo: -6, ivc: 210, evo: 495, evc: 725, intakeLift: 8.5, exhaustLift: 8.5 };

const ENGINES = [
  {
    id: '14tsi',
    name: '1.4 TSI',
    fullName: '1.4 TSI — 4 silindir turbo benzinli (EA211 benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 74.5, stroke: 80.0, conrod: 140,
    compressionRatio: 10.5,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.2,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 6000, maxRpm: 6500,
    torqueCurve: [[500, 80], [750, 110], [1000, 165], [1250, 205], [1500, 250], [3500, 250], [4000, 245],
      [4500, 231], [5000, 210], [5500, 191], [6000, 175], [6500, 150]],
    ratedPower: { kw: 110, rpm: '5000–6000' }, ratedTorque: { nm: 250, rpm: '1500–3500' },
    inertia: 0.13,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Küçük hacimli ama turbo sayesinde düşük devirden yüksek tork veren modern benzinli motor. ' +
      'Turbo, egzoz gazının enerjisiyle havayı sıkıştırıp silindire daha fazla hava (ve yakıt) sokar.',
  },
  {
    id: '16tdi',
    name: '1.6 TDI',
    fullName: '1.6 TDI — 4 silindir turbo dizel (EA288 benzeri)',
    type: 'diesel',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 79.5, stroke: 80.5, conrod: 140,
    compressionRatio: 16.2,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.5,
    injection: 'Common-rail dizel direkt enjeksiyon + kızdırma bujisi',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 4800, maxRpm: 5000,
    torqueCurve: [[500, 70], [800, 110], [1000, 150], [1250, 205], [1500, 250], [3200, 250], [3500, 232],
      [4000, 203], [4500, 165], [5000, 120]],
    ratedPower: { kw: 85, rpm: '3500–4000' }, ratedTorque: { nm: 250, rpm: '1500–3200' },
    inertia: 0.16,
    combustion: DIESEL_COMBUSTION, valves: DIESEL_VALVES,
    description: 'Dizel motorda buji yoktur: hava çok yüksek oranda sıkıştırılıp ısınır, püskürtülen yakıt ' +
      'bu sıcak havada kendiliğinden tutuşur. Gaz kelebeği yoktur; yük, püskürtülen yakıt miktarıyla ayarlanır.',
  },
  {
    id: '20tdi',
    name: '2.0 TDI',
    fullName: '2.0 TDI — 4 silindir turbo dizel (EA288 benzeri)',
    type: 'diesel',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 81.0, stroke: 95.5, conrod: 144,
    compressionRatio: 15.8,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.6,
    injection: 'Common-rail dizel direkt enjeksiyon + kızdırma bujisi',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 5000, maxRpm: 5200,
    torqueCurve: [[500, 90], [800, 130], [1000, 175], [1250, 245], [1500, 310], [1750, 340], [3000, 340],
      [3500, 300], [4000, 263], [4500, 215], [5000, 168], [5200, 140]],
    ratedPower: { kw: 110, rpm: '3500–4000' }, ratedTorque: { nm: 340, rpm: '1750–3000' },
    inertia: 0.2,
    combustion: DIESEL_COMBUSTION, valves: DIESEL_VALVES,
    description: 'Uzun stroklu (strok > çap) dizel motor; düşük devirde yüksek tork üretir. ' +
      'Yüksek sıkıştırma oranı sayesinde verimi benzinliye göre yüksektir.',
  },
  {
    id: '20tsi',
    name: '2.0 TSI',
    fullName: '2.0 TSI — 4 silindir turbo benzinli (EA888 benzeri)',
    type: 'si',
    layout: 'inline',
    cylinders: 4,
    rows: [{ angle: 0, cyl: [1, 2, 3, 4] }],
    firingOrder: [1, 3, 4, 2],
    bore: 82.5, stroke: 92.8, conrod: 144,
    compressionRatio: 9.6,
    aspiration: 'turbo', turboCount: 1, boostBar: 1.5,
    injection: 'Benzin direkt + port enjeksiyon, buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 750, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 110], [750, 150], [1000, 225], [1250, 290], [1500, 350], [4400, 350], [4500, 344],
      [5000, 309], [5500, 281], [6000, 258], [6200, 250], [6500, 225], [6800, 200]],
    ratedPower: { kw: 162, rpm: '4500–6200' }, ratedTorque: { nm: 350, rpm: '1500–4400' },
    inertia: 0.16,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Performans otomobillerinde sık kullanılan 2 litrelik turbo benzinli motor. ' +
      'Geniş bir devir aralığında sabit (düz) tork verir.',
  },
  {
    id: 'v6',
    name: 'V6 3.0 (kompresörlü)',
    fullName: 'V6 3.0 — 90° V6, mekanik kompresörlü benzinli (3.0 TFSI benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 6,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3], label: 'Sol sıra (A)' }, { angle: 45, cyl: [4, 5, 6], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 4, 3, 6, 2, 5],
    bore: 84.5, stroke: 89.0, conrod: 153,
    compressionRatio: 10.5,
    aspiration: 'supercharger', turboCount: 0, boostBar: 0.8,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 700, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 200], [700, 250], [1000, 300], [1500, 350], [2000, 390], [2500, 420], [2900, 440],
      [5300, 440], [5500, 425], [6000, 390], [6500, 360], [6800, 330]],
    ratedPower: { kw: 245, rpm: '5500–6500' }, ratedTorque: { nm: 440, rpm: '2900–5300' },
    inertia: 0.22,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Silindirler iki sıra halinde "V" şeklinde dizilmiştir; motor kısa ve kompakt olur. ' +
      'Kompresör (süper şarj) krank milinden kayışla döndürülür, bu yüzden turbo gecikmesi yoktur.',
  },
  {
    id: 'v8',
    name: 'V8 4.0 (çift turbo)',
    fullName: 'V8 4.0 — 90° V8, çift turbo benzinli (4.0 TFSI benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 8,
    bankAngle: 90,
    rows: [{ angle: -45, cyl: [1, 2, 3, 4], label: 'Sol sıra (A)' }, { angle: 45, cyl: [5, 6, 7, 8], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 5, 4, 8, 6, 3, 7, 2],
    bore: 84.5, stroke: 89.0, conrod: 154,
    compressionRatio: 10.1,
    aspiration: 'turbo', turboCount: 2, boostBar: 1.3,
    injection: 'Benzin direkt enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 650, redline: 6500, maxRpm: 6800,
    torqueCurve: [[500, 220], [700, 300], [1000, 420], [1400, 550], [5200, 550], [5500, 536], [6000, 492],
      [6400, 461], [6800, 420]],
    ratedPower: { kw: 309, rpm: '5500–6400' }, ratedTorque: { nm: 550, rpm: '1400–5200' },
    inertia: 0.25,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Çapraz düzlemli krank milli V8: her 90°de bir silindir ateşlenir, motor çok dengeli ve ' +
      'güçlüdür. İki turbo V\'nin içine yerleştirilmiştir ("sıcak V").',
  },
  {
    id: 'v12',
    name: 'V12 6.5 (atmosferik)',
    fullName: 'V12 6.5 — 60° V12, atmosferik benzinli (süper spor otomobil benzeri)',
    type: 'si',
    layout: 'V',
    cylinders: 12,
    bankAngle: 60,
    rows: [{ angle: -30, cyl: [1, 2, 3, 4, 5, 6], label: 'Sol sıra (A)' }, { angle: 30, cyl: [7, 8, 9, 10, 11, 12], label: 'Sağ sıra (B)' }],
    firingOrder: [1, 7, 4, 10, 2, 8, 6, 12, 3, 9, 5, 11],
    bore: 95.0, stroke: 76.4, conrod: 155,
    compressionRatio: 11.8,
    aspiration: 'na', turboCount: 0, boostBar: 0,
    injection: 'Benzin port enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 900, redline: 8500, maxRpm: 8700,
    torqueCurve: [[500, 300], [1000, 400], [2000, 500], [3000, 570], [4000, 630], [5000, 675], [5500, 690],
      [6500, 680], [7500, 640], [8250, 596], [8500, 560], [8700, 520]],
    ratedPower: { kw: 515, rpm: '8250' }, ratedTorque: { nm: 690, rpm: '5500' },
    inertia: 0.3,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'Turbosuz (atmosferik), kısa stroklu (çap > strok), yüksek devirli motor. Her 60°de bir ' +
      'ateşleme olduğu için tork neredeyse hiç dalgalanmaz.',
  },
  {
    id: 'w16',
    name: 'W16 8.0 (dört turbo)',
    fullName: 'W16 8.0 — dört turbolu W16 (hiper otomobil benzeri)',
    type: 'si',
    layout: 'W',
    cylinders: 16,
    bankAngle: 90,
    rows: [
      { angle: -52.5, cyl: [1, 3, 5, 7], label: 'Sol dış sıra' },
      { angle: -37.5, cyl: [2, 4, 6, 8], label: 'Sol iç sıra' },
      { angle: 37.5, cyl: [9, 11, 13, 15], label: 'Sağ iç sıra' },
      { angle: 52.5, cyl: [10, 12, 14, 16], label: 'Sağ dış sıra' },
    ],
    firingOrder: [1, 14, 9, 4, 7, 12, 15, 6, 13, 8, 3, 16, 11, 2, 5, 10],
    bore: 86.0, stroke: 86.0, conrod: 141,
    compressionRatio: 9.0,
    aspiration: 'turbo', turboCount: 4, boostBar: 1.4,
    injection: 'Benzin port enjeksiyon + buji ateşlemeli',
    valvesPerCyl: 4,
    idleRpm: 800, redline: 6400, maxRpm: 6600,
    torqueCurve: [[500, 350], [800, 520], [1000, 600], [1500, 850], [2000, 1150], [2200, 1250], [5500, 1250],
      [6000, 1171], [6400, 1050], [6600, 980]],
    ratedPower: { kw: 736, rpm: '6000' }, ratedTorque: { nm: 1250, rpm: '2200–5500' },
    inertia: 0.5,
    combustion: SI_COMBUSTION, valves: SI_VALVES,
    description: 'İki adet dar açılı (15°) VR8 motorun 90° açıyla birleşmesinden oluşan "W" dizilim. ' +
      '16 silindir çok kısa bir blokta toplanır; dört turbo ile 1000 PS üzeri güç üretir.',
  },
  {
    id: 'ev',
    name: 'Elektrik motoru',
    fullName: 'Elektrik motoru — kalıcı mıknatıslı senkron motor (PMSM)',
    type: 'electric',
    layout: 'electric',
    peakPowerKw: 150,
    peakTorque: 310,
    maxRpm: 16000,
    polePairs: 4,
    statorSlots: 12,
    regenPowerKw: 100,
    regenTorque: 250,
    batteryV: 400,
    batteryKwh: 77,
    inertia: 0.06,
    description: 'Elektrik motoru, statordaki bobinlerden geçen 3 fazlı akımla dönen bir manyetik alan ' +
      'üretir; rotordaki mıknatıslar bu alanı takip eder. Sıfır devirden itibaren tam tork verir.',
  },
];

function getEngine(id) {
  return ENGINES.find(e => e.id === id) || null;
}

};
__defs["src/ui/sidebar.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "buildSidebar", { enumerable: true, get: () => buildSidebar });
Object.defineProperty(__exports, "highlightRoute", { enumerable: true, get: () => highlightRoute });
// Sol menü: MOTOR (motor listesi), ŞANZIMAN (Manuel/Otomatik), BİRLİKTE.
const { h, clear } = __require("src/core/dom.js");
const { ENGINES } = __require("data/engines.js");


function buildSidebar(root) {
  clear(root);
  const logo = h('span', {
    class: 'brand-logo',
    html: '<svg viewBox="0 0 64 64" width="34" height="34"><circle cx="32" cy="32" r="25" fill="none" stroke="#4fb3ff" stroke-width="7" stroke-dasharray="9 5.4"/><circle cx="32" cy="32" r="9" fill="#4fb3ff"/></svg>',
  });
  const toggle = h('button', { class: 'btn menu-toggle', 'aria-label': 'Menüyü aç/kapat' }, '☰ Menü');
  toggle.addEventListener('click', () => root.classList.toggle('open'));

  const engineLinks = ENGINES.map(e =>
    h('li', null, h('a', { href: `#/motor/${e.id}`, 'data-route': `motor/${e.id}` },
      h('span', null, e.name), h('span', { class: 'tag' }, e.type === 'electric' ? 'EV' : e.layout === 'inline' ? `${e.cylinders} sıra` : `${e.layout}${e.cylinders}`))));

  const body = h('div', { class: 'nav-body' },
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/motor/14tsi', 'data-section': 'motor' }, h('span', { class: 'num' }, '1'), 'MOTOR'),
      h('ul', { class: 'nav-list' }, engineLinks)),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/sanziman/manuel', 'data-section': 'sanziman' }, h('span', { class: 'num' }, '2'), 'ŞANZIMAN'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/sanziman/manuel', 'data-route': 'sanziman/manuel' }, h('span', null, 'Manuel'), h('span', { class: 'tag' }, '6 ileri'))),
        h('li', null, h('a', { href: '#/sanziman/otomatik', 'data-route': 'sanziman/otomatik' }, h('span', null, 'Otomatik'), h('span', { class: 'tag' }, '4 ileri'))))),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/birlikte', 'data-section': 'birlikte' }, h('span', { class: 'num' }, '3'), 'BİRLİKTE'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/birlikte', 'data-route': 'birlikte' }, h('span', null, 'Motor + şanzıman + araç'))))),
    h('div', { class: 'nav-foot' },
      h('a', { href: '#/sozluk', 'data-route': 'sozluk' }, '📖 Sözlük (terimler)'),
      h('a', { href: '#/formuller', 'data-route': 'formuller' }, '∑ Formüller ve varsayımlar'),
      h('a', { href: '#/', 'data-route': '' }, '⌂ Başlangıç'),
      h('p', { style: { marginTop: '8px' } }, 'Tüm motor ve araç verileri gerçeğe yakın, temsili (yaklaşık) değerlerdir.')));

  root.appendChild(h('div', { style: { display: 'flex', alignItems: 'center' } },
    h('a', { class: 'brand', href: '#/' }, logo,
      h('span', null, h('div', { class: 'brand-title' }, 'Motor & Şanzıman'), h('div', { class: 'brand-sub' }, 'Eğitici fizik simülatörü'))),
    toggle));
  root.appendChild(body);
}

function highlightRoute(root, route) {
  const key = [route.section, route.sub].filter(Boolean).join('/');
  root.querySelectorAll('[data-route]').forEach(a => {
    a.classList.toggle('active', a.dataset.route === key || (route.section === 'motor' && !route.sub && a.dataset.route === 'motor/14tsi'));
  });
  root.querySelectorAll('[data-section]').forEach(a => a.classList.toggle('active', a.dataset.section === route.section));
  root.classList.remove('open');
}

};
__defs["data/glossary.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "rich", { enumerable: true, get: () => rich });
Object.defineProperty(__exports, "GLOSSARY", { enumerable: true, get: () => GLOSSARY });
// Sözlük: yeni başlayanlar için kısa terim açıklamaları.
// Metin içinde [[anahtar]] veya [[anahtar|görünen metin]] yazılınca üzerine gelince açıklama çıkar.

const GLOSSARY = {
  // --- Motor temel parçaları ---
  silindir: ['Silindir', 'Pistonun içinde aşağı-yukarı hareket ettiği silindir biçimli oda. Yanma burada olur.'],
  piston: ['Piston', 'Silindir içinde aşağı-yukarı giden parça. Yanan gazın basıncı pistonu iter.'],
  biyel: ['Biyel (bağlantı kolu)', 'Pistonu krank miline bağlayan kol. Doğrusal hareketi dönme hareketine çevirir.'],
  krank: ['Krank mili', 'Biyellerin bağlandığı, dirsekli ana mil. Pistonların itmesini dönme hareketine (torka) çevirir.'],
  eksantrik: ['Eksantrik mili (kam mili)', 'Üzerindeki çıkıntılar (kamlar) supapları iterek açar. 4 zamanlı motorda krank milinin YARI hızında döner.'],
  supap: ['Supap (valf)', 'Silindire hava girişini (emme supabı) ve egzoz çıkışını (egzoz supabı) açıp kapatan mantar biçimli kapak.'],
  buji: ['Buji', 'Benzinli motorda kıvılcım çıkararak sıkıştırılmış hava-yakıt karışımını tutuşturan parça.'],
  enjektor: ['Enjektör', 'Yakıtı çok yüksek basınçla ve ince damlacıklar halinde püskürten valf.'],
  kizdirma: ['Kızdırma bujisi', 'Dizel motorda soğuk çalıştırmada yanma odasını ısıtan eleman. Ateşleme yapmaz; dizel kendiliğinden tutuşur.'],
  volan: ['Volan', 'Krank milinin ucundaki ağır disk. Dönme ataletiyle devri dengeler; debriyaj bunun üzerine bastırır.'],
  // --- Geometri ---
  cap: ['Silindir çapı', 'Silindirin iç çapı (mm). Pistonun üst yüzey alanını belirler.'],
  strok: ['Strok (kurs)', 'Pistonun ÜÖN ile AÖN arasında aldığı yol (mm). Krank yarıçapının 2 katıdır.'],
  hacim: ['Motor hacmi', 'Tüm silindirlerin süpürme hacimlerinin toplamı. Süpürme hacmi = piston alanı × strok.'],
  sikistirma: ['Sıkıştırma oranı', 'Silindirin en büyük hacminin (AÖN) en küçük hacmine (ÜÖN) oranı. Ör. 10,5:1. Yüksek oran = daha yüksek verim.'],
  uon: ['ÜÖN (Üst Ölü Nokta)', 'Pistonun en üst konumu. Burada piston bir an durur ve yön değiştirir.'],
  aon: ['AÖN (Alt Ölü Nokta)', 'Pistonun en alt konumu.'],
  krankacisi: ['Krank açısı', 'Krank milinin döndüğü açı (derece). 4 zamanlı motorda bir tam çevrim 720° (2 tur) sürer.'],
  // --- Çevrim ---
  dortzaman: ['4 zamanlı çevrim', 'Emme → Sıkıştırma → Yanma (İş) → Egzoz. Her zaman yarım tur (180°), tüm çevrim 2 tur (720°) sürer.'],
  emme: ['Emme zamanı', 'Piston aşağı iner, emme supabı açıktır; silindire taze hava (benzinlide hava-yakıt) dolar.'],
  sikistirmazamani: ['Sıkıştırma zamanı', 'Supaplar kapalı, piston yukarı çıkar; gaz sıkışır, basıncı ve sıcaklığı artar.'],
  yanma: ['Yanma (iş) zamanı', 'Yakıt yanar, basınç çok yükselir ve pistonu aşağı iter. Motorun iş ürettiği TEK zamandır.'],
  egzoz: ['Egzoz zamanı', 'Egzoz supabı açılır, piston yukarı çıkarak yanmış gazları dışarı atar.'],
  atesleme: ['Ateşleme sırası', 'Silindirlerin hangi sırayla ateşlendiği (ör. 1-3-4-2). Titreşimi azaltacak şekilde seçilir.'],
  ateslemearaligi: ['Ateşleme aralığı', 'İki ateşleme arasındaki krank açısı. Eşit aralıklı motorda 720° / silindir sayısı.'],
  pv: ['P-V diyagramı', 'Silindir basıncının (P) hacme (V) göre grafiği. Çevrilen alanın büyüklüğü, bir çevrimde yapılan işe eşittir.'],
  politropik: ['Politropik süreç', 'P·Vⁿ = sabit kuralına uyan sıkıştırma/genleşme. n ≈ 1,3: gaz hem ısınır hem de duvarlara biraz ısı kaybeder.'],
  wiebe: ['Wiebe fonksiyonu', 'Yakıtın krank açısına göre nasıl yandığını (ısı salınımını) tarif eden S biçimli matematiksel eğri.'],
  imep: ['IMEP (ortalama indike basınç)', 'Çevrim işini süpürme hacmine bölerek bulunan "ortalama" basınç. Motorlar arası karşılaştırmayı kolaylaştırır.'],
  bmep: ['BMEP (ortalama efektif basınç)', 'Krank milinden alınan torka karşılık gelen ortalama basınç. BMEP = 4π·Tork / Hacim (4 zamanlı).'],
  surtunme: ['Sürtünme kaybı', 'Piston segmanları, yataklar, supap mekanizması ve yağ pompasında kaybolan iş. Devirle artar.'],
  pompalama: ['Pompalama kaybı', 'Gaz kelebeği kısıkken pistonun düşük basınçlı havayı emmek için harcadığı iş. P-V diyagramındaki alt küçük döngü.'],
  kelebek: ['Gaz kelebeği', 'Benzinli motorda emme havasını kısan klape. Kısık kelebek = düşük emme basıncı = az hava = az tork.'],
  rolanti: ['Rölanti', 'Gaza basılmadan motorun kendi kendine çalıştığı en düşük devir (≈ 700–900 d/dk).'],
  redline: ['Kırmızı çizgi', 'Motorun güvenle çıkabileceği en yüksek devir. Devir sınırlayıcı burada yakıtı keser.'],
  dinamometre: ['Dinamometre', 'Motoru istenen devirde tutup ürettiği torku ölçen test tezgâhı. Motor sayfası bu şekilde çalışır.'],
  // --- Tork & güç ---
  tork: ['Tork (döndürme momenti)', 'Mili döndürmeye çalışan kuvvetin etkisi (Nm). "Ne kadar güçlü itiyor" gibi düşünebilirsin.'],
  guc: ['Güç', 'Birim zamanda yapılan iş. Güç = Tork × açısal hız. P[kW] = T[Nm] × n[d/dk] / 9549.'],
  devir: ['Devir (d/dk)', 'Krank milinin bir dakikadaki tur sayısı (rpm).'],
  anliktork: ['Anlık tork', 'Krank milindeki torkun açıya göre değişimi. Silindir sayısı arttıkça dalgalanma azalır.'],
  atalet: ['Atalet kuvveti', 'Hızlanıp yavaşlayan piston ve biyelin kütlesinden doğan kuvvet. Devrin karesiyle artar; ortalama torka katkısı sıfırdır.'],
  // --- Aşırı doldurma ---
  turbo: ['Turbo şarj', 'Egzoz gazının döndürdüğü türbin, aynı mil üzerindeki kompresörle emme havasını sıkıştırır. Daha çok hava = daha çok tork.'],
  kompresor: ['Kompresör (süper şarj)', 'Krank milinden kayışla döndürülen hava pompası. Turbo gibi havayı sıkıştırır ama gecikmesi yoktur.'],
  turbogecikme: ['Turbo gecikmesi', 'Gaza basınca türbinin hızlanıp basınç oluşturması için geçen süre. Düşük devirde daha belirgindir.'],
  sarjbasinci: ['Şarj (turbo) basıncı', 'Emme manifoldundaki basıncın atmosfer basıncının ne kadar üstünde olduğu (bar).'],
  atmosferik: ['Atmosferik motor', 'Turbo veya kompresörü olmayan motor; havayı sadece pistonun emişiyle alır.'],
  // --- Dizilim ---
  sira: ['Sıra motor', 'Tüm silindirler tek sıra halinde arka arkaya dizilir (ör. 4 silindir sıra).'],
  vmotor: ['V motor', 'Silindirler iki sıra halinde V şeklinde dizilir; ortak bir krank milini çevirir. Motor kısalır.'],
  wmotor: ['W motor', 'Dört silindir sırası W biçiminde dizilir. İki dar açılı V motorun birleşimi gibidir.'],
  // --- Elektrik ---
  stator: ['Stator', 'Motorun sabit (dönmeyen) dış kısmı. Üzerindeki bobinler dönen manyetik alanı oluşturur.'],
  rotor: ['Rotor', 'Motorun dönen kısmı. PMSM\'de üzerinde kalıcı mıknatıslar bulunur.'],
  donenalan: ['Dönen manyetik alan', '120° aralıklı üç bobine, aralarında 120° faz farkı olan akım verilince oluşan, dönen mıknatıs etkisi.'],
  ucfaz: ['3 fazlı akım', 'Aynı frekanslı ama birbirine göre 120° kaydırılmış üç alternatif akım.'],
  inverter: ['İnverter (evirici)', 'Bataryanın doğru akımını (DC) motorun ihtiyaç duyduğu 3 fazlı alternatif akıma çeviren güç elektroniği.'],
  rejen: ['Rejeneratif frenleme', 'Fren yaparken motorun jeneratör gibi çalışması: hareket enerjisi elektriğe çevrilip bataryaya geri yüklenir.'],
  sabittork: ['Sabit tork bölgesi', 'Düşük devirlerde elektrik motoru akım sınırı nedeniyle sabit (en yüksek) torku verebilir.'],
  sabitguc: ['Sabit güç bölgesi', 'Temel devrin üstünde gerilim sınırına ulaşılır; güç sabit kalır, tork devirle ters orantılı düşer.'],
  temeldevir: ['Temel devir', 'Sabit tork bölgesinin bittiği devir: n = P / T. Bu devirde hem tam tork hem tam güç vardır.'],
  // --- Şanzıman ---
  sanziman: ['Şanzıman (vites kutusu)', 'Motor devrini ve torkunu tekerleklere uygun oranlarda ileten dişli kutusu.'],
  debriyaj: ['Debriyaj (kavrama)', 'Motor ile şanzımanı birbirine bağlayan/ayıran sürtünmeli kavrama. Pedala basınca ayrılır.'],
  baski: ['Baskı plakası', 'Yaylarıyla debriyaj diskini volana bastıran plaka.'],
  disk: ['Debriyaj diski', 'İki yüzü sürtünme balatalı disk; şanzıman giriş miline bağlıdır.'],
  girismili: ['Giriş mili', 'Debriyajdan şanzımana dönüşü getiren mil. Debriyaj bırakılınca motor devriyle döner.'],
  cikismili: ['Çıkış mili', 'Seçilen vitese göre dönen ve hareketi diferansiyele aktaran mil.'],
  senkromec: ['Senkromeç (senkronizör)', 'Vites takılmadan önce dişli ile mili sürtünmeyle aynı hıza getiren konik halka düzeneği. Vitesin "cızırtısız" geçmesini sağlar.'],
  kavramakovani: ['Kavrama kovanı', 'Senkromeçteki kayan kovan. Vites kolu onu sağa-sola iter; dişliyi mile kilitler.'],
  vitesorani: ['Vites oranı', 'Giriş devri / çıkış devri. Büyük oran (ör. 3,77) = çok tork, az hız. Küçük oran (ör. 0,65) = az tork, çok hız.'],
  sontahrik: ['Son tahrik oranı', 'Diferansiyel dişlisinin oranı. Şanzıman çıkışı ile tekerlek arasındaki son azaltma (ör. 3,94:1).'],
  diferansiyel: ['Diferansiyel', 'Virajda iç ve dış tekerleklerin farklı hızlarda dönmesine izin veren dişli düzeneği.'],
  aradisli: ['Ara dişli (geri vites)', 'Geri viteste dönüş yönünü ters çevirmek için araya giren ek dişli.'],
  disli: ['Dişli', 'Dişleri birbirine geçen çark. Küçük dişli büyük dişliyi çevirince hız azalır, tork artar.'],
  disliorani: ['Dişli oranı', 'Sürülen dişlinin diş sayısı / süren dişlinin diş sayısı. Hız bu oranda azalır, tork bu oranda artar.'],
  torkkonvertoru: ['Tork konvertörü', 'Otomatik şanzımanda debriyaj yerine kullanılan, yağ ile çalışan hidrolik kavrama. Kalkışta torku artırabilir.'],
  pompa: ['Pompa çarkı (impeller)', 'Tork konvertörünün motora bağlı tarafı; yağı dışarı doğru fırlatır.'],
  turbin: ['Türbin', 'Tork konvertörünün şanzımana bağlı tarafı; pompadan gelen yağ akışıyla döner.'],
  statortk: ['Stator (tork konvertörü)', 'Pompa ile türbin arasında, tek yönlü kavrama üzerinde duran kanatlı çark. Yağı yönlendirerek torku artırır.'],
  kilitleme: ['Kilitleme kavraması', 'Tork konvertöründe pompa ile türbini mekanik olarak birleştiren kavrama. Kaymayı ve kaybı sıfırlar.'],
  kayma: ['Kayma (hız oranı)', 'Tork konvertöründe türbin devri / pompa devri. 0 = durma (stall), 1 = tam bağlı.'],
  stall: ['Stall (durma) devri', 'Araç dururken (türbin kilitliyken) tam gazda motorun çıkabildiği devir.'],
  planet: ['Planet dişli seti', 'Güneş dişli, planet dişliler, taşıyıcı ve çember dişliden oluşan dişli grubu. Hangi parçanın tutulduğuna göre farklı oranlar verir.'],
  gunes: ['Güneş dişli', 'Planet setinin ortasındaki dişli.'],
  tasiyici: ['Planet taşıyıcı', 'Planet dişlilerin millerini taşıyan, kendisi de dönebilen parça.'],
  cember: ['Çember (halka) dişli', 'İç tarafı dişli olan, planet dişlileri dıştan saran büyük halka.'],
  ravigneaux: ['Ravigneaux seti', 'İki güneş dişli, iki tip planet ve tek çember dişliden oluşan bileşik planet seti. Az yerde çok vites oranı verir.'],
  kavramaok: ['Çok diskli kavrama', 'Hidrolik basınçla sıkıştırılan disk paketi; iki parçayı birbirine bağlar (ör. girişi güneş dişliye).'],
  fren: ['Fren / bant (otomatik şanzıman)', 'Bir planet elemanını gövdeye kilitleyerek durduran kavrama.'],
  tekyon: ['Tek yönlü kavrama', 'Bir yöne serbest dönüp diğer yöne kilitlenen eleman (serbest çark). Vites geçişini yumuşatır.'],
  valfgovdesi: ['Hidrolik valf gövdesi', 'Yağ kanalları ve sürgülü valflerle kavramalara basınçlı yağ yönlendiren "hidrolik beyin".'],
  solenoid: ['Solenoid valf', 'Elektrikle açılıp kapanan valf. Şanzıman bilgisayarı (TCU) vites geçişlerini bunlarla yönetir.'],
  tcu: ['TCU', 'Şanzıman kontrol ünitesi: hız ve gaz konumuna bakarak hangi vitese geçileceğine karar veren bilgisayar.'],
  vitesharitasi: ['Vites geçiş haritası', 'Hangi hız ve gaz konumunda vites büyütüleceğini/küçültüleceğini gösteren tablo.'],
  // --- Araç ---
  cekis: ['Çekiş kuvveti', 'Lastiğin yola uyguladığı ileri itme kuvveti. Tekerlek torku / tekerlek yarıçapı.'],
  patinaj: ['Patinaj (kayma oranı)', 'Tekerleğin çevresel hızı ile araç hızı arasındaki fark oranı. %10–15 civarında en çok çekiş elde edilir.'],
  mu: ['Sürtünme katsayısı μ', 'Lastik ile yol arasındaki tutunma. Kuru asfaltta ≈1, ıslakta ≈0,7, karda ≈0,3, buzda ≈0,1.'],
  aero: ['Aerodinamik direnç', 'Havanın araca uyguladığı karşı kuvvet: ½·ρ·Cd·A·v². Hızın karesiyle artar.'],
  yuvarlanma: ['Yuvarlanma direnci', 'Lastiğin ezilip düzelmesinden doğan direnç: Crr·m·g. Hızdan neredeyse bağımsızdır.'],
  esdegerkutle: ['Eşdeğer kütle', 'Araç kütlesine, dönen parçaların (tekerlek, motor, dişliler) ataletinin eklenmiş hali. Düşük viteste daha büyüktür.'],
  agirliktransferi: ['Ağırlık transferi', 'Hızlanırken ağırlığın arka aksa, frenlerken ön aksa kayması. Önden çekişte kalkışta çekişi azaltır.'],
  ivme: ['İvme', 'Hızın değişim hızı (m/s²). a = Net kuvvet / kütle.'],
};

// [[anahtar]] veya [[anahtar|metin]] işaretlerini açıklamalı <span>'lara çevirir (HTML döndürür).
function rich(text) {
  return text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, key, label) => {
    const entry = GLOSSARY[key];
    const shown = label || (entry ? entry[0] : key);
    if (!entry) return shown;
    return `<span class="term" data-term="${key}" tabindex="0">${shown}</span>`;
  });
}

};
__defs["src/ui/tooltip.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "initTooltips", { enumerable: true, get: () => initTooltips });
// Sözlük terimlerinin üzerine gelince (veya dokununca) açıklama balonu gösterir.
const { GLOSSARY } = __require("data/glossary.js");

function initTooltips() {
  const tip = document.getElementById('tooltip');
  let current = null;

  const show = (el) => {
    const entry = GLOSSARY[el.dataset.term];
    if (!entry) return;
    current = el;
    tip.innerHTML = `<b>${entry[0]}</b>${entry[1]}`;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.bottom + 8;
    if (y + th > window.innerHeight - 8) y = r.top - th - 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  };
  const hide = () => {
    current = null;
    tip.hidden = true;
  };

  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) show(el);
    else if (current) hide();
  });
  document.addEventListener('focusin', (e) => {
    if (e.target.classList && e.target.classList.contains('term')) show(e.target);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) show(el);
    else hide();
  });
  window.addEventListener('scroll', hide, { passive: true });
}

};
__defs["src/ui/components.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "approxNote", { enumerable: true, get: () => approxNote });
Object.defineProperty(__exports, "pageHeader", { enumerable: true, get: () => pageHeader });
Object.defineProperty(__exports, "card", { enumerable: true, get: () => card });
Object.defineProperty(__exports, "infoBox", { enumerable: true, get: () => infoBox });
Object.defineProperty(__exports, "slider", { enumerable: true, get: () => slider });
Object.defineProperty(__exports, "segmented", { enumerable: true, get: () => segmented });
Object.defineProperty(__exports, "button", { enumerable: true, get: () => button });
Object.defineProperty(__exports, "statRow", { enumerable: true, get: () => statRow });
Object.defineProperty(__exports, "timeControls", { enumerable: true, get: () => timeControls });
Object.defineProperty(__exports, "legend", { enumerable: true, get: () => legend });
// Tekrar kullanılan arayüz bileşenleri (kaydırıcı, düğme grubu, kart, istatistik satırı...).
const { h, setText } = __require("src/core/dom.js");
const { rich } = __require("data/glossary.js");

function approxNote(text = 'Yaklaşık (temsili) değerler') {
  return h('span', { class: 'approx-note', title: 'Veriler gerçeğe yakın ama temsili değerlerdir; belirli bir aracın resmi verisi değildir.' }, '≈ ', text);
}

function pageHeader({ crumbs, title, desc }) {
  return h('header', { class: 'page-header' },
    h('div', null,
      crumbs ? h('div', { class: 'crumbs' }, crumbs) : null,
      h('h1', null, title),
      desc ? h('p', { html: rich(desc) }) : null),
    approxNote());
}

function card({ title, hint, cls = '' } = {}, ...children) {
  return h('section', { class: `card ${cls}` },
    title ? h('div', { class: 'card-title' }, h('h2', { html: rich(title) }), hint ? h('span', { class: 'hint', html: rich(hint) }) : null) : null,
    ...children);
}

function infoBox(text, cls = '') {
  return h('div', { class: `info ${cls}`, html: rich(text) });
}

// Kaydırıcı. format: değeri ekranda göstermek için fonksiyon.
function slider({ label, min, max, step = 1, value, format = v => String(v), onInput, id }) {
  const valEl = h('span', { class: 'val' }, format(value));
  const input = h('input', { type: 'range', min, max, step, value, id, 'aria-label': label.replace(/\[\[|\]\]|\|[^\]]*/g, '') });
  const el = h('div', { class: 'ctrl' }, h('label', null, h('span', { html: rich(label) }), valEl), input);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    setText(valEl, format(v));
    if (onInput) onInput(v);
  });
  return {
    el,
    input,
    get value() { return Number(input.value); },
    set(v, silent = true) {
      input.value = v;
      setText(valEl, format(Number(input.value)));
      if (!silent && onInput) onInput(Number(input.value));
    },
    setMax(m) { input.max = m; },
    setMin(m) { input.min = m; },
  };
}

// Seçenek düğmeleri (tek seçim).
function segmented({ options, value, onChange, label }) {
  const buttons = options.map(o => {
    const b = h('button', { type: 'button', title: o.title || '' }, o.label);
    b.addEventListener('click', () => { api.set(o.value); if (onChange) onChange(o.value); });
    return { o, b };
  });
  const seg = h('div', { class: 'seg', role: 'group' }, buttons.map(x => x.b));
  const el = label ? h('div', { class: 'ctrl', style: { flex: '0 1 auto', minWidth: '0' } }, h('span', { class: 'lbl', html: rich(label) }), seg) : seg;
  const api = {
    el,
    value,
    set(v) {
      api.value = v;
      buttons.forEach(x => x.b.classList.toggle('on', x.o.value === v));
    },
  };
  api.set(value);
  return api;
}

function button(label, onClick, cls = '') {
  const b = h('button', { type: 'button', class: `btn ${cls}` }, label);
  b.addEventListener('click', onClick);
  return b;
}

// İstatistik kutuları: items = [{ key, label, unit }]
function statRow(items) {
  const map = {};
  const el = h('div', { class: 'stat-row' }, items.map(it => {
    const v = h('span', { class: 'v' }, '—');
    map[it.key] = v;
    return h('div', { class: 'stat', title: it.title || '' },
      h('div', { class: 'k', html: rich(it.label) }), v, it.unit ? h('span', { class: 'u' }, it.unit) : null);
  }));
  return { el, set(key, text) { if (map[key]) setText(map[key], text); } };
}

// Zaman kontrolü: duraklat, yavaş çekim seçimi, isteğe bağlı adım düğmeleri.
function timeControls({ speeds, speed, onSpeed, paused = false, onPause, steps = [] }) {
  const pauseBtn = button(paused ? '▶ Devam' : '⏸ Duraklat', () => {
    api.paused = !api.paused;
    pauseBtn.textContent = api.paused ? '▶ Devam' : '⏸ Duraklat';
    if (onPause) onPause(api.paused);
  }, 'primary');
  const seg = segmented({ options: speeds, value: speed, onChange: onSpeed });
  const stepBtns = steps.map(s => button(s.label, s.onClick));
  const el = h('div', { class: 'ctrl', style: { flex: '2 1 380px' } },
    h('span', { class: 'lbl' }, 'Zaman (yavaş çekim / adım adım)'),
    h('div', { class: 'btn-row' }, pauseBtn, seg.el, ...stepBtns));
  const api = {
    el,
    paused,
    setPaused(p) {
      api.paused = p;
      pauseBtn.textContent = p ? '▶ Devam' : '⏸ Duraklat';
    },
    setSpeed(v) { seg.set(v); },
  };
  return api;
}

// Renk açıklaması: items = [[renk, metin], ...]
function legend(items) {
  return h('div', { class: 'legend' }, items.map(([c, t]) => h('span', null, h('i', { style: { background: c } }), t)));
}

};
__defs["src/ui/pages/home.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createHomePage", { enumerable: true, get: () => createHomePage });
// Başlangıç sayfası: ne yapılabileceğini ve nereden başlanacağını anlatır.
const { h } = __require("src/core/dom.js");
const { pageHeader, card, infoBox } = __require("src/ui/components.js");
const { rich } = __require("data/glossary.js");

function createHomePage() {
  return {
    title: 'Başlangıç',
    mount(root) {
      root.appendChild(pageHeader({
        crumbs: 'Hoş geldin',
        title: 'Motor & Şanzıman Simülatörü',
        desc: 'Bir otomobilin motorunun ve şanzımanının nasıl çalıştığını, gerçek fizik formülleriyle hesaplanan ' +
          'canlı bir simülasyonla keşfet. Altı noktalı çizgili kelimelerin ([[tork]] gibi) üzerine gelirsen kısa açıklama görürsün.',
      }));
      const items = [
        ['#/motor/14tsi', '1 · MOTOR', 'Pistonlar, [[biyel]], [[krank]] ve [[supap|supaplar]]; [[dortzaman]] adım adım. ' +
          '[[pv]], tork/güç eğrileri ve [[atesleme]]. 8 içten yanmalı motor + elektrik motoru.'],
        ['#/sanziman/manuel', '2 · ŞANZIMAN', 'Manuel: [[debriyaj]], dişliler, [[senkromec]], [[diferansiyel]]. ' +
          'Otomatik: [[torkkonvertoru]], [[planet]], kavramalar ve hidrolik mantık.'],
        ['#/birlikte', '3 · BİRLİKTE', 'Seçtiğin motor + şanzıman + araç: gaz, fren, debriyaj ve vitesle sür; ' +
          'tork eğrisinin ve vites oranlarının ivmeyi nasıl belirlediğini gör.'],
      ];
      root.appendChild(h('div', { class: 'home-cards' }, items.map(([href, t, d]) =>
        h('a', { href }, card({ title: t }, h('p', { html: rich(d) }))))));
      root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
        card({ title: 'Nasıl kullanılır?' },
          infoBox('Soldaki menüden bir bölüm seç. Her sayfada kaydırıcılarla [[devir]] ve gaz verebilir, ' +
            '<b>⏸ Duraklat</b> ve yavaş çekim düğmeleriyle hareketi inceleyebilirsin. ' +
            'Grafiklerdeki nokta, simülasyonun o anki durumunu gösterir.')),
        card({ title: 'Doğruluk hakkında' },
          infoBox('Hesaplar gerçek formüllere dayanır: krank-biyel kinematiği, [[politropik]] sıkıştırma, ' +
            '[[wiebe]] yanma modeli, tork-güç ilişkisi, dişli oranları ve araç dinamiği. Motor ve araç verileri ' +
            '<b>gerçeğe yakın temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir. ' +
            'Ayrıntılar: <a href="#/formuller">Formüller ve varsayımlar</a>.', 'warn'))));
    },
  };
}

};
__defs["src/ui/pages/glossary.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createGlossaryPage", { enumerable: true, get: () => createGlossaryPage });
// Sözlük sayfası: tüm terimler alfabetik.
const { h } = __require("src/core/dom.js");
const { pageHeader, card } = __require("src/ui/components.js");
const { GLOSSARY } = __require("data/glossary.js");

function createGlossaryPage() {
  return {
    title: 'Sözlük',
    mount(root) {
      root.appendChild(pageHeader({ crumbs: 'Yardım', title: 'Sözlük', desc: 'Simülatörde geçen terimlerin kısa açıklamaları.' }));
      const search = h('input', { type: 'search', placeholder: 'Terim ara…', style: { width: '100%', padding: '8px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '8px' } });
      const entries = Object.values(GLOSSARY).sort((a, b) => a[0].localeCompare(b[0], 'tr'));
      const dl = h('dl', { class: 'glossary-list' });
      const render = () => {
        const q = search.value.trim().toLocaleLowerCase('tr');
        dl.innerHTML = '';
        entries.filter(([t, d]) => !q || t.toLocaleLowerCase('tr').includes(q) || d.toLocaleLowerCase('tr').includes(q))
          .forEach(([t, d]) => { dl.appendChild(h('dt', null, t)); dl.appendChild(h('dd', null, d)); });
      };
      search.addEventListener('input', render);
      render();
      root.appendChild(card({ title: `${entries.length} terim` }, search, dl));
    },
  };
}

};
__defs["src/ui/pages/placeholder.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createPlaceholderPage", { enumerable: true, get: () => createPlaceholderPage });
// Henüz hazırlanmamış sayfalar için yer tutucu.
const { h } = __require("src/core/dom.js");
const { pageHeader } = __require("src/ui/components.js");

function createPlaceholderPage({ crumbs, title, desc, note }) {
  return {
    title,
    mount(root) {
      root.appendChild(pageHeader({ crumbs, title, desc }));
      root.appendChild(h('div', { class: 'placeholder' }, note || 'Bu bölüm hazırlanıyor.'));
    },
  };
}

};
__defs["src/core/canvas.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createCanvas", { enumerable: true, get: () => createCanvas });
// Canvas yardımcısı: yüksek çözünürlüklü ekranlar (devicePixelRatio) ve boyut değişimi.
const { h } = __require("src/core/dom.js");

// Bir kapsayıcı içinde canvas oluşturur. aspect: genişlik/yükseklik oranı (ör. 16/9)
// veya { height: px } sabit yükseklik. Dönen nesnenin width/height değerleri CSS pikselidir.
function createCanvas(parent, { aspect = 16 / 9, height = null, minHeight = 160, maxHeight = 2000 } = {}) {
  const wrap = h('div', { class: 'canvas-wrap' });
  const canvas = h('canvas');
  wrap.appendChild(canvas);
  parent.appendChild(wrap);
  const ctx = canvas.getContext('2d');
  const view = { canvas, ctx, wrap, width: 300, height: 150, dpr: 1, version: 0 };

  const resize = () => {
    const w = Math.max(50, wrap.clientWidth);
    let hh = height ?? w / aspect;
    hh = Math.max(minHeight, Math.min(maxHeight, hh));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(w - view.width) < 0.5 && Math.abs(hh - view.height) < 0.5 && dpr === view.dpr) return;
    view.width = w;
    view.height = hh;
    view.dpr = dpr;
    wrap.style.height = `${hh}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hh * dpr);
    view.version++;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  view.resize = resize;
  view.destroy = () => ro.disconnect();
  // Çizime başlamadan çağır: ölçeği ayarlar ve temizler.
  view.begin = (bg = null) => {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, view.width, view.height);
    } else {
      ctx.clearRect(0, 0, view.width, view.height);
    }
    return ctx;
  };
  return view;
}

};
__defs["src/core/format.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "fmt", { enumerable: true, get: () => fmt });
Object.defineProperty(__exports, "fmtRatio", { enumerable: true, get: () => fmtRatio });
// Türkçe sayı biçimlendirme (ondalık ayırıcı virgül, binlik ayırıcı nokta).

function fmt(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  const s = Math.abs(value).toFixed(digits);
  const [int, dec] = s.split('.');
  const intGrouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 && Number(s) !== 0 ? '−' : '';
  return sign + intGrouped + (dec ? ',' + dec : '');
}

// Oran gösterimi: 3,77:1
function fmtRatio(r, digits = 2) {
  return `${fmt(r, digits)}:1`;
}

};
__defs["src/core/math.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "clamp", { enumerable: true, get: () => clamp });
Object.defineProperty(__exports, "lerp", { enumerable: true, get: () => lerp });
Object.defineProperty(__exports, "degToRad", { enumerable: true, get: () => degToRad });
Object.defineProperty(__exports, "radToDeg", { enumerable: true, get: () => radToDeg });
Object.defineProperty(__exports, "wrap", { enumerable: true, get: () => wrap });
Object.defineProperty(__exports, "rpmToRadS", { enumerable: true, get: () => rpmToRadS });
Object.defineProperty(__exports, "radSToRpm", { enumerable: true, get: () => radSToRpm });
Object.defineProperty(__exports, "interp1", { enumerable: true, get: () => interp1 });
Object.defineProperty(__exports, "solveLinear", { enumerable: true, get: () => solveLinear });
Object.defineProperty(__exports, "approach", { enumerable: true, get: () => approach });
Object.defineProperty(__exports, "TAU", { enumerable: true, get: () => TAU });
Object.defineProperty(__exports, "G", { enumerable: true, get: () => G });
Object.defineProperty(__exports, "P_ATM", { enumerable: true, get: () => P_ATM });
// Genel matematik yardımcıları (DOM'suz).

const TAU = Math.PI * 2;
const G = 9.81; // yerçekimi ivmesi [m/s²]
const P_ATM = 101325; // atmosfer basıncı [Pa]

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function degToRad(d) {
  return (d * Math.PI) / 180;
}

function radToDeg(r) {
  return (r * 180) / Math.PI;
}

// Açıyı [0, period) aralığına getirir.
function wrap(x, period) {
  const r = x % period;
  return r < 0 ? r + period : r;
}

// d/dk (devir/dakika) ↔ rad/s
function rpmToRadS(rpm) {
  return (rpm * TAU) / 60;
}

function radSToRpm(w) {
  return (w * 60) / TAU;
}

// Parçalı doğrusal ara değerleme. table: [[x0, y0], [x1, y1], ...] (x artan)
function interp1(table, x) {
  const n = table.length;
  if (x <= table[0][0]) return table[0][1];
  if (x >= table[n - 1][0]) return table[n - 1][1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid][0] <= x) lo = mid;
    else hi = mid;
  }
  const [x0, y0] = table[lo];
  const [x1, y1] = table[hi];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// Gauss eleme ile A·x = b çözümü (kısmi pivotlama). A: n×n dizi, b: n.
// Tekil (çözümsüz/belirsiz) sistemde null döner.
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Birinci dereceden gecikme (alçak geçiren filtre) adımı: hedefe τ zaman sabitiyle yaklaşır.
function approach(current, target, tau, dt) {
  if (tau <= 0) return target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

};
__defs["src/render/chart.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "Chart", { enumerable: true, get: () => Chart });
Object.defineProperty(__exports, "COLORS", { enumerable: true, get: () => COLORS });
// Hafif çizgi grafik bileşeni (Canvas 2D). Statik katman (eksenler + eğriler) önbelleğe alınır,
// her karede yalnızca hareketli işaretçiler çizilir.
const { fmt } = __require("src/core/format.js");

const COLORS = {
  grid: 'rgba(139,152,165,0.14)',
  axis: 'rgba(139,152,165,0.55)',
  text: '#8b98a5',
  textStrong: '#e6edf3',
  bg: '#0f151d',
};

function niceStep(range, target) {
  const raw = range / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const s = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10;
  return s * mag;
}

class Chart {
  // view: createCanvas() çıktısı
  constructor(view, opts) {
    this.view = view;
    this.o = {
      xLabel: '', yLabel: '', y2Label: '',
      xMin: 0, xMax: 1, yMin: 0, yMax: 1, y2Min: null, y2Max: null,
      logX: false, logY: false,
      xTicks: null, xTickFormat: v => fmt(v, 0), yTickFormat: v => fmt(v, 0), y2TickFormat: v => fmt(v, 0),
      pad: { l: 52, r: 16, t: 14, b: 36 },
      ...opts,
    };
    if (this.o.y2Min !== null && opts.pad === undefined) this.o.pad = { ...this.o.pad, r: 52 };
    this.cache = document.createElement('canvas');
    this.cacheKey = null;
  }

  set(opts) { Object.assign(this.o, opts); }

  get plot() {
    const { pad } = this.o;
    return { x: pad.l, y: pad.t, w: this.view.width - pad.l - pad.r, h: this.view.height - pad.t - pad.b };
  }

  tx(x) {
    const { xMin, xMax, logX } = this.o;
    const p = this.plot;
    const t = logX ? (Math.log(x) - Math.log(xMin)) / (Math.log(xMax) - Math.log(xMin)) : (x - xMin) / (xMax - xMin);
    return p.x + t * p.w;
  }

  ty(y, axis2 = false) {
    const p = this.plot;
    const lo = axis2 ? this.o.y2Min : this.o.yMin;
    const hi = axis2 ? this.o.y2Max : this.o.yMax;
    const t = this.o.logY && !axis2 ? (Math.log(y) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (y - lo) / (hi - lo);
    return p.y + p.h - t * p.h;
  }

  frame(ctx) {
    const o = this.o;
    const p = this.plot;
    ctx.save();
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    // X ızgarası
    const xt = o.xTicks || this.ticks(o.xMin, o.xMax, Math.max(3, Math.floor(p.w / 70)), o.logX);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const v of xt) {
      const x = Math.round(this.tx(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(x, p.y + p.h); ctx.stroke();
      ctx.fillText(o.xTickFormat(v), x, p.y + p.h + 4);
    }
    // Y ızgarası
    const yt = this.ticks(o.yMin, o.yMax, Math.max(3, Math.floor(p.h / 40)), o.logY);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const v of yt) {
      const y = Math.round(this.ty(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x + p.w, y); ctx.stroke();
      ctx.fillText(o.yTickFormat(v), p.x - 5, y);
    }
    if (o.y2Min !== null) {
      ctx.textAlign = 'left';
      const y2t = this.ticks(o.y2Min, o.y2Max, Math.max(3, Math.floor(p.h / 40)), false);
      for (const v of y2t) ctx.fillText(o.y2TickFormat(v), p.x + p.w + 5, this.ty(v, true));
    }
    // Eksen çizgileri
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath();
    ctx.moveTo(p.x + 0.5, p.y); ctx.lineTo(p.x + 0.5, p.y + p.h + 0.5); ctx.lineTo(p.x + p.w, p.y + p.h + 0.5);
    ctx.stroke();
    // Eksen adları
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(o.xLabel, p.x + p.w / 2, this.view.height - 2);
    ctx.save();
    ctx.translate(12, p.y + p.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'middle';
    ctx.fillText(o.yLabel, 0, 0);
    ctx.restore();
    if (o.y2Label) {
      ctx.save();
      ctx.translate(this.view.width - 10, p.y + p.h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textBaseline = 'middle';
      ctx.fillText(o.y2Label, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  ticks(lo, hi, target, log) {
    if (log) {
      const out = [];
      for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) {
        for (const m of [1, 2, 5]) {
          const v = m * 10 ** e;
          if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v);
        }
      }
      return out;
    }
    const step = niceStep(hi - lo, target);
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }

  clip(ctx) {
    const p = this.plot;
    ctx.beginPath();
    ctx.rect(p.x, p.y - 2, p.w + 1, p.h + 4);
    ctx.clip();
  }

  // xs, ys: diziler. opts: { color, width, dash, axis2, fill, alpha }
  line(ctx, xs, ys, { color = '#4fb3ff', width = 2, dash = null, axis2 = false, fill = null, alpha = 1 } = {}) {
    ctx.save();
    this.clip(ctx);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < xs.length; i++) {
      const X = this.tx(xs[i]);
      const Y = this.ty(ys[i], axis2);
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    if (fill) {
      ctx.lineTo(this.tx(xs[xs.length - 1]), this.ty(axis2 ? this.o.y2Min : Math.max(this.o.yMin, 0), axis2));
      ctx.lineTo(this.tx(xs[0]), this.ty(axis2 ? this.o.y2Min : Math.max(this.o.yMin, 0), axis2));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
  }

  hline(ctx, y, { color = COLORS.axis, dash = [4, 4], label = '', axis2 = false } = {}) {
    const p = this.plot;
    const Y = this.ty(y, axis2);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(p.x, Y); ctx.lineTo(p.x + p.w, Y); ctx.stroke();
    if (label) {
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, p.x + p.w - 4, Y - 2);
    }
    ctx.restore();
  }

  vline(ctx, x, { color = COLORS.axis, dash = [4, 4], label = '', width = 1 } = {}) {
    const p = this.plot;
    const X = this.tx(x);
    if (X < p.x - 1 || X > p.x + p.w + 1) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(X, p.y); ctx.lineTo(X, p.y + p.h); ctx.stroke();
    if (label) {
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(label, X + 3, p.y + 2);
    }
    ctx.restore();
  }

  band(ctx, x0, x1, color) {
    const p = this.plot;
    const a = Math.max(p.x, this.tx(x0));
    const b = Math.min(p.x + p.w, this.tx(x1));
    if (b <= a) return;
    ctx.fillStyle = color;
    ctx.fillRect(a, p.y, b - a, p.h);
  }

  marker(ctx, x, y, { color = '#fff', r = 5, label = '', axis2 = false, ring = '#0d1117' } = {}) {
    const X = this.tx(x);
    const Y = this.ty(y, axis2);
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = ring;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (label) {
      ctx.font = '600 11px system-ui, sans-serif';
      const p = this.plot;
      const w = ctx.measureText(label).width;
      let lx = X + 8;
      if (lx + w > p.x + p.w) lx = X - 8 - w;
      let ly = Y - 10;
      if (ly < p.y + 8) ly = Y + 14;
      ctx.fillStyle = 'rgba(13,17,23,0.85)';
      ctx.fillRect(lx - 3, ly - 8, w + 6, 16);
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }

  text(ctx, str, x, y, { color = COLORS.text, align = 'left', baseline = 'top', font = '11px system-ui, sans-serif' } = {}) {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // Statik katmanı (key değişince) önbelleğe çizer, sonra dinamik katmanı ekler.
  render(key, drawStatic, drawDynamic) {
    const v = this.view;
    const fullKey = `${key}|${v.version}`;
    if (fullKey !== this.cacheKey) {
      this.cache.width = v.canvas.width;
      this.cache.height = v.canvas.height;
      const c = this.cache.getContext('2d');
      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      c.fillStyle = COLORS.bg;
      c.fillRect(0, 0, v.width, v.height);
      this.frame(c);
      drawStatic(c);
      this.cacheKey = fullKey;
    }
    const ctx = v.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.cache, 0, 0);
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    if (drawDynamic) drawDynamic(ctx);
  }
}

};
__defs["src/render/gauge.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawGauge", { enumerable: true, get: () => drawGauge });
// Yuvarlak gösterge (devir saati, hız göstergesi, turbo basınç göstergesi).
const { fmt } = __require("src/core/format.js");
const { clamp } = __require("src/core/math.js");

// opts: { min, max, value, redFrom, majorStep, minorStep, label, unit, valueText, scaleDiv, color }
function drawGauge(ctx, cx, cy, rIn, opts) {
  const r = Math.max(12, rIn);
  const {
    min, max, value, redFrom = null, majorStep, minorStep = majorStep / 5,
    label = '', unit = '', valueText = null, scaleDiv = 1, color = '#4fb3ff', tickFormat = null,
  } = opts;
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  const ang = v => a0 + ((clamp(v, min, max) - min) / (max - min)) * (a1 - a0);
  ctx.save();
  // Gövde
  const grd = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#1c2633');
  grd.addColorStop(1, '#0d131b');
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a3544';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Kırmızı bölge
  if (redFrom !== null) {
    ctx.strokeStyle = 'rgba(255,92,92,0.85)';
    ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, ang(redFrom), a1); ctx.stroke();
  }
  // Değer yayı
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, a0, ang(value)); ctx.stroke();
  ctx.globalAlpha = 1;
  // Çentikler
  ctx.strokeStyle = '#8b98a5';
  for (let v = min; v <= max + 1e-9; v += minorStep) {
    const a = ang(v);
    const major = Math.abs((v - min) / majorStep - Math.round((v - min) / majorStep)) < 1e-6;
    const r0 = major ? r * 0.72 : r * 0.78;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = redFrom !== null && v >= redFrom ? '#ff7b7b' : '#c9d4df';
      ctx.font = `600 ${Math.max(9, r * 0.13)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const t = tickFormat ? tickFormat(v) : fmt(v / scaleDiv, 0);
      ctx.fillText(t, cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58);
    }
  }
  // İbre
  const a = ang(value);
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = Math.max(2, r * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2); ctx.fill();
  // Yazılar
  ctx.fillStyle = '#e6edf3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(11, r * 0.2)}px system-ui, sans-serif`;
  ctx.fillText(valueText ?? fmt(value, 0), cx, cy + r * 0.42);
  ctx.fillStyle = '#8b98a5';
  ctx.font = `${Math.max(9, r * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(unit, cx, cy + r * 0.62);
  ctx.fillText(label, cx, cy - r * 0.3);
  ctx.restore();
}

};
__defs["src/engine/kinematics.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "engineGeometry", { enumerable: true, get: () => engineGeometry });
Object.defineProperty(__exports, "pistonPosition", { enumerable: true, get: () => pistonPosition });
Object.defineProperty(__exports, "pistonDxDTheta", { enumerable: true, get: () => pistonDxDTheta });
Object.defineProperty(__exports, "pistonD2xDTheta2", { enumerable: true, get: () => pistonD2xDTheta2 });
Object.defineProperty(__exports, "cylinderVolume", { enumerable: true, get: () => cylinderVolume });
Object.defineProperty(__exports, "conrodAngle", { enumerable: true, get: () => conrodAngle });
Object.defineProperty(__exports, "pistonVelocity", { enumerable: true, get: () => pistonVelocity });
Object.defineProperty(__exports, "meanPistonSpeed", { enumerable: true, get: () => meanPistonSpeed });
Object.defineProperty(__exports, "gasTorque", { enumerable: true, get: () => gasTorque });
Object.defineProperty(__exports, "inertiaTorque", { enumerable: true, get: () => inertiaTorque });
// Krank-biyel mekanizması kinematiği (DOM'suz).
// θ: krank açısı [rad], ÜÖN'den itibaren. r = strok/2 (krank yarıçapı), l = biyel boyu, λ = r/l.
//   Piston yolu (ÜÖN'den aşağı):  x(θ) = r(1 − cosθ) + l − √(l² − r²·sin²θ)
//   dx/dθ = r·sinθ + r²·sinθ·cosθ / √(l² − r²·sin²θ)
//   Hacim: V(θ) = Vc + A·x(θ),  Vc = Vd / (ε − 1)
//   Gaz kuvvetinden krank torku (sanal iş): T = F · dx/dθ

function engineGeometry(engine) {
  const bore = engine.bore / 1000;
  const stroke = engine.stroke / 1000;
  const l = engine.conrod / 1000;
  const r = stroke / 2;
  const area = (Math.PI * bore * bore) / 4;
  const vd = area * stroke; // tek silindir süpürme hacmi [m³]
  const vc = vd / (engine.compressionRatio - 1); // yanma odası (ölü) hacim [m³]
  // İleri-geri giden kütle (piston + pim + segman + biyelin ~1/3'ü) — çapın küpüyle ölçeklenen tahmin
  const mRec = 1.5e-6 * engine.bore ** 3 * (engine.type === 'diesel' ? 1.3 : 1);
  return {
    bore, stroke, r, l, lambda: r / l, area, vd, vc,
    vdTotal: vd * engine.cylinders,
    cylinders: engine.cylinders,
    mRec,
  };
}

function pistonPosition(g, theta) {
  const s = Math.sin(theta);
  return g.r * (1 - Math.cos(theta)) + g.l - Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

function pistonDxDTheta(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return g.r * s + (g.r * g.r * s * c) / Math.sqrt(g.l * g.l - g.r * g.r * s * s);
}

function pistonD2xDTheta2(g, theta) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const S = Math.sqrt(g.l * g.l - g.r * g.r * s * s);
  const r2 = g.r * g.r;
  return g.r * c + (r2 * Math.cos(2 * theta)) / S + (r2 * r2 * s * s * c * c) / (S * S * S);
}

function cylinderVolume(g, theta) {
  return g.vc + g.area * pistonPosition(g, theta);
}

// Biyel açısı β (silindir eksenine göre): sinβ = λ·sinθ
function conrodAngle(g, theta) {
  return Math.asin(g.lambda * Math.sin(theta));
}

// Piston hızı [m/s] (ω sabitken): v = ω · dx/dθ
function pistonVelocity(g, theta, omega) {
  return omega * pistonDxDTheta(g, theta);
}

// Ortalama piston hızı [m/s] = 2 · strok · n/60
function meanPistonSpeed(g, rpm) {
  return (2 * g.stroke * rpm) / 60;
}

// Silindir basıncından (Pa) krank torku [Nm]. pCase: karter basıncı.
function gasTorque(g, theta, pressure, pCase = 101325) {
  return (pressure - pCase) * g.area * pistonDxDTheta(g, theta);
}

// İleri-geri giden kütlenin atalet torku [Nm] (ω sabit): F = −m·a, a = ω²·d²x/dθ²
function inertiaTorque(g, theta, omega) {
  return -g.mRec * omega * omega * pistonD2xDTheta2(g, theta) * pistonDxDTheta(g, theta);
}

};
__defs["src/engine/valves.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "valveLift", { enumerable: true, get: () => valveLift });
Object.defineProperty(__exports, "intakeLift", { enumerable: true, get: () => intakeLift });
Object.defineProperty(__exports, "exhaustLift", { enumerable: true, get: () => exhaustLift });
Object.defineProperty(__exports, "camRise", { enumerable: true, get: () => camRise });
// Supap zamanlaması ve kalkma eğrisi (DOM'suz).
// Açılar çevrim açısı α cinsinden: emme ivo→ivc, egzoz evo→evc (720'yi aşabilir, sarılır).
// Kalkma profili: L · sin²(π·t), t = (α − açılma) / süre  (yumuşak kam profili yaklaşımı)
const { wrap } = __require("src/core/math.js");

function valveLift(alpha, open, close, maxLift) {
  const dur = close - open;
  const t = wrap(alpha - open, 720) / dur;
  if (t < 0 || t > 1) return 0;
  const s = Math.sin(Math.PI * t);
  return maxLift * s * s;
}

function intakeLift(valves, alpha) {
  return valveLift(alpha, valves.ivo, valves.ivc, valves.intakeLift);
}

function exhaustLift(valves, alpha) {
  return valveLift(alpha, valves.evo, valves.evc, valves.exhaustLift);
}

// Kam profili: kam burnuna göre açı ψ (kam derecesi) için yarıçap artışı.
// Eksantrik krankın yarı hızında döndüğünden kam açısı = α/2 ve süre kam derecesinde dur/2'dir.
function camRise(psiDeg, durationCrankDeg, maxLift) {
  const half = durationCrankDeg / 4; // kam derecesinde yarım süre
  if (Math.abs(psiDeg) >= half) return 0;
  const c = Math.cos((Math.PI * psiDeg) / (2 * half));
  return maxLift * c * c;
}

};
__defs["src/engine/cycle.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "indicatedEfficiency", { enumerable: true, get: () => indicatedEfficiency });
Object.defineProperty(__exports, "trappedAirMass", { enumerable: true, get: () => trappedAirMass });
Object.defineProperty(__exports, "wiebe", { enumerable: true, get: () => wiebe });
Object.defineProperty(__exports, "wiebeRate", { enumerable: true, get: () => wiebeRate });
Object.defineProperty(__exports, "computeCycle", { enumerable: true, get: () => computeCycle });
Object.defineProperty(__exports, "pressureAt", { enumerable: true, get: () => pressureAt });
Object.defineProperty(__exports, "burnFraction", { enumerable: true, get: () => burnFraction });
Object.defineProperty(__exports, "N_COMPRESSION", { enumerable: true, get: () => N_COMPRESSION });
Object.defineProperty(__exports, "N_EXPANSION", { enumerable: true, get: () => N_EXPANSION });
Object.defineProperty(__exports, "R_AIR", { enumerable: true, get: () => R_AIR });
Object.defineProperty(__exports, "T_INTAKE", { enumerable: true, get: () => T_INTAKE });
Object.defineProperty(__exports, "LHV", { enumerable: true, get: () => LHV });
Object.defineProperty(__exports, "AFR_STOICH", { enumerable: true, get: () => AFR_STOICH });
// Tek bölgeli (single-zone) termodinamik çevrim modeli (DOM'suz).
// Bir silindirin 720°lik çevrimi boyunca basıncı hesaplar:
//  - Emme (0 → IVC): basınç = emme manifoldu basıncı (MAP)
//  - Sıkıştırma + yanma + genleşme (IVC → EVO): birinci yasa diferansiyel denklemi
//        dP/dα = −n·(P/V)·dV/dα + (n − 1)/V · dQ/dα
//    Isı salınımı yoksa bu, politropik P·Vⁿ = sabit eğrisini verir.
//    n: sıkıştırmada 1,33 → yanma ilerledikçe genleşmede 1,29 (yanmış gaz + ısı kaybı)
//  - Yanma: Wiebe fonksiyonu  xb = 1 − exp(−a·((α − α0)/Δα)^(m+1))
//  - Egzoz supabı açılınca (EVO → AÖN) üstel "boşalma" ile egzoz basıncına iner, egzoz zamanında sabit.
// Denklem P ve Q'ya göre doğrusal olduğundan çevrim işi W(Q) doğrusaldır; bu sayede istenen
// ortalama basınca (IMEP) ulaşmak için gereken ısı Q tek adımda bulunur (kalibrasyon).
const { degToRad } = __require("src/core/math.js");
const { cylinderVolume, pistonDxDTheta } = __require("src/engine/kinematics.js");

const N_COMPRESSION = 1.33;
const N_EXPANSION = 1.29;
const R_AIR = 287; // hava gaz sabiti [J/(kg·K)]
const T_INTAKE = 320; // supap kapanışında dolgu sıcaklığı [K] (ara soğutucu sonrası + artık gaz)
const LHV = { si: 43.0e6, diesel: 42.8e6 }; // alt ısıl değer [J/kg]
const AFR_STOICH = { si: 14.7, diesel: 14.5 }; // stokiyometrik hava/yakıt oranı

// İndike (brüt) verim varsayımı: yükle artar, düşük yükte ısı kayıpları baskın olduğundan düşer.
//   η = η_maks · IMEPg / (IMEPg + 0,8 bar)
function indicatedEfficiency(engine, imepGross) {
  if (imepGross <= 0) return 0;
  const etaMax = engine.type === 'diesel' ? 0.45 : 0.42;
  return (etaMax * imepGross) / (imepGross + 0.8e5);
}

// Supap kapanışında silindirde kalan hava kütlesi [kg] (ideal gaz).
function trappedAirMass(geo, engine, mapPa) {
  return (mapPa * cylinderVolume(geo, degToRad(engine.valves.ivc))) / (R_AIR * T_INTAKE);
}

function wiebe(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 1;
  return 1 - Math.exp(-a * t ** (m + 1));
}

function wiebeRate(alpha, start, duration, a, m) {
  if (alpha <= start) return 0;
  const t = (alpha - start) / duration;
  if (t >= 1.6) return 0;
  return ((a * (m + 1)) / duration) * t ** m * Math.exp(-a * t ** (m + 1));
}

// Ham çevrim: verilen Q [J] için basınç dizisi. step: derece.
function rawCycle(geo, engine, { mapPa, exhPa, q }, step) {
  const { valves, combustion } = engine;
  const ivc = valves.ivc;
  const evo = valves.evo;
  const a0 = 360 + combustion.soc;
  const dur = combustion.duration;
  const wa = combustion.wiebeA;
  const wm = combustion.wiebeM;
  const n = Math.round(720 / step);
  const P = new Float64Array(n + 1);
  const V = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) V[i] = cylinderVolume(geo, degToRad(i * step));

  // dP/dα (α derece)
  const deriv = (alpha, p) => {
    const th = degToRad(alpha);
    const v = cylinderVolume(geo, th);
    const dv = geo.area * pistonDxDTheta(geo, th) * (Math.PI / 180);
    const xb = wiebe(alpha, a0, dur, wa, wm);
    const nn = N_COMPRESSION + (N_EXPANSION - N_COMPRESSION) * xb;
    const dq = q * wiebeRate(alpha, a0, dur, wa, wm);
    return (-nn * p * dv) / v + ((nn - 1) * dq) / v;
  };

  let pEvo = mapPa;
  let p = mapPa;
  for (let i = 0; i <= n; i++) {
    const alpha = i * step;
    if (alpha <= ivc) {
      P[i] = mapPa;
      p = mapPa;
    } else if (alpha <= evo) {
      // RK4 ile önceki noktadan bu noktaya
      const a = alpha - step;
      const k1 = deriv(a, p);
      const k2 = deriv(a + step / 2, p + (step / 2) * k1);
      const k3 = deriv(a + step / 2, p + (step / 2) * k2);
      const k4 = deriv(a + step, p + step * k3);
      p += (step / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      P[i] = p;
      pEvo = p;
    } else if (alpha <= 540) {
      const t = (alpha - evo) / (540 - evo);
      const k = 5;
      const f = (Math.exp(-k * t) - Math.exp(-k)) / (1 - Math.exp(-k));
      P[i] = exhPa + (pEvo - exhPa) * f;
    } else {
      P[i] = exhPa;
    }
  }
  P[n] = mapPa; // çevrim başa döner
  return { P, V };
}

// İş: W = ∮P·dV (yamuk kuralı); ayrıca brüt (180–540) ve pompalama (540–720–180) kısımları.
function cycleWork(P, V, step) {
  let w = 0;
  let wGross = 0;
  const n = P.length - 1;
  for (let i = 0; i < n; i++) {
    const dw = 0.5 * (P[i] + P[i + 1]) * (V[i + 1] - V[i]);
    w += dw;
    const a = (i + 0.5) * step;
    if (a >= 180 && a < 540) wGross += dw;
  }
  return { w, wGross, wPump: w - wGross };
}

// Hedef net IMEP'e [Pa] kalibre edilmiş çevrim.
function computeCycle(geo, engine, { mapPa, exhPa, targetImep, step = 1 }) {
  const qRef = 1000;
  const c0 = rawCycle(geo, engine, { mapPa, exhPa, q: 0 }, step);
  const c1 = rawCycle(geo, engine, { mapPa, exhPa, q: qRef }, step);
  const w0 = cycleWork(c0.P, c0.V, step).w;
  const w1 = cycleWork(c1.P, c1.V, step).w;
  const perJ = (w1 - w0) / qRef;
  const q = Math.max(0, (targetImep * geo.vd - w0) / perJ);
  const P = new Float64Array(c0.P.length);
  let pMax = 0;
  let aMax = 0;
  for (let i = 0; i < P.length; i++) {
    P[i] = c0.P[i] + (q / qRef) * (c1.P[i] - c0.P[i]);
    if (P[i] > pMax) { pMax = P[i]; aMax = i * step; }
  }
  const work = cycleWork(P, c0.V, step);
  // Kapalı çevrimdeki gaz kütlesi ve sıcaklık (ideal gaz: T = P·V / (m·R))
  const ivcIdx = Math.round(engine.valves.ivc / step);
  const evoIdx = Math.round(engine.valves.evo / step);
  const mass = trappedAirMass(geo, engine, mapPa);
  let tMax = 0;
  for (let i = ivcIdx; i <= evoIdx; i++) tMax = Math.max(tMax, (P[i] * c0.V[i]) / (mass * R_AIR));
  // Yakıt enerjisi: brüt iş / indike verim (aradaki fark duvar ve egzoz kayıplarıdır)
  const fuelKey = engine.type === 'diesel' ? 'diesel' : 'si';
  const eta = indicatedEfficiency(engine, work.wGross / geo.vd);
  const qFuel = eta > 0 ? work.wGross / eta : 0;
  const fuelMass = qFuel / LHV[fuelKey];
  return {
    step,
    P,
    V: c0.V,
    q,
    qFuel,
    fuelMass,
    airMass: mass,
    lambda: fuelMass > 0 ? mass / fuelMass / AFR_STOICH[fuelKey] : Infinity,
    w: work.w,
    wGross: work.wGross,
    wPump: work.wPump,
    imep: work.w / geo.vd,
    imepGross: work.wGross / geo.vd,
    pmep: -work.wPump / geo.vd,
    pMax,
    alphaPMax: aMax,
    tMax,
    efficiency: qFuel > 0 ? work.wGross / qFuel : 0,
    mapPa,
    exhPa,
  };
}

// Dizideki α'ya karşılık gelen basınç (doğrusal ara değerleme).
function pressureAt(cycle, alpha) {
  const x = alpha / cycle.step;
  const i = Math.floor(x);
  const n = cycle.P.length - 1;
  if (i >= n) return cycle.P[n];
  if (i < 0) return cycle.P[0];
  const f = x - i;
  return cycle.P[i] * (1 - f) + cycle.P[i + 1] * f;
}

function burnFraction(engine, alpha) {
  const c = engine.combustion;
  return wiebe(alpha, 360 + c.soc, c.duration, c.wiebeA, c.wiebeM);
}

};
__defs["src/engine/firing.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "cylinderOffsets", { enumerable: true, get: () => cylinderOffsets });
Object.defineProperty(__exports, "firingInterval", { enumerable: true, get: () => firingInterval });
Object.defineProperty(__exports, "cycleAngle", { enumerable: true, get: () => cycleAngle });
Object.defineProperty(__exports, "strokeIndex", { enumerable: true, get: () => strokeIndex });
Object.defineProperty(__exports, "firingStatus", { enumerable: true, get: () => firingStatus });
Object.defineProperty(__exports, "STROKES", { enumerable: true, get: () => STROKES });
// Ateşleme sırası ve silindir fazları (DOM'suz).
// Genel krank açısı θg [derece, 0–720). Silindir 1, θg = 0'da emme ÜÖN'ündedir ve θg = 360'ta ateşlenir.
// Çevrim açısı α [0–720): 0–180 emme, 180–360 sıkıştırma, 360–540 yanma (iş), 540–720 egzoz.
const { wrap } = __require("src/core/math.js");

const STROKES = [
  { key: 'emme', name: 'Emme', color: '#3b8bff' },
  { key: 'sikistirma', name: 'Sıkıştırma', color: '#f2c230' },
  { key: 'yanma', name: 'Yanma (İş)', color: '#ff5a3c' },
  { key: 'egzoz', name: 'Egzoz', color: '#9aa5b1' },
];

// Eşit aralıklı ateşleme: sıradaki k. silindir, θg = 360 + k·(720/N)'de ateşlenir.
// Dönen: { [silindirNo]: fazKaydırma(derece) }
function cylinderOffsets(engine) {
  const n = engine.firingOrder.length;
  const interval = 720 / n;
  const offsets = {};
  engine.firingOrder.forEach((cyl, k) => { offsets[cyl] = k * interval; });
  return offsets;
}

function firingInterval(engine) {
  return 720 / engine.firingOrder.length;
}

function cycleAngle(globalDeg, offsetDeg) {
  return wrap(globalDeg - offsetDeg, 720);
}

function strokeIndex(alpha) {
  return Math.min(3, Math.floor(wrap(alpha, 720) / 180));
}

// Şu an iş zamanının başındaki (en son ateşlenen) silindir ve sıradaki silindir.
function firingStatus(engine, globalDeg) {
  const offsets = cylinderOffsets(engine);
  const interval = firingInterval(engine);
  let lastIdx = 0;
  let best = Infinity;
  engine.firingOrder.forEach((cyl, k) => {
    const since = wrap(globalDeg - (360 + offsets[cyl]), 720); // ateşlemeden beri geçen açı
    if (since < best) { best = since; lastIdx = k; }
  });
  const n = engine.firingOrder.length;
  return {
    firing: engine.firingOrder[lastIdx],
    next: engine.firingOrder[(lastIdx + 1) % n],
    sinceFire: best,
    interval,
    index: lastIdx,
  };
}

};
__defs["src/render/engineSection.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEngineSection", { enumerable: true, get: () => drawEngineSection });
Object.defineProperty(__exports, "drawCycleDial", { enumerable: true, get: () => drawCycleDial });
// Tek silindirin kesit görünümü: piston, biyel, krank mili, supaplar, eksantrik milleri,
// buji / enjektör / kızdırma bujisi, yanma odasındaki gaz ve akış okları.
// Ölçüler motor verisinden (çap, strok, biyel) gelir; çizim gerçek oranlarla yapılır.
const { degToRad, clamp, wrap } = __require("src/core/math.js");
const { pistonPosition } = __require("src/engine/kinematics.js");
const { intakeLift, exhaustLift, camRise } = __require("src/engine/valves.js");
const { burnFraction, pressureAt } = __require("src/engine/cycle.js");
const { STROKES, strokeIndex } = __require("src/engine/firing.js");
const { fmt } = __require("src/core/format.js");

const C = {
  block: '#3a4656', blockEdge: '#56657a', head: '#465466', headEdge: '#62728a',
  metal: '#b9c3cf', metalDark: '#7d8a99', steel: '#9aa7b5', crank: '#8794a3',
  water: 'rgba(80,150,255,0.10)', text: '#e6edf3', muted: '#8b98a5', label: '#c9d4df',
  intake: [59, 139, 255], compression: [242, 194, 48], burn: [255, 90, 60], hot: [255, 140, 50], exhaust: [154, 140, 130],
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));

// Çizim geometrisi (mm cinsinden, y aşağı pozitif, y=0 silindir üst yüzeyi)
function layoutMm(engine) {
  const B = engine.bore;
  const S = engine.stroke;
  const r = S / 2;
  const l = engine.conrod;
  const diesel = engine.type === 'diesel';
  const hRoof = diesel ? 0.07 * B : 0.17 * B;
  const roofAng = Math.atan(hRoof / (B / 2));
  const compH = 0.42 * B;
  const skirt = 0.32 * B;
  const wall = 0.13 * B;
  const yCrank = 0.8 + compH + l + r;
  const seatT = 0.48;
  const seatX = B / 2 - seatT * (B / 2);
  const seatY = -seatT * hRoof;
  const stemLen = 0.78 * B;
  const tappetH = 0.12 * B;
  const camR = 0.17 * B;
  const camDist = stemLen + tappetH + camR + 0.02 * B;
  const yCam = seatY - camDist * Math.cos(roofAng);
  const camX = seatX + camDist * Math.sin(roofAng);
  return {
    B, S, r, l, diesel, hRoof, roofAng, compH, skirt, wall, yCrank, seatX, seatY, stemLen, tappetH, camR, camDist, yCam, camX,
    headTop: yCam - camR - 0.2 * B,
    headSide: B / 2 + wall + 0.55 * B,
    yLinerBot: S + 0.8 + compH + skirt + 4,
    caseBot: yCrank + 1.6 * r + 0.1 * B,
  };
}

function drawEngineSection(view, engine, geo, state) {
  const { alpha, cycle, load = 1, showLabels = true, cylNo = 1 } = state;
  const ctx = view.begin('#0f151d');
  const L = layoutMm(engine);
  const W = view.width;
  const H = view.height;
  const labelSpace = showLabels ? Math.min(240, W * 0.36) : 20;
  const totalH = L.caseBot - L.headTop + 16;
  const totalW = 2 * L.headSide + 10;
  const s = Math.min((H - 70) / totalH, (W - labelSpace) / totalW);
  const ox = W / 2 + (showLabels ? 10 : 0);
  const oy = 46 + (-L.headTop + 4) * s;
  const X = x => ox + x * s;
  const Y = y => oy + y * s;

  const th = degToRad(alpha);
  const xPist = pistonPosition(geo, th) * 1000; // mm
  const yTop = xPist + 0.8;
  const yPin = yTop + L.compH;
  const pinX = L.r * Math.sin(th);
  const pinY = L.yCrank - L.r * Math.cos(th);
  const iLift = intakeLift(engine.valves, alpha);
  const eLift = exhaustLift(engine.valves, alpha);
  const xb = burnFraction(engine, alpha);
  const stroke = strokeIndex(alpha);
  const P = pressureAt(cycle, alpha);
  const anchors = {};

  // ---------- Gaz rengi ----------
  const comb = engine.combustion;
  const socA = 360 + comb.soc;
  const eoc = socA + comb.duration;
  let gas;
  let gasA = 0.5;
  if (alpha < engine.valves.ivc && alpha < 200) gas = C.intake;
  else if (alpha < socA && alpha >= 180) gas = mix(C.intake, C.compression, clamp((alpha - 180) / (socA - 180), 0, 1));
  else if (alpha < 180) gas = C.intake;
  else if (alpha < eoc) gas = C.compression; // alev ayrıca çizilir
  else if (alpha < engine.valves.evo) gas = mix(C.burn, C.exhaust, clamp((alpha - eoc) / (engine.valves.evo - eoc), 0, 1) * 0.6);
  else gas = C.exhaust;
  gasA = clamp(0.28 + 0.12 * Math.log10(Math.max(P, 2e4) / 2e4) * 2, 0.25, 0.85);

  ctx.save();
  ctx.lineJoin = 'round';

  // ---------- Karter ve blok ----------
  const caseW = L.r + 1.75 * L.r;
  ctx.fillStyle = '#18202b';
  ctx.strokeStyle = C.blockEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-(L.B / 2 + L.wall)), Y(L.yLinerBot));
  ctx.lineTo(X(-caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(-caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.quadraticCurveTo(X(-caseW), Y(L.caseBot), X(-caseW + 0.15 * L.B), Y(L.caseBot));
  ctx.lineTo(X(caseW - 0.15 * L.B), Y(L.caseBot));
  ctx.quadraticCurveTo(X(caseW), Y(L.caseBot), X(caseW), Y(L.caseBot - 0.15 * L.B));
  ctx.lineTo(X(caseW), Y(L.yLinerBot + 0.15 * L.B));
  ctx.lineTo(X(L.B / 2 + L.wall), Y(L.yLinerBot));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Yağ
  ctx.fillStyle = 'rgba(200,150,40,0.18)';
  ctx.fillRect(X(-caseW + 2), Y(L.caseBot - 0.12 * L.B), (2 * caseW - 4) * s, 0.12 * L.B * s - 2);
  anchors.karter = [X(-caseW + 0.1 * L.B), Y(L.caseBot - 0.2 * L.B)];

  // Silindir duvarları (blok)
  const bx = L.B / 2;
  for (const sg of [-1, 1]) {
    ctx.fillStyle = C.block;
    ctx.strokeStyle = C.blockEdge;
    ctx.beginPath();
    ctx.rect(X(sg > 0 ? bx : -bx - L.wall), Y(0), L.wall * s, L.yLinerBot * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.water; // su kanalı
    ctx.fillRect(X(sg > 0 ? bx + L.wall * 0.35 : -bx - L.wall * 0.65), Y(0.1 * L.B), L.wall * 0.3 * s, (L.S * 0.8) * s);
  }
  anchors.silindir = [X(-bx - L.wall / 2), Y(L.S * 0.55)];

  // ÜÖN / AÖN işaretleri
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(139,152,165,0.6)';
  ctx.lineWidth = 1;
  for (const [yy, t] of [[0.8, 'ÜÖN'], [L.S + 0.8, 'AÖN']]) {
    ctx.beginPath(); ctx.moveTo(X(bx + L.wall), Y(yy)); ctx.lineTo(X(L.headSide), Y(yy)); ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(t, X(L.headSide) - 22, Y(yy) + 2);
  }
  ctx.setLineDash([]);

  // ---------- Yanma odası gazı ----------
  const chamber = () => {
    ctx.beginPath();
    ctx.moveTo(X(-bx), Y(yTop));
    ctx.lineTo(X(-bx), Y(0));
    ctx.lineTo(X(0), Y(-L.hRoof));
    ctx.lineTo(X(bx), Y(0));
    ctx.lineTo(X(bx), Y(yTop));
    ctx.closePath();
  };
  ctx.save();
  chamber();
  ctx.fillStyle = '#0b0f14';
  ctx.fill();
  ctx.fillStyle = rgba(gas, gasA);
  ctx.fill();
  ctx.clip();
  // Alev cephesi (benzinli) veya püskürtme alevleri (dizel)
  const tipY = -L.hRoof + 2;
  if (xb > 0.001 && alpha < eoc + 10) {
    if (!L.diesel) {
      const maxR = Math.hypot(bx, yTop + L.hRoof) * 1.05;
      const rad = Math.sqrt(xb) * maxR;
      const g = ctx.createRadialGradient(X(0), Y(tipY), 0, X(0), Y(tipY), Math.max(1, rad * s));
      g.addColorStop(0, rgba([255, 230, 150], 0.95));
      g.addColorStop(0.55, rgba(C.burn, 0.85));
      g.addColorStop(0.93, rgba(C.hot, 0.75));
      g.addColorStop(1, rgba(C.hot, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(0), Y(tipY), Math.max(1, rad * s), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rgba(C.burn, 0.35 + 0.5 * xb);
      ctx.fillRect(X(-bx), Y(-L.hRoof), L.B * s, (yTop + L.hRoof) * s);
    }
  }
  ctx.restore();

  // ---------- Kanallar (emme solda, egzoz sağda) ----------
  const portColor = (lift, side) => {
    if (side === 'in') return rgba(C.intake, 0.45);
    return rgba(lift > 0 ? mix(C.hot, C.exhaust, 0.5) : C.exhaust, 0.45);
  };
  const portPath = sg => {
    const a = L.roofAng;
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const pxv = Math.cos(a);
    const pyv = sg * Math.sin(a);
    const w = 0.19 * L.B;
    const inner = [sx - sg * pxv * w, sy - sg * pyv * w]; // merkeze yakın kenar
    const outer = [sx + sg * pxv * w, sy + sg * pyv * w];
    const out = sg * L.headSide;
    const yC = sy - 0.5 * L.B; // kanal çıkış yüksekliği
    const hw = 0.13 * L.B;
    ctx.beginPath();
    ctx.moveTo(X(inner[0]), Y(inner[1]));
    ctx.bezierCurveTo(X(inner[0] + sg * 0.02 * L.B), Y(yC - 0.1 * L.B), X(sx + sg * 0.3 * L.B), Y(yC - hw), X(out), Y(yC - hw));
    ctx.lineTo(X(out), Y(yC + hw));
    ctx.bezierCurveTo(X(sx + sg * 0.45 * L.B), Y(yC + hw), X(outer[0] + sg * 0.05 * L.B), Y(sy - 0.1 * L.B), X(outer[0]), Y(outer[1]));
    ctx.closePath();
  };

  // ---------- Silindir kapağı ----------
  ctx.fillStyle = C.head;
  ctx.strokeStyle = C.headEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide), Y(0));
  ctx.lineTo(X(-bx), Y(0));
  ctx.lineTo(X(0), Y(-L.hRoof));
  ctx.lineTo(X(bx), Y(0));
  ctx.lineTo(X(L.headSide), Y(0));
  ctx.lineTo(X(L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Külbütör kapağı
  ctx.fillStyle = '#3b4859';
  ctx.beginPath();
  ctx.moveTo(X(-L.headSide + 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.lineTo(X(-L.headSide + 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.2 * L.B), Y(L.headTop));
  ctx.lineTo(X(L.headSide - 0.1 * L.B), Y(L.headTop + 0.25 * L.B));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Kanalların içi
  for (const [sg, lift, side] of [[-1, iLift, 'in'], [1, eLift, 'ex']]) {
    portPath(sg);
    ctx.fillStyle = '#0b0f14';
    ctx.fill();
    ctx.fillStyle = portColor(lift, side);
    ctx.fill();
  }
  anchors.emmekanali = [X(-L.headSide + 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.egzozkanali = [X(L.headSide - 0.15 * L.B), Y(L.seatY - 0.55 * L.B)];
  anchors.yanmaodasi = [X(bx * 0.55), Y(Math.max(1, yTop * 0.5) - L.hRoof * 0.3)];

  // Akış okları
  const flowArrows = (sg, lift, inward) => {
    if (lift < 0.6) return;
    const sx = sg * L.seatX;
    const n = 3;
    ctx.save();
    ctx.strokeStyle = inward ? 'rgba(140,190,255,0.9)' : 'rgba(255,190,140,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = (inward ? -1 : 1) * alpha * 2;
    for (let k = 0; k < n; k++) {
      const off = (k - 1) * 0.1 * L.B;
      ctx.beginPath();
      ctx.moveTo(X(sg * L.headSide * 0.92), Y(L.seatY - 0.5 * L.B + off));
      ctx.quadraticCurveTo(X(sx + sg * 0.1 * L.B), Y(L.seatY - 0.45 * L.B + off), X(sx + off * 0.6), Y(L.seatY + 0.18 * L.B + lift * 0.8));
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- Supaplar, yaylar, iticiler ve eksantrikler ----------
  const drawValve = (sg, lift, dia, key, camKey, open, close) => {
    const ang = L.roofAng;
    const ux = sg * Math.sin(ang); // supap ekseni (yukarı yön) birim vektörü
    const uy = -Math.cos(ang);
    const sx = sg * L.seatX;
    const sy = L.seatY;
    const hx = sx - ux * lift; // supap başı merkezi (açılınca odaya doğru iner)
    const hy = sy - uy * lift;
    const px = -uy; // eksene dik
    const py = ux;
    const r = dia / 2;
    // Gövde (sap)
    const topX = hx + ux * L.stemLen;
    const topY = hy + uy * L.stemLen;
    ctx.strokeStyle = C.metal;
    ctx.lineWidth = Math.max(2, 0.07 * L.B * s);
    ctx.beginPath(); ctx.moveTo(X(hx), Y(hy)); ctx.lineTo(X(topX), Y(topY)); ctx.stroke();
    // Yay (zikzak)
    const spBot = 0.38 * L.B;
    const spTop = L.stemLen - 0.02 * L.B;
    ctx.strokeStyle = '#7fbf7f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const coils = 7;
    for (let k = 0; k <= coils * 2; k++) {
      const t = k / (coils * 2);
      const d = (spBot + (spTop - spBot - lift) * t);
      const w = (k % 2 ? 1 : -1) * 0.13 * L.B;
      // yay alt ucu kapakta sabit, üst ucu supap sapıyla birlikte hareket eder
      const xx = sx + ux * d + px * w;
      const yy = sy + uy * d + py * w;
      if (k === 0) ctx.moveTo(X(xx), Y(yy)); else ctx.lineTo(X(xx), Y(yy));
    }
    ctx.stroke();
    // Supap başı (mantar)
    ctx.fillStyle = C.metal;
    ctx.strokeStyle = C.metalDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(hx + px * r), Y(hy + py * r));
    ctx.lineTo(X(hx - px * r), Y(hy - py * r));
    ctx.lineTo(X(hx - px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy - py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.lineTo(X(hx + px * 0.08 * L.B + ux * 0.1 * L.B), Y(hy + py * 0.08 * L.B + uy * 0.1 * L.B));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    anchors[key] = [X(hx - px * r * sg * -0.2), Y(hy + 0.02 * L.B)];
    // Kova tipi itici
    const tw = 0.3 * L.B;
    const tcx = topX + ux * (L.tappetH / 2);
    const tcy = topY + uy * (L.tappetH / 2);
    ctx.save();
    ctx.translate(X(tcx), Y(tcy));
    ctx.rotate(sg * ang);
    ctx.fillStyle = C.steel;
    ctx.strokeStyle = C.metalDark;
    ctx.fillRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.strokeRect(-tw / 2 * s, -L.tappetH / 2 * s, tw * s, L.tappetH * s);
    ctx.restore();
    // Eksantrik (kam) — krankın yarı hızında döner
    const ccx = sx + ux * L.camDist;
    const ccy = sy + uy * L.camDist;
    const dur = close - open;
    const peak = (open + close) / 2;
    const toFollower = Math.atan2(-uy, -ux); // kam merkezinden iticiye yön (ekran açısı)
    const psiFollower = wrap((alpha - peak) / 2 + 180, 360) - 180; // iticinin gördüğü kam açısı
    ctx.save();
    ctx.translate(X(ccx), Y(ccy));
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const psi = -180 + (k * 360) / 120; // burna göre kam açısı
      const rr = L.camR + camRise(psi, dur, open === engine.valves.ivo ? engine.valves.intakeLift : engine.valves.exhaustLift);
      // kam saat yönünde döner: burun, iticiye göre psiFollower kadar geride/ileride
      const a = toFollower + degToRad(psi + psiFollower);
      const xx = Math.cos(a) * rr * s;
      const yy = Math.sin(a) * rr * s;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fillStyle = '#a7b2bf';
    ctx.strokeStyle = '#6c7887';
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    // Mil
    ctx.fillStyle = '#56657a';
    ctx.beginPath(); ctx.arc(0, 0, L.camR * 0.45 * s, 0, Math.PI * 2); ctx.fill();
    // Dönüş işareti
    const mark = toFollower + degToRad(psiFollower);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mark) * L.camR * 0.9 * s, Math.sin(mark) * L.camR * 0.9 * s); ctx.stroke();
    ctx.restore();
    anchors[camKey] = [X(ccx), Y(ccy - L.camR)];
  };

  flowArrows(-1, iLift, true);
  flowArrows(1, eLift, false);
  drawValve(-1, iLift, 0.38 * L.B, 'emmesupabi', 'eksantrikemme', engine.valves.ivo, engine.valves.ivc);
  drawValve(1, eLift, 0.33 * L.B, 'egzozsupabi', 'eksantrikegzoz', engine.valves.evo, engine.valves.evc);

  // ---------- Buji / enjektör / kızdırma bujisi ----------
  const plugTop = L.headTop + 0.05 * L.B;
  if (!L.diesel) {
    // Buji (ortada)
    ctx.fillStyle = '#e8e3d8';
    ctx.fillRect(X(-0.06 * L.B), Y(plugTop), 0.12 * L.B * s, (-L.hRoof - 0.25 * L.B - plugTop) * s);
    ctx.fillStyle = '#9aa7b5';
    ctx.fillRect(X(-0.085 * L.B), Y(-L.hRoof - 0.25 * L.B), 0.17 * L.B * s, 0.23 * L.B * s);
    ctx.fillStyle = '#c9d4df';
    ctx.fillRect(X(-0.015 * L.B), Y(-L.hRoof - 0.02 * L.B), 0.03 * L.B * s, 0.05 * L.B * s);
    anchors.buji = [X(0.06 * L.B), Y(plugTop + 0.15 * L.B)];
    // Kıvılcım
    const sparkA = 360 - comb.sparkAdvance;
    const since = wrap(alpha - sparkA, 720);
    if (since < 10) {
      ctx.strokeStyle = '#fff6a8';
      ctx.shadowColor = '#fff6a8';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = X(0);
      const cy = Y(-L.hRoof + 0.05 * L.B);
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 4, cy);
      ctx.lineTo(cx - 3, cy + 3);
      ctx.lineTo(cx + 2, cy + 8);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,246,168,0.35)';
      ctx.arc(cx, cy + 2, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Direkt enjektör (emme tarafında, yandan)
    const ix = -bx + 0.02 * L.B;
    const iy = -0.25 * L.hRoof - 0.02 * L.B;
    const ia = degToRad(28);
    ctx.save();
    ctx.translate(X(ix), Y(iy));
    ctx.rotate(ia);
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(-0.55 * L.B * s, -0.05 * L.B * s, 0.55 * L.B * s, 0.1 * L.B * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(-0.55 * L.B * s, -0.07 * L.B * s, 0.12 * L.B * s, 0.14 * L.B * s);
    ctx.restore();
    anchors.enjektor = [X(ix - 0.45 * L.B * Math.cos(ia)), Y(iy - 0.45 * L.B * Math.sin(ia))];
    // Püskürtme: emme zamanında (yükle uzar)
    const injStart = 60;
    const injEnd = 60 + 20 + 90 * load;
    if (load > 0.03 && alpha > injStart && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      ctx.translate(X(ix), Y(iy));
      ctx.rotate(ia);
      const len = 0.75 * L.B * s;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, 'rgba(230,255,200,0.9)');
      g.addColorStop(1, 'rgba(230,255,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * 0.3);
      ctx.lineTo(len, len * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Dizel enjektör (ortada, dikey)
    ctx.fillStyle = '#6f7d8c';
    ctx.fillRect(X(-0.055 * L.B), Y(plugTop), 0.11 * L.B * s, (-L.hRoof - plugTop) * s);
    ctx.fillStyle = '#2f9e6b';
    ctx.fillRect(X(-0.08 * L.B), Y(plugTop), 0.16 * L.B * s, 0.12 * L.B * s);
    anchors.enjektor = [X(0.06 * L.B), Y(plugTop + 0.2 * L.B)];
    // Kızdırma bujisi (eğik)
    ctx.save();
    ctx.translate(X(0.2 * L.B), Y(-L.hRoof - 0.01 * L.B));
    ctx.rotate(degToRad(-25));
    ctx.fillStyle = '#c98f5a';
    ctx.fillRect(-0.025 * L.B * s, -0.55 * L.B * s, 0.05 * L.B * s, 0.57 * L.B * s);
    ctx.restore();
    anchors.kizdirma = [X(0.33 * L.B), Y(-L.hRoof - 0.4 * L.B)];
    // Püskürtme (yanma başlangıcından biraz önce, yükle uzar)
    const injA = 360 + comb.soc - comb.injectionAdvance;
    const injEnd = injA + 8 + 30 * load;
    if (load > 0.03 && alpha > injA && alpha < injEnd) {
      ctx.save();
      chamber();
      ctx.clip();
      const tipx = X(0);
      const tipy = Y(-L.hRoof + 1);
      const len = (0.35 + 0.4 * clamp((alpha - injA) / 8, 0, 1)) * L.B * s;
      for (const a of [-60, -35, 35, 60]) {
        const aa = degToRad(90 + a);
        const g = ctx.createLinearGradient(tipx, tipy, tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(1, xb > 0.02 ? 'rgba(255,120,50,0.0)' : 'rgba(230,255,200,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(3, 0.06 * L.B * s);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx + Math.cos(aa) * len, tipy + Math.sin(aa) * len); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Piston ----------
  const pw = L.B - 0.6;
  ctx.fillStyle = '#aeb8c4';
  ctx.strokeStyle = '#6c7887';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(-pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop));
  ctx.lineTo(X(pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.quadraticCurveTo(X(pw / 2), Y(yTop + L.compH + L.skirt), X(pw / 2 - 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.lineTo(X(-pw / 2 + 0.1 * L.B), Y(yTop + L.compH + L.skirt));
  ctx.quadraticCurveTo(X(-pw / 2), Y(yTop + L.compH + L.skirt), X(-pw / 2), Y(yTop + L.compH + L.skirt * 0.6));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dizel piston çanağı
  if (L.diesel) {
    ctx.fillStyle = '#0b0f14';
    ctx.beginPath();
    ctx.ellipse(X(0), Y(yTop), 0.28 * L.B * s, 0.12 * L.B * s, 0, 0, Math.PI);
    ctx.fill();
    if (xb > 0.001 && alpha < eoc + 10) {
      ctx.fillStyle = rgba(C.burn, 0.4 + 0.5 * xb);
      ctx.fill();
    }
  }
  // Segmanlar
  ctx.strokeStyle = '#59636f';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const yy = Y(yTop + 0.05 * L.B + k * 0.055 * L.B);
    ctx.beginPath(); ctx.moveTo(X(-pw / 2), yy); ctx.lineTo(X(-pw / 2 + 0.1 * L.B), yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(pw / 2 - 0.1 * L.B), yy); ctx.lineTo(X(pw / 2), yy); ctx.stroke();
  }
  anchors.piston = [X(pw / 2 - 0.05 * L.B), Y(yTop + 0.3 * L.B)];

  // ---------- Biyel ----------
  const rodW1 = 0.1 * L.B;
  const rodW2 = 0.16 * L.B;
  const dx = pinX - 0;
  const dy = pinY - yPin;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath();
  ctx.moveTo(X(nx * rodW1), Y(yPin + ny * rodW1));
  ctx.lineTo(X(pinX + nx * rodW2), Y(pinY + ny * rodW2));
  ctx.lineTo(X(pinX - nx * rodW2), Y(pinY - ny * rodW2));
  ctx.lineTo(X(-nx * rodW1), Y(yPin - ny * rodW1));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.14 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(yPin), 0.08 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.biyel = [X(pinX * 0.5 + nx * rodW2), Y((yPin + pinY) / 2)];

  // ---------- Krank mili ----------
  const cw = 1.45 * L.r;
  ctx.save();
  ctx.translate(X(0), Y(L.yCrank));
  ctx.rotate(th);
  // karşı ağırlık + kol
  ctx.fillStyle = C.crank;
  ctx.strokeStyle = '#5d6977';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, cw * s, degToRad(35), degToRad(145));
  ctx.lineTo(-0.22 * L.B * s, -L.r * s);
  ctx.arc(0, -L.r * s, 0.22 * L.B * s, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Biyel büyük başı + krank pimi
  ctx.fillStyle = '#8f9bab';
  ctx.strokeStyle = '#5f6b7a';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.2 * L.B * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d5dde6';
  ctx.beginPath(); ctx.arc(X(pinX), Y(pinY), 0.12 * L.B * s, 0, Math.PI * 2); ctx.fill();
  // Ana muylu
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.16 * L.B * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9d4df';
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), 0.06 * L.B * s, 0, Math.PI * 2); ctx.fill();
  anchors.krank = [X(-cw * 0.7), Y(L.yCrank + cw * 0.5)];
  // Dönüş yönü oku
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  const ar = (cw + 0.12 * L.B) * s;
  ctx.beginPath(); ctx.arc(X(0), Y(L.yCrank), ar, degToRad(-60), degToRad(-15)); ctx.stroke();
  const ea = degToRad(-15);
  const ex = X(0) + Math.cos(ea) * ar;
  const ey = Y(L.yCrank) + Math.sin(ea) * ar;
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.beginPath(); ctx.moveTo(ex + 6, ey - 2); ctx.lineTo(ex - 3, ey - 6); ctx.lineTo(ex - 1, ey + 5); ctx.closePath(); ctx.fill();
  ctx.restore();

  // ---------- Etiketler ----------
  if (showLabels) {
    const items = [
      ['eksantrikemme', 'Eksantrik mili (emme)', 'L'],
      ['eksantrikegzoz', 'Eksantrik mili (egzoz)', 'R'],
      ['emmekanali', 'Emme kanalı', 'L'],
      ['egzozkanali', 'Egzoz kanalı', 'R'],
      ['emmesupabi', 'Emme supabı', 'L'],
      ['egzozsupabi', 'Egzoz supabı', 'R'],
      L.diesel ? ['enjektor', 'Enjektör (dizel)', 'L'] : ['buji', 'Buji', 'R'],
      L.diesel ? ['kizdirma', 'Kızdırma bujisi', 'R'] : ['enjektor', 'Enjektör (direkt)', 'L'],
      ['yanmaodasi', 'Yanma odası', 'R'],
      ['piston', 'Piston', 'R'],
      ['silindir', 'Silindir', 'L'],
      ['biyel', 'Biyel', 'R'],
      ['krank', 'Krank mili', 'L'],
    ];
    const leftX = 8;
    const rightX = W - 8;
    ctx.font = '12px system-ui, sans-serif';
    ctx.lineWidth = 1;
    const placed = { L: [], R: [] };
    const sorted = items.filter(it => anchors[it[0]]).sort((a, b) => anchors[a[0]][1] - anchors[b[0]][1]);
    for (const [key, text, side] of sorted) {
      const [axp, ayp] = anchors[key];
      let ly = ayp;
      for (const py of placed[side]) if (Math.abs(ly - py) < 17) ly = py + 17;
      placed[side].push(ly);
      const tw = ctx.measureText(text).width;
      const tx = side === 'L' ? leftX : rightX - tw;
      const lx = side === 'L' ? leftX + tw + 4 : rightX - tw - 4;
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(axp, ayp); ctx.stroke();
      ctx.fillStyle = 'rgba(201,212,223,0.9)';
      ctx.beginPath(); ctx.arc(axp, ayp, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx, ly);
    }
  }

  // ---------- Üst bilgi şeridi ----------
  const st = STROKES[stroke];
  ctx.fillStyle = 'rgba(13,17,23,0.8)';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = st.color;
  ctx.fillRect(0, 36, W, 2);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.text;
  ctx.fillText(`Silindir ${cylNo}`, 10, 19);
  ctx.fillStyle = st.color;
  ctx.fillText(st.name.toLocaleUpperCase('tr'), 100, 19);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.fillText(`Çevrim açısı ${fmt(alpha, 0)}° · Krank ${fmt(alpha % 360, 0)}° · P = ${fmt(P / 1e5, 1)} bar`, W - 10, 19);

  // Çevrim saati (720° → tek tur)
  drawCycleDial(ctx, W - 50, H - 50, 38, alpha);
}

function drawCycleDial(ctx, cx, cy, r, alpha) {
  ctx.save();
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = STROKES[k].color;
    ctx.lineWidth = 9;
    ctx.globalAlpha = strokeIndex(alpha) === k ? 1 : 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + (k * Math.PI) / 2 + 0.03, -Math.PI / 2 + ((k + 1) * Math.PI) / 2 - 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const a = -Math.PI / 2 + degToRad(alpha / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#c9d4df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['E', 'S', 'İ', 'Eg'].forEach((t, k) => {
    const aa = -Math.PI / 2 + (k + 0.5) * (Math.PI / 2);
    ctx.fillText(t, cx + Math.cos(aa) * (r - 14), cy + Math.sin(aa) * (r - 14));
  });
  ctx.fillStyle = '#8b98a5';
  ctx.fillText('720° = 2 tur', cx, cy + r + 10);
  ctx.restore();
}

};
__defs["src/render/engineLayout.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEngineLayout", { enumerable: true, get: () => drawEngineLayout });
// Silindir dizilimi görünümü: her silindir sırası (bank) yandan görünüş olarak çizilir.
// Pistonların yüksekliği gerçek kinematikten, renkler o silindirin bulunduğu zamandan gelir.
// Sağ üstte önden görünüşte sıra açıları (sıra / V / W) gösterilir.
const { degToRad, wrap } = __require("src/core/math.js");
const { pistonPosition } = __require("src/engine/kinematics.js");
const { cylinderOffsets, cycleAngle, strokeIndex, STROKES } = __require("src/engine/firing.js");

// Dönen: tıklama tespiti için silindir kutuları [{cyl, x, y, w, h}]
function drawEngineLayout(view, engine, geo, { globalDeg, selected }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const offs = cylinderOffsets(engine);
  const rows = engine.rows;
  const nRows = rows.length;
  const maxPerRow = Math.max(...rows.map(r => r.cyl.length));
  const iconW = engine.layout === 'inline' ? 0 : 92;
  const left = 74;
  const top = 8;
  const bandH = (H - top - 6) / nRows;
  const areaW = W - left - 10 - iconW;
  const cellW = Math.max(12, Math.min(64, areaW / maxPerRow));
  const boxes = [];
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';

  rows.forEach((row, ri) => {
    const y0 = top + ri * bandH;
    const cylH = bandH * 0.72;
    const boreW = Math.max(6, Math.min(cellW * 0.7, cylH * 0.55));
    const strokePx = cylH * 0.38;
    const yDeck = y0 + bandH * 0.12;
    const scale = strokePx / geo.stroke;
    // Sıra adı
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lbl = row.label || 'Silindirler';
    wrapText(ctx, lbl, 6, y0 + bandH * 0.45, left - 10, 13);
    // Krank mili hattı
    const yCrank = yDeck + cylH * 0.86;
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left - 4, yCrank);
    ctx.lineTo(left + cellW * row.cyl.length + 4, yCrank);
    ctx.stroke();

    row.cyl.forEach((cyl, ci) => {
      const cx = left + cellW * (ci + 0.5);
      const alpha = cycleAngle(globalDeg, offs[cyl]);
      const st = strokeIndex(alpha);
      const th = degToRad(alpha);
      const xp = pistonPosition(geo, th) * scale;
      const yTop = yDeck + 3 + xp;
      // Silindir gömleği
      ctx.fillStyle = '#0b0f14';
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Gaz
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = STROKES[st].color;
      ctx.fillRect(cx - boreW / 2, yDeck, boreW, yTop - yDeck);
      ctx.globalAlpha = 1;
      // Ateşleme parlaması
      const since = wrap(alpha - 360, 720);
      if (since < 40) {
        ctx.fillStyle = `rgba(255,240,170,${1 - since / 40})`;
        ctx.beginPath();
        ctx.arc(cx, yDeck + 4, boreW * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Piston
      ctx.fillStyle = '#aeb8c4';
      ctx.fillRect(cx - boreW / 2 + 1, yTop, boreW - 2, boreW * 0.55);
      // Biyel + krank kolu
      const crankR = strokePx / 2;
      const pinX = cx + crankR * Math.sin(th) * 0.35; // yandan bakıldığında hafif
      const pinY = yCrank - crankR * Math.cos(th);
      ctx.strokeStyle = '#8f9bab';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, yTop + boreW * 0.35); ctx.lineTo(pinX, pinY); ctx.stroke();
      ctx.strokeStyle = '#8794a3';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, yCrank); ctx.lineTo(pinX, pinY); ctx.stroke();
      // Gömlek kenarı
      const sel = cyl === selected;
      ctx.strokeStyle = sel ? '#4fb3ff' : '#56657a';
      ctx.lineWidth = sel ? 2.5 : 1.2;
      ctx.strokeRect(cx - boreW / 2, yDeck, boreW, strokePx + boreW * 0.6);
      // Numara
      ctx.fillStyle = sel ? '#4fb3ff' : '#e6edf3';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(cyl), cx, yDeck - 1);
      boxes.push({ cyl, x: cx - cellW / 2, y: y0, w: cellW, h: bandH });
    });
  });

  // Önden görünüş simgesi (V / W açısı)
  if (iconW) {
    const cx = W - iconW / 2 - 4;
    const cy = 64;
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('Önden görünüş', cx, 4);
    ctx.lineCap = 'round';
    rows.forEach(row => {
      const a = degToRad(row.angle);
      ctx.strokeStyle = '#4fb3ff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * 10, cy - Math.cos(a) * 10);
      ctx.lineTo(cx + Math.sin(a) * 44, cy - Math.cos(a) * 44);
      ctx.stroke();
    });
    ctx.fillStyle = '#8794a3';
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    const txt = engine.layout === 'W' ? `2 × 15° + ${engine.bankAngle}°` : `${engine.bankAngle}° V`;
    ctx.fillText(txt, cx, cy + 14);
  }
  ctx.restore();
  return boxes;
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  lines.push(cur);
  const y0 = y - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, y0 + i * lh));
}

};
__defs["src/render/boost.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawBoost", { enumerable: true, get: () => drawBoost });
// Aşırı doldurma görseli: turbo (türbin + kompresör aynı milde) veya Roots tipi kompresör.
const { fmt } = __require("src/core/format.js");
const { clamp } = __require("src/core/math.js");

function wheel(ctx, cx, cy, r, angle, blades, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let k = 0; k < blades; k++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.18, r, -r * 0.05);
    ctx.lineTo(r, r * 0.12);
    ctx.quadraticCurveTo(r * 0.5, r * 0.05, 0, r * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2a3544';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// state: { angle, boostBar, maxBoost, turboRpm, aspiration, count }
function drawBoost(view, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { angle, boostBar, maxBoost, aspiration } = state;
  ctx.save();
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#8b98a5';
  if (aspiration === 'na') {
    ctx.textAlign = 'center';
    ctx.fillText('Atmosferik motor: turbo/kompresör yok.', W / 2, H / 2 - 16);
    ctx.fillText('Hava, pistonun emişiyle (≤ 1 bar) girer.', W / 2, H / 2);
    ctx.restore();
    return;
  }
  const frac = clamp(boostBar / Math.max(0.1, maxBoost), 0, 1);
  const r = Math.max(8, Math.min(H * 0.32, W * 0.13));
  const cy = H * 0.5;
  if (aspiration === 'supercharger') {
    // Roots kompresör: iki lob karşılıklı döner
    const cx1 = W * 0.38;
    const cx2 = cx1 + r * 1.62;
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = '#56657a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx1 - r * 1.2, cy - r * 1.15, (cx2 - cx1) + r * 2.4, r * 2.3, r * 0.9);
    ctx.fill(); ctx.stroke();
    for (const [cx, dir] of [[cx1, 1], [cx2, -1]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dir * angle + (dir < 0 ? Math.PI / 4 : 0));
      ctx.fillStyle = '#a7b2bf';
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const rr = r * (0.6 + 0.38 * Math.abs(Math.cos(a * 2)) ** 1.5);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8b98a5';
    ctx.textAlign = 'left';
    ctx.fillText('Kayış → krank mili', 6, 6);
    ctx.fillText('Roots tipi kompresör', 6, H - 18);
  } else {
    // Turbo: solda kompresör (soğuk, mavi), sağda türbin (sıcak, turuncu), ortak mil
    const cxC = W * 0.3;
    const cxT = W * 0.7;
    ctx.strokeStyle = '#8794a3';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cxC, cy); ctx.lineTo(cxT, cy); ctx.stroke();
    for (const [cx, col, edge] of [[cxC, '#1b2d44', '#3b8bff'], [cxT, '#3a2418', '#ff8a3c']]) {
      ctx.fillStyle = col;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    wheel(ctx, cxC, cy, r, angle, 10, '#9fc6ff');
    wheel(ctx, cxT, cy, r, -angle, 9, `rgb(255,${Math.round(170 - 60 * frac)},${Math.round(90 - 50 * frac)})`);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fc6ff';
    ctx.fillText('Kompresör', cxC, 4);
    ctx.fillText('taze hava →', cxC, H - 16);
    ctx.fillStyle = '#ffb38a';
    ctx.fillText('Türbin', cxT, 4);
    ctx.fillText('← egzoz gazı', cxT, H - 16);
    if (state.count > 1) {
      ctx.fillStyle = '#8b98a5';
      ctx.fillText(`× ${state.count} turbo`, W / 2, H - 16);
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`+${fmt(Math.max(0, boostBar), 2)} bar`, W - 6, 6);
  if (state.turboRpm !== undefined) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8b98a5';
    ctx.fillText(`≈ ${fmt(state.turboRpm, 0)} d/dk`, W - 6, 24);
  }
  ctx.restore();
}

};
__defs["src/engine/torqueModel.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "geometryOf", { enumerable: true, get: () => geometryOf });
Object.defineProperty(__exports, "fullLoadTorque", { enumerable: true, get: () => fullLoadTorque });
Object.defineProperty(__exports, "peakTorque", { enumerable: true, get: () => peakTorque });
Object.defineProperty(__exports, "frictionMep", { enumerable: true, get: () => frictionMep });
Object.defineProperty(__exports, "frictionTorque", { enumerable: true, get: () => frictionTorque });
Object.defineProperty(__exports, "mepToTorque", { enumerable: true, get: () => mepToTorque });
Object.defineProperty(__exports, "torqueToMep", { enumerable: true, get: () => torqueToMep });
Object.defineProperty(__exports, "powerKw", { enumerable: true, get: () => powerKw });
Object.defineProperty(__exports, "maxManifoldPressure", { enumerable: true, get: () => maxManifoldPressure });
Object.defineProperty(__exports, "fullLoadMap", { enumerable: true, get: () => fullLoadMap });
Object.defineProperty(__exports, "manifoldPressure", { enumerable: true, get: () => manifoldPressure });
Object.defineProperty(__exports, "exhaustPressure", { enumerable: true, get: () => exhaustPressure });
Object.defineProperty(__exports, "minTorque", { enumerable: true, get: () => minTorque });
Object.defineProperty(__exports, "brakeTorque", { enumerable: true, get: () => brakeTorque });
Object.defineProperty(__exports, "engineOperatingPoint", { enumerable: true, get: () => engineOperatingPoint });
Object.defineProperty(__exports, "fastManifoldPressure", { enumerable: true, get: () => fastManifoldPressure });
Object.defineProperty(__exports, "loadForManifoldPressure", { enumerable: true, get: () => loadForManifoldPressure });
Object.defineProperty(__exports, "MAP_CLOSED_THROTTLE", { enumerable: true, get: () => MAP_CLOSED_THROTTLE });
// Motor tork / güç modeli (DOM'suz).
//  - Tam yük torku: veri noktalarından ara değerleme (temsili üretici eğrisi).
//  - Sürtünme: FMEP = c0 + c1·Sp + c2·Sp²  (Sp: ortalama piston hızı) → T_sürt = FMEP·Vd / (4π)
//  - Kısmi yük: gaz pedalı tork isteği gibi çalışır:
//        T(n, a) = a·T_tam(n) + (1 − a)·T_min(n),  T_min = −(sürtünme + pompalama) (motor freni)
//  - Güç: P = T·ω,  ω = 2π·n/60
//  - Ortalama basınçlar (4 zamanlı): BMEP = 4π·T / Vd,  IMEP = BMEP + FMEP
const { interp1, clamp, rpmToRadS, P_ATM } = __require("src/core/math.js");
const { engineGeometry, meanPistonSpeed } = __require("src/engine/kinematics.js");
const { indicatedEfficiency, trappedAirMass, LHV, AFR_STOICH } = __require("src/engine/cycle.js");

const geoCache = new WeakMap();
function geometryOf(engine) {
  let g = geoCache.get(engine);
  if (!g) { g = engineGeometry(engine); geoCache.set(engine, g); }
  return g;
}

function fullLoadTorque(engine, rpm) {
  return interp1(engine.torqueCurve, rpm);
}

function peakTorque(engine) {
  return Math.max(...engine.torqueCurve.map(p => p[1]));
}

// Sürtünme ortalama efektif basıncı [Pa]
function frictionMep(engine, rpm) {
  const sp = meanPistonSpeed(geometryOf(engine), rpm);
  const bar = 0.55 + 0.045 * sp + 0.0035 * sp * sp + (engine.type === 'diesel' ? 0.3 : 0);
  return bar * 1e5;
}

function frictionTorque(engine, rpm) {
  return (frictionMep(engine, rpm) * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

function mepToTorque(engine, mep) {
  return (mep * geometryOf(engine).vdTotal) / (4 * Math.PI);
}

function torqueToMep(engine, torque) {
  return (4 * Math.PI * torque) / geometryOf(engine).vdTotal;
}

function powerKw(torque, rpm) {
  return (torque * rpmToRadS(rpm)) / 1000;
}

// Emme manifoldu (MAP) ve egzoz basınçları [Pa], kararlı durumda.
//  Benzinli: λ = 1 (stokiyometrik) çalışır. İstenen işten gereken yakıt, yakıttan gereken hava,
//    havadan da manifold basıncı bulunur:  m_hava = 14,7 · W_brüt / (η · H_u),  MAP = m_hava·R·T / V_ivc
//    Kelebek kapalıyken en az ~0,3 bar; üst sınır turbo/kompresör basıncı (atmosferikte ~0,98 bar).
//  Dizel: kelebek yok; basınç turbo ile 1 barın üstüne çıkar, yük yakıt miktarıyla ayarlanır.
const MAP_CLOSED_THROTTLE = 0.3 * P_ATM;

function maxManifoldPressure(engine) {
  return engine.aspiration === 'na' ? 0.98 * P_ATM : P_ATM * (1 + engine.boostBar);
}

function fullLoadMap(engine, rpm) {
  return manifoldPressure(engine, rpm, 1);
}

function manifoldPressure(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  if (engine.type === 'diesel') {
    if (engine.aspiration === 'na') return 0.98 * P_ATM;
    const frac = fullLoadTorque(engine, rpm) / peakTorque(engine);
    const full = Math.max(P_ATM, P_ATM * (1 + engine.boostBar) * frac);
    return P_ATM + (full - P_ATM) * (0.15 + 0.85 * a);
  }
  const g = geometryOf(engine);
  const imepNet = torqueToMep(engine, brakeTorque(engine, rpm, a)) + frictionMep(engine, rpm);
  const airPerPa = trappedAirMass(g, engine, 1); // 1 Pa başına hava kütlesi
  const maxMap = maxManifoldPressure(engine);
  let map = MAP_CLOSED_THROTTLE;
  for (let k = 0; k < 8; k++) {
    const imepGross = imepNet + (exhaustPressure(engine, map) - map);
    const eta = indicatedEfficiency(engine, imepGross);
    const fuelEnergy = eta > 0 ? (imepGross * g.vd) / eta : 0;
    const air = (fuelEnergy / LHV.si) * AFR_STOICH.si;
    map = clamp(air / airPerPa, MAP_CLOSED_THROTTLE, maxMap);
  }
  return map;
}

function exhaustPressure(engine, map) {
  const back = engine.aspiration === 'turbo' ? 0.9 * Math.max(0, map - P_ATM) : 0;
  return 1.05 * P_ATM + back;
}

// Kapalı gazda (yakıt kesik) motorun frenleme torku (negatif).
function minTorque(engine, rpm) {
  let t = -frictionTorque(engine, rpm);
  if (engine.type !== 'diesel') {
    const map = MAP_CLOSED_THROTTLE;
    t -= mepToTorque(engine, exhaustPressure(engine, map) - map); // pompalama kaybı
  }
  return t;
}

function brakeTorque(engine, rpm, load) {
  const a = clamp(load, 0, 1);
  return a * fullLoadTorque(engine, rpm) + (1 - a) * minTorque(engine, rpm);
}

// Kararlı durum özet: verilen devir ve yükte motor.
function engineOperatingPoint(engine, rpm, load) {
  const torque = brakeTorque(engine, rpm, load);
  const fmep = frictionMep(engine, rpm);
  const bmep = torqueToMep(engine, torque);
  const map = manifoldPressure(engine, rpm, load);
  return {
    rpm,
    load,
    torque,
    power: powerKw(torque, rpm),
    bmep,
    fmep,
    imep: bmep + fmep,
    map,
    exh: exhaustPressure(engine, map),
    boostBar: (map - P_ATM) / 1e5,
    frictionTorque: frictionTorque(engine, rpm),
  };
}

// Hızlı arama için (devir × yük) emme basıncı tablosu (motor başına bir kez hesaplanır).
const mapCache = new WeakMap();
function mapGrid(engine) {
  let t = mapCache.get(engine);
  if (!t) {
    const rpms = [];
    for (let n = 400; n <= engine.maxRpm + 500; n += 200) rpms.push(n);
    const loads = Array.from({ length: 21 }, (_, i) => i / 20);
    const grid = rpms.map(n => loads.map(a => manifoldPressure(engine, n, a)));
    t = { rpms, loads, grid };
    mapCache.set(engine, t);
  }
  return t;
}

function mapRow(engine, rpm) {
  const t = mapGrid(engine);
  const x = clamp((rpm - t.rpms[0]) / 200, 0, t.rpms.length - 1.0001);
  const i = Math.floor(x);
  const f = x - i;
  return t.grid[i].map((v, k) => v * (1 - f) + t.grid[i + 1][k] * f);
}

function fastManifoldPressure(engine, rpm, load) {
  const row = mapRow(engine, rpm);
  const x = clamp(load, 0, 1) * 20;
  const k = Math.min(19, Math.floor(x));
  return row[k] + (row[k + 1] - row[k]) * (x - k);
}

// Verilen emme basıncında ulaşılabilecek en yüksek yük (ters arama).
function loadForManifoldPressure(engine, rpm, map) {
  const row = mapRow(engine, rpm);
  if (map >= row[20]) return 1;
  if (map <= row[0]) return 0;
  for (let k = 0; k < 20; k++) {
    if (map <= row[k + 1]) return (k + (map - row[k]) / Math.max(1e-9, row[k + 1] - row[k])) / 20;
  }
  return 1;
}

};
__defs["src/ui/pages/enginePage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createEnginePage", { enumerable: true, get: () => createEnginePage });
// MOTOR sayfası (içten yanmalı motorlar): kesit, silindir dizilimi, ateşleme sırası,
// göstergeler ve grafikler (P-V, P-α, tork/güç, anlık tork). Motor bir dinamometrede
// çalışıyormuş gibi düşünülür: devri kullanıcı seçer, gaz pedalı yükü (torku) belirler.
const { h, setText } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { degToRad, wrap, rpmToRadS, P_ATM, clamp } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { pageHeader, card, slider, segmented, statRow, timeControls, infoBox, legend } = __require("src/ui/components.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawEngineSection } = __require("src/render/engineSection.js");
const { drawEngineLayout } = __require("src/render/engineLayout.js");
const { drawBoost } = __require("src/render/boost.js");
const { geometryOf, engineOperatingPoint, fullLoadTorque, brakeTorque, powerKw, maxManifoldPressure } = __require("src/engine/torqueModel.js");
const { computeCycle, pressureAt, R_AIR } = __require("src/engine/cycle.js");
const { gasTorque, inertiaTorque, meanPistonSpeed, cylinderVolume } = __require("src/engine/kinematics.js");
const { cylinderOffsets, cycleAngle, strokeIndex, firingStatus, firingInterval, STROKES } = __require("src/engine/firing.js");
const { intakeLift, exhaustLift } = __require("src/engine/valves.js");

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

function createEnginePage(engine) {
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
    const cylOpts = [...engine.firingOrder].sort((a, b) => a - b).map(c => ({ value: c, label: String(c) }));
    ui.cylSel = segmented({ options: cylOpts, value: S.cyl, onChange: v => { S.cyl = v; }, label: 'Kesitte gösterilen silindir' });
    const toggles = h('div', { class: 'ctrl', style: { flex: '1 1 260px' } },
      h('span', { class: 'lbl' }, 'Görünüm'),
      h('div', { class: 'btn-row' },
        checkbox('Etiketler', S.labels, v => { S.labels = v; }),
        checkbox('Atalet kuvvetleri', S.inertia, v => { S.inertia = v; dirty = true; }, 'Anlık tork grafiğine piston/biyel kütlesinin atalet torkunu ekler'),
        checkbox('P-V log-log', S.logPV, v => { S.logPV = v; charts.pv.cacheKey = null; }, 'Logaritmik eksende politropik eğriler düz çizgi olur')));
    root.appendChild(card({ cls: 'controls-card' },
      h('div', { class: 'controls' }, loadSl.el, rpmSl.el, ui.time.el),
      h('div', { class: 'controls', style: { marginTop: '10px' } }, ui.cylSel.el, toggles),
      h('p', { style: { margin: '8px 0 0', fontSize: '12px', color: 'var(--muted)' }, html: rich(
        'İpucu: <kbd>Boşluk</kbd> duraklat/devam, <kbd>←</kbd>/<kbd>→</kbd> 5° adım. Motor bir [[dinamometre]] üzerindeymiş gibi: devri sen seçersin, gaz pedalı torku belirler.') })));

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
    const layoutView = createCanvas(fireCard, { height: Math.min(330, 70 + engine.rows.length * 85) });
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
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); S.paused = !S.paused; ui.time.setPaused(S.paused); }
      if (e.code === 'ArrowRight') { e.preventDefault(); stepTo(5); }
      if (e.code === 'ArrowLeft') { e.preventDefault(); stepTo(-5); }
    };
    window.addEventListener('keydown', keyHandler);
  }

  function update(dt) {
    if (dirty) recompute();
    if (!S.paused) {
      S.deg = wrap(S.deg + (S.rpm / 60) * 360 * dt * S.speed, 720);
      const boostFrac = engine.aspiration === 'na' ? 0 : clamp(op.boostBar / engine.boostBar, 0, 1);
      const spin = engine.aspiration === 'supercharger' ? S.rpm * 2.5 : 30000 + 170000 * Math.sqrt(boostFrac);
      S.turboAngle += (spin / 60) * Math.PI * 2 * dt * S.speed * (engine.aspiration === 'supercharger' ? 1 : 0.05);
    }
  }

  function draw() {
    if (!cycle) return;
    const alpha = selAlpha();
    drawEngineSection(ui.views.sectionView, engine, geo, { alpha, cycle, load: S.load, showLabels: S.labels, cylNo: S.cyl });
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
      min: 0, max: maxK * 1000, value: S.rpm, redFrom: engine.redline, majorStep: 1000, minorStep: 250,
      scaleDiv: 1000, label: '× 1000', unit: 'd/dk', valueText: fmt(S.rpm, 0),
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
    const key = `${st}|${S.cyl}|${Math.round(op.map / 2e3)}|${Math.round(cycle.pMax / 1e5)}`;
    if (ui.whatKey !== key) {
      ui.whatKey = key;
      ui.whatBox.innerHTML = rich(strokeText(engine, st, S.cyl, op, cycle));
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

};
__defs["src/engine/electric.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "baseSpeedRpm", { enumerable: true, get: () => baseSpeedRpm });
Object.defineProperty(__exports, "motorTorqueLimit", { enumerable: true, get: () => motorTorqueLimit });
Object.defineProperty(__exports, "regenTorqueLimit", { enumerable: true, get: () => regenTorqueLimit });
Object.defineProperty(__exports, "commandedTorque", { enumerable: true, get: () => commandedTorque });
Object.defineProperty(__exports, "motorLosses", { enumerable: true, get: () => motorLosses });
Object.defineProperty(__exports, "motorOperatingPoint", { enumerable: true, get: () => motorOperatingPoint });
Object.defineProperty(__exports, "phaseCurrents", { enumerable: true, get: () => phaseCurrents });
Object.defineProperty(__exports, "statorFieldVector", { enumerable: true, get: () => statorFieldVector });
Object.defineProperty(__exports, "K_COPPER", { enumerable: true, get: () => K_COPPER });
Object.defineProperty(__exports, "K_IRON", { enumerable: true, get: () => K_IRON });
Object.defineProperty(__exports, "K_FRICTION", { enumerable: true, get: () => K_FRICTION });
Object.defineProperty(__exports, "TORQUE_CONSTANT", { enumerable: true, get: () => TORQUE_CONSTANT });
// Elektrik motoru (kalıcı mıknatıslı senkron motor, PMSM) modeli (DOM'suz).
//  - Temel devir: ω_b = P_maks / T_maks
//  - Sabit tork bölgesi (ω ≤ ω_b): T_sınır = T_maks  (akım sınırı)
//  - Sabit güç bölgesi (ω > ω_b): T_sınır = P_maks / ω  (gerilim sınırı, alan zayıflatma)
//  - Rejeneratif fren: T_rejen = min(T_rejen_maks, P_rejen_maks / ω), çok düşük devirde azalır
//  - Kayıplar: bakır k_c·T² + demir k_i·ω^1,5 + sürtünme k_f·ω + inverter (%1·|P| + 200 W)
//  - Elektriksel frekans: f_e = p · n / 60 (p: kutup çifti sayısı)
//  - 3 faz akım: i_a = I·cos(θ_e), i_b = I·cos(θ_e − 120°), i_c = I·cos(θ_e − 240°)
const { rpmToRadS, clamp, TAU } = __require("src/core/math.js");

const K_COPPER = 0.052; // W/(Nm)²
const K_IRON = 0.141; // W/(rad/s)^1,5
const K_FRICTION = 1.0; // W/(rad/s)
const TORQUE_CONSTANT = 0.69; // Nm/A (faz akımı tepe değeri başına, temsili)

function baseSpeedRpm(m) {
  return (m.peakPowerKw * 1000) / rpmToRadS(1) / m.peakTorque;
}

function motorTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  if (w < 1e-6) return m.peakTorque;
  return Math.min(m.peakTorque, (m.peakPowerKw * 1000) / w);
}

function regenTorqueLimit(m, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const fade = clamp(Math.abs(rpm) / 300, 0, 1); // çok düşük devirde rejenerasyon söner
  if (w < 1e-6) return 0;
  return Math.min(m.regenTorque, (m.regenPowerKw * 1000) / w) * fade;
}

// pedal: −1 (tam rejeneratif fren) … +1 (tam gaz)
function commandedTorque(m, rpm, pedal) {
  const u = clamp(pedal, -1, 1);
  return u >= 0 ? u * motorTorqueLimit(m, rpm) : u * regenTorqueLimit(m, rpm);
}

function motorLosses(m, torque, rpm) {
  const w = rpmToRadS(Math.abs(rpm));
  const copper = K_COPPER * torque * torque;
  const iron = K_IRON * w ** 1.5;
  const friction = K_FRICTION * w;
  const pMech = torque * w;
  const inverter = Math.abs(torque) > 0.5 || w > 1 ? 0.01 * Math.abs(pMech) + 200 : 0;
  return { copper, iron, friction, inverter, total: copper + iron + friction + inverter };
}

// Çalışma noktası: mekanik güç, batarya gücü, verim, akımlar.
function motorOperatingPoint(m, rpm, pedal) {
  const torque = commandedTorque(m, rpm, pedal);
  const w = rpmToRadS(rpm);
  const pMech = torque * w; // + motor, − jeneratör
  const loss = motorLosses(m, torque, rpm);
  const pBattery = pMech + loss.total; // bataryadan çekilen (+) / bataryaya giden (−)
  let efficiency = 0;
  if (pMech > 1) efficiency = pMech / pBattery;
  else if (pMech < -1) efficiency = pBattery < 0 ? -pBattery / -pMech : 0;
  const base = baseSpeedRpm(m);
  return {
    rpm,
    torque,
    pMech,
    pBattery,
    loss,
    efficiency,
    batteryCurrent: pBattery / m.batteryV,
    phaseCurrent: Math.abs(torque) / TORQUE_CONSTANT,
    elecFreq: (m.polePairs * Math.abs(rpm)) / 60,
    region: Math.abs(rpm) <= base ? 'sabittork' : 'sabitguc',
    regen: pMech < -1,
  };
}

// Faz akımları. thetaMech: rotor mekanik açısı [rad]. Motor modunda akım vektörü rotor akısının
// 90° (elektriksel) önündedir; rejeneratif modda 90° gerisindedir.
function phaseCurrents(m, thetaMech, current, regen = false) {
  const thetaE = m.polePairs * thetaMech + (regen ? -Math.PI / 2 : Math.PI / 2);
  return {
    thetaE,
    a: current * Math.cos(thetaE),
    b: current * Math.cos(thetaE - TAU / 3),
    c: current * Math.cos(thetaE - (2 * TAU) / 3),
  };
}

// Üç bobinin manyetik alan vektörlerinin toplamı (elektriksel açı düzleminde).
// Bobin eksenleri 0°, 120°, 240°. Sonuç: büyüklük 1,5·I, açı θ_e → dönen alan.
function statorFieldVector(ia, ib, ic) {
  const x = ia + ib * Math.cos(TAU / 3) + ic * Math.cos((2 * TAU) / 3);
  const y = ib * Math.sin(TAU / 3) + ic * Math.sin((2 * TAU) / 3);
  return { x, y, mag: Math.hypot(x, y), angle: Math.atan2(y, x) };
}

};
__defs["src/render/evMotor.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "drawEvMotor", { enumerable: true, get: () => drawEvMotor });
Object.defineProperty(__exports, "drawEnergyFlow", { enumerable: true, get: () => drawEnergyFlow });
Object.defineProperty(__exports, "PHASE_COLORS", { enumerable: true, get: () => PHASE_COLORS });
// Elektrik motoru önden kesit: stator dişleri + bobinler (3 faz), rotor mıknatısları (N/S),
// hava aralığındaki manyetik alan ve faz vektör (fazör) diyagramı.
const { TAU, clamp } = __require("src/core/math.js");
const { statorFieldVector } = __require("src/engine/electric.js");
const { fmt } = __require("src/core/format.js");

const PHASE_COLORS = ['#ff5a5f', '#4ade80', '#60a5fa']; // A, B, C
const N_COL = [255, 90, 70];
const S_COL = [70, 140, 255];

// state: { thetaMech, currents:{a,b,c,thetaE}, iMax, showLabels }
function drawEvMotor(view, motor, state) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const { thetaMech, currents, iMax, showLabels = true } = state;
  const insetW = Math.min(170, W * 0.3);
  const cx = (W - insetW) / 2 + 10;
  const cy = H / 2 + 8;
  const R = Math.max(40, Math.min((W - insetW) / 2 - 20, H / 2 - 26));
  const slots = motor.statorSlots;
  const p = motor.polePairs;
  const pitch = TAU / slots;
  const phaseI = [currents.a, currents.b, currents.c];
  const norm = v => clamp(v / Math.max(1, iMax), -1, 1);

  ctx.save();
  // Gövde ve stator boyunduruğu
  ctx.fillStyle = '#2a3442';
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a5768';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, R * 0.86, 0, TAU, true); ctx.fill();

  // Dişler + bobinler
  for (let k = 0; k < slots; k++) {
    const a = -Math.PI / 2 + k * pitch;
    const ph = k % 3;
    const iv = norm(phaseI[ph]);
    // Diş
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const toothW = R * 0.15;
    ctx.fillStyle = '#4a5768';
    ctx.fillRect(R * 0.6, -toothW / 2, R * 0.27, toothW);
    // Diş ucu (pabuç) — manyetik kutup rengi
    const col = iv >= 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.25 + 0.75 * Math.abs(iv)})`;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, -pitch * 0.42, pitch * 0.42);
    ctx.arc(0, 0, R * 0.58, pitch * 0.42, -pitch * 0.42, true);
    ctx.closePath();
    ctx.fill();
    // Bobin sargısı (dişin iki yanında)
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(iv);
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.fillRect(R * 0.64, -toothW / 2 - R * 0.07, R * 0.2, R * 0.065);
    ctx.fillRect(R * 0.64, toothW / 2 + R * 0.005, R * 0.2, R * 0.065);
    ctx.globalAlpha = 1;
    // Akım yönü: ⊙ (dışa) / ⊗ (içe)
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1.2;
    for (const [yy, sgn] of [[-toothW / 2 - R * 0.037, 1], [toothW / 2 + R * 0.037, -1]]) {
      const xx = R * 0.74;
      const rr = R * 0.022;
      const out = iv * sgn > 0;
      if (Math.abs(iv) < 0.05) continue;
      if (out) { ctx.beginPath(); ctx.arc(xx, yy, rr * 0.45, 0, TAU); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(xx - rr, yy - rr); ctx.lineTo(xx + rr, yy + rr); ctx.moveTo(xx + rr, yy - rr); ctx.lineTo(xx - rr, yy + rr); ctx.stroke();
      }
    }
    ctx.restore();
    // Faz harfi
    ctx.fillStyle = PHASE_COLORS[ph];
    ctx.font = `700 ${Math.max(10, R * 0.07)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[ph], cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93);
  }

  // Hava aralığındaki stator alanı (dalga): B(φ) ∝ cos(θ_e − p·φ)
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = 0; k <= 180; k++) {
    const phi = (k / 180) * TAU;
    const b = Math.cos(currents.thetaE - p * phi) * clamp(Math.hypot(currents.a, currents.b, currents.c) / Math.max(1, iMax) / 1.2247, 0, 1);
    const rr = R * (0.565 + 0.012 * b);
    const x = cx + Math.cos(phi - Math.PI / 2) * rr;
    const y = cy + Math.sin(phi - Math.PI / 2) * rr;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,214,102,0.7)';
  ctx.stroke();

  // Rotor
  const Rr = R * 0.535;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(thetaMech);
  ctx.fillStyle = '#3c4757';
  ctx.beginPath(); ctx.arc(0, 0, Rr, 0, TAU); ctx.fill();
  const nMag = 2 * p;
  for (let j = 0; j < nMag; j++) {
    const a0 = -Math.PI / 2 + (j / nMag) * TAU - (TAU / nMag) * 0.42;
    const a1 = -Math.PI / 2 + (j / nMag) * TAU + (TAU / nMag) * 0.42;
    const col = j % 2 === 0 ? N_COL : S_COL;
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    ctx.beginPath();
    ctx.arc(0, 0, Rr, a0, a1);
    ctx.arc(0, 0, Rr * 0.82, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    const am = (a0 + a1) / 2;
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(9, R * 0.06)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(j % 2 === 0 ? 'N' : 'S', Math.cos(am) * Rr * 0.91, Math.sin(am) * Rr * 0.91);
  }
  // Rotor sacı ve mil
  ctx.fillStyle = '#56657a';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9aa7b5';
  ctx.beginPath(); ctx.arc(0, 0, Rr * 0.16, 0, TAU); ctx.fill();
  // Referans işareti
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -Rr * 0.3); ctx.lineTo(0, -Rr * 0.7); ctx.stroke();
  ctx.restore();

  // Etiketler
  if (showLabels) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4df';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lab = (text, ax, ay, tx, ty) => {
      ctx.strokeStyle = 'rgba(201,212,223,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillText(text, tx + 3, ty);
    };
    lab('Stator (sabit)', cx + R * 0.7, cy - R * 0.72, cx + R * 0.85, cy - R * 1.02);
    lab('Rotor + mıknatıslar', cx + Rr * 0.6, cy + Rr * 0.6, cx + R * 0.82, cy + R * 0.98);
    lab('Hava aralığı alanı', cx - R * 0.4, cy - R * 0.41, cx - R * 1.0, cy - R * 0.95);
    lab('Bobin', cx - R * 0.74, cy + R * 0.1, cx - R * 1.05, cy + R * 0.85);
  }

  // Fazör diyagramı (sağda)
  const px0 = W - insetW / 2 - 6;
  const py0 = 30 + insetW * 0.42;
  const pr = insetW * 0.36;
  ctx.fillStyle = '#8b98a5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Faz akımları (fazör)', px0, 6);
  ctx.strokeStyle = 'rgba(139,152,165,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px0, py0, pr, 0, TAU); ctx.stroke();
  const field = statorFieldVector(currents.a, currents.b, currents.c);
  const arrow = (ang, len, color, w) => {
    const x1 = px0 + Math.cos(-ang) * len;
    const y1 = py0 + Math.sin(-ang) * len;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(x1, y1); ctx.stroke();
    const ha = Math.atan2(y1 - py0, x1 - px0);
    if (Math.abs(len) > 4) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - Math.cos(ha - 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha - 0.4) * 7 * Math.sign(len));
      ctx.lineTo(x1 - Math.cos(ha + 0.4) * 7 * Math.sign(len), y1 - Math.sin(ha + 0.4) * 7 * Math.sign(len));
      ctx.closePath();
      ctx.fill();
    }
  };
  const sc = pr / Math.max(1, iMax * 1.5);
  [currents.a, currents.b, currents.c].forEach((iv, k) => {
    const ang = (k * TAU) / 3;
    ctx.strokeStyle = 'rgba(139,152,165,0.35)';
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(px0 - Math.cos(-ang) * pr, py0 - Math.sin(-ang) * pr); ctx.lineTo(px0 + Math.cos(-ang) * pr, py0 + Math.sin(-ang) * pr); ctx.stroke();
    ctx.setLineDash([]);
    arrow(ang, iv * sc, PHASE_COLORS[k], 2.5);
    ctx.fillStyle = PHASE_COLORS[k];
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABC'[k], px0 + Math.cos(-ang) * (pr + 9), py0 + Math.sin(-ang) * (pr + 9));
  });
  arrow(field.angle, field.mag * sc, '#ffd166', 3.5);
  ctx.fillStyle = '#ffd166';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Toplam alan', px0, py0 + pr + 18);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`θe = ${fmt(((currents.thetaE * 180) / Math.PI % 360 + 360) % 360, 0)}°`, px0, py0 + pr + 34);
  ctx.fillText(`${p} kutup çifti:`, px0, py0 + pr + 50);
  ctx.fillText(`θe = ${p}·θ + 90°`, px0, py0 + pr + 64);
  ctx.restore();
}

// Enerji akışı: Batarya → İnverter → Motor → Redüktör/tekerlek (rejende ters yön)
function drawEnergyFlow(view, { pBattery, pMech, loss, t, soc }) {
  const ctx = view.begin('#0f151d');
  const W = view.width;
  const H = view.height;
  const boxes = [['Batarya', 'DC'], ['İnverter', 'DC ↔ AC'], ['Motor', '3 faz AC'], ['Tekerlek', 'redüktör']];
  const bw = Math.min(110, (W - 60) / 4 - 18);
  const gap = (W - 20 - bw * 4) / 3;
  const y = H * 0.32;
  const bh = H * 0.36;
  ctx.save();
  const regen = pMech < -1;
  boxes.forEach(([t1, t2], i) => {
    const x = 10 + i * (bw + gap);
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = i === 0 ? (regen ? '#3fcf6e' : '#4fb3ff') : '#2a3544';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t1, x + bw / 2, y + bh * 0.38);
    ctx.fillStyle = '#8b98a5';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(t2, x + bw / 2, y + bh * 0.68);
    if (i === 0) {
      ctx.fillStyle = regen ? '#3fcf6e' : '#4fb3ff';
      ctx.fillRect(x + 6, y + bh - 7, (bw - 12) * soc, 3);
    }
    if (i < 3) {
      const x0 = x + bw + 4;
      const x1 = x + bw + gap - 4;
      const pw = Math.abs(i === 0 ? pBattery : pMech);
      const active = pw > 50;
      ctx.strokeStyle = active ? (regen ? '#3fcf6e' : '#ffb020') : '#2a3544';
      ctx.lineWidth = active ? 2 + Math.min(6, pw / 25000) : 2;
      ctx.setLineDash(active ? [8, 6] : []);
      ctx.lineDashOffset = regen ? t * 40 : -t * 40;
      const ym = y + bh / 2;
      ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke();
      ctx.setLineDash([]);
      if (active) {
        ctx.fillStyle = ctx.strokeStyle;
        const tip = regen ? x0 : x1;
        const d = regen ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(tip, ym); ctx.lineTo(tip + d * 9, ym - 6); ctx.lineTo(tip + d * 9, ym + 6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#c9d4df';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textBaseline = 'bottom';
      const val = i === 0 ? pBattery : pMech;
      ctx.fillText(`${fmt(val / 1000, 1)} kW`, (x0 + x1) / 2, ym - 8);
    }
  });
  ctx.fillStyle = regen ? '#3fcf6e' : '#8b98a5';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const msg = regen
    ? 'Rejeneratif fren: motor jeneratör gibi çalışıyor, enerji bataryaya geri dönüyor'
    : pMech > 1 ? 'Motor modu: batarya enerjisi harekete çevriliyor' : 'Boşta';
  ctx.fillText(msg, W / 2, y + bh + 10);
  ctx.fillStyle = '#8b98a5';
  ctx.fillText(`Kayıplar (ısı): ${fmt(loss / 1000, 2)} kW`, W / 2, 6);
  ctx.restore();
}

};
__defs["src/ui/pages/electricPage.js"] = function (__exports, __require) {
Object.defineProperty(__exports, "createElectricPage", { enumerable: true, get: () => createElectricPage });
// MOTOR → Elektrik motoru sayfası: rotor/stator, dönen manyetik alan, 3 faz akımlar,
// sabit tork / sabit güç bölgeleri, rejeneratif frenleme ve verim haritası.
const { h } = __require("src/core/dom.js");
const { createCanvas } = __require("src/core/canvas.js");
const { fmt } = __require("src/core/format.js");
const { rpmToRadS, wrap, TAU, clamp } = __require("src/core/math.js");
const { rich } = __require("data/glossary.js");
const { pageHeader, card, slider, statRow, timeControls, infoBox, legend } = __require("src/ui/components.js");
const { Chart } = __require("src/render/chart.js");
const { drawGauge } = __require("src/render/gauge.js");
const { drawEvMotor, drawEnergyFlow, PHASE_COLORS } = __require("src/render/evMotor.js");
const { baseSpeedRpm, motorTorqueLimit, regenTorqueLimit, motorOperatingPoint, phaseCurrents, TORQUE_CONSTANT } = __require("src/engine/electric.js");

const SPEEDS = [
  { value: 1, label: '×1', title: 'Gerçek hız' },
  { value: 0.01, label: '×1/100' },
  { value: 0.002, label: '×1/500' },
  { value: 0.0005, label: '×1/2000' },
];

function createElectricPage(motor) {
  const S = { rpm: 3000, pedal: 0.5, speed: 0.002, paused: false, theta: 0, labels: true, t: 0 };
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
    root.appendChild(card({}, h('div', { class: 'controls' }, pedalSl.el, rpmSl.el, ui.time.el),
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
    root.appendChild(h('div', { class: 'grid grid-main', style: { marginTop: '14px' } }, motorCard, h('div', { class: 'grid' }, gCard, flowCard)));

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
    views = [motorView, gaugeView, flowView, tqView, phView, effView];
    Object.assign(ui, { motorView, gaugeView, flowView });
  }

  function update(dt) {
    op = motorOperatingPoint(motor, S.rpm, S.pedal);
    if (!S.paused) {
      S.theta = wrap(S.theta + rpmToRadS(S.rpm) * dt * S.speed, TAU);
      S.t += dt;
    }
  }

  function draw() {
    if (!op) return;
    const cur = phaseCurrents(motor, S.theta, op.phaseCurrent, op.regen);
    drawEvMotor(ui.motorView, motor, { thetaMech: S.theta, currents: cur, iMax, showLabels: S.labels });
    drawEnergyFlow(ui.flowView, { pBattery: op.pBattery, pMech: op.pMech, loss: op.loss.total, t: S.t, soc: 0.72 });
    const gv = ui.gaugeView;
    const ctx = gv.begin('#151b23');
    const r = Math.min(gv.height / 2 - 6, gv.width / 4 - 8);
    drawGauge(ctx, gv.width * 0.27, gv.height / 2 + 4, r, {
      min: 0, max: motor.maxRpm, value: S.rpm, majorStep: 2000, minorStep: 500, scaleDiv: 1000, label: '× 1000', unit: 'd/dk', valueText: fmt(S.rpm, 0),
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
    const key = `${op.region}|${op.regen}|${S.pedal > 0.01}|${S.rpm < 300}`;
    if (key !== ui.whatKey) {
      ui.whatKey = key;
      let txt;
      if (op.regen) {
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
      ch.marker(ctx, S.rpm, op.pMech / 1000, { color: '#ff9f43', axis2: true, r: 4 });
      ch.marker(ctx, S.rpm, op.torque, { color: '#fff', label: `${fmt(op.torque, 0)} Nm` });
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
      ch.marker(ctx, S.rpm, op.torque, { color: '#fff', label: op.efficiency > 0 ? `%${fmt(op.efficiency * 100, 1)}` : '' });
    });
  }

  function unmount() {
    views.forEach(v => v.destroy());
  }

  return { title: motor.name, mount, update, draw, unmount, state: S };
}

};
__defs["src/main.js"] = function (__exports, __require) {

// Uygulama girişi: menüyü kurar, yönlendirmeye göre sayfaları açar, animasyon döngüsünü başlatır.
const { clear } = __require("src/core/dom.js");
const { onRouteChange } = __require("src/core/router.js");
const { setActivePage } = __require("src/core/loop.js");
const { buildSidebar, highlightRoute } = __require("src/ui/sidebar.js");
const { initTooltips } = __require("src/ui/tooltip.js");
const { createHomePage } = __require("src/ui/pages/home.js");
const { createGlossaryPage } = __require("src/ui/pages/glossary.js");
const { createPlaceholderPage } = __require("src/ui/pages/placeholder.js");
const { createEnginePage } = __require("src/ui/pages/enginePage.js");
const { createElectricPage } = __require("src/ui/pages/electricPage.js");
const { getEngine } = __require("data/engines.js");

const sidebar = document.getElementById('sidebar');
const pageRoot = document.getElementById('page');
let current = null;

function pageFor(route) {
  switch (route.section) {
    case 'motor': {
      const engine = getEngine(route.sub || '14tsi') || getEngine('14tsi');
      if (engine.type === 'electric') return createElectricPage(engine);
      return createEnginePage(engine);
    }
    case 'sanziman':
      return route.sub === 'otomatik'
        ? createPlaceholderPage({ crumbs: 'Şanzıman', title: 'Otomatik şanzıman', note: 'Aşama 5.' })
        : createPlaceholderPage({ crumbs: 'Şanzıman', title: 'Manuel şanzıman', note: 'Aşama 4.' });
    case 'birlikte':
      return createPlaceholderPage({ crumbs: 'Birlikte', title: 'Motor + şanzıman + araç', note: 'Aşama 6.' });
    case 'sozluk':
      return createGlossaryPage();
    case 'formuller':
      return createPlaceholderPage({ crumbs: 'Yardım', title: 'Formüller ve varsayımlar', note: 'Aşama 7.' });
    default:
      return createHomePage();
  }
}

function show(route) {
  if (current && current.unmount) current.unmount();
  clear(pageRoot);
  current = pageFor(route);
  current.mount(pageRoot);
  document.title = `${current.title} — Motor & Şanzıman Simülatörü`;
  highlightRoute(sidebar, route);
  window.scrollTo(0, 0);
  setActivePage(current);
  window.__sim = { page: current }; // test ve hata ayıklama için
}

buildSidebar(sidebar);
initTooltips();
onRouteChange(show);

};
__require("src/main.js");
})();
