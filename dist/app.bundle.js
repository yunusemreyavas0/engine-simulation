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

const SI_COMBUSTION = { soc: -10, duration: 55, wiebeA: 5, wiebeM: 2, sparkAdvance: 18 };
const DIESEL_COMBUSTION = { soc: -2, duration: 65, wiebeA: 5, wiebeM: 1.6, injectionAdvance: 6 };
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
const { getEngine } = __require("data/engines.js");

const sidebar = document.getElementById('sidebar');
const pageRoot = document.getElementById('page');
let current = null;

function pageFor(route) {
  switch (route.section) {
    case 'motor': {
      const engine = getEngine(route.sub || '14tsi') || getEngine('14tsi');
      return createPlaceholderPage({ crumbs: 'Motor', title: engine.fullName, desc: engine.description, note: 'Motor simülasyonu (Aşama 2–3).' });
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
}

buildSidebar(sidebar);
initTooltips();
onRouteChange(show);

};
__require("src/main.js");
})();
