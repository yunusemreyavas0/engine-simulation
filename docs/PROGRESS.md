# İlerleme

## Durum
- [x] Aşama 1: İskelet + sol menü + boş sayfalar (menü, yönlendirici, sözlük, paketleyici, testler)
- [x] Aşama 2: 1.4 TSI tam detay (kesit, 4 zaman, P-V, P-α, tork/güç, anlık tork, ateşleme sırası, turbo)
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

- Varsayım: Motor sayfası bir dinamometre gibi çalışır: devir kullanıcı tarafından sabitlenir, gaz pedalı tork isteğidir.
- Varsayım: Tork eğrileri temsili üretici verisidir; termodinamik çevrim bu torku verecek şekilde kalibre edilir
  (Q ısı miktarı ayarlanır). Benzinli motorda emme basıncı λ = 1 koşulundan bulunur.
- Varsayım: Tüm motorlarda eşit aralıklı ateşleme (720°/N) ve temsili ateşleme sıraları kullanıldı.
- Varsayım: Turbo devri görseli temsilidir (≈ 30.000–200.000 d/dk, şarj basıncıyla).

## Bilinen sorunlar
- (henüz yok)

## Sonraki adım
- Aşama 3: diğer motorların görsel kontrolü + elektrik motoru sayfası.
