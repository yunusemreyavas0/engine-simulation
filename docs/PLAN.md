# Plan — Motor & Şanzıman Simülatörü

## Mimari (kısa)
- **Giriş:** `index.html` → (http ise) `src/main.js` ES modülü, (file:// ise) `dist/app.bundle.js`.
- **Yönlendirici:** URL karması (hash) ile sayfalar: `#/motor/<id>`, `#/sanziman/manuel`,
  `#/sanziman/otomatik`, `#/birlikte`, `#/sozluk`.
- **Döngü:** Tek `requestAnimationFrame` döngüsü; etkin sayfanın `update(dt)` + `draw()` çağrılır.
  Her sayfanın kendi zaman ölçeği (yavaş çekim) ve duraklatma düğmesi var.
- **Fizik çekirdeği (DOM'suz, test edilebilir):**
  - `engine/kinematics.js` — krank-biyel: piston konumu, hız, hacim, biyel açısı, gaz kuvvetinden tork.
  - `engine/cycle.js` — tek bölgeli termodinamik çevrim: emme/egzoz basıncı, politropik sıkıştırma,
    Wiebe ısı salınımı, genleşme; P-V ve P-θ verisi; IMEP hedefe göre kalibre edilir.
  - `engine/torqueModel.js` — tam yük tork eğrisi (veri noktaları, ara değerleme), sürtünme (FMEP),
    kısmi yük, güç = tork × açısal hız, turbo/kompresör basınç hedefi ve turbo gecikmesi.
  - `engine/firing.js` — ateşleme sırasından silindir faz açıları, anlık zaman (emme/sıkıştırma/...).
  - `engine/valves.js` — supap açılma/kapanma açıları ve kalkma eğrisi.
  - `engine/electric.js` — elektrik motoru: sabit tork / sabit güç bölgesi, rejeneratif fren,
    3 faz akım ve dönen alan.
  - `gearbox/manual.js` — dişli oranları (diş sayısından), hız↔devir, senkromeç eşitleme, debriyaj.
  - `gearbox/planetary.js` — genel planet dişli çözücü (Willis denklemleri + kavrama/fren kısıtları, doğrusal sistem).
  - `gearbox/automatic.js` — Ravigneaux 4 ileri (01M benzeri) eleman tablosu, vites haritası, geçiş evreleri.
  - `gearbox/torqueConverter.js` — K-faktörü ve tork oranı eğrisi, kilitleme kavraması.
  - `gearbox/differential.js` — açık diferansiyel hız ilişkisi.
  - `vehicle/vehicle.js` — boyuna dinamik: aerodinamik, yuvarlanma, eğim, lastik kayma-çekiş eğrisi,
    ağırlık transferi, fren; debriyaj kaymalı/kilitli durumları.
- **Çizim:** `render/` altında Canvas çizicileri (motor kesiti, silindir dizilimi, dişliler, planet set,
  tork konvertörü, hidrolik şema, elektrik motoru, grafik bileşeni, gösterge).
- **Veri:** `data/engines.js`, `data/gearboxes.js`, `data/vehicles.js`, `data/glossary.js`.

## Aşamalar
1. **İskelet:** index.html, stiller, sol menü (MOTOR listesi, ŞANZIMAN: Manuel/Otomatik, BİRLİKTE),
   yönlendirici, boş sayfalar, paketleyici, test altyapısı, e2e ekran görüntüsü betiği.
2. **1.4 TSI tam detay:** kinematik + çevrim + tork modeli; kesit (piston, biyel, krank, supaplar,
   eksantrik, buji, enjektör); 4 zaman adım adım/yavaş çekim; devir göstergesi, P-V, tork/güç,
   P-θ, anlık tork, ateşleme sırası göstergesi; turbo gösterimi.
3. **Diğer motorlar:** 1.6 TDI, 2.0 TDI, 2.0 TSI, V6 (kompresörlü), V8, V12, W16 — aynı altyapı, veriye dayalı;
   dizel kızdırma/enjeksiyon farkı, V/W dizilim çizimi. **Elektrik motoru:** rotor/stator, dönen alan,
   bölgeler, rejeneratif fren.
4. **Manuel şanzıman:** debriyaj, giriş/çıkış milleri, dişliler, senkromeç, vites seçici (H düzeni),
   diferansiyel; oranlar ve hız/devir hesabı; güç akışı ve her dişlinin devri.
5. **Otomatik şanzıman:** tork konvertörü, planet dişli laboratuvarı (tek set), Ravigneaux 4 ileri,
   kavrama/fren tablosu, sadeleştirilmiş hidrolik, vites geçiş evreleri.
6. **Birlikte:** motor + şanzıman + araç; gaz/fren/debriyaj/vites; hız, devir, vites, çekiş;
   çekiş kuvveti–hız diyagramı (tork eğrisi × vites oranları) ve ivme hesabı.
7. **Cila:** hata düzeltme, performans (önbellekli grafikler), mobil düzen, README, GitHub Pages hazırlığı.

## Doğrulama (her aşama)
- `node --test tests/*.test.mjs` (fizik testleri), `node tools/bundle.mjs` (paket), `node tests/e2e.mjs`
  (file:// ve http:// altında aç, konsol hatası yok, ekran görüntüsü al), görüntüleri gözle kontrol et.
- Commit + push `claude/zen-faraday-35cs4b` dalına.

---

# Plan — 2. tur (revizyonlar + eklentiler)

Önceki tur (Aşama 1–7) main'e birleştirildi. Bu turda mevcut hiçbir özellik silinmez; testler geçmeye devam eder.
3D modeller ve oyunlar bu turun konusu DEĞİLDİR (sonraki tur).

## Aşama R1 — Revizyonlar (A1–A8)
- A1 BİRLİKTE yan görünümde araç: kırmızı, kendi çizimimiz spor coupe (logo/amblem yok). Araç seçimi sadece fiziği değiştirir.
- A2 Sözlük terimleri: düz, sürekli alt çizgi; Wikipedia önizleme kartı gibi gölgeli, başlıklı kart (fare, klavye odağı, dokunma).
- A3 Yazı tipi: Apple sistem yazı tipi yığını (font dosyası yok, CDN yok), sayılarda tabular-nums.
- A4 Manuel şanzıman 5 ileri + R (diş sayıları, tablo, çizimler, testler, BİRLİKTE).
- A5 Otomatik: 4 ileri (mevcut) + 5 ileri (Ravigneaux + arka planet seti) + 9 ileri (Ravigneaux + iki arka set, yakın oranlı spor).
  Genel planet çözücü (Willis denklemleri + kavrama/fren kısıtları); tablo ve hidrolik her seçenekte çalışır.
- A6 Devir sınırlayıcı: aç-kapa yakıt kesme yerine yumuşak (sürekli azalan tork) sınırlama; titreme yok; test.
- A7 Metinlerde alt indis: F<sub>çekiş</sub> (HTML), canvas'ta küçük/alçak yazı yardımcısı.
- A8 Marş: motor kapalı başlar; "Motoru çalıştır/Durdur" (K tuşu), marş ~200 d/dk, dizelde daha uzun; EV'de "Hazır".

## Aşama R2 — Yeni motorlar (B1)
3 silindir 1.0 turbo, 5 silindir 2.5 turbo, sıralı 6 3.0 turbo, boxer 4 2.0, boxer 6 3.8, V10 5.2, V6 3.0 dizel,
Wankel 1.3 (iki rotor; kendi kesit çizimi, odacık hacmi sinüs yaklaşımı), hibrit (4 silindir + elektrik motoru).

## Aşama R3 — Ses (B3) + Tema (B4)
- `src/audio/engineSound.js`: Web Audio sentezi (dosya yok), yeniden kullanılabilir; frekans hesapları saf fonksiyon + test.
- `src/core/theme.js`: Koyu/Açık, sistem varsayılanı, localStorage (try/catch), canvas renk jetonları.

## Aşama R4 — BİRLİKTE yol görünümü (B5)
Arkadan, 3 şeritli yol; yan görünüm korunur; ikisinde de kuvvetler ve göstergeler.

## Aşama R5 — Cila, performans, README/docs, ekran görüntüleri, en sonda PR

---

# Plan — 3. tur (3D modeller + oyunlar)

Önceki turlar main'e birleştirildi. Mevcut 2D görünümler ve tüm özellikler KORUNUR; 3D yeni bir moddur.

## Teknoloji
- Three.js r160 (MIT), yerel kopya `src/vendor/three.module.min.js` (CDN yok). Paketleyici `src/vendor/` dosyalarının
  satır içi `export{…}` bildirimini destekler → `dist/app.bundle.js` içine girer, file:// çalışır.
- Model dosyası yok: tüm parçalar parametrik/prosedürel. Evolvent dişli profili `src/core/gearProfile.js` (DOM'suz, test edilir).
- WebGL bağlamı yalnızca 3D sekmesi/oyun açılınca oluşturulur (2D sayfalar etkilenmez).

## Aşama 3D-1 — 3D altyapı + 1.4 TSI
- `src/three/viewer.js`: sahne, kamera, ışık, tema uyumu, kendi yörünge kontrolü (fare/dokunma: döndür, yakınlaştır, kaydır),
  seçim (raycast), vurgulama, patlatılmış görünüm, kesit düzlemi, saydamlık/tel kafes, düşük kalite anahtarı, FPS ölçümü.
- `src/ui/view3d.js`: "2D Kesit | 3D Model" sekmesi, parça listesi + açıklama kartı, kontroller.
- `src/three/engine3d.js`: sıra motor (1.4 TSI) tüm parçalar; simülasyonla senkron (krank açısı, supaplar, eksantrik, turbo),
  4 zaman renkleri.

## Aşama 3D-2 — Diğer motorlar
V / W / boxer yerleşimi, dizel (enjektör + kızdırma), kompresör, Wankel (rotor, eksantrik mil, gövde), elektrik motoru
(stator sargıları, mıknatıslar, mil, inverter, redüktör), hibrit (ikisi birlikte).

## Aşama 3D-3 — Şanzımanlar
Manuel 5+R (debriyaj, miller, helis evolvent dişliler, senkromeç, çatallar/raylar, diferansiyel);
otomatik 4/5/9 (tork konvertörü, planet setleri, kavrama paketleri, frenler, yağ pompası, valf gövdesi).

## Aşama G1 — Sürüş oyunu (4. menü)
Üst-arka kamera, 3D kırmızı coupe (logosuz), 3 şeritli sonsuz yol, trafik, çarpışma, skor; motor/şanzıman seçimi gerçek
`Powertrain` modülüne bağlı; 3-2-1-START; küçük HUD. Oyun mantığı `src/game/` (DOM'suz, test edilir).

## Aşama G2 — Park oyunu (5. menü)
Senaryolar (dik, paralel, 45°, geri geri dik), seviyeler, bisiklet direksiyon modeli, üstten/takip kamerası, başarı koşulu
(yuva içinde, açı/konum toleransı, ~1 s durma, çarpışmasız), çarpışma sayısı ve süre, park sensörü bip.

## Aşama 3D-6 — Cila, performans, README/docs, ekran görüntüleri, en sonda PR

---

# Plan — 4. tur (oyun cilası, gerçekçi ses, araç modelleri)

1. **Duraklatma menüsü** (iki oyun): Esc veya ⏸ düğmesi; menü: Devam et, Yeniden başlat, Kurulum. Duraklayınca fizik ve ses durur.
2. **Gerçekçi motor sesi**: osilatör yerine fiziksel esinli sentez — her silindirin ateşleme anında egzoz basınç darbesi
   (rastgele küçük sapmalı), egzoz borusu/susturucu rezonansları (biquad + tarak süzgeç), emme gürültüsü, dizel yanma tıkırtısı,
   gaz kesince patlamalar, turbo. Elektrikli araç: inverter anahtarlama tonu, elektromanyetik tork dalgalanması harmonikleri,
   redüktör dişli kavrama vınlaması (z·n/60), lastik/yol ve rüzgar gürültüsü. DSP çekirdeği DOM'suz (`src/audio/engineSynth.js`,
   Node'da frekans testleri), tarayıcıda AudioWorklet (Blob URL, file:// uyumlu) veya ScriptProcessor yedeği.
3. **Araç modelleri**: araç seçimine göre gövde (hatchback, sedan, SUV, süper spor, hiper otomobil, elektrikli, hafif coupe);
   kesitlerden örülmüş (loft) yuvarlak gövde, cam evi, detaylı çok kollu jantlar + fren diskleri, farlar/stoplar, ayna,
   ortam yansımalı vernikli boya (PMREM), renk seçimi. Çarpışma kutusu araç ölçüleriyle eşleşir.
4. **Sahne kalitesi**: gökyüzü kubbesi + güneş, uzak dağlar, asfalt dokusu, sokak lambaları, tabelalar, çalılar, koyu temada gece
   (farlar yanar), park alanında binalar/ağaçlar/lambalar, daha şık HUD. Düşük kalite anahtarı korunur.
5. Doğrulama, ekran görüntüleri, docs, en sonda PR.

---

# Plan — 5. tur (oyun seçenekleri, F1 aracı, BİRLİKTE 3D)

1. **Gündüz/Gece seçeneği** (iki oyun; kurulumda "Zaman": Temaya göre / Gündüz / Gece).
2. **Formula 1 aracı** (gümüş-turkuaz, 2020'ler F1 esinli; logo/yazı yok) + 1.6 V6 turbo hibrit F1 motoru verisi.
3. **Direksiyon hassasiyeti** ayarı (kaydırıcı, kalıcı), iki oyunda.
4. **Yüksek devir sesi**: tiz/rahatsız edici bileşenler (tıslama rezonansı, emme, supap tıkırtısı, kırpma) yumuşatılır.
5. **Sonsuz yol**: şerit çizgileri, ağaçlar, bariyerler ve diğer süsler uzun mesafede de kaybolmadan tekrar eder.
6. **Araç kalitesi**: oyuncu aracı ve trafik araçları daha gerçekçi (daha sık örgü, yumuşak gövde, panel çizgileri, ızgara,
   detaylı farlar, iç mekân: koltuk + direksiyon, lastik yanağı, egzoz uçları, gölge).
7. **BİRLİKTE 3D**: mevcut 2D sahneye dokunmadan "3D güç aktarma" görünümü eklenir: motor + şanzıman (manuel/otomatik/EV) +
   tahrik mili + diferansiyel + tekerlekler, simülasyonla senkron (krank açısı, devredeki vites, tekerlek dönüşü).
8. **Çarpışma**: "Çarptın!" ile motor sesi susar; çarpışma sesi (metal + cam sentezi) ve animasyonu (savrulma, parçacıklar, flaş).
9. **Emniyet şeridi**: en sağda trafiğe kapalı boş şerit; yalnızca oyuncu girebilir.
10. **Park oyunu**: ekranda ↑ ↓ ← → düğmeleri ve D/R düğmesi (masaüstünde de); "↓ durunca geri vites" kolay kontrol seçeneği.
11. Doğrulama (birim + e2e http/file/mobil/açık), docs, en sonda PR.

---

# Plan — 6. tur (arayüz) ve 7. tur (X16 tank motoru, jet motoru)

6. tur: gizlenebilir sol menü + belirgin ana başlıklar, 3D yakınlaştırma hassasiyeti, Parçalar listesinden seçilen parçaya kamera odağı,
menü altında "Kendi sitem" + "Geri bildirim / İletişim", sağ üstte küçük imza.

7. tur:
1. **X16 tank motoru** (1. menü): dört sıralı (X) dizilim, tek krank mili, çift turbolu dizel (≈ 37 L, ≈ 1100 kW). 2D kesit, dizilim,
   P-V, tork, ateşleme; 3D model (kuru karter); X dizilim sesi; **tank uygulaması kartı** (güç/ağırlık, eğimde en yüksek hız,
   çekiş kuvveti, yakıt tüketimi, menzil) ve yokuş tırmanma canvas simülasyonu.
2. **Jet motoru (turbofan)** (1. menü, ayrı sayfa, aynı kurallar): DOM'suz Brayton çevrimi (istasyonlar 0–2–13–25–3–4–45–5–9–19),
   itki, özgül yakıt tüketimi, N1/N2, irtifa ve Mach; çalıştırma sırası (marş → ateşleme → rölanti). 2D kesit + hava akışı parçacıkları,
   istasyon sıcaklık/basınç grafiği, T-s diyagramı, itki-gaz eğrisi, göstergeler, bilgi kutuları; 3D prosedürel model (fan, kompresör
   kademeleri, yanma odası, türbinler, miller, nozullar), jet sesi.
3. Doğrulama, docs, en sonda PR (6. tur dahil).
