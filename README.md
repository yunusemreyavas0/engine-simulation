# Motor & Şanzıman Simülatörü

Araç motoru ve şanzımanı için tarayıcıda çalışan, **fiziğe dayalı ve eğitici** bir simülasyon.
Arayüz Türkçedir; noktalı çizgiyle altı çizili terimlerin üzerine gelince kısa açıklama çıkar.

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
| **1 · MOTOR** | 1.4 TSI, 1.6 TDI, 2.0 TDI, 2.0 TSI, V6 (kompresörlü), V8, V12, W16 ve elektrik motoru. Gerçek ölçülerle kesit (piston, biyel, krank, supaplar, eksantrik, buji/enjektör), 4 zaman adım adım / yavaş çekim, P-V diyagramı, silindir basıncı, tork-güç eğrisi, anlık krank torku, ateşleme sırası, turbo/kompresör. Elektrik motorunda dönen manyetik alan, 3 faz akım, sabit tork/güç bölgeleri, rejeneratif fren, verim haritası. |
| **2 · ŞANZIMAN – Manuel** | Debriyaj (kayma dahil), giriş/çıkış milleri, 6 dişli çifti, senkromeç kesiti, H vites kolu, diferansiyel; "kim kimi sürüyor" dişli çizimi, hız–devir diyagramı ve oran tablosu. |
| **2 · ŞANZIMAN – Otomatik** | Tork konvertörü (pompa/türbin/stator/kilitleme), Ravigneaux planet seti (4 ileri), kavrama/fren şeması ve tablosu, sadeleştirilmiş hidrolik, geçiş evreleri, vites geçiş haritası, planet dişli laboratuvarı. |
| **3 · BİRLİKTE** | Motor + şanzıman + araç seç; gaz, fren, debriyaj ve vitesle sür. Yol sahnesi ve kuvvet okları, tork zinciri (motordan yola canlı hesap), çekiş kuvveti–hız diyagramı, son 30 s grafiği. |
| **Sözlük / Formüller** | Terimlerin kısa açıklamaları; simülasyonda kullanılan formüller ve varsayımlar. |

## Klavye kısayolları
- Motor sayfası: <kbd>Boşluk</kbd> duraklat/devam, <kbd>←</kbd>/<kbd>→</kbd> 5° adım
- Sürüş (Manuel/Otomatik/Birlikte): <kbd>W</kbd>/<kbd>↑</kbd> gaz, <kbd>S</kbd>/<kbd>↓</kbd> fren, <kbd>C</kbd> debriyaj (basılı tut),
  <kbd>1</kbd>–<kbd>6</kbd> <kbd>R</kbd> <kbd>N</kbd> vites (manuel), <kbd>P</kbd> <kbd>R</kbd> <kbd>N</kbd> <kbd>D</kbd> <kbd>M</kbd> (otomatik/elektrikli), <kbd>+</kbd>/<kbd>−</kbd> (M modu)

**Manuel kalkış:** <kbd>C</kbd>'yi basılı tut → <kbd>1</kbd>'e tak → gazı biraz aç → <kbd>C</kbd>'yi bırak.
**Otomatik kalkış:** frene bas (<kbd>S</kbd>) → <kbd>D</kbd> → freni bırak (araç sürünür) → gaz ver.

## Klasör yapısı
```
index.html            giriş (file:// → dist/app.bundle.js, http → src/main.js)
css/main.css          stiller
src/core/             döngü, yönlendirici, canvas, matematik, biçimlendirme
src/engine/           kinematik, termodinamik çevrim, tork modeli, ateşleme, supaplar, turbo, elektrik motoru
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
- Uçtan uca test + ekran görüntüleri: `node tests/e2e.mjs [--file] [--mobile] [--perf]` (Playwright + Chromium gerekir)
- Hiçbir npm paketi gerekmez; testler Node 18+ ile çalışır.

## Ekran görüntüleri
| | |
|---|---|
| ![Motor 1.4 TSI](docs/screenshots/motor-14tsi.jpg) | ![W16](docs/screenshots/motor-w16.jpg) |
| ![Elektrik motoru](docs/screenshots/motor-ev.jpg) | ![Manuel şanzıman](docs/screenshots/sanziman-manuel.jpg) |
| ![Otomatik şanzıman](docs/screenshots/sanziman-otomatik.jpg) | ![Formüller](docs/screenshots/formuller.jpg) |
