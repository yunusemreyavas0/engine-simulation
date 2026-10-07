// Sol menü: MOTOR (motor listesi), ŞANZIMAN (Manuel/Otomatik), BİRLİKTE.
import { h, clear } from '../core/dom.js';
import { ENGINES } from '../../data/engines.js';

const CONTACT = 'yunusemreyavas0@gmail.com';
const COLLAPSE_KEY = 'mss-nav-collapsed';

// Masaüstünde menüyü gizle/göster (seçim hatırlanır); tuvaller yeni genişliğe göre yeniden boyutlanır
export function setNavCollapsed(v) {
  document.body.classList.toggle('nav-collapsed', v);
  try { window.localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); } catch { /* yok say */ }
  const btn = document.getElementById('nav-show');
  if (btn) btn.setAttribute('aria-expanded', String(!v));
  setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
}
export function navCollapsedPref() {
  try { return window.localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
}


export function buildSidebar(root) {
  clear(root);
  const logo = h('span', {
    class: 'brand-logo',
    html: '<svg viewBox="0 0 64 64" width="34" height="34"><circle cx="32" cy="32" r="25" fill="none" stroke="#4fb3ff" stroke-width="7" stroke-dasharray="9 5.4"/><circle cx="32" cy="32" r="9" fill="#4fb3ff"/></svg>',
  });
  const toggle = h('button', { class: 'btn menu-toggle', 'aria-label': 'Menüyü aç/kapat' }, '☰ Menü');
  toggle.addEventListener('click', () => root.classList.toggle('open'));
  // masaüstü: menüyü gizle (sağ üstteki ☰ ile yeniden açılır)
  const hide = h('button', { type: 'button', class: 'nav-hide', title: 'Menüyü gizle', 'aria-label': 'Menüyü gizle' }, '«');
  hide.addEventListener('click', () => setNavCollapsed(true));

  const engineLinks = ENGINES.map(e =>
    h('li', null, h('a', { href: `#/motor/${e.id}`, 'data-route': `motor/${e.id}` },
      h('span', null, e.name), h('span', { class: 'tag' }, engineTag(e)))));
  engineLinks.push(h('li', null, h('a', { href: '#/motor/turbofan', 'data-route': 'motor/turbofan' },
    h('span', null, 'Jet motoru (turbofan)'), h('span', { class: 'tag' }, 'jet'))));

  const body = h('div', { class: 'nav-body' },
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/motor/14tsi', 'data-section': 'motor' }, h('span', { class: 'num' }, '1'), 'MOTOR'),
      h('ul', { class: 'nav-list' }, engineLinks)),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/sanziman/manuel', 'data-section': 'sanziman' }, h('span', { class: 'num' }, '2'), 'ŞANZIMAN'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/sanziman/manuel', 'data-route': 'sanziman/manuel' }, h('span', null, 'Manuel'), h('span', { class: 'tag' }, '5 ileri'))),
        h('li', null, h('a', { href: '#/sanziman/otomatik', 'data-route': 'sanziman/otomatik' }, h('span', null, 'Otomatik'), h('span', { class: 'tag' }, '4/5/9 ileri'))))),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/birlikte', 'data-section': 'birlikte' }, h('span', { class: 'num' }, '3'), 'BİRLİKTE'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/birlikte', 'data-route': 'birlikte' }, h('span', null, 'Motor + şanzıman + araç'))))),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/surus', 'data-section': 'surus' }, h('span', { class: 'num' }, '4'), 'SÜRÜŞ OYUNU'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/surus', 'data-route': 'surus' }, h('span', null, '3D otoyol sürüşü'), h('span', { class: 'tag' }, '3D'))))),
    h('nav', { class: 'nav-section' },
      h('a', { class: 'nav-head', href: '#/park', 'data-section': 'park' }, h('span', { class: 'num' }, '5'), 'PARK OYUNU'),
      h('ul', { class: 'nav-list' },
        h('li', null, h('a', { href: '#/park', 'data-route': 'park' }, h('span', null, 'Park senaryoları'), h('span', { class: 'tag' }, '3D'))))),
    h('div', { class: 'nav-foot' },
      h('a', { href: '#/sozluk', 'data-route': 'sozluk' }, '📖 Sözlük (terimler)'),
      h('a', { href: '#/formuller', 'data-route': 'formuller' }, '∑ Formüller ve varsayımlar'),
      h('a', { href: '#/', 'data-route': '' }, '⌂ Başlangıç'),
      h('p', { style: { marginTop: '8px' } }, 'Tüm motor ve araç verileri gerçeğe yakın, temsili (yaklaşık) değerlerdir.'),
      // En alt: kişisel site + iletişim (geri bildirim e-postası)
      h('div', { class: 'nav-links' },
        h('a', { class: 'nav-ext', href: 'https://yunusemreyavas0.github.io/', target: '_blank', rel: 'noopener' }, '🌐 Kendi sitem'),
        h('a', { class: 'btn nav-contact', href: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT)}&su=${encodeURIComponent('MOTOR SIMULASYONU')}`, target: '_blank', rel: 'noopener' }, '✉️ Geri bildirim / İletişim'))));

  root.appendChild(h('div', { style: { display: 'flex', alignItems: 'center' } },
    h('a', { class: 'brand', href: '#/' }, logo,
      h('span', null, h('div', { class: 'brand-title' }, 'Motor & Şanzıman'), h('div', { class: 'brand-sub' }, 'Eğitici fizik simülatörü'))),
    toggle, hide));
  root.appendChild(body);
}

export function highlightRoute(root, route) {
  const key = [route.section, route.sub].filter(Boolean).join('/');
  root.querySelectorAll('[data-route]').forEach(a => {
    a.classList.toggle('active', a.dataset.route === key || (route.section === 'motor' && !route.sub && a.dataset.route === 'motor/14tsi'));
  });
  root.querySelectorAll('[data-section]').forEach(a => a.classList.toggle('active', a.dataset.section === route.section));
  root.classList.remove('open');
}

// Kenar çubuğu etiketi: EV, Wankel, hibrit, boxer, sıra, V/W
function engineTag(e) {
  if (e.type === 'electric') return 'EV';
  if (e.type === 'wankel') return `${e.rotors} rotor`;
  if (e.hybrid) return 'hibrit';
  if (e.layout === 'boxer') return `B${e.cylinders}`;
  if (e.layout === 'inline') return `${e.cylinders} sıra`;
  return `${e.layout}${e.cylinders}`;
}
