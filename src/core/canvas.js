// Canvas yardımcısı: yüksek çözünürlüklü ekranlar (devicePixelRatio) ve boyut değişimi.
import { h } from './dom.js';
import { themeContext } from './theme.js';

// Bir kapsayıcı içinde canvas oluşturur. aspect: genişlik/yükseklik oranı (ör. 16/9)
// veya { height: px } sabit yükseklik. Dönen nesnenin width/height değerleri CSS pikselidir.
// minWidth: dar ekranlarda canvas bu genişliğin altına inmez, yatay kaydırılır.
export function createCanvas(parent, { aspect = 16 / 9, height = null, minHeight = 160, maxHeight = 2000, minWidth = 0 } = {}) {
  const wrap = h('div', { class: 'canvas-wrap' });
  const canvas = h('canvas');
  wrap.appendChild(canvas);
  if (minWidth) {
    wrap.style.minWidth = `${minWidth}px`;
    parent.appendChild(h('div', { class: 'hscroll' }, wrap));
  } else {
    parent.appendChild(wrap);
  }
  const ctx = themeContext(canvas.getContext('2d'));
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
