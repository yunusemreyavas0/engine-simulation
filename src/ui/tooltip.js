// Sözlük terimlerinin üzerine gelince (veya dokununca) açıklama balonu gösterir.
import { GLOSSARY } from '../../data/glossary.js';

export function initTooltips() {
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
