// Sözlük terimleri için önizleme kartı (Wikipedia önizlemesine benzer).
// Fare ile üzerine gelince, klavye odağıyla (Tab) veya dokununca açılır; Esc ile kapanır.
import { GLOSSARY } from '../../data/glossary.js';

export function initTooltips() {
  const tip = document.getElementById('tooltip');
  let current = null;
  let showTimer = 0;
  let hideTimer = 0;

  const place = el => {
    const r = el.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = r.left - 16;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.bottom + 10;
    let above = false;
    if (y + th > window.innerHeight - 8 && r.top - th - 10 > 8) { y = r.top - th - 10; above = true; }
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.classList.toggle('above', above);
    tip.classList.toggle('below', !above);
    const arrow = tip.querySelector('.tt-arrow');
    if (arrow) arrow.style.left = `${Math.max(10, Math.min(tw - 22, r.left + Math.min(r.width / 2, 40) - x - 6))}px`;
  };

  const show = el => {
    const entry = GLOSSARY[el.dataset.term];
    if (!entry) return;
    clearTimeout(hideTimer);
    current = el;
    tip.innerHTML = `<div class="tt-arrow"></div><div class="tt-head"></div><div class="tt-body"></div>` +
      `<div class="tt-foot"><span>Sözlük</span><a href="#/sozluk">Tüm terimler →</a></div>`;
    tip.querySelector('.tt-head').textContent = entry[0];
    tip.querySelector('.tt-body').textContent = entry[1];
    tip.hidden = false;
    place(el);
    requestAnimationFrame(() => tip.classList.add('show'));
    el.setAttribute('aria-describedby', 'tooltip');
  };
  const hide = () => {
    clearTimeout(showTimer);
    if (current) current.removeAttribute('aria-describedby');
    current = null;
    tip.classList.remove('show');
    tip.hidden = true;
  };
  const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 180); };

  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) {
      if (el === current) { clearTimeout(hideTimer); return; }
      clearTimeout(showTimer);
      showTimer = setTimeout(() => show(el), 220);
    } else if (e.target.closest && e.target.closest('#tooltip')) {
      clearTimeout(hideTimer);
    } else if (current) hideSoon();
    else clearTimeout(showTimer);
  });
  document.addEventListener('focusin', e => {
    if (e.target.classList && e.target.classList.contains('term')) show(e.target);
  });
  document.addEventListener('focusout', e => {
    if (e.target.classList && e.target.classList.contains('term')) hideSoon();
  });
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('.term');
    if (el) { if (el === current) hide(); else show(el); }
    else if (!(e.target.closest && e.target.closest('#tooltip'))) hide();
    else if (e.target.closest('a')) hide();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, { passive: true });
}
