// Tekrar kullanılan arayüz bileşenleri (kaydırıcı, düğme grubu, kart, istatistik satırı...).
import { h, setText } from '../core/dom.js';
import { mapColor } from '../core/theme.js';
import { rich } from '../../data/glossary.js';

export function approxNote(text = 'Yaklaşık (temsili) değerler') {
  return h('span', { class: 'approx-note', title: 'Veriler gerçeğe yakın ama temsili değerlerdir; belirli bir aracın resmi verisi değildir.' }, '≈ ', text);
}

export function pageHeader({ crumbs, title, desc }) {
  return h('header', { class: 'page-header' },
    h('div', null,
      crumbs ? h('div', { class: 'crumbs' }, crumbs) : null,
      h('h1', null, title),
      desc ? h('p', { html: rich(desc) }) : null),
    approxNote());
}

export function card({ title, hint, cls = '' } = {}, ...children) {
  return h('section', { class: `card ${cls}` },
    title ? h('div', { class: 'card-title' }, h('h2', { html: rich(title) }), hint ? h('span', { class: 'hint', html: rich(hint) }) : null) : null,
    ...children);
}

export function infoBox(text, cls = '') {
  return h('div', { class: `info ${cls}`, html: rich(text) });
}

// Kaydırıcı. format: değeri ekranda göstermek için fonksiyon.
export function slider({ label, min, max, step = 1, value, format = v => String(v), onInput, id }) {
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
export function segmented({ options, value, onChange, label }) {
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

export function button(label, onClick, cls = '') {
  const b = h('button', { type: 'button', class: `btn ${cls}` }, label);
  b.addEventListener('click', onClick);
  return b;
}

// İstatistik kutuları: items = [{ key, label, unit }]
export function statRow(items) {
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
export function timeControls({ speeds, speed, onSpeed, paused = false, onPause, steps = [] }) {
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
export function legend(items) {
  // Renk kutusu iki temada da okunur: açık tema eşi CSS değişkeniyle verilir
  return h('div', { class: 'legend' }, items.map(([c, t]) => {
    const sw = h('i');
    sw.style.setProperty('--sw-dark', c);
    sw.style.setProperty('--sw-light', mapColor(c, 'light'));
    return h('span', null, sw, h('span', { html: rich(t) }));
  }));
}

// Klavye kısayolu bu olayda yok sayılmalı mı? (metin kutusu, seçim listesi; kaydırıcıda yalnız oklar/boşluk)
export function shouldIgnoreKey(e) {
  const t = e.target;
  if (!t || !t.tagName) return false;
  if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return true;
  if (t.tagName === 'INPUT') {
    if (t.type === 'range' || t.type === 'checkbox') return e.key.startsWith('Arrow') || e.code === 'Space';
    return true;
  }
  if (t.tagName === 'BUTTON' && (e.code === 'Space' || e.key === 'Enter')) return true;
  return false;
}

// Kontak düğmesi: "Motoru çalıştır" / "Durdur". getPt: güncel Powertrain'i döndüren fonksiyon.
// update() her karede çağrılır; metin yalnız durum değişince yenilenir.
export function ignitionButton(getPt) {
  const b = h('button', { type: 'button', class: 'btn primary ign-btn', title: 'Kontak (kısayol: K)' }, '');
  b.addEventListener('click', () => getPt().toggleEngine());
  let last = '';
  const api = {
    el: b,
    update() {
      const pt = getPt();
      if (!pt) return;
      const st = pt.engineState;
      const key = `${st}|${pt.isEV}`;
      if (key === last) return;
      last = key;
      if (pt.isEV) b.textContent = st === 'run' ? '■ Kapat (Hazır)' : '⏻ Hazır konumuna al';
      else b.textContent = st === 'run' ? '■ Motoru durdur' : st === 'crank' ? '… Marş çeviriyor' : '▶ Motoru çalıştır';
      b.classList.toggle('danger', st === 'run');
      b.classList.toggle('primary', st !== 'run');
    },
  };
  api.update();
  return api;
}
