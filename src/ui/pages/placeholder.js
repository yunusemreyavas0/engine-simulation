// Henüz hazırlanmamış sayfalar için yer tutucu.
import { h } from '../../core/dom.js';
import { pageHeader } from '../components.js';

export function createPlaceholderPage({ crumbs, title, desc, note }) {
  return {
    title,
    mount(root) {
      root.appendChild(pageHeader({ crumbs, title, desc }));
      root.appendChild(h('div', { class: 'placeholder' }, note || 'Bu bölüm hazırlanıyor.'));
    },
  };
}
