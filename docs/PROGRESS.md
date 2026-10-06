# İlerleme

> **YARIM: 3. tur devam ediyor** — eksik aşamalar:
> 3D-6 cila/docs (README, ekran görüntüleri, son kontroller). (Bitince burası "TÜM İŞ BİTTİ, merge edilebilir" olacak.)

## 3. tur özeti
1. 2. tur PR'ı main'e birleştirilmişti; dal güncel main'den devam ediyor.
2. Three.js r160 yerel kopya olarak eklendi (`src/vendor/`), paketleyici satır içi export'u destekliyor.
3. **3D-1 tamam:** `src/three/viewer.js` (sahne, ışık, tema, yörünge kontrolü, seçim, patlatma, kesit, saydam/tel kafes,
   kalite, FPS, durağan mesh birleştirme), `src/ui/view3d.js` (2D Kesit | 3D Model sekmesi, parça listesi + açıklama kartı),
   `src/three/engine3d.js` (tüm parçalar, simülasyonla eş zamanlı, 4 zaman renkleri). Sıra/V/W/boxer aynı kurucuyla çalışıyor.
4. Evolvent dişli profili `src/core/gearProfile.js`, 3D yerleşim kinematiği `src/engine/layout3d.js` (testli).
5. **3D-2 tamam:** tüm motorların 3D'si — sıra/V/W/boxer (turbo, kompresör, dizel enjektör + kızdırma), Wankel
   (`src/three/wankel3d.js`: epitrokoid gövde, rotor + iç dişli, sabit dişli, eksantrik mil, renkli odacıklar), elektrik motoru
   (`src/three/electric3d.js`: oluklu stator, faz akımıyla parlayan sargılar, mıknatıslı rotor, inverter, 17:61×20:64 redüktör,
   diferansiyel), hibrit (motor + pankek elektrik motoru + inverter + batarya). Elektrik motoru sayfasına da 3D sekmesi eklendi.
6. **3D-3 tamam:** `src/three/gearbox3d.js` — manuel 5+R (volan, debriyaj diski + yaylar, baskı plakası, diyafram yayı,
   rulman + çatal, giriş/çıkış milleri, gerçek diş sayılı helis dişliler, geri ara dişlisi, senkromeç göbek/manşon/halkaları,
   çatallar + raylar, son tahrik, diferansiyel) ve otomatik 4/5/9 (konvertör pompa/türbin/stator/kilitleme, gerotor pompa,
   kavrama/fren paketleri devredeyken yeşil, Ravigneaux + arka setler, tek yönlü kavrama, valf gövdesi + solenoidler).
7. **G1 tamam (Sürüş Oyunu, 4. menü `#/surus`):** `src/game/driving.js` (Powertrain'e bağlı boyuna hareket, bisiklet modeli
   direksiyon, trafik, SAT çarpışma, bariyer, skor, 3-2-1-START ve otomatik marş, manuelde otomatik debriyaj yardımı),
   `src/three/car3d.js` (kırmızı coupe + trafik araçları), `src/three/gameScene.js` (sonsuz yol, ağaçlar, tabelalar, takip
   kamerası, tema), `src/ui/gameUi.js` (kurulum, küçük HUD, dokunmatik düğmeler). Oyun testleri `tests/game.test.mjs`.
8. **G2 tamam (Park Oyunu, 5. menü `#/park`):** `src/game/parking.js` — 6 senaryo (dik ileri, 45° çapraz, paralel orta,
   geri geri dik, paralel dar, geri geri dik dar), bisiklet modeli (en çok ≈34° direksiyon), çarpışma sayımı (temas başına bir),
   park sensörü + bip, başarı: 4 köşe yuvada + açı toleransı + 1 s durma + çarpışmasız → "Tebrikler!", sonraki/tekrar.
   Takip/üstten kamera (V). Ortak kontroller `src/game/controls.js` (geri sayım, debriyaj yardımı, vites).
9. Doğrulama: 110 birim testi; e2e (SwiftShader) 3D sekmesi konsol hatasız; açık tema ve mobil (file://) kontrol edildi.

## 3. tur bilinen sorunlar
- BİLİNEN SORUN: Headless yazılım GL (SwiftShader, CPU ile çizim) 1.4 TSI 3D görünümünde yalnızca 3–5 fps veriyor; bu ortamda
  60 fps ölçülemez. JS tarafı güncelleme ≈ 0,1 ms/kare, model ≈ 150 çizim çağrısı / 50 bin üçgen → gerçek GPU'da 60 fps
  beklenir. Telefon/tablette varsayılan kalite "Düşük".

## 3. tur varsayımları
- Varsayım: Three.js r160 seçildi (tek dosyalık ES modülü, ek import yok); OrbitControls gibi eklentiler yerine kendi küçük
  yörünge kontrolümüz yazıldı (eklentiler 'three' çıplak içe aktarma kullandığından file:// paketine uymaz).
- Varsayım: 3D modeller temsili oranlardadır (çap, strok, biyel boyu gerçek veriden; blok/kapak/turbo ölçüleri çapla orantılı).
  Blok, kapak ve karter varsayılan olarak yarı saydamdır (içi görünsün diye); "Saydam" modu hepsini saydamlaştırır.
- Varsayım: Supaplar silindir eksenine paralel çizildi (gerçekte birkaç derece eğiktir); kam lobu fazı gerçek supap zamanlamasından.
- Varsayım: Sürüş oyununda trafik araçları sabit hızlıdır ama öndeki araca yaklaşınca onun hızına iner (birbirine çarpmaz).
  Skor = gidilen mesafe/10 + geçilen araç × 25. Bariyere değmek de çarpışma sayılır. En iyi skor localStorage'da.
- Varsayım: Manuelde "Otomatik debriyaj" varsayılan açıktır: kalkışta debriyaj devirle kavrar (santrifüj kavrama gibi), vites
  değiştirirken 0,65 s ayrılıp yumuşak kavranır. Kapatılırsa C tuşu tamamen oyuncudadır.
- Varsayım: Park oyununda gaz pedalı %60 ile sınırlandı (park hızında hassas kontrol). Otomatikte vites değiştirirken fren basılı
  sayılır (vites kilidi oyunda engel olmasın). START anında otomatik şanzıman D'ye alınır.
- Varsayım: Oyunlarda direksiyon yalnızca ←/→ oklarıyla; W/S veya ↑/↓ gaz/fren; D/R/N/P otomatik seçici, 1–5/R/N manuel vites,
  C debriyaj, K marş (BİRLİKTE sayfasıyla aynı tuşlar korunur, A/D direksiyona verilmedi çünkü D = Drive).

---

# 2. tur kaydı

> **TÜM İŞ BİTTİ, merge edilebilir.** (2. tur: A1–A8 revizyonlar + B1, B3, B4, B5 eklemeler + R5 cila tamam.)

## 2. tur özeti (10 satır)
1. **Revizyonlar (A1–A8):** kırmızı spor coupe (logosuz), Wikipedia tarzı sözlük kartı (fare/Tab/dokunma), Apple sistem fontu + tabular-nums.
2. Manuel **5 ileri + R**; otomatik **4 / 5 / 9 ileri** (genel planet çözücü, oranlar dişlerden Willis ile), yumuşak devir sınırlayıcı.
3. Gerçek alt indisler (`<sub>`, canvas'ta `fillTextSub`); motorlar **kapalı başlar** — "Motoru çalıştır"/`K`, marş ~200 d/dk, EV'de "Hazır".
4. **B1:** 9 yeni motor — 3/5/6 silindir, boxer 4/6, V10, V6 TDI, **Wankel** (epitrokoid kesit, iki rotor), **hibrit** (elektrik destek + rejen + batarya).
5. **B3:** Web Audio motor sesi (dosyasız): f₀ = n/60·z/2 + harmonikler + motor karakterleri, turbo ıslığı/"psşt", EV vınlaması, marş.
6. **B4:** Koyu/Açık tema (sistem varsayılanı, localStorage), canvas renkleri iki temada okunur (kontrast testi).
7. **B5:** BİRLİKTE'de yandan + **arkadan 3 şeritli yol görünümü** (`V`), kuvvet okları ve denge çubuğu.
8. **Doğrulama:** 86 birim testi geçiyor; Playwright e2e http, file://, mobil (390 px) ve açık temada: konsol hatası yok, yatay taşma yok, AudioContext "running".
9. Performans: en ağır sayfa (9 ileri otomatik) kare başına ≈ 2,4 ms (update + draw).
10. Belgeler: README, `docs/FORMULLER.md` (§9–12 yeni), uygulama içi Formüller sayfası, `docs/screenshots/` güncellendi. 3D/oyunlar 2. parçaya bırakıldı.

## 2. tur bilinen sorunlar / sınırlar
- BİLİNEN SORUN (küçük): Açık temada canvas'ın nötr renkleri otomatik eşleştirilir; birkaç ikincil çizim ayrıntısı (ör. metal tonları) koyu temadakiyle aynı kalır.
- Wankel odacık hacmi sanal pistonla (sinüs) yaklaşıklanır; kesitteki görsel sıkıştırma oranı ≈ 9 (veride 10).
- Motor sesi temsili sentezdir; gerçek kayıt değildir. Headless tarayıcıda yalnızca AudioContext'in hatasız çalıştığı doğrulanabilir (kulakla dinleme yapılamadı).
- Hibritte enerji yönetimi basittir (gazla destek, gaz kesilince/frende şarj); motor kapatma (EV modu) yoktur.

## 2. tur durum
- [x] A1 BİRLİKTE yan görünümde kırmızı spor coupe (`src/render/sportsCar.js`, logo/amblem yok; arka görünüm de hazır)
- [x] A2 Sözlük terimleri: düz alt çizgi + Wikipedia önizlemesi benzeri kart (fare, Tab odağı, dokunma, Esc)
- [x] A3 Apple sistem yazı tipi yığını, tabular-nums (font dosyası/CDN yok)
- [x] A4 Manuel 5 ileri + R (diş: 11:38, 19:36, 28:36, 34:33, 39:30, R 12:20:43, son tahrik 16:61)
- [x] A5 Otomatik 4 / 5 / 9 ileri; genel planet çözücü (`solveGearset`), eleman tablosu, hidrolik, arka setler
- [x] A6 Yumuşak devir sınırlayıcı (aşağıdaki "A6 inceleme" notuna bakın) + `tests/limiter.test.mjs`
- [x] A7 Alt indisler: `x_{alt}` → HTML `<sub>`, canvas'ta `fillTextSub` (`src/core/subtext.js`)
- [x] B1 Yeni motorlar: 1.0 TSI (3 sil.), 2.5 TFSI (5 sil.), 3.0 sıralı 6, Boxer 4 2.0, Boxer 6 3.8, V10 5.2, V6 3.0 TDI,
  Wankel 1.3 iki rotor (`src/engine/wankel.js`, `src/render/wankelSection.js`), Hibrit 2.0 + elektrik (`src/engine/hybrid.js`;
  güç aktarımında destek, rejeneratif şarj, batarya doluluğu). `tests/newengines.test.mjs` (8 test). Yeni araç: hafif spor coupe (RWD).
- [x] B3 Motor sesi: `src/audio/engineSound.js` (Web Audio, dosyasız; f₀ = n/60 · z/2, harmonikler, egzoz ritmi, V8 f₀/2 gurultusu,
  V10/V12/W16 parlak, boxer, dizel tıkırtısı, turbo ıslığı + "psşt", Wankel kare dalga vızıltısı, EV oluk vınlaması, marş, rölanti).
  `src/ui/soundControl.js`: sağ üstte aç/kapat + düzey (localStorage), ilk kullanıcı hareketinden sonra başlar. `tests/sound.test.mjs`.
- [x] B4 Tema: `src/core/theme.js` (Koyu/Açık, sistem varsayılanı, localStorage try/catch, `TH` belirteçleri, `themeContext` ile canvas
  renk eşleştirmesi), sağ üstte düğme, açık tema CSS değişkenleri. `tests/theme.test.mjs` (kontrast denetimi dahil).
- [x] B5 BİRLİKTE: "Yandan" / "Arkadan (yol)" geçişi (düğme + `V` tuşu). Arkadan görünüm `src/render/roadRearScene.js`: 3 şeritli
  perspektif yol, kayan şerit çizgileri ve mesafe direkleri, arkadan coupe (fren/geri lambası, patinaj dumanı), kuvvet okları
  (√F ölçekli) + kuvvet dengesi çubuğu, hız/0–100. Gösterge paneli ve tork zinciri iki görünümde de aynı.
- [x] A8 Kontak: motor kapalı başlar, "Motoru çalıştır/Durdur" + `K` tuşu, marş ~200 d/dk (dizel 1,4 s, benzinli 0,8 s), EV'de "Hazır"

## A6 inceleme (devir sınırlayıcı)
- **Neden titriyordu?** Eski sınırlayıcı aç-kapa çalışıyordu: devir kırmızı çizgiyi geçince yakıt tamamen kesiliyor (yük = 0),
  devir 150 d/dk düşünce yakıt yeniden tam açılıyordu. Motor ataleti küçük olduğundan bu döngü saniyede birkaç kez tekrarlanıyor;
  devir ±75 d/dk salınıyor, ibre titriyor ve "devir sınırlayıcı" uyarısı her döngüde açılıp kapanıyordu.
- **Çözüm:** Tork isteği, kırmızı çizgiden 120 d/dk önce başlayıp kırmızı çizgi + 20 d/dk'da sıfıra inen sürekli bir
  (smoothstep) katsayıyla çarpılıyor (`revLimitFactor`). Sürekli olduğu için motor tek bir denge devrinde durur; araç o viteste
  ya devir sınırında ya da aerodinamik denge hızında sabit kalır. Uyarı en az 1,2 s görünür tutulur (yanıp sönmez).
  Elektrik motorunda da en yüksek devirde aynı yumuşak sınırlama uygulanır.

## 2. tur varsayımları
- Varsayım: Önceki PR main'e birleştirildiği için dal güncel main'den devam ettirildi (hızlı ileri sarma).
- Varsayım: 5 ileri ve 9 ileri otomatikler temsili tasarımlardır (gerçek bir modelin topolojisi değil): 5 ileri = Ravigneaux 4 ileri +
  arka basit set (×1,4 / 1:1); 9 ileri = Ravigneaux + iki arka set (×1,25 ve ×1,6 / 1:1) seri. Oranlar diş sayılarından Willis
  denklemleriyle hesaplanır. 9 ileride bazı geçişlerde iki eleman aynı anda değişir.
- Varsayım: 5/9 ileride hidrolik şemada her kavrama/fren için doğrudan basınç solenoidi gösterilir (4 ileride ikili kodlu S1/S2).
- Varsayım: Kontak kısayolu `K`. Marş motoru motoru ~200 d/dk'da tutacak tork verir; ateşleme sonrası 0,8 s boyunca stop sayılmaz.
- Varsayım: Wankel, 6 eşdeğer "odacık" (2 rotor × 3 yüz) olarak modellenir; odacık hacmi sinüs biçimli sanal pistonla
  hesaplanır (biyel çok uzun). Çevrim açısı α = mil açısı / 1,5; mil torku = odacık torku × 2/3. Tork hesabı için 4 zamanlı
  eşdeğer hacim 2,6 L kullanılır (ekranda 1,3 L gösterilir). Kesitteki sıkıştırma oranı görsel olarak ≈ 9'dur.
- Varsayım: Hibrit paralel tiptir (elektrik motoru krank milinde). Batarya %60 dolu başlar; gaz verildiğinde destek, gaz
  kesilince (devir rölanti + 500 d/dk üstündeyse) ve frende rejeneratif şarj. Batarya %10'un altında destek kesilir.
- Varsayım: BMEP testi aralıkları genişletildi: atmosferik/Wankel/Atkinson 9,5–15 bar, turbo 15–26 bar (küçük yüksek basınçlı
  turbo motorlar ≈ 25 bar). Supap testinde Atkinson geç kapanış nedeniyle emme eşiği %70.
- Varsayım: Ses varsayılan olarak AÇIK, düzey %60; tarayıcı kuralı gereği ilk tık/tuş/dokunmadan sonra duyulur. Sayfa gizlenince susar.
- Varsayım: Açık temada canvas çizimleri ayrı ayrı yeniden yazılmadı; nötr tonlar (zemin, yazı, ızgara) ve açık zeminde soluk kalan
  parlak tonlar bağlam düzeyinde otomatik eşleştirilir. Renk tonu taşıyan parçalar (gaz, alev, araç) iki temada aynıdır.
  BİRLİKTE yol sahnesi açık temada gündüz gökyüzüyle çizilir.
- Varsayım: Araç görünümü her zaman kırmızı spor coupe'dur; araç seçimi yalnızca kütle, lastik, aerodinamik vb. fizik verilerini değiştirir.

---

# 1. tur kaydı

## Özet (sabah okuması için)
1. **7 aşamanın tamamı bitti.** Site `index.html`'e çift tıklayınca çalışıyor (hazır paket `dist/app.bundle.js`); GitHub Pages'te ES modülleriyle.
2. **MOTOR:** 8 içten yanmalı motor (1.4/2.0 TSI, 1.6/2.0 TDI, V6 kompresörlü, V8 çift turbo, V12, W16 dört turbo) + PMSM elektrik motoru.
3. Her motorda gerçek ölçülü kesit, 4 zaman adım adım/yavaş çekim, P-V, basınç–açı, tork/güç, anlık krank torku, ateşleme sırası, turbo.
4. **Elektrik motoru:** dönen manyetik alan + fazör, 3 faz akım, sabit tork → sabit güç bölgeleri, rejeneratif fren, verim haritası.
5. **Manuel şanzıman:** debriyaj kayması, senkromeç kesiti, H vites kolu, "kim kimi sürüyor" dişlileri, diferansiyel, hız–devir, oran tablosu.
6. **Otomatik:** tork konvertörü, Ravigneaux 4 ileri (oranlar diş sayısından), kavrama/fren şeması + tablosu, hidrolik, geçiş evreleri, planet lab.
7. **BİRLİKTE:** motor + şanzıman + araç ile sürüş; yol sahnesi ve kuvvet okları, canlı tork zinciri, çekiş kuvveti–hız diyagramı, 30 s geçmiş.
8. **Doğrulama:** 55 birim testi (`node --test tests/*.test.mjs`) + Playwright e2e (http, file://, mobil 390 px): konsol hatası yok, yatay taşma yok.
9. **Eksik/bilinen:** viraj dinamiği yok (diferansiyel yalnız kinematik), tek bölgeli yanma modeli, veriler temsili — ayrıntı aşağıda.
10. **Başlangıç:** `README.md` (nasıl açılır, GitHub Pages), `docs/FORMULLER.md` (formüller), `docs/screenshots/` (ekran görüntüleri).

## Durum
- [x] Aşama 1: İskelet + sol menü + boş sayfalar (menü, yönlendirici, sözlük, paketleyici, testler)
- [x] Aşama 2: 1.4 TSI tam detay (kesit, 4 zaman, P-V, P-α, tork/güç, anlık tork, ateşleme sırası, turbo)
- [x] Aşama 3: Diğer motorlar (1.6/2.0 TDI, 2.0 TSI, V6 kompresörlü, V8, V12, W16) + elektrik motoru (PMSM)
- [x] Aşama 4: Manuel şanzıman (şema, dişli kavraması, senkromeç, H vites kolu, diferansiyel, hız-devir diyagramı, oran tablosu; gerçek zamanlı debriyaj/araç simülasyonu)
- [x] Aşama 5: Otomatik şanzıman (tork konvertörü, Ravigneaux 4 ileri, kavrama/fren şeması, hidrolik, eleman tablosu, geçiş evreleri, vites haritası, planet laboratuvarı)
- [x] Aşama 6: Birlikte modu (motor/şanzıman/araç/yüzey/eğim seçimi, gaz-fren-debriyaj-vites, yol sahnesi ve kuvvet okları, tork zinciri, çekiş kuvveti–hız diyagramı, tork eğrisi, 30 s geçmiş)
- [x] Aşama 7: Formüller sayfası, mobil düzen (geniş şemalar yatay kaydırılır), klavye iyileştirmeleri, etkileşimli e2e,
  performans ölçümü (Chromium'da kare başına JS < 1,2 ms), kararlılık (rastgele sürüş) testi, README, ekran görüntüleri

## Doğrulanan gerçekçi sonuçlar (testlerde)
- 1.4 TSI kompakt araç, manuel: 0–100 ≈ 9 s, son hız ≈ 215 km/h; 6. viteste 100 km/h ≈ 2200 d/dk
- 100 km/h'den fren mesafesi ≈ 35–50 m (kuru); buzda tam gazda patinaj, çekiş μ·N'yi aşmaz
- 2.0 TDI otomatik: 1→2→3→4 sırayla, 0–100 ≈ 8,8 s; D'de sürünme, P %10 eğimde tutar; 4. viteste kilitleme kavraması
- W16 + hiper otomobil (otomatik, dört çeker): 0–100 ≈ 3,4 s
- Elektrikli: 0–100 ≈ 7,0 s, rejen bataryayı şarj eder; tüm şanzımanlarda geri vites araç geri gider
- Çevrim: benzinli tam yükte tepe basınç ≈ 80–105 bar, dizelde ≈ 135–145 bar; indike verim ≈ %38–43; λ benzinli ≈ 1, dizel > 1,2

## Varsayımlar
- Varsayım: "Çift tıklayınca çalışsın" + "ES modülleri" birlikte istendiği için kaynak kod ES modülü
  olarak yazıldı; tarayıcılar file:// altında modülleri engellediğinden depoya hazır bir tek dosya
  kopyası (`dist/app.bundle.js`) eklendi. Kullanıcının hiçbir şey kurması/çalıştırması gerekmez.

- Varsayım: Birim testleri Node'un yerleşik test aracıyla (`node --test tests/*.test.mjs`) çalışır; ek paket gerekmez.
- Varsayım: Ekran görüntüsü testi için ortamdaki global Playwright + Chromium kullanılır (yalnızca geliştirme için).

- Varsayım: Motor sayfası bir dinamometre gibi çalışır: devir kullanıcı tarafından sabitlenir, gaz pedalı tork isteğidir.
- Varsayım: Tork eğrileri temsili üretici verisidir; termodinamik çevrim bu torku verecek şekilde kalibre edilir
  (Q ısı miktarı ayarlanır). Benzinli motorda emme basıncı λ = 1 koşulundan bulunur.
- Varsayım: Tüm motorlarda eşit aralıklı ateşleme (720°/N) ve temsili ateşleme sıraları kullanıldı.
- Varsayım: Turbo devri görseli temsilidir (≈ 30.000–200.000 d/dk, şarj basıncıyla).

- Varsayım: Elektrik motoru 150 kW / 310 Nm / 16.000 d/dk, 4 kutup çifti, 12 oluk (12s/8p yoğun sargı), 400 V batarya.
  Kayıp modeli (bakır ∝ T², demir ∝ ω^1,5, sürtünme ∝ ω, inverter %1 + 200 W) temsilidir.
- Varsayım: Motor kesitinde akım vektörü rotor akısının 90° (elektriksel) önünde (en yüksek tork/amper); rejende 90° geride.

- Varsayım: Manuel şanzıman iki milli (önden çekiş tipi) 6 ileri; diş sayıları temsili (1. 13:49 … 6. 49:32, R 13:21:47, son tahrik 17:67).
  Şemada her çiftin yarıçapları miller arası mesafeye sığacak şekilde ölçeklendi (gerçekte modül/helis açısı farklıdır).
- Varsayım: Debriyaj kapasitesi = 1,5 × motorun en yüksek torku; pedalın %30–80 arası kavrama bölgesi.
- Varsayım: Senkromeç eşitleme torku 18 Nm (giriş miline indirgenmiş), giriş mili ataleti 0,012 kg·m². Geri viteste senkromeç yok.
- Varsayım: Vites değiştirmek için debriyaja tam basmak gerekir (eğitici sadeleştirme); motor 380 d/dk altında stop eder.
- Varsayım: Çekiş kontrolü (ASR) varsayılan açık; %12 üstü patinajda tork isteğini kısar. Basit ABS: tekerlek kilitlenmek üzereyken fren torku azaltılır.
- Varsayım: Lastik modeli sadeleştirilmiş Pacejka (B=12, C=1,5); tahriksiz aks kaymasız kabul edilir.

- Varsayım: Otomatik şanzıman VW 01M benzeri Ravigneaux 4 ileri (diş: küçük güneş 28, büyük güneş 36, çember 76) — oranlar
  2,714 / 1,551 / 1,000 / 0,679 / R 2,111 diş sayılarından Willis denklemleriyle hesaplanır. Son tahrik 77/19.
- Varsayım: Tork konvertörü durma devri 2300 d/dk (her motora göre C0 ayarlanır), durma tork oranı 2,0, kavrama noktası SR=0,86.
- Varsayım: Vites geçiş haritası motorun rölanti/kırmızı çizgi devrine göre ölçeklenir; geçiş süresi 0,45 s
  (doldurma %30, tork fazı %20, atalet fazı %50); atalet fazında motor torku %55'e düşürülür.
- Varsayım: Hidrolik şema eğiticidir: solenoid tablosu ve hat basıncı (5–16 bar) temsilidir, gerçek valf gövdesi devresi değildir.
- Varsayım: P konumundan çıkmak için frene basmak gerekir (vites kilidi); hareket halinde P/R'ye geçilmez.

- Varsayım: BİRLİKTE modunda motor seçilince uygun araç önerilir (ör. W16 → hiper otomobil); kullanıcı değiştirebilir.
  Elektrik motoru seçilince şanzıman otomatik olarak tek oranlı redüktör (11,5:1) olur.
- Varsayım: Fren en çok 1,1 g; ön %65 / arka %35 dağılım; elektrikli araçta fren pedalı önce rejeneratif freni kullanır.

## Bilinen sorunlar / sınırlamalar
- BİLİNEN SORUN: Viraj (yanal) dinamiği yok. Manuel sayfadaki "direksiyon" kaydırıcısı yalnızca diferansiyelin kinematiğini gösterir.
- Tek bölgeli yanma modeli: gösterilen gaz sıcaklığı silindir ortalamasıdır; vuruntu, alev cephesi, artık gaz modellenmez.
- Motor sayfasında ×1 (gerçek hız) yüksek devirde stroboskop etkisi yapar (ekran 60 Hz); bu yüzden varsayılan ×1/50.
- Ravigneaux ve dişli çizimlerinde diş fazları yaklaşıktır; dişler yer yer görsel olarak üst üste binebilir (oranlar ve hızlar doğrudur).
- Manuel şanzıman şemasında dişli yarıçapları miller arası mesafeye sığacak şekilde ölçeklenmiştir; geri vites ara dişlisi şematiktir.
- El freni yok; yokuş kalkışında fren pedalı kullanılır. Otomatik M modunda motor freni amaçlı otomatik küçültme yoktur.
- Kaynak değişince çift tıklama sürümü için `node tools/bundle.mjs` çalıştırılmalı (`tests/bundle.test.mjs` güncel değilse uyarır).
- Bazı sistemlerde emoji simgeleri (⏸, 🔑) yazı tipine göre farklı görünebilir.

## Sonraki adım önerileri
- Viraj dinamiği (tek iz modeli) ve kilitli/kısıtlı kaymalı diferansiyel karşılaştırması
- DSG (çift kavramalı) şanzıman ve CVT bölümleri
- Motor sayfasında yakıt tüketimi haritası (BSFC) ve emisyon kavramları
