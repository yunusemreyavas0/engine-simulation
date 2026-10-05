// H düzenli vites kolu (manuel şanzıman). Düğmelere tıklanarak veya klavyeden (1–6, R, N) vites seçilir.
import { h } from '../core/dom.js';

const LAYOUT = [
  ['1', 1, 1], ['3', 2, 1], ['5', 3, 1], ['R', 4, 1],
  ['N', 1, 2, 4],
  ['2', 1, 3], ['4', 2, 3], ['6', 3, 3],
];

export function hShifter({ onSelect }) {
  const buttons = {};
  const grid = h('div', { class: 'hshift', role: 'group', 'aria-label': 'Vites kolu' });
  for (const [name, col, row, span] of LAYOUT) {
    const b = h('button', {
      type: 'button', class: `gear-btn${name === 'N' ? ' n' : ''}`,
      style: { gridColumn: span ? `${col} / span ${span}` : String(col), gridRow: String(row) },
      title: name === 'N' ? 'Boş (N)' : name === 'R' ? 'Geri vites (R)' : `${name}. vites`,
    }, name === 'N' ? 'N (boş)' : name);
    b.addEventListener('click', () => onSelect(name));
    buttons[name] = b;
    grid.appendChild(b);
  }
  return {
    el: grid,
    set(current, pending) {
      for (const [n, b] of Object.entries(buttons)) {
        b.classList.toggle('on', n === current);
        b.classList.toggle('pending', n === pending);
      }
    },
  };
}
