# İlerleme

> **TÜM İŞ BİTTİ, merge edilebilir.** (9. tur: üst çubukta yalnızca ikonlar — ses + düzey tek blok, tema ikonu, ana menü ev ikonu; dişli simgesi; sessize alınca düzey 0.)

## 9. tur özeti
1. **Ses**: "Ses açık/kapalı" yazısı kaldırıldı, yalnızca 🔊/🔇 ikonu; "Düzey" yazısı silindi. İkon ve düzey kaydırıcısı tek blokta;
   ikon düğme çerçevesi olmadan (görünmez düğme) tıklanır, kaydırıcı düğmeye dahil değil.
2. **Tema**: "Açık/Koyu tema" yazısı kaldırıldı, yalnızca ☀️/🌙 ikonu (açıklama fareyle üzerine gelince).
3. **Ana menü**: sol üstte, menü düğmesinin yanında yalnızca ikonlu (SVG ev, emoji değil) düğme → başlangıç sayfası (#/).
4. **Dişli simgesi**: sekme simgesi (favicon, `index.html`) ve menüdeki logo, kesik çizgili halka + nokta yerine mavi dişli.
5. **Ses düzeyi**: ses ikonuyla kapatınca kaydırıcı 0'a iner, açınca eski düzeye döner; kaydırıcı elle 0'a çekilince ses kapanır,
   0'dan yukarı çekilince ses açılır.

## 9. tur varsayımları
- Varsayım: "Ana menü" başlangıç sayfası olarak yorumlandı; sol menüyü aç/kapa düğmesi (☰ Menü) olduğu gibi kaldı.
- Varsayım: Ses ve tema ikonları mevcut ikonlar olarak korundu (yalnızca yazılar kaldırıldı).

## 8. tur özeti
1. **Geri bildirim / İletişim**: varsayılan e-posta uygulaması (mailto) yerine yeni sekmede Gmail yazma penceresi açılır;
   alıcı yunusemreyavas0@gmail.com, konu "MOTOR SIMULASYONU" hazır gelir.
2. **Rüzgâr sesi kaldırıldı**: hızın karesiyle artan rüzgâr gürültüsü motor sesinden çıkarıldı (sürüş oyunu, BİRLİKTE ve EV sesi); yol/lastik uğultusu korunur.

## 8. tur varsayımları
- Varsayım: Gmail'e giriş yapılmamışsa Google önce oturum açma sayfasını gösterir; bu, Gmail'in kendi davranışıdır.

## 7. tur özeti
1. **X16 tank motoru** (1. menü, "X16 tank motoru (dizel)"): 4 sıra × 4 silindir X düzeni (sıralar 90° arayla), çift turbo dizel, 1100 kW / 4700 N·m.
   2D kesit dört sırayı gösterir; 3D modelde dört silindir sırası, ortak krank ve önde kuru karter yağ tankı. Ses X düzenine göre (V/W gibi) sentezlenir.
2. **Tank simülasyonu** (X16 sayfasında kart): eğim kaydırıcısı (%0–70), yandan tank sahnesi (paletler, yol tekerlekleri, eğim, egzoz dumanı),
   motor gücüyle güç dengesi → hız, çekiş kuvveti, palet tutunma sınırı, tırmanılabilir en dik eğim, yakıt (L/sa), menzil, güç/ağırlık.
3. **Jet motoru (turbofan)** (1. menü, "Jet motoru (turbofan)"): iki milli yüksek baypaslı motor, Brayton çevrimi istasyon istasyon (0–19).
   Çalıştırma sırası (marş → ateşleme → rölanti), gaz kolu, irtifa (standart atmosfer) ve Mach kaydırıcıları; K ve ↑/↓ kısayolları.
4. **Jet 2D**: sıcaklığa göre renklenen kesit (fan, booster, YB kompresörü, yanma odası alevi, türbinler, nozullar), dönen kanat sıraları, hava akış parçacıkları,
   istasyon etiketleri; kokpit göstergeleri (N1, N2, EGT, yakıt akışı) ve 9 değer (itki, fan payı, debi, BPR, OPR, T4, TSFC, ısıl/itme verimi).
5. **Jet grafikleri ve bilgi kutuları**: istasyonlarda sıcaklık/basınç, T-s diyagramı, gaz koluna göre itki ve yakıt, enerji dağılımı;
   "Şu an ne oluyor?", teknik özellikler, "Jet motoru nasıl çalışır?", pistonlu motorla karşılaştırma; yeni sözlük terimleri (turbofan, baypas, itki, TSFC, Brayton, N1/N2, EGT, OPR, ISA…).
6. **Jet 3D**: 19 parçalı prosedürel model (nasel, 24 kanatlı fan, OGV, booster, 9 kademeli YB kompresörü + statorlar, halka yanma odası, enjektörler, türbinler, iki mil,
   egzoz konisi, aksesuar dişli kutusu, marş motoru, yağ tankı, pilon); miller N1/N2 ile döner, alev T4'e göre parlar; patlatma, kesit, parça odağı çalışır.
7. **Jet sesi**: fan kanat geçiş tonu (N1), YB kompresörü vızıltısı (N2) ve itkiyle artan jet gürültüsü (mevcut ses düzeyi/aç-kapa düğmeleriyle).
8. **Doğrulama**: 132 birim testi (jet çevrimi 5, tank 1, jet 3D modeli 1 yeni); e2e http + file:// + mobil + açık tema, konsol hatası yok; yeni ekran görüntüleri
   `motor-x16`, `motor-x16-3d`, `motor-jet`, `motor-jet-3d`.

## 7. tur varsayımları
- Varsayım: X16 gerçek bir seri üretim motoru değil; ağır tank motoru sınıfına (≈ 1100 kW, ≈ 37 L hacim) göre **temsili** değerlerle tasarlandı.
- Varsayım: Tank simülasyonu ayrı bir menü değil, X16 motor sayfasında bir kart (62 t tank, 68 km/h azami hız, paletli yuvarlanma direnci 0,045).
- Varsayım: Jet motoru ENGINES listesinde değil, ayrı bir sayfa; bu nedenle oyunlarda ve BİRLİKTE'de seçilemez (araca takılan motor değil).
- Varsayım: Jet çalıştırma sırası ve mil hızlanması gerçeğe göre ≈ 3 kat hızlandırıldı (gerçekte 40–60 s); ekranda not var.
- Varsayım: Jet motoru dar gövdeli yolcu uçağı sınıfı temsili turbofan (BPR 5,7, fan 1,55 m, kalkış ≈ 117 kN); marka/model adı kullanılmadı.

## 6. tur özeti
1. **Sol menü gizlenip açılabilir** (masaüstü): menüdeki « düğmesi gizler, sağ üstteki ☰ Menü geri açar; seçim hatırlanır. Mobilde eski aç/kapa aynen.
2. **Ana menü başlıkları belirgin**: numaralı rozet (vurgu renginde, büyük), kalın ve büyük başlık, bölümler arası ayırıcı çizgi.
3. **3D yakınlaştırma**: tekerlek/dokunmatik yüzey kaydırma miktarıyla orantılı (eskiden her olay sabit %12 → iki parmakla birden çok yaklaşıyordu); dokunmatik kıstırma yumuşatıldı.
4. **Parçaya odak**: Parçalar listesinden seçilen parça için kamera, parçayı en az örten açıyı ışın atarak bulur ve oraya kayar; uzun parçalar yandan gösterilir,
   kalan örten parçalar seçim süresince saydamlaşır.
5. **Menünün en altı**: "🌐 Kendi sitem" (https://yunusemreyavas0.github.io/) ve altında "✉️ Geri bildirim / İletişim" (e-posta) düğmesi.
6. **Sağ üstte küçük imza**: "Yunus Emre Yavaş".
7. **Doğrulama**: 125 birim testi; e2e http + file:// + mobil + açık tema, konsol hatası yok.

## 6. tur varsayımları
- Varsayım: Ad soyad e-posta adresinden "Yunus Emre Yavaş" olarak yazıldı.
- Varsayım: Masaüstünde menü varsayılan olarak açık; gizleme düğmesi menünün sağ üstünde («), geri açma sayfanın sol üstünde (☰ Menü).
- Varsayım: Kamera odağı yalnızca Parçalar listesinden seçimde çalışır; 3D görünümde parçaya tıklamak kamerayı oynatmaz (seçerken görüş kaybolmasın).

---

# 5. tur kaydı

## 5. tur özeti (10 satır)
1. **Gündüz/Gece** seçeneği (Temaya göre / Gündüz / Gece) ve **direksiyon hassasiyeti** kaydırıcısı (%40–200) iki oyunda; kalıcı.
2. **Formula 1** aracı (gümüş-turkuaz, logosuz): monokok, halo, çok elemanlı kanatlar, difüzör, süspansiyon; F1 1.6 V6 turbo hibrit motoru + bastırma kuvveti.
3. **Yüksek devir sesi**: tiz bileşenler giderildi (turbo ıslığı 8 kHz sinüs → 1,8–5,2 kHz dar bant; EV 6–12 kHz tonları kısıldı; son alçak geçiren). Testli.
4. **Sonsuz yol**: uzun mesafede şerit/ağaç kaybolması düzeltildi (örnekli parçaların sınır küresi + kayan orijin); 50 km'de e2e kontrolü.
5. **Araç kalitesi**: gövde baştan (gerçek tekerlek yuvası, çamurluk, düz paneller, kemer hattından cam evi, panel aralıkları, far/stop grupları, iç mekân, çanak jantlar).
6. **BİRLİKTE 3D**: 2D sahnenin altında aynı simülasyona bağlı 3D güç aktarma: boyuna motor + şanzıman (1./2. menü modelleri), kardan, diferansiyel, aks;
   radyatör + fan, egzoz hattı, yakıt deposu/batarya, akü, süspansiyon, direksiyon, vites kolu, saydam gövde.
7. **Çarpışma**: "Çarptın!" anında motor stop eder, ses kesilir; çarpışma sesi (gövde darbesi + sac + cam), savrulma, parça/kıvılcım/parlama animasyonu.
8. **Emniyet şeridi**: en sağda trafiğe kapalı, çapraz taramalı boş şerit; yalnızca oyuncu sürebilir (testli).
9. **Park oyunu**: WASD + yön tuşları, ekranda ▲ ▼ ◀ ▶ ve D/R düğmeleri (masaüstünde de), "↓ ile geri git" kolay kontrol; otomatik debriyaj frende stop ettirmez.
10. **Doğrulama**: 125 birim testi; e2e http + file:// + mobil + açık tema (yeni rotalar: 50 km uzak yol, çarpışma); README, FORMULLER §16, uygulama içi Formüller §11.

## 5. tur bilinen sorunlar
- BİLİNEN SORUN: Headless yazılım GL'de (SwiftShader) oyunlar ve BİRLİKTE 3D paneli 1–5 fps çizilir; gerçek GPU'da sorun beklenmez.
  Mobil e2e'de bazı tam sayfa ekran görüntüleri 30 s'yi aştığı için zaman aşımı 120 s yapıldı (main'de de aynı süre ölçüldü).

## 5. tur varsayımları
- Varsayım: "Mercedes" F1 isteği marka/logo kullanmadan **renk düzeniyle** karşılandı (gümüş gövde, siyah karbon, turkuaz şeritler); yazı/numara yok.
- Varsayım: F1 uzunluğu park yuvalarına sığsın diye 5,45 m (gerçekte ≈ 5,6 m); F1 motorunun BMEP'i (≈ 37 bar) yol motoru test aralığının dışında olduğundan testte ayrı aralık.
- Varsayım: Park oyununda WASD'nin D'si sağa direksiyon olduğu için otomatikte ileri vites 1 tuşu (veya ekrandaki D düğmesi / kolay kontrolde ↑).
- Varsayım: "R vitesinin aşağı yön tuşuna karşılık gelen versiyonu" = araç dururken ↓ basılı tutunca kendiliğinden R'ye geçip geri gitme ("↓ ile geri git", varsayılan açık) + ekrandaki R düğmesi.
- Varsayım: Gündüz/gece ayrı seçenek; "Temaya göre" eski davranışı korur (koyu tema = gece).
- Varsayım: BİRLİKTE 3D'de motor + şanzıman her araçta **boyuna** (araç boyunca) durur (kullanıcı geri bildirimi): önden çekişte boyuna transaks
  (motor ön aksın önünde, diferansiyel tam aks hizasında), arkadan itişte kardan + arka diferansiyel, süper/hiper/F1'de orta motor;
  şanzıman modelinin enine tip diferansiyeli gizlenip aks hizasında ayrı konik diferansiyel çizilir, aks milleri düz ve yanaldır.
  Elektrikli araçta motor + redüktör tahrik aksında, aks milleriyle eş eksenlidir (redüktör diferansiyeli aks hizasında).
- Varsayım: Direksiyon hassasiyeti hem tepki hızını hem yüksek hızdaki direksiyon sınırını ölçekler (düşük hızdaki en büyük açı değişmez).

---

# 4. tur kaydı

## 4. tur özeti (10 satır)
1. **Duraklat/devam:** iki oyunda ⏸ düğmesi + <kbd>Esc</kbd>; menü: Devam, Yeniden başlat, Kurulum. Sekme gizlenince otomatik duraklar, ses susar.
2. **Gerçekçi ses (`src/audio/engineSynth.js`):** her silindirin ateşleme açısında egzoz darbesi → boru (tarak süzgeç) → rezonanslar → susturucu.
3. Motor tipine göre karakter: V8 gurultusu (düzensiz bank darbeleri), boxer, 3/5 silindir, V10/V12/W16 çığlığı, dizel vuruntusu, Wankel; turbo ıslığı/blow-off, patlamalar.
4. **Elektrikli ses:** elektromanyetik harmonikler (6/12/24·f<sub>e</sub>), redüktör dişli vınlaması, inverter PWM tonu; her iki türde yol + rüzgâr gürültüsü.
5. Ses AudioWorklet'te çalışır (http ve file:// — data: URL yedeği); yoksa ScriptProcessor. Goertzel tabanlı birim testleri.
6. **Araç modelleri:** 7 aracın her biri kendi gövdesiyle (hatchback, sedan, SUV, süper, hiper, elektrikli, coupe), clearcoat boya, jant tipleri, renk seçimi.
7. Araç seçimi görünümü **ve** çarpışma ölçülerini değiştirir; trafik/park komşu araçları da aynı modellerden. BİRLİKTE 2D çizimi de araca göre.
8. **Sahne kalitesi:** gökyüzü kubbesi, ortam yansıması (PMREM), ACES ton eşleme, dokulu asfalt/çim, ağaçlar, lambalar, dağlar; gece (koyu tema) farlar.
9. HUD'da yeni devir göstergesi (vites ışığı), patinaj dumanı, hızla FOV, çarpışmada kamera sarsıntısı; zemin z-fighting düzeltildi.
10. **Doğrulama:** 118 birim testi; e2e http + file:// + mobil + açık tema (SwiftShader), konsol hatası yok; README, FORMULLER §11a, §15.

## 4. tur bilinen sorunlar
- BİLİNEN SORUN: Headless yazılım GL'de (SwiftShader) oyunlar 1–5 fps çizilir (oyun zamanı dt ≤ 0,05 s ile sınırlı olduğundan yavaşlar);
  gerçek GPU'da sorun beklenmez (JS tarafı ucuz). Düşük kalite seçeneği gece farlarını kapatır, gölge çözünürlüğünü ve duman sayısını azaltır.

## 4. tur varsayımları
- Varsayım: 3. tur PR'ı birleştirildi; dal güncel main üzerine taşındı (yalnızca ana sayfa ekran görüntüsü commit'i main'de yoktu).
- Varsayım: Duraklatma tuşu Esc (P otomatik vites seçicisinde "Park" olarak kullanıldığı için).
- Varsayım: Ses gerçek kayıt değil, sentezdir (ses dosyası eklenmez; file:// ve boyut kuralı). Karakter motor verisinden türetilir.
- Varsayım: Araçlar marka/logo içermeyen temsili gövdelerdir; ölçüler araç verisine yakın (dingil mesafesi ve lastik verisinden).
- Varsayım: BİRLİKTE'de coupe aracı eski elle çizilmiş kırmızı coupe görünümünü korur; diğer araçlar profil tabanlı 2D çizimle gösterilir.
- Varsayım: Park senaryolarındaki komşu park araçları kompakt/elektrikli gövdeli (engel kutularına sığması için).
- Varsayım: Gece/gündüz ayrı bir ayar değil, temaya bağlı (koyu tema = gece, açık tema = gündüz).

---

# 3. tur kaydı

> **TÜM İŞ BİTTİ, merge edilebilir.** (3. tur: B2 3D modeller, B6 Sürüş Oyunu, B7 Park Oyunu + cila/docs tamam.)

## 3. tur özeti (10 satır)
1. **3D altyapı:** yerel Three.js r160 (`src/vendor/`, dist paketine dahil, file:// çalışır), kendi yörünge kontrolü, tema uyumlu sahne.
2. **2D Kesit | 3D Model** sekmesi motor, elektrik motoru, manuel ve otomatik şanzıman sayfalarında; 2D görünümler aynen duruyor.
3. **Motorlar 3D:** tüm 17 içten yanmalı motor (sıra/V/W/boxer, turbo/kompresör, dizel), Wankel, elektrik motoru, hibrit — parametrik.
4. **Şanzımanlar 3D:** manuel 5+R ve otomatik 4/5/9; gerçek diş sayılı evolvent helis dişliler, devredeki paketler yeşil.
5. **Etkileşim:** döndür/yakınlaştır/kaydır (fare + dokunma), patlatma, parça listesi + açıklama kartı, kesit, saydam/tel kafes, kalite, FPS.
6. **Sürüş Oyunu (4. menü):** 3D kırmızı coupe, sonsuz 3 şeritli yol, trafik, çarpışma, skor; gerçek Powertrain + ses + marş + 3-2-1-START.
7. **Park Oyunu (5. menü):** 6 senaryo (dik, 45°, paralel, geri geri dik; kolaydan zora), bisiklet modeli, sensör bip, "Tebrikler!".
8. **Doğrulama:** 110 birim testi (dişli profili, 3D kinematik, model kurulumu, oyun fiziği/çarpışma/başarı); e2e http + file:// + mobil + açık tema.
9. **Bilinen sınır:** headless yazılım GL'de (SwiftShader) 3D 3–5 fps; gerçek GPU'da 60 fps beklenir (JS ≈0,1 ms/kare, ≈150 çizim çağrısı).
10. **Belgeler:** README, `docs/FORMULLER.md` §13–14, uygulama içi Formüller §9–10, `docs/screenshots/` (3D ve oyun görüntüleri).

## 3. tur ayrıntılar
## 3. tur bilinen sorunlar
- BİLİNEN SORUN: Headless yazılım GL (SwiftShader, CPU ile çizim) 1.4 TSI 3D görünümünde yalnızca 3–5 fps veriyor; bu ortamda
  60 fps ölçülemez. JS tarafı güncelleme ≈ 0,1 ms/kare, model ≈ 150 çizim çağrısı / 50 bin üçgen → gerçek GPU'da 60 fps
  beklenir. Telefon/tablette varsayılan kalite "Düşük".

## 3. tur varsayımları
- Varsayım: Three.js r160 seçildi (tek dosyalık ES modülü, ek import yok); OrbitControls gibi eklentiler yerine kendi küçük
  yörünge kontrolümüz yazıldı (eklentiler 'three' çıplak içe aktarma kullandığından file:// paketine uymaz).
- Varsayım: 3D modeller temsili oranlardadır (çap, strok, biyel boyu gerçek veriden; blok/kapak/turbo ölçüleri çapla orantılı).
  Blok, kapak ve karter varsayılan olarak yarı saydamdır (içi görünsün diye); "Saydam" modu hepsini saydamlaştırır.
- Varsayım: Manuel şanzıman iki milli (önden çekiş tipi) olduğundan ayrı bir "ara mil" yoktur; geri vites ara dişlisinin mili
  gösterilir. Otomatikte B1 dahil frenler plaka paketi olarak çizildi (bazı şanzımanlardaki bant fren yerine).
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
