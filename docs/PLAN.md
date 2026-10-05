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
