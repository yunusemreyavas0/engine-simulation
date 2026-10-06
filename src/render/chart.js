// Hafif çizgi grafik bileşeni (Canvas 2D). Statik katman (eksenler + eğriler) önbelleğe alınır,
// her karede yalnızca hareketli işaretçiler çizilir.
import { fmt } from '../core/format.js';
import { fillTextSub } from '../core/subtext.js';
import { TH, themeContext } from '../core/theme.js';

export const COLORS = {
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

export class Chart {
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
    fillTextSub(ctx, o.xLabel, p.x + p.w / 2, this.view.height - 2);
    ctx.save();
    ctx.translate(12, p.y + p.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'middle';
    fillTextSub(ctx, o.yLabel, 0, 0);
    ctx.restore();
    if (o.y2Label) {
      ctx.save();
      ctx.translate(this.view.width - 10, p.y + p.h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textBaseline = 'middle';
      fillTextSub(ctx, o.y2Label, 0, 0);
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
      fillTextSub(ctx, label, p.x + p.w - 4, Y - 2);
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
      const right = X + ctx.measureText(label).width + 6 > p.x + p.w;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.textBaseline = 'top';
      fillTextSub(ctx, label, right ? X - 3 : X + 3, p.y + 2);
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
    fillTextSub(ctx, str, x, y);
    ctx.restore();
  }

  // Statik katmanı (key değişince) önbelleğe çizer, sonra dinamik katmanı ekler.
  render(key, drawStatic, drawDynamic) {
    const v = this.view;
    const fullKey = `${key}|${v.version}|${TH.version}`;
    if (fullKey !== this.cacheKey) {
      this.cache.width = v.canvas.width;
      this.cache.height = v.canvas.height;
      const c = themeContext(this.cache.getContext('2d'));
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
