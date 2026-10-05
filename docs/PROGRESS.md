# İlerleme

## Durum
- [x] Aşama 1: İskelet + sol menü + boş sayfalar (menü, yönlendirici, sözlük, paketleyici, testler)
- [x] Aşama 2: 1.4 TSI tam detay (kesit, 4 zaman, P-V, P-α, tork/güç, anlık tork, ateşleme sırası, turbo)
- [x] Aşama 3: Diğer motorlar (1.6/2.0 TDI, 2.0 TSI, V6 kompresörlü, V8, V12, W16) + elektrik motoru (PMSM)
- [x] Aşama 4: Manuel şanzıman (şema, dişli kavraması, senkromeç, H vites kolu, diferansiyel, hız-devir diyagramı, oran tablosu; gerçek zamanlı debriyaj/araç simülasyonu)
- [x] Aşama 5: Otomatik şanzıman (tork konvertörü, Ravigneaux 4 ileri, kavrama/fren şeması, hidrolik, eleman tablosu, geçiş evreleri, vites haritası, planet laboratuvarı)
- [x] Aşama 6: Birlikte modu (motor/şanzıman/araç/yüzey/eğim seçimi, gaz-fren-debriyaj-vites, yol sahnesi ve kuvvet okları, tork zinciri, çekiş kuvveti–hız diyagramı, tork eğrisi, 30 s geçmiş)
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

## Bilinen sorunlar
- (henüz yok)

## Sonraki adım
- Aşama 7: Düzeltme, performans, formüller sayfası, README, GitHub Pages hazırlığı.
