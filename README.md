# Motor & Şanzıman Simülatörü

Araç motoru ve şanzımanı için tarayıcıda çalışan, **fiziğe dayalı ve eğitici** bir simülasyon.
Arayüz Türkçedir; altı çizili terimlerin üzerine gelince (veya Tab ile odaklanınca / dokununca) Wikipedia önizlemesi gibi kısa bir açıklama kartı çıkar.
Sağ üstte **motor sesi** (🔊 ikonu aç/kapat + düzey kaydırıcısı, tek blok) ve **tema** (☀️/🌙) ikonları, sol üstte **ana menü** (ev ikonu) düğmesi vardır.
Motor ve şanzıman sayfalarında **2D Kesit | 3D Model** sekmesi vardır; ayrıca **Sürüş Oyunu** ve **Park Oyunu** menüleri bulunur.
3D için yerel Three.js r160 kopyası kullanılır (CDN yok, model dosyası yok: tüm parçalar parametrik üretilir).

> ≈ Tüm motor, şanzıman ve araç verileri **gerçeğe yakın temsili (yaklaşık) değerlerdir**;
> belirli bir modelin resmi verisi değildir. Formüller: [docs/FORMULLER.md](docs/FORMULLER.md)

![BİRLİKTE modu](docs/screenshots/birlikte.jpg)

## Nasıl açılır?

### 1) En kolayı: çift tıkla
Depoyu indir (GitHub'da **Code → Download ZIP**), klasörü çıkar ve **`index.html`** dosyasına çift tıkla.
Chrome, Edge, Firefox veya Safari'de açılır. Kurulum, sunucu veya internet gerekmez.

### 2) GitHub Pages ile yayınla
1. Bu dalı `main`'e birleştir (veya Pages'te doğrudan bu dalı seç).
2. GitHub'da **Settings → Pages → Build and deployment → Source: "Deploy from a branch"**.
3. Dal: `main` (veya bu dal), klasör: **`/ (root)`** → **Save**.
4. Birkaç dakika sonra site `https://<kullanıcı-adı>.github.io/claude-deneme/` adresinde açılır.

(Depoda `.nojekyll` dosyası vardır; ek ayar gerekmez.)

### 3) Yerel sunucuyla (geliştirme için, isteğe bağlı)
```bash
python3 -m http.server 8000     # sonra http://localhost:8000
```
Sunucu altında kaynak kod doğrudan ES modülü olarak (`src/main.js`) yüklenir.

## Bölümler
| Bölüm | İçerik |
|---|---|
| **1 · MOTOR** | 1.4 TSI, 1.6 TDI, 2.0 TDI, 2.0 TSI, V6 (kompresörlü), V8, V12, W16, 1.0 TSI (3 silindir), 2.5 TFSI (5 silindir), 3.0 sıralı 6, Boxer 4 2.0, Boxer 6 3.8, V10 5.2, V6 3.0 TDI, Wankel 1.3 (iki rotor, döner motor kesiti), Hibrit 2.0 (benzinli + elektrik), F1 1.6 V6 turbo hibrit (15 000 d/dk + MGU-K), **X16 tank motoru** (4 sıra × 4 silindir X düzeni, 1100 kW dizel; sayfada eğim kaydırıcılı **tank simülasyonu**: hız, çekiş, tırmanma, yakıt, menzil), elektrik motoru ve **jet motoru (turbofan)**: çalıştırma sırası (marş → ateşleme → rölanti), gaz kolu, irtifa ve Mach; istasyon sıcaklıklarıyla renkli kesit, kokpit göstergeleri (N1, N2, EGT, yakıt), Brayton T-s diyagramı, itki/yakıt eğrisi, enerji dağılımı ve 3D model. Motor kapalı başlar: **Motoru çalıştır** (veya <kbd>K</kbd>) → marş ~200 d/dk → rölanti. Gerçek ölçülerle kesit (piston, biyel, krank, supaplar, eksantrik, buji/enjektör), 4 zaman adım adım / yavaş çekim, P-V diyagramı, silindir basıncı, tork-güç eğrisi, anlık krank torku, ateşleme sırası, turbo/kompresör. Elektrik motorunda dönen manyetik alan, 3 faz akım, sabit tork/güç bölgeleri, rejeneratif fren, verim haritası. |
| **2 · ŞANZIMAN – Manuel** | Debriyaj (kayma dahil), giriş/çıkış milleri, 5 ileri + geri dişli çiftleri, senkromeç kesiti, H vites kolu, diferansiyel; "kim kimi sürüyor" dişli çizimi, hız–devir diyagramı ve oran tablosu. |
| **2 · ŞANZIMAN – Otomatik** | Tork konvertörü (pompa/türbin/stator/kilitleme), 4 / 5 / 9 ileri seçenekleri (Ravigneaux + arka planet setleri; oranlar diş sayılarından Willis denklemleriyle), kavrama/fren şeması ve tablosu, sadeleştirilmiş hidrolik, geçiş evreleri, vites geçiş haritası, planet dişli laboratuvarı. |
| **3 · BİRLİKTE** | Motor + şanzıman + araç seç; gaz, fren, debriyaj ve vitesle sür. Yandan görünüm (seçilen araca göre çizim) ve arkadan 3 şeritli yol görünümü (<kbd>V</kbd>); altında aynı simülasyona bağlı **3D güç aktarma**: 1. ve 2. menüdeki motor ve şanzıman modelleri araçtaki yerinde (boyuna; önde, orta motor veya elektrikli), kardan, diferansiyel, aks milleri, tekerlekler, radyatör, egzoz hattı, yakıt deposu/batarya, süspansiyon, direksiyon ve saydam gövde; kuvvet okları, tork zinciri (motordan yola canlı hesap), çekiş kuvveti–hız diyagramı, son 30 s grafiği. |
| **3D Model sekmesi** | Her motorun parametrik 3D modeli: blok, kapak, conta, cıvatalar, piston + segman + pim, biyel + kapak + yatak, krank + karşı ağırlık + ana yataklar, volan, eksantrik + kam lobları, supap + yay + tutucu, zamanlama zinciri, buji/enjektör/kızdırma, turbo (çarklar, wastegate), yağ pompası; Wankel (rotor, eksantrik mil, gövde), elektrik motoru (stator sargıları, mıknatıslar, inverter, redüktör), hibrit. Şanzımanlar: debriyaj, miller, gerçek diş sayılı evolvent helis dişliler, senkromeçler, çatallar, diferansiyel; tork konvertörü, planet setleri, kavrama/fren paketleri, valf gövdesi (4/5/9 ileri). Döndür/yakınlaştır/kaydır, patlatılmış görünüm, parça listesi + açıklama, kesit düzlemi, saydam/tel kafes, 4 zaman renkleri, düşük kalite anahtarı. |
| **4 · SÜRÜŞ OYUNU** | Seçilen araca göre ayrıntılı 3D model (hatchback, sedan, SUV, süper/hiper otomobil, elektrikli, coupe, Formula 1 gümüş-turkuaz; logosuz) ve renk seçimi, gündüz/gece seçeneği, direksiyon hassasiyeti, en sağda boş emniyet şeridi, çarpışma sesi + savrulma/parça animasyonu, gece/gündüz (tema), 3 şeritli sonsuz yol, farklı hızlarda trafik, çarpışma ve skor. Motor/şanzıman seçimi gerçek simülasyona bağlı; 3-2-1-START; küçük HUD; dokunmatik düğmeler. |
| **5 · PARK OYUNU** | Dik, paralel, 45° çapraz, geri geri dik park — kolaydan zora 6 senaryo; bisiklet modeli direksiyon; takip/üstten kamera; çarpışma sayısı, süre, park sensörü bip sesi; başarıda "Tebrikler!". Araç seçimi görünümü ve ölçüleri değiştirir. WASD + yön tuşları, ekranda ▲ ▼ ◀ ▶ ve D/R düğmeleri, "↓ ile geri git" kolay kontrolü. |
| **Sözlük / Formüller** | Terimlerin kısa açıklamaları; simülasyonda kullanılan formüller ve varsayımlar. |

## Klavye kısayolları
- Her yerde: <kbd>K</kbd> motoru çalıştır/durdur (elektrikli araçta "Hazır")
- Motor sayfası: <kbd>Boşluk</kbd> duraklat/devam, <kbd>←</kbd>/<kbd>→</kbd> 5° adım
- BİRLİKTE: <kbd>V</kbd> yandan / arkadan görünüm
- Oyunlar: <kbd>↑</kbd>/<kbd>W</kbd> gaz, <kbd>↓</kbd>/<kbd>S</kbd> fren, <kbd>←</kbd>/<kbd>→</kbd> direksiyon, <kbd>K</kbd> marş, otomatikte <kbd>D</kbd>/<kbd>R</kbd>/<kbd>N</kbd>/<kbd>P</kbd>,
  manuelde <kbd>1</kbd>–<kbd>5</kbd>/<kbd>R</kbd>/<kbd>N</kbd> ve <kbd>C</kbd> debriyaj, <kbd>Boşluk</kbd> başla/tekrar, <kbd>Esc</kbd> duraklat/devam (menü: devam, yeniden başlat, kurulum); park oyununda <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> + yön tuşları, otomatikte ileri vites <kbd>1</kbd>, <kbd>V</kbd> kamera
- 3D görünüm: sürükle döndür, tekerlek/iki parmak yakınlaştır (kaydırma miktarıyla orantılı), sağ tık veya Shift+sürükle kaydır, tıkla parça seç;
  Parçalar listesinden seçince kamera parçayı görebileceği açıya gider
- Sol menü: « ile gizle, sol üstteki ☰ Menü ile geri aç
- Sürüş (Manuel/Otomatik/Birlikte): <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> debriyaj (basılı tut),
  <kbd>1</kbd>–<kbd>5</kbd> <kbd>R</kbd> <kbd>N</kbd> vites (manuel), <kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> (otomatik/elektrikli), <kbd>+</kbd>/<kbd>−</kbd> (M modu)

**Manuel kalkış:** <kbd>K</kbd> ile motoru çalıştır → <kbd>C</kbd>'yi basılı tut → <kbd>1</kbd>'e tak → gazı biraz aç → <kbd>C</kbd>'yi bırak.
**Otomatik kalkış:** P/N'de <kbd>K</kbd> ile çalıştır → frene bas (<kbd>S</kbd>) → <kbd>D</kbd> → freni bırak (araç sürünür) → gaz ver.

## Klasör yapısı
```
index.html            giriş (file:// → dist/app.bundle.js, http → src/main.js)
css/main.css          stiller
src/core/             döngü, yönlendirici, canvas, matematik, biçimlendirme, tema (theme.js), alt indis
src/audio/            Web Audio motor sesi (engineSound.js) + fiziksel esinli sentezleyici (engineSynth.js, AudioWorklet)
src/vendor/           Three.js r160 (MIT) yerel kopya — dist paketine dahil edilir
src/three/            3D görüntüleyici, prosedürel motor/şanzıman/araç modelleri, oyun sahneleri
src/game/             oyun mantığı (bisiklet modeli, SAT çarpışma, trafik, park senaryoları; DOM'suz, testli)
src/engine/           kinematik, termodinamik çevrim, tork modeli, ateşleme, supaplar, turbo, elektrik motoru, Wankel, hibrit
src/gearbox/          manuel, planet dişli çözücü, tork konvertörü, otomatik mantık, diferansiyel
src/vehicle/          araç dinamiği, güç aktarma simülasyonu, çekiş diyagramı
src/render/           Canvas çizimleri (kesit, dişliler, grafikler, göstergeler, yol sahnesi)
src/ui/               sayfalar ve arayüz bileşenleri
data/                 motor, şanzıman, araç ve sözlük verileri
tests/                birim testleri (node --test) ve uçtan uca test (Playwright)
tools/bundle.mjs      bağımlılıksız paketleyici (dist/app.bundle.js üretir)
docs/                 PLAN, PROGRESS (ilerleme), FORMULLER, ekran görüntüleri
```

## Geliştirici notları
- `src/` veya `data/` değişince çift tıklama sürümünü güncellemek için: `node tools/bundle.mjs`
- Birim testleri (fizik): `node --test tests/*.test.mjs`
- Uçtan uca test + ekran görüntüleri: `node tests/e2e.mjs [--file] [--mobile] [--light] [--perf]` (3D için SwiftShader yazılım GL ile) (Playwright + Chromium gerekir)
- Hiçbir npm paketi gerekmez; testler Node 18+ ile çalışır.

## Ekran görüntüleri
| | |
|---|---|
| ![Motor 1.4 TSI](docs/screenshots/motor-14tsi.jpg) | ![W16](docs/screenshots/motor-w16.jpg) |
| ![Elektrik motoru](docs/screenshots/motor-ev.jpg) | ![Manuel şanzıman](docs/screenshots/sanziman-manuel.jpg) |
| ![Otomatik şanzıman](docs/screenshots/sanziman-otomatik.jpg) | ![Formüller](docs/screenshots/formuller.jpg) |
| ![Wankel](docs/screenshots/motor-wankel.jpg) | ![Hibrit](docs/screenshots/motor-hibrit.jpg) |
| ![Otomatik 9 ileri](docs/screenshots/sanziman-otomatik9.jpg) | ![Arkadan yol görünümü](docs/screenshots/birlikte-arka.jpg) |
| ![Açık tema](docs/screenshots/acik-tema-birlikte.jpg) | ![Mobil](docs/screenshots/mobil-birlikte.jpg) |
| ![3D motor](docs/screenshots/3d-motor-14tsi.jpg) | ![3D patlatılmış](docs/screenshots/3d-motor-patlatilmis.jpg) |
| ![3D Wankel](docs/screenshots/3d-motor-wankel.jpg) | ![3D elektrik motoru](docs/screenshots/3d-motor-ev.jpg) |
| ![3D manuel şanzıman](docs/screenshots/3d-sanziman-manuel.jpg) | ![3D otomatik 9 ileri](docs/screenshots/3d-sanziman-otomatik9.jpg) |
| ![Sürüş oyunu](docs/screenshots/oyun-surus.jpg) | ![Park oyunu](docs/screenshots/oyun-park.jpg) |
| ![Araç modelleri](docs/screenshots/arac-modelleri.jpg) | ![Duraklatma menüsü](docs/screenshots/oyun-duraklat.jpg) |
| ![Formula 1](docs/screenshots/arac-f1.jpg) | ![BİRLİKTE 3D güç aktarma](docs/screenshots/birlikte-3d.jpg) |
| ![Gündüz sürüş](docs/screenshots/oyun-gunduz.jpg) | ![Çarpışma](docs/screenshots/oyun-carpisma.jpg) |
| ![X16 tank motoru + tank simülasyonu](docs/screenshots/motor-x16.jpg) | ![3D X16](docs/screenshots/motor-x16-3d.jpg) |
| ![Jet motoru (turbofan)](docs/screenshots/motor-jet.jpg) | ![3D jet motoru](docs/screenshots/motor-jet-3d.jpg) |
