// Tema: sistem teması varsayılanı, kayıtlı seçim, açık temada renk eşleştirmesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme, mapColor, TOKENS } from '../src/core/theme.js';

test('kayıtlı seçim yoksa sistem teması izlenir', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('bozuk', false), 'light');
});

test('koyu temada renkler değişmez; açık temada arka plan/yazı tonları eşleşir', () => {
  assert.equal(mapColor('#0f151d', 'dark'), '#0f151d');
  assert.equal(mapColor('#0f151d', 'light'), '#ffffff');
  assert.equal(mapColor('#E6EDF3', 'light'), TOKENS.light.text);
  assert.equal(mapColor('rgba(13, 17, 23, 0.8)', 'light'), 'rgba(248,250,252,0.8)');
  assert.equal(mapColor('#ff5a3c', 'light'), '#ff5a3c', 'renk tonu taşıyan çizimler korunur');
  const g = {};
  assert.equal(mapColor(g, 'light'), g, 'gradyan nesneleri aynen geçer');
});

// Göreli parlaklık (WCAG) ile okunabilirlik
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('iki temada da canvas yazıları zemin üzerinde okunur (kontrast ≥ 4,5)', () => {
  for (const t of ['dark', 'light']) {
    const T = TOKENS[t];
    assert.ok(contrast(T.text, T.canvas) >= 7, `${t} text`);
    assert.ok(contrast(T.muted, T.canvas) >= 4.5, `${t} muted`);
  }
  for (const c of ['#7ee0c3', '#ffd166', '#4fb3ff', '#fff6a8']) {
    assert.ok(contrast(mapColor(c, 'light'), '#ffffff') >= 3, `açık temada ${c}`);
  }
});
