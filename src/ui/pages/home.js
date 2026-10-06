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
          'canlı bir simülasyonla keşfet. Altı çizili kelimelerin ([[tork]] gibi) üzerine gelirsen (veya dokunursan) kısa bir açıklama kartı açılır.',
      }));
      const items = [
        ['#/motor/14tsi', '1 · MOTOR', 'Pistonlar, [[biyel]], [[krank]] ve [[supap|supaplar]]; [[dortzaman]] adım adım. ' +
          '[[pv]], tork/güç eğrileri ve [[atesleme]]. 3 silindirden W16’ya, [[boxer]], [[wankel|Wankel]] ve [[hibrit]] dahil 17 içten yanmalı motor + elektrik motoru.'],
        ['#/sanziman/manuel', '2 · ŞANZIMAN', 'Manuel (5 ileri): [[debriyaj]], dişliler, [[senkromec]], [[diferansiyel]]. ' +
          'Otomatik (4/5/9 ileri): [[torkkonvertoru]], [[planet]], kavramalar ve hidrolik mantık.'],
        ['#/birlikte', '3 · BİRLİKTE', 'Seçtiğin motor + şanzıman + araç: gaz, fren, debriyaj ve vitesle sür; ' +
          'tork eğrisinin ve vites oranlarının ivmeyi nasıl belirlediğini gör. Yandan veya arkadan (yol) görünüm.'],
        ['#/surus', '4 · SÜRÜŞ OYUNU', '3D kırmızı coupe ile 3 şeritli sonsuz yolda trafiğe çarpmadan sür. Seçtiğin motor ve şanzıman sürüşü gerçekten değiştirir.'],
        ['#/park', '5 · PARK OYUNU', 'Dik, paralel, 45° çapraz ve geri geri dik park; kolaydan zora 6 senaryo, park sensörü ve [[bisiklet|bisiklet modeli]] direksiyon.'],
      ];
      root.appendChild(h('div', { class: 'home-cards' }, items.map(([href, t, d]) =>
        h('a', { href }, card({ title: t }, h('p', { html: rich(d) }))))));
      root.appendChild(h('div', { class: 'grid grid-2', style: { marginTop: '14px' } },
        card({ title: 'Nasıl kullanılır?' },
          infoBox('Soldaki menüden bir bölüm seç. Motorlar kapalı başlar: <b>▶ Motoru çalıştır</b> düğmesi veya <kbd>K</kbd> tuşu. ' +
            'Her sayfada kaydırıcılarla [[devir]] ve gaz verebilir, ' +
            '<b>⏸ Duraklat</b> ve yavaş çekim düğmeleriyle hareketi inceleyebilirsin. ' +
            'Grafiklerdeki nokta, simülasyonun o anki durumunu gösterir. Sağ üstten motor sesini ve Koyu/Açık temayı değiştirebilirsin. ' +
            'Motor ve şanzıman sayfalarında <b>2D Kesit | 3D Model</b> sekmesiyle parametrik 3D modele geç: döndür, yakınlaştır, [[patlatma|patlat]], kesit al.')),
        card({ title: 'Doğruluk hakkında' },
          infoBox('Hesaplar gerçek formüllere dayanır: krank-biyel kinematiği, [[politropik]] sıkıştırma, ' +
            '[[wiebe]] yanma modeli, tork-güç ilişkisi, dişli oranları ve araç dinamiği. Motor ve araç verileri ' +
            '<b>gerçeğe yakın temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir. ' +
            'Ayrıntılar: <a href="#/formuller">Formüller ve varsayımlar</a>.', 'warn'))));
    },
  };
}
