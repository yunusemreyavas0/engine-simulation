import { subHtml } from '../src/core/subtext.js';

// Sözlük: yeni başlayanlar için kısa terim açıklamaları.
// Metin içinde [[anahtar]] veya [[anahtar|görünen metin]] yazılınca üzerine gelince açıklama çıkar.

export const GLOSSARY = {
  // --- Motor temel parçaları ---
  silindir: ['Silindir', 'Pistonun içinde aşağı-yukarı hareket ettiği silindir biçimli oda. Yanma burada olur.'],
  piston: ['Piston', 'Silindir içinde aşağı-yukarı giden parça. Yanan gazın basıncı pistonu iter.'],
  biyel: ['Biyel (bağlantı kolu)', 'Pistonu krank miline bağlayan kol. Doğrusal hareketi dönme hareketine çevirir.'],
  krank: ['Krank mili', 'Biyellerin bağlandığı, dirsekli ana mil. Pistonların itmesini dönme hareketine (torka) çevirir.'],
  eksantrik: ['Eksantrik mili (kam mili)', 'Üzerindeki çıkıntılar (kamlar) supapları iterek açar. 4 zamanlı motorda krank milinin YARI hızında döner.'],
  supap: ['Supap (valf)', 'Silindire hava girişini (emme supabı) ve egzoz çıkışını (egzoz supabı) açıp kapatan mantar biçimli kapak.'],
  buji: ['Buji', 'Benzinli motorda kıvılcım çıkararak sıkıştırılmış hava-yakıt karışımını tutuşturan parça.'],
  enjektor: ['Enjektör', 'Yakıtı çok yüksek basınçla ve ince damlacıklar halinde püskürten valf.'],
  kizdirma: ['Kızdırma bujisi', 'Dizel motorda soğuk çalıştırmada yanma odasını ısıtan eleman. Ateşleme yapmaz; dizel kendiliğinden tutuşur.'],
  volan: ['Volan', 'Krank milinin ucundaki ağır disk. Dönme ataletiyle devri dengeler; debriyaj bunun üzerine bastırır.'],
  // --- Geometri ---
  cap: ['Silindir çapı', 'Silindirin iç çapı (mm). Pistonun üst yüzey alanını belirler.'],
  strok: ['Strok (kurs)', 'Pistonun ÜÖN ile AÖN arasında aldığı yol (mm). Krank yarıçapının 2 katıdır.'],
  hacim: ['Motor hacmi', 'Tüm silindirlerin süpürme hacimlerinin toplamı. Süpürme hacmi = piston alanı × strok.'],
  sikistirma: ['Sıkıştırma oranı', 'Silindirin en büyük hacminin (AÖN) en küçük hacmine (ÜÖN) oranı. Ör. 10,5:1. Yüksek oran = daha yüksek verim.'],
  uon: ['ÜÖN (Üst Ölü Nokta)', 'Pistonun en üst konumu. Burada piston bir an durur ve yön değiştirir.'],
  aon: ['AÖN (Alt Ölü Nokta)', 'Pistonun en alt konumu.'],
  krankacisi: ['Krank açısı', 'Krank milinin döndüğü açı (derece). 4 zamanlı motorda bir tam çevrim 720° (2 tur) sürer.'],
  // --- Çevrim ---
  dortzaman: ['4 zamanlı çevrim', 'Emme → Sıkıştırma → Yanma (İş) → Egzoz. Her zaman yarım tur (180°), tüm çevrim 2 tur (720°) sürer.'],
  emme: ['Emme zamanı', 'Piston aşağı iner, emme supabı açıktır; silindire taze hava (benzinlide hava-yakıt) dolar.'],
  sikistirmazamani: ['Sıkıştırma zamanı', 'Supaplar kapalı, piston yukarı çıkar; gaz sıkışır, basıncı ve sıcaklığı artar.'],
  yanma: ['Yanma (iş) zamanı', 'Yakıt yanar, basınç çok yükselir ve pistonu aşağı iter. Motorun iş ürettiği TEK zamandır.'],
  egzoz: ['Egzoz zamanı', 'Egzoz supabı açılır, piston yukarı çıkarak yanmış gazları dışarı atar.'],
  atesleme: ['Ateşleme sırası', 'Silindirlerin hangi sırayla ateşlendiği (ör. 1-3-4-2). Titreşimi azaltacak şekilde seçilir.'],
  ateslemearaligi: ['Ateşleme aralığı', 'İki ateşleme arasındaki krank açısı. Eşit aralıklı motorda 720° / silindir sayısı.'],
  pv: ['P-V diyagramı', 'Silindir basıncının (P) hacme (V) göre grafiği. Çevrilen alanın büyüklüğü, bir çevrimde yapılan işe eşittir.'],
  politropik: ['Politropik süreç', 'P·Vⁿ = sabit kuralına uyan sıkıştırma/genleşme. n ≈ 1,3: gaz hem ısınır hem de duvarlara biraz ısı kaybeder.'],
  wiebe: ['Wiebe fonksiyonu', 'Yakıtın krank açısına göre nasıl yandığını (ısı salınımını) tarif eden S biçimli matematiksel eğri.'],
  imep: ['IMEP (ortalama indike basınç)', 'Çevrim işini süpürme hacmine bölerek bulunan "ortalama" basınç. Motorlar arası karşılaştırmayı kolaylaştırır.'],
  bmep: ['BMEP (ortalama efektif basınç)', 'Krank milinden alınan torka karşılık gelen ortalama basınç. BMEP = 4π·Tork / Hacim (4 zamanlı).'],
  surtunme: ['Sürtünme kaybı', 'Piston segmanları, yataklar, supap mekanizması ve yağ pompasında kaybolan iş. Devirle artar.'],
  pompalama: ['Pompalama kaybı', 'Gaz kelebeği kısıkken pistonun düşük basınçlı havayı emmek için harcadığı iş. P-V diyagramındaki alt küçük döngü.'],
  kelebek: ['Gaz kelebeği', 'Benzinli motorda emme havasını kısan klape. Kısık kelebek = düşük emme basıncı = az hava = az tork.'],
  rolanti: ['Rölanti', 'Gaza basılmadan motorun kendi kendine çalıştığı en düşük devir (≈ 700–900 d/dk).'],
  redline: ['Kırmızı çizgi', 'Motorun güvenle çıkabileceği en yüksek devir. Devir sınırlayıcı burada yakıtı keser.'],
  dinamometre: ['Dinamometre', 'Motoru istenen devirde tutup ürettiği torku ölçen test tezgâhı. Motor sayfası bu şekilde çalışır.'],
  // --- Tork & güç ---
  tork: ['Tork (döndürme momenti)', 'Mili döndürmeye çalışan kuvvetin etkisi (Nm). "Ne kadar güçlü itiyor" gibi düşünebilirsin.'],
  guc: ['Güç', 'Birim zamanda yapılan iş. Güç = Tork × açısal hız. P[kW] = T[Nm] × n[d/dk] / 9549.'],
  devir: ['Devir (d/dk)', 'Krank milinin bir dakikadaki tur sayısı (rpm).'],
  anliktork: ['Anlık tork', 'Krank milindeki torkun açıya göre değişimi. Silindir sayısı arttıkça dalgalanma azalır.'],
  atalet: ['Atalet kuvveti', 'Hızlanıp yavaşlayan piston ve biyelin kütlesinden doğan kuvvet. Devrin karesiyle artar; ortalama torka katkısı sıfırdır.'],
  // --- Aşırı doldurma ---
  turbo: ['Turbo şarj', 'Egzoz gazının döndürdüğü türbin, aynı mil üzerindeki kompresörle emme havasını sıkıştırır. Daha çok hava = daha çok tork.'],
  kompresor: ['Kompresör (süper şarj)', 'Krank milinden kayışla döndürülen hava pompası. Turbo gibi havayı sıkıştırır ama gecikmesi yoktur.'],
  turbogecikme: ['Turbo gecikmesi', 'Gaza basınca türbinin hızlanıp basınç oluşturması için geçen süre. Düşük devirde daha belirgindir.'],
  sarjbasinci: ['Şarj (turbo) basıncı', 'Emme manifoldundaki basıncın atmosfer basıncının ne kadar üstünde olduğu (bar).'],
  atmosferik: ['Atmosferik motor', 'Turbo veya kompresörü olmayan motor; havayı sadece pistonun emişiyle alır.'],
  // --- Dizilim ---
  boxer: ['Boxer motor', 'Silindirlerin karşılıklı yatay (180°) dizildiği motor. Karşılıklı pistonlar boks yapan yumruklar gibi aynı anda içe-dışa gider; titreşimi azdır, ağırlık merkezi alçaktır.'],
  wankel: ['Wankel (döner) motor', 'Pistonsuz motor: üçgen biçimli rotor oval bir gövdede eksantrik mil etrafında döner. Rotorun her yüzü ayrı bir yanma odasıdır; supap yerine portlar kullanılır.'],
  epitrokoid: ['Epitrokoid', 'Wankel gövdesinin "şişman 8" benzeri iç şekli. Bir dairenin başka bir daire etrafında yuvarlanırken üzerindeki bir noktanın çizdiği eğridir; rotorun köşeleri hep bu yüzeye değer.'],
  hibrit: ['Hibrit', 'Hem içten yanmalı motoru hem de elektrik motoru olan araç. Paralel hibritte ikisi aynı mili döndürür; elektrik motoru destek verir ve frenlerken enerji geri kazanır.'],
  sinirlayici: ['Devir sınırlayıcı', 'Motor kırmızı çizgiye gelince yakıtı/ateşlemeyi azaltarak devrin daha fazla yükselmesini önleyen sistem. Motoru aşırı devirden korur.'],
  evolvent: ['Evolvent dişli profili', 'Dişlerin yan yüzeyi, bir daireye sarılı ipin çözülürken ucunun çizdiği eğridir. Böylece dişliler kavraşırken hız oranı sabit kalır ve sessiz çalışır.'],
  helis: ['Helis dişli', 'Dişleri eksene eğik (vida gibi) açılmış dişli. Aynı anda daha çok diş kavraştığı için düz dişliden sessiz ve güçlüdür; eksenel itme oluşturur.'],
  patlatma: ['Patlatılmış görünüm', 'Parçaların birbirinden uzaklaştırılarak gösterildiği çizim türü: neyin nereye bağlandığı kolayca görülür.'],
  bisiklet: ['Bisiklet modeli', 'Aracı ön ve arka birer tekerlekli bir bisiklet gibi düşünen basit direksiyon modeli: dönüş yarıçapı R = L / tan δ.'],
  sira: ['Sıra motor', 'Tüm silindirler tek sıra halinde arka arkaya dizilir (ör. 4 silindir sıra).'],
  vmotor: ['V motor', 'Silindirler iki sıra halinde V şeklinde dizilir; ortak bir krank milini çevirir. Motor kısalır.'],
  wmotor: ['W motor', 'Dört silindir sırası W biçiminde dizilir. İki dar açılı V motorun birleşimi gibidir.'],
  xmotor: ['X motor', 'Dört silindir sırası, önden bakınca X biçiminde (ikisi yukarı, ikisi aşağı) tek krank miline bağlanır. Çok kısa ve kompakt bir blokta çok sayıda silindir toplar; tank ve uçak motorlarında kullanılmıştır.'],
  // --- Elektrik ---
  stator: ['Stator', 'Motorun sabit (dönmeyen) dış kısmı. Üzerindeki bobinler dönen manyetik alanı oluşturur.'],
  rotor: ['Rotor', 'Motorun dönen kısmı. PMSM\'de üzerinde kalıcı mıknatıslar bulunur.'],
  donenalan: ['Dönen manyetik alan', '120° aralıklı üç bobine, aralarında 120° faz farkı olan akım verilince oluşan, dönen mıknatıs etkisi.'],
  ucfaz: ['3 fazlı akım', 'Aynı frekanslı ama birbirine göre 120° kaydırılmış üç alternatif akım.'],
  inverter: ['İnverter (evirici)', 'Bataryanın doğru akımını (DC) motorun ihtiyaç duyduğu 3 fazlı alternatif akıma çeviren güç elektroniği.'],
  rejen: ['Rejeneratif frenleme', 'Fren yaparken motorun jeneratör gibi çalışması: hareket enerjisi elektriğe çevrilip bataryaya geri yüklenir.'],
  sabittork: ['Sabit tork bölgesi', 'Düşük devirlerde elektrik motoru akım sınırı nedeniyle sabit (en yüksek) torku verebilir.'],
  sabitguc: ['Sabit güç bölgesi', 'Temel devrin üstünde gerilim sınırına ulaşılır; güç sabit kalır, tork devirle ters orantılı düşer.'],
  temeldevir: ['Temel devir', 'Sabit tork bölgesinin bittiği devir: n = P / T. Bu devirde hem tam tork hem tam güç vardır.'],
  // --- Şanzıman ---
  sanziman: ['Şanzıman (vites kutusu)', 'Motor devrini ve torkunu tekerleklere uygun oranlarda ileten dişli kutusu.'],
  debriyaj: ['Debriyaj (kavrama)', 'Motor ile şanzımanı birbirine bağlayan/ayıran sürtünmeli kavrama. Pedala basınca ayrılır.'],
  baski: ['Baskı plakası', 'Yaylarıyla debriyaj diskini volana bastıran plaka.'],
  disk: ['Debriyaj diski', 'İki yüzü sürtünme balatalı disk; şanzıman giriş miline bağlıdır.'],
  girismili: ['Giriş mili', 'Debriyajdan şanzımana dönüşü getiren mil. Debriyaj bırakılınca motor devriyle döner.'],
  cikismili: ['Çıkış mili', 'Seçilen vitese göre dönen ve hareketi diferansiyele aktaran mil.'],
  senkromec: ['Senkromeç (senkronizör)', 'Vites takılmadan önce dişli ile mili sürtünmeyle aynı hıza getiren konik halka düzeneği. Vitesin "cızırtısız" geçmesini sağlar.'],
  kavramakovani: ['Kavrama kovanı', 'Senkromeçteki kayan kovan. Vites kolu onu sağa-sola iter; dişliyi mile kilitler.'],
  vitesorani: ['Vites oranı', 'Giriş devri / çıkış devri. Büyük oran (ör. 3,77) = çok tork, az hız. Küçük oran (ör. 0,65) = az tork, çok hız.'],
  sontahrik: ['Son tahrik oranı', 'Diferansiyel dişlisinin oranı. Şanzıman çıkışı ile tekerlek arasındaki son azaltma (ör. 3,94:1).'],
  diferansiyel: ['Diferansiyel', 'Virajda iç ve dış tekerleklerin farklı hızlarda dönmesine izin veren dişli düzeneği.'],
  aradisli: ['Ara dişli (geri vites)', 'Geri viteste dönüş yönünü ters çevirmek için araya giren ek dişli.'],
  disli: ['Dişli', 'Dişleri birbirine geçen çark. Küçük dişli büyük dişliyi çevirince hız azalır, tork artar.'],
  disliorani: ['Dişli oranı', 'Sürülen dişlinin diş sayısı / süren dişlinin diş sayısı. Hız bu oranda azalır, tork bu oranda artar.'],
  torkkonvertoru: ['Tork konvertörü', 'Otomatik şanzımanda debriyaj yerine kullanılan, yağ ile çalışan hidrolik kavrama. Kalkışta torku artırabilir.'],
  pompa: ['Pompa çarkı (impeller)', 'Tork konvertörünün motora bağlı tarafı; yağı dışarı doğru fırlatır.'],
  turbin: ['Türbin', 'Tork konvertörünün şanzımana bağlı tarafı; pompadan gelen yağ akışıyla döner.'],
  statortk: ['Stator (tork konvertörü)', 'Pompa ile türbin arasında, tek yönlü kavrama üzerinde duran kanatlı çark. Yağı yönlendirerek torku artırır.'],
  kilitleme: ['Kilitleme kavraması', 'Tork konvertöründe pompa ile türbini mekanik olarak birleştiren kavrama. Kaymayı ve kaybı sıfırlar.'],
  kayma: ['Kayma (hız oranı)', 'Tork konvertöründe türbin devri / pompa devri. 0 = durma (stall), 1 = tam bağlı.'],
  stall: ['Stall (durma) devri', 'Araç dururken (türbin kilitliyken) tam gazda motorun çıkabildiği devir.'],
  planet: ['Planet dişli seti', 'Güneş dişli, planet dişliler, taşıyıcı ve çember dişliden oluşan dişli grubu. Hangi parçanın tutulduğuna göre farklı oranlar verir.'],
  gunes: ['Güneş dişli', 'Planet setinin ortasındaki dişli.'],
  tasiyici: ['Planet taşıyıcı', 'Planet dişlilerin millerini taşıyan, kendisi de dönebilen parça.'],
  cember: ['Çember (halka) dişli', 'İç tarafı dişli olan, planet dişlileri dıştan saran büyük halka.'],
  ravigneaux: ['Ravigneaux seti', 'İki güneş dişli, iki tip planet ve tek çember dişliden oluşan bileşik planet seti. Az yerde çok vites oranı verir.'],
  kavramaok: ['Çok diskli kavrama', 'Hidrolik basınçla sıkıştırılan disk paketi; iki parçayı birbirine bağlar (ör. girişi güneş dişliye).'],
  fren: ['Fren / bant (otomatik şanzıman)', 'Bir planet elemanını gövdeye kilitleyerek durduran kavrama.'],
  tekyon: ['Tek yönlü kavrama', 'Bir yöne serbest dönüp diğer yöne kilitlenen eleman (serbest çark). Vites geçişini yumuşatır.'],
  valfgovdesi: ['Hidrolik valf gövdesi', 'Yağ kanalları ve sürgülü valflerle kavramalara basınçlı yağ yönlendiren "hidrolik beyin".'],
  solenoid: ['Solenoid valf', 'Elektrikle açılıp kapanan valf. Şanzıman bilgisayarı (TCU) vites geçişlerini bunlarla yönetir.'],
  tcu: ['TCU', 'Şanzıman kontrol ünitesi: hız ve gaz konumuna bakarak hangi vitese geçileceğine karar veren bilgisayar.'],
  vitesharitasi: ['Vites geçiş haritası', 'Hangi hız ve gaz konumunda vites büyütüleceğini/küçültüleceğini gösteren tablo.'],
  // --- Araç ---
  cekis: ['Çekiş kuvveti', 'Lastiğin yola uyguladığı ileri itme kuvveti. Tekerlek torku / tekerlek yarıçapı.'],
  patinaj: ['Patinaj (kayma oranı)', 'Tekerleğin çevresel hızı ile araç hızı arasındaki fark oranı. %10–15 civarında en çok çekiş elde edilir.'],
  mu: ['Sürtünme katsayısı μ', 'Lastik ile yol arasındaki tutunma. Kuru asfaltta ≈1, ıslakta ≈0,7, karda ≈0,3, buzda ≈0,1.'],
  aero: ['Aerodinamik direnç', 'Havanın araca uyguladığı karşı kuvvet: ½·ρ·Cd·A·v². Hızın karesiyle artar.'],
  yuvarlanma: ['Yuvarlanma direnci', 'Lastiğin ezilip düzelmesinden doğan direnç: Crr·m·g. Hızdan neredeyse bağımsızdır.'],
  esdegerkutle: ['Eşdeğer kütle', 'Araç kütlesine, dönen parçaların (tekerlek, motor, dişliler) ataletinin eklenmiş hali. Düşük viteste daha büyüktür.'],
  agirliktransferi: ['Ağırlık transferi', 'Hızlanırken ağırlığın arka aksa, frenlerken ön aksa kayması. Önden çekişte kalkışta çekişi azaltır.'],
  ivme: ['İvme', 'Hızın değişim hızı (m/s²). a = Net kuvvet / kütle.'],
};

// [[anahtar]] veya [[anahtar|metin]] işaretlerini açıklamalı <span>'lara çevirir (HTML döndürür).
// Ayrıca F_{çekiş} gibi alt indisleri <sub> yapar.
export function rich(text) {
  return subHtml(text).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, key, label) => {
    const entry = GLOSSARY[key];
    const shown = label || (entry ? entry[0] : key);
    if (!entry) return shown;
    return `<span class="term" data-term="${key}" tabindex="0" role="button">${shown}</span>`;
  });
}
