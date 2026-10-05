// Sözlük sayfası: tüm terimler alfabetik.
import { h } from '../../core/dom.js';
import { pageHeader, card } from '../components.js';
import { GLOSSARY } from '../../../data/glossary.js';

export function createGlossaryPage() {
  return {
    title: 'Sözlük',
    mount(root) {
      root.appendChild(pageHeader({ crumbs: 'Yardım', title: 'Sözlük', desc: 'Simülatörde geçen terimlerin kısa açıklamaları.' }));
      const search = h('input', { type: 'search', placeholder: 'Terim ara…', style: { width: '100%', padding: '8px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '8px' } });
      const entries = Object.values(GLOSSARY).sort((a, b) => a[0].localeCompare(b[0], 'tr'));
      const dl = h('dl', { class: 'glossary-list' });
      const render = () => {
        const q = search.value.trim().toLocaleLowerCase('tr');
        dl.innerHTML = '';
        entries.filter(([t, d]) => !q || t.toLocaleLowerCase('tr').includes(q) || d.toLocaleLowerCase('tr').includes(q))
          .forEach(([t, d]) => { dl.appendChild(h('dt', null, t)); dl.appendChild(h('dd', null, d)); });
      };
      search.addEventListener('input', render);
      render();
      root.appendChild(card({ title: `${entries.length} terim` }, search, dl));
    },
  };
}
