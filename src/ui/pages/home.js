// Başlangıç sayfası: ne yapılabileceğini ve nereden başlanacağını anlatır.
import { h } from '../../core/dom.js';
import { pageHeader, card, infoBox } from '../components.js';
import { rich } from '../../../data/glossary.js';

export function createHomePage() {
  return {
    title: 'Başlangıç',
    mount(root) {
      root.appendChild(pageHeader({
        crumbs: 'Hoş geldin',
        title: 'Motor & Şanzıman Simülatörü',
        desc: 'Bir otomobilin motorunun ve şanzımanının nasıl çalıştığını, gerçek fizik formülleriyle hesaplanan ' +
          'canlı bir simülasyonla keşfet. Altı noktalı çizgili kelimelerin ([[tork]] gibi) üzerine gelirsen kısa açıklama görürsün.',
      }));
      const items = [
        ['#/motor/14tsi', '1 · MOTOR', 'Pistonlar, [[biyel]], [[krank]] ve [[supap|supaplar]]; [[dortzaman]] adım adım. ' +
          '[[pv]], tork/güç eğrileri ve [[atesleme]]. 8 içten yanmalı motor + elektrik motoru.'],
        ['#/sanziman/manuel', '2 · ŞANZIMAN', 'Manuel: [[debriyaj]], dişliler, [[senkromec]], [[diferansiyel]]. ' +
          'Otomatik: [[torkkonvertoru]], [[planet]], kavramalar ve hidrolik mantık.'],
        ['#/birlikte', '3 · BİRLİKTE', 'Seçtiğin motor + şanzıman + araç: gaz, fren, debriyaj ve vitesle sür; ' +
          'tork eğrisinin ve vites oranlarının ivmeyi nasıl belirlediğini gör.'],
      ];
      root.appendChild(h('div', { class: 'home-cards' }, items.map(([href, t, d]) =>
        h('a', { href }, card({ title: t }, h('p', { html: rich(d) }))))));
      root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
        card({ title: 'Nasıl kullanılır?' },
          infoBox('Soldaki menüden bir bölüm seç. Her sayfada kaydırıcılarla [[devir]] ve gaz verebilir, ' +
            '<b>⏸ Duraklat</b> ve yavaş çekim düğmeleriyle hareketi inceleyebilirsin. ' +
            'Grafiklerdeki nokta, simülasyonun o anki durumunu gösterir.')),
        card({ title: 'Doğruluk hakkında' },
          infoBox('Hesaplar gerçek formüllere dayanır: krank-biyel kinematiği, [[politropik]] sıkıştırma, ' +
            '[[wiebe]] yanma modeli, tork-güç ilişkisi, dişli oranları ve araç dinamiği. Motor ve araç verileri ' +
            '<b>gerçeğe yakın temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir. ' +
            'Ayrıntılar: <a href="#/formuller">Formüller ve varsayımlar</a>.', 'warn'))));
    },
  };
}
