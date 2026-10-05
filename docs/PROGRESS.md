# İlerleme

## Durum
- [x] Aşama 1: İskelet + sol menü + boş sayfalar (menü, yönlendirici, sözlük, paketleyici, testler)
- [ ] Aşama 2: 1.4 TSI tam detay
- [ ] Aşama 3: Diğer motorlar + elektrik motoru
- [ ] Aşama 4: Manuel şanzıman
- [ ] Aşama 5: Otomatik şanzıman
- [ ] Aşama 6: Birlikte modu
- [ ] Aşama 7: Düzeltme, performans, yayın hazırlığı

## Varsayımlar
- Varsayım: "Çift tıklayınca çalışsın" + "ES modülleri" birlikte istendiği için kaynak kod ES modülü
  olarak yazıldı; tarayıcılar file:// altında modülleri engellediğinden depoya hazır bir tek dosya
  kopyası (`dist/app.bundle.js`) eklendi. Kullanıcının hiçbir şey kurması/çalıştırması gerekmez.

- Varsayım: Birim testleri Node'un yerleşik test aracıyla (`node --test tests/*.test.mjs`) çalışır; ek paket gerekmez.
- Varsayım: Ekran görüntüsü testi için ortamdaki global Playwright + Chromium kullanılır (yalnızca geliştirme için).

## Bilinen sorunlar
- (henüz yok)

## Sonraki adım
- Aşama 2: 1.4 TSI tam detay.
