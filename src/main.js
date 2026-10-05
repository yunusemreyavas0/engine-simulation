// Uygulama girişi: menüyü kurar, yönlendirmeye göre sayfaları açar, animasyon döngüsünü başlatır.
import { clear } from './core/dom.js';
import { onRouteChange } from './core/router.js';
import { setActivePage } from './core/loop.js';
import { buildSidebar, highlightRoute } from './ui/sidebar.js';
import { initTooltips } from './ui/tooltip.js';
import { createHomePage } from './ui/pages/home.js';
import { createGlossaryPage } from './ui/pages/glossary.js';
import { createPlaceholderPage } from './ui/pages/placeholder.js';
import { createEnginePage } from './ui/pages/enginePage.js';
import { getEngine } from '../data/engines.js';

const sidebar = document.getElementById('sidebar');
const pageRoot = document.getElementById('page');
let current = null;

function pageFor(route) {
  switch (route.section) {
    case 'motor': {
      const engine = getEngine(route.sub || '14tsi') || getEngine('14tsi');
      if (engine.type === 'electric') return createPlaceholderPage({ crumbs: 'Motor', title: engine.fullName, desc: engine.description, note: 'Elektrik motoru (Aşama 3).' });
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
