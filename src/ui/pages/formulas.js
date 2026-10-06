// Formüller ve varsayımlar sayfası: simülasyonda kullanılan temel denklemler, kısa açıklamalarıyla.
// Ayrıntılı sürüm: docs/FORMULLER.md
import { h } from '../../core/dom.js';
import { pageHeader, card } from '../components.js';
import { rich } from '../../../data/glossary.js';
import { subHtml } from '../../core/subtext.js';

const SECTIONS = [
  {
    title: '1. Krank-biyel mekanizması',
    items: [
      ['x(θ) = r(1 − cos θ) + l − √(l² − r²·sin²θ)', 'Pistonun ÜÖN\'den uzaklığı. r = strok/2 (krank yarıçapı), l = [[biyel]] boyu, θ = [[krankacisi|krank açısı]].'],
      ['V(θ) = V_c + A·x(θ),  V_c = V_d / (ε − 1)', 'Silindir hacmi. A = piston alanı, V_d = süpürme hacmi, ε = [[sikistirma|sıkıştırma oranı]].'],
      ['T = (P − P_karter)·A·dx/dθ', 'Gaz basıncının krank milinde oluşturduğu [[anliktork|anlık tork]] (sanal iş ilkesi).'],
    ],
  },
  {
    title: '2. Termodinamik çevrim',
    items: [
      ['P·Vⁿ = sabit  (n ≈ 1,33)', '[[politropik|Politropik]] sıkıştırma ve genleşme: hacim küçülünce basınç üstel olarak artar.'],
      ['dP/dα = −n·(P/V)·dV/dα + (n − 1)/V·dQ/dα', 'Birinci yasa: basınç hem hacim değişimiyle hem de yanmanın açığa çıkardığı ısıyla (Q) değişir.'],
      ['x_b = 1 − exp(−5·((α − α₀)/Δα)^(m+1))', '[[wiebe|Wiebe]] yanma eğrisi: yakıtın ne kadarının yandığını açıya göre verir.'],
      ['W = ∮P·dV,  IMEP = W / V_d', '[[pv|P-V diyagramının]] alanı çevrim işidir; süpürme hacmine bölünce [[imep|IMEP]] bulunur.'],
    ],
  },
  {
    title: '3. Tork ve güç',
    items: [
      ['P = T·ω = T·2πn/60  →  P[kW] = T[Nm]·n[d/dk] / 9549', '[[guc|Güç]], [[tork]] ile dönme hızının çarpımıdır.'],
      ['BMEP = 4π·T / V_d  (4 zamanlı)', 'Torku motor hacminden bağımsız karşılaştırmak için ortalama efektif basınç.'],
      ['T(n, a) = a·T_tam(n) + (1 − a)·T_min(n)', 'Gaz pedalı (a) tork isteğidir. Gaz kapalıyken T_min negatiftir: [[surtunme]] + [[pompalama]] → motor freni.'],
      ['FMEP = 0,55 + 0,045·S_p + 0,0035·S_p² [bar]', 'Sürtünme kaybı ortalama piston hızıyla (S_p = 2·strok·n/60) artar.'],
    ],
  },
  {
    title: '4. Elektrik motoru',
    items: [
      ['T = T_maks  (n ≤ n_b),   T = P_maks / ω  (n > n_b)', '[[sabittork|Sabit tork]] sonra [[sabitguc|sabit güç]] bölgesi. n_b = [[temeldevir|temel devir]].'],
      ['f = p·n / 60', 'Elektriksel frekans = kutup çifti sayısı × devir.'],
      ['B = i_a + i_b·e^{j120°} + i_c·e^{j240°} = 1,5·I·e^{jθ}', 'Üç fazın alanları toplanınca sabit büyüklükte [[donenalan|dönen bir alan]] oluşur.'],
    ],
  },
  {
    title: '5. Dişliler ve şanzıman',
    items: [
      ['i = z_sürülen / z_süren', '[[disliorani|Dişli oranı]]. Devir bu oranda azalır, tork bu oranda artar.'],
      ['v = (n_motor / (i_vites·i_son))·2π·r / 60', 'Motor devrinden araç hızı. r = lastik yarıçapı, i_son = [[sontahrik|son tahrik]] oranı.'],
      ['T_tekerlek = T_motor·i_vites·i_son·η', 'Tekerlek torku; η = aktarma verimi.'],
      ['Zs·ωs + Zr·ωr = (Zs + Zr)·ωc', '[[planet|Planet dişli]] seti (Willis denklemi). Bir eleman tutulunca diğer ikisi arasındaki oran bulunur.'],
      ['T_pompa = C(SR)·n², T_türbin = TR·T_pompa', '[[torkkonvertoru|Tork konvertörü]]; SR = n_türbin/n_pompa, kalkışta TR ≈ 2.'],
      ['n_sol + n_sağ = 2·n_çember', '[[diferansiyel|Diferansiyel]]: virajda tekerlekler farklı hızda dönebilir.'],
    ],
  },
  {
    title: '6. Araç dinamiği',
    items: [
      ['F_x = μ·N·sin(1,5·atan(12·s))', 'Lastik [[cekis|çekiş kuvveti]]; s = [[patinaj|kayma oranı]]. En fazla μ·N kadar kuvvet taşınabilir.'],
      ['F_d = ½·ρ·Cd·A·v² + Crr·m·g·cos θ + m·g·sin θ', 'Sürüş direnci: [[aero|hava]] + [[yuvarlanma]] + eğim.'],
      ['a = (F_x − F_d) / m', '[[ivme|İvme]]. Dönen parçalar nedeniyle düşük viteste [[esdegerkutle|eşdeğer kütle]] daha büyüktür.'],
      ['ΔN = m·a·h / L', '[[agirliktransferi|Ağırlık transferi]]: hızlanırken yük arka aksa kayar.'],
    ],
  },
  {
    title: '7. Wankel ve hibrit',
    items: [
      ['x = e·cos 3t + R·cos t,  y = e·sin 3t + R·sin t', '[[wankel|Wankel]] gövdesinin [[epitrokoid]] biçimi. Rotorun üç köşesi her an bu eğri üzerindedir.'],
      ['α = φ / 1,5,   T_mil = T_α · 2/3', 'Her rotor yüzü bir odacıktır; 4 zaman eksantrik milin 3 turunda (1080°) tamamlanır.'],
      ['T_toplam = T_motor + gaz·min(T_maks, P_maks/ω)', 'Paralel [[hibrit]]: elektrik motoru aynı mile tork ekler; frende [[rejen|rejeneratif]] şarj eder.'],
    ],
  },
  {
    title: '8. Ses ve devir sınırlayıcı',
    items: [
      ['f_0 = (n / 60) · (z / 2)', 'Motor sesinin temel frekansı: her silindir 2 turda bir ateşler. 4 silindir 3000 d/dk → 100 Hz.'],
      ['f_V8 = f_0 / 2', 'V8 gurultusu: düzlemsiz krank milinde egzoz darbeleri eşit dağılmaz, yarım frekansta alt ses duyulur.'],
      ['θ_ateş,k = 360° + k·720°/z', 'Ses sentezi: her silindir kendi ateşleme açısında bir egzoz basınç darbesi üretir; darbeler boru, rezonans ve susturucudan geçer.'],
      ['f_e = p·n/60,  f_dişli = z_1·n/60', 'Elektrik motoru sesi: elektriksel frekansın 6. ve 12. harmonikleri + redüktör dişli kavrama vınlaması + inverter PWM tonu.'],
      ['T_istek · k(n),  k: 1 → 0 (kırmızı çizgi − 120 … + 20 d/dk)', 'Yumuşak [[sinirlayici|devir sınırlayıcı]]: aç-kapa yerine sürekli azaltma, ibre titremez.'],
    ],
  },
  {
    title: '9. 3D dişliler',
    items: [
      ['r = m·z/2,  r_b = r·cos 20°,  r_a = r + m,  r_f = r − 1,25·m', '[[evolvent|Evolvent]] dişlinin bölüm, temel, diş başı ve diş dibi yarıçapları (m modül, z diş sayısı).'],
      ['ψ(R) = π/(2z) + inv(α) − inv(arccos(r_b/R)),  inv φ = tan φ − φ', 'R yarıçapındaki diş yarı açısı: 3D dişli profili bu formülle çizilir.'],
      ['m_t = m_n / cos β,  a = m_t·(z_1 + z_2)/2', '[[helis|Helis dişlide]] alın modülü ve iki milin eksen mesafesi.'],
    ],
  },
  {
    title: '10. Oyun fiziği',
    items: [
      ['dψ/dt = v·tan δ / L,  dx/dt = v·sin ψ,  dy/dt = v·cos ψ', '[[bisiklet|Bisiklet modeli]]: δ direksiyon açısı, L dingil mesafesi; dönüş yarıçapı R = L / tan δ.'],
      ['δ_maks(v) = δ_0 / (1 + (v / v_ref)²)', 'Hıza duyarlı direksiyon: otoyolda küçük açılar yeter, araç kararlı kalır.'],
      ['Ayırma ekseni teoremi (SAT)', 'İki dikdörtgenin dört eksen üzerindeki izdüşümleri bir yerde ayrılıyorsa çarpışma yoktur; hepsinde örtüşüyorsa çarpışma vardır.'],
      ['δ_maks(v) = δ_0 / (1 + (v / (v_ref · k))²)', 'Direksiyon hassasiyeti k (kullanıcı ayarı): yüksek k daha hızlı ve yüksek hızda daha çok döndürür.'],
    ],
  },
  {
    title: '11. Formula 1 ve bastırma kuvveti',
    items: [
      ['F_z = ½ · ρ · C_L · A · v²', 'Kanatlar ve taban aracı yola bastırır: hız arttıkça lastiklerin taşıyabileceği çekiş kuvveti (μ·F_z) de artar.'],
      ['BMEP = 4π · T / V_d', 'F1 motoru 1,6 L ile 470 N·m verir → ≈ 37 bar ortalama efektif basınç (yol motorlarında 15–26 bar).'],
    ],
  },
];

const ASSUMPTIONS = [
  'Motor, araç ve şanzıman verileri gerçeğe yakın <b>temsili</b> değerlerdir; belirli bir modelin resmi verisi değildir.',
  'Tork eğrileri temsili üretici verisidir; termodinamik çevrim bu torku verecek şekilde ayarlanır (kalibrasyon).',
  'Çevrim tek bölgelidir: alev cephesi, vuruntu, artık gaz ve supap bindirmesi akışı ayrıntılı modellenmez.',
  'Tüm silindirler aynı çevrimi yaşar; ateşleme aralıkları eşittir (720°/silindir sayısı).',
  'Wankel odacığının hacmi, aynı hacim değişimini veren sanal bir pistonla hesaplanır.',
  'Motor sesi gerçek kayıt değil; silindir ateşleme darbeleri ve egzoz akustiğinden (EV: elektromanyetik ve dişli tonları) üretilen fiziksel esinli bir sentezdir.',
  '3D modeller parametriktir: ölçüler motor verisinden (çap, strok, biyel), diğer parça boyutları çapla orantılı temsilidir.',
  'Oyunlarda boyuna hareket tam simülasyondan, yanal hareket kaymasız bisiklet modelinden gelir (yanal lastik kayması yok).',
  'Otomatik şanzımanda vites geçişi sırasında planet elemanlarının ataletleri ihmal edilir.',
  'Araç yalnızca boyuna (ileri-geri) hareket eder; viraj dinamiği yoktur. Tahriksiz aks kaymasız kabul edilir.',
  'Sayısal çözüm 1 ms adımlıdır; frenler ve kavramalar sürtünmeli (yapışma/kayma) modellenir.',
];

export function createFormulasPage() {
  return {
    title: 'Formüller ve varsayımlar',
    mount(root) {
      root.appendChild(pageHeader({
        crumbs: 'Yardım', title: 'Formüller ve varsayımlar',
        desc: 'Simülasyonun arkasındaki temel denklemler. Ayrıntılı liste ve tüm katsayılar: <code>docs/FORMULLER.md</code>.',
      }));
      const grid = h('div', { class: 'grid grid-2' });
      for (const sec of SECTIONS) {
        const list = h('div', { class: 'formula-list' });
        for (const [f, d] of sec.items) {
          list.appendChild(h('div', { class: 'formula' }, h('div', { class: 'f', html: subHtml(f) }), h('div', { class: 'd', html: rich(d) })));
        }
        grid.appendChild(card({ title: sec.title }, list));
      }
      root.appendChild(grid);
      root.appendChild(h('div', { style: { marginTop: '14px' } }, card({ title: 'Basitleştirici varsayımlar' },
        h('ul', { class: 'assume' }, ASSUMPTIONS.map(a => h('li', { html: rich(a) }))))));
    },
  };
}
