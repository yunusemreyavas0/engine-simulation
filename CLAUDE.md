# CLAUDE.md — Motor & Şanzıman Simülatörü

## Proje amacı
Tarayıcıda çalışan, **fiziğe dayalı ve eğitici** bir araç motoru + şanzıman simülasyonu.
Hedef kitle: yeni başlayanlar. Arayüz dili **Türkçe**; terimler kısaca açıklanır.
Veriler gerçeğe yakın **temsili** değerlerdir (ekranda "yaklaşık değerler" notu bulunur).

## Teknoloji kuralları
- Saf HTML + CSS + JavaScript (ES modülleri), çizim Canvas 2D. Paket/derleme/sunucu **gerekmez**.
- `index.html` çift tıklanınca çalışmalı (file://). Tarayıcılar file:// altında ES modüllerini
  engellediği için `dist/app.bundle.js` (modüllerin tek dosyalık kopyası) depoya eklenir.
  http(s) (GitHub Pages) altında doğrudan `src/main.js` modül olarak yüklenir.
- **`src/` veya `data/` değişince:** `node tools/bundle.mjs` çalıştır (paketi yeniler).
  `tests/bundle.test.mjs` paket güncel değilse hata verir.

## Klasör yapısı
- `index.html` — giriş sayfası; `css/` — stiller
- `src/core/` — döngü, yönlendirici, yardımcılar (DOM'suz matematik dahil)
- `src/engine/` — krank-biyel kinematiği, termodinamik çevrim, tork modeli, elektrik motoru (DOM'suz)
- `src/gearbox/` — manuel şanzıman, planet dişli çözücü, tork konvertörü, otomatik mantık (DOM'suz)
- `src/vehicle/` — araç boyuna dinamiği (DOM'suz)
- `src/render/` — Canvas çizimleri (kesit, dişliler, grafikler)
- `src/ui/` — sayfalar ve arayüz bileşenleri
- `src/audio/` — Web Audio motor sesi sentezi (`engineSynth.js`, AudioWorklet) + çarpışma sesi (`crashSound.js`); DOM'suz çekirdekler testli
- `src/core/theme.js` — Koyu/Açık tema ve canvas renk jetonları (3D sahneler de kullanır)
- `src/vendor/` — üçüncü taraf hazır dosyalar (Three.js r160, MIT; elle düzenlenmez)
- `src/three/` — 3D görüntüleyici ve prosedürel modeller (motorlar, şanzımanlar, araçlar: `carModel.js` + `carParts.js` + `f1Model.js`,
  BİRLİKTE güç aktarma düzeni `powertrain3d.js`)
- `src/game/` — oyun mantığı (sürüş/park fiziği, trafik, çarpışma, başarı koşulu; DOM'suz, test edilir)
- `data/` — motor, şanzıman, araç ve sözlük verileri (JS modülü; JSON değil, file:// için)
- `tests/` — `node --test tests/*.test.mjs` ile birim testleri; `tests/e2e.mjs` Playwright ile ekran görüntüsü
- `tools/bundle.mjs` — bağımlılıksız paketleyici; `docs/` — plan, ilerleme, formüller

## Kod kuralları
- Fizik modülleri (`engine/`, `gearbox/`, `vehicle/`, `core/math.js`) DOM kullanmaz → Node'da test edilir.
- Modüllerde yalnızca adlandırılmış `export` (export default yok), döngüsel import yok
  (paketleyici bunlara güvenir). İçe aktarma her zaman göreli yol + `.js` uzantısıyla.
- SI birimleri içeride (m, kg, s, Pa, rad/s); ekranda bar, km/h, d/dk gösterilir.
- Kod yorumları Türkçe ve kısa; tanımlayıcılar İngilizce.
- Metinlerde alt indis için `x_{alt}` yazımı kullanılır (`rich()` HTML'de <sub>'a çevirir, canvas'ta `fillTextSub`).
- Canvas renkleri temaya bağlı olanlar için `src/core/theme.js` jetonları (`TH.text`, `TH.bg`…) kullanılır.
- Yazı tipi: Apple sistem yazı tipi yığını; font dosyası veya CDN eklenmez.

## Çalışma kuralları
- Her aşama sonunda: `node --test tests/*.test.mjs`, `node tools/bundle.mjs`, `node tests/e2e.mjs`
  (konsol hatası kontrolü + `docs/screenshots/` ekran görüntüleri), sonra commit + push.
- İlerleme ve varsayımlar `docs/PROGRESS.md`'de; formüller `docs/FORMULLER.md`'de.
- Yalnızca `claude/zen-faraday-35cs4b` dalında çalış; main'e dokunma. PR yalnızca turun en sonunda açılır.
- 3D: Three.js yalnızca `src/vendor/three.module.min.js` üzerinden içe aktarılır; model dosyası yok, her şey prosedürel.
  WebGL bağlamı yalnızca 3D sekmesi veya oyun açıkken yaşar (kapatınca `dispose`).
- E2E'de 3D için headless Chromium yazılım GL (SwiftShader) ile çalışır.
