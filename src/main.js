// Uygulama girişi: menüyü kurar, yönlendirmeye göre sayfaları açar, animasyon döngüsünü başlatır.
import { clear, h } from './core/dom.js';
import { initTheme, toggleTheme, onThemeChange, TH } from './core/theme.js';
import { initSound, soundControls, silenceSound } from './ui/soundControl.js';
import { onRouteChange } from './core/router.js';
import { setActivePage } from './core/loop.js';
import { buildSidebar, highlightRoute, setNavCollapsed, navCollapsedPref } from './ui/sidebar.js';
import { initTooltips } from './ui/tooltip.js';
import { createHomePage } from './ui/pages/home.js';
import { createGlossaryPage } from './ui/pages/glossary.js';
import { createEnginePage } from './ui/pages/enginePage.js';
import { createElectricPage } from './ui/pages/electricPage.js';
import { createManualPage } from './ui/pages/manualPage.js';
import { createAutomaticPage } from './ui/pages/automaticPage.js';
import { createCombinedPage } from './ui/pages/combinedPage.js';
import { createFormulasPage } from './ui/pages/formulas.js';
import { createDrivingGamePage } from './ui/pages/drivingGame.js';
import { createParkingGamePage } from './ui/pages/parkingGame.js';
import { getEngine } from '../data/engines.js';
import { getJet } from '../data/jets.js';
import { createJetPage } from './ui/pages/jetPage.js';

const sidebar = document.getElementById('sidebar');
const pageRoot = document.getElementById('page');
let current = null;

function pageFor(route) {
  switch (route.section) {
    case 'motor': {
      if (route.sub === 'turbofan') return createJetPage(getJet('turbofan'));
      const engine = getEngine(route.sub || '14tsi') || getEngine('14tsi');
      if (engine.type === 'electric') return createElectricPage(engine);
      return createEnginePage(engine);
    }
    case 'sanziman':
      return route.sub === 'otomatik'
        ? createAutomaticPage(Number(route.parts[2]) || 4)
        : createManualPage();
    case 'birlikte':
      return createCombinedPage();
    case 'surus':
      return createDrivingGamePage();
    case 'park':
      return createParkingGamePage();
    case 'sozluk':
      return createGlossaryPage();
    case 'formuller':
      return createFormulasPage();
    default:
      return createHomePage();
  }
}

function show(route) {
  if (current && current.unmount) current.unmount();
  silenceSound();
  clear(pageRoot);
  current = pageFor(route);
  current.mount(pageRoot);
  document.title = `${current.title} — Motor & Şanzıman Simülatörü`;
  highlightRoute(sidebar, route);
  window.scrollTo(0, 0);
  setActivePage(current);
  window.__sim = { page: current }; // test ve hata ayıklama için
}

// Üst araç çubuğu: menü + ana menü (sol), ses + tema (sağ üst)
function buildTopbar() {
  const themeBtn = h('button', { type: 'button', class: 'btn icon-btn', id: 'theme-btn' });
  const label = () => {
    themeBtn.textContent = TH.name === 'dark' ? '☀️' : '🌙';
    themeBtn.title = `Şu an: ${TH.name === 'dark' ? 'Koyu' : 'Açık'} tema. Değiştirmek için tıkla.`;
    themeBtn.setAttribute('aria-label', themeBtn.title);
  };
  themeBtn.addEventListener('click', () => toggleTheme());
  onThemeChange(label);
  label();
  // sol: menüyü göster/gizle (masaüstü); sağ: ses, tema ve küçük imza
  const navBtn = h('button', { type: 'button', class: 'btn nav-show', id: 'nav-show', title: 'Menüyü göster/gizle', 'aria-label': 'Menüyü göster/gizle' }, '☰ Menü');
  navBtn.addEventListener('click', () => setNavCollapsed(!document.body.classList.contains('nav-collapsed')));
  // ana menü (başlangıç sayfası): yalnızca ikon (SVG ev)
  const homeBtn = h('a', { class: 'btn icon-btn home-btn', href: '#/', title: 'Ana menü (başlangıç)', 'aria-label': 'Ana menü',
    html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>' });
  const owner = h('span', { class: 'owner', title: 'Hazırlayan' }, 'Yunus Emre Yavaş');
  const bar = h('div', { class: 'topbar' }, navBtn, homeBtn, soundControls(), themeBtn, owner);
  pageRoot.parentNode.insertBefore(bar, pageRoot);
}

initTheme();
if (navCollapsedPref()) document.body.classList.add('nav-collapsed');
buildTopbar();
initSound();
buildSidebar(sidebar);
initTooltips();
onRouteChange(show);
