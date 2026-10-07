# Formüller ve varsayımlar

Bu belge simülasyonda kullanılan formülleri ve basitleştirici varsayımları kısaca özetler.
Tüm hesaplar içeride SI birimleriyle (m, kg, s, Pa, rad/s) yapılır. Motor/araç verileri
**gerçeğe yakın temsili** değerlerdir (bkz. `data/`).

## 1. Krank-biyel kinematiği (`src/engine/kinematics.js`)
- r = strok / 2 (krank yarıçapı), l = biyel boyu, λ = r / l, θ = ÜÖN'den krank açısı
- Piston yolu: **x(θ) = r(1 − cos θ) + l − √(l² − r² sin² θ)**
- dx/dθ = r sin θ + r² sin θ cos θ / √(l² − r² sin² θ)
- d²x/dθ² = r cos θ + r² cos 2θ / S + r⁴ sin² θ cos² θ / S³, S = √(l² − r² sin² θ)
- Biyel açısı: sin β = λ sin θ
- Hacim: V(θ) = V<sub>c</sub> + A·x(θ), A = πD²/4, V<sub>d</sub> = A·strok, **V<sub>c</sub> = V<sub>d</sub> / (ε − 1)** (ε: sıkıştırma oranı)
- Gaz kuvvetinden krank torku (sanal iş ilkesi): **T = (P − P<sub>karter</sub>)·A·dx/dθ**
- Atalet torku (ω sabit): T<sub>at</sub> = −m<sub>ig</sub>·ω²·(d²x/dθ²)·(dx/dθ); m<sub>ig</sub> ≈ 1,5·10⁻⁶·D³ kg (D mm, dizelde ×1,3) — tahmini

## 2. Termodinamik çevrim (`src/engine/cycle.js`) — tek bölgeli model
- Çevrim açısı α: 0–180 emme, 180–360 sıkıştırma, 360–540 yanma/iş, 540–720 egzoz
- Emme (0 → IVC): P = MAP. Egzoz zamanı (540 → 720): P = P<sub>egzoz</sub>
- IVC → EVO, birinci yasa: **dP/dα = −n·(P/V)·dV/dα + (n − 1)/V · dQ/dα**
  - Isı salınımı yoksa bu denklem **politropik P·Vⁿ = sabit** eğrisini verir
  - n: sıkıştırmada 1,33 → yanma ilerledikçe 1,29 (yanmış gaz + duvar ısı kaybı etkisi)
- Yanma, **Wiebe fonksiyonu**: x<sub>b</sub> = 1 − exp(−a·((α − α₀)/Δα)^(m+1)); a = 5,
  benzinli: α₀ = ÜÖN − 15°, Δα = 50°, m = 2; dizel: α₀ = ÜÖN − 6°, Δα = 50°, m = 1,2
- EVO → AÖN: üstel boşalma ile P<sub>egzoz</sub>'a iniş (sadeleştirme)
- Sayısal çözüm: RK4, 1° (testlerde 0,5°) adım
- İş: W = ∮P dV (yamuk kuralı). IMEP = W / V<sub>d</sub>. Pompalama: PMEP = −(egzoz+emme döngüsünün işi)/V<sub>d</sub>
- **Kalibrasyon:** denklem P ve Q'ya göre doğrusal olduğundan W(Q) doğrusaldır. Q = 0 ve Q = 1000 J
  ile iki çözüm yapılıp hedef IMEP'i veren Q tek adımda bulunur. Hedef IMEP, tork verisinden gelir.
- Sıcaklık (kapalı çevrim): T = P·V / (m·R), m = MAP·V<sub>IVC</sub> / (R·T<sub>IVC</sub>), T<sub>IVC</sub> = 320 K, R = 287 J/(kg·K)
- İndike verim varsayımı: η = η<sub>maks</sub> · IMEPg / (IMEPg + 0,8 bar), η<sub>maks</sub> = 0,42 (benzinli) / 0,45 (dizel)
- Yakıt enerjisi = W<sub>brüt</sub> / η; yakıt kütlesi = enerji / H<sub>u</sub> (H<sub>u</sub> = 43 / 42,8 MJ/kg)
- λ = m<sub>hava</sub> / (m<sub>yakıt</sub> · AFR<sub>st</sub>), AFR<sub>st</sub> = 14,7 (benzin) / 14,5 (dizel)

## 3. Tork, güç ve basınçlar (`src/engine/torqueModel.js`)
- Tam yük torku: temsili üretici eğrisinden parçalı doğrusal ara değerleme
- **Güç: P = T·ω, ω = 2πn/60 → P[kW] = T[Nm]·n[d/dk] / 9549**
- 4 zamanlı ortalama basınçlar: **BMEP = 4π·T / V<sub>d</sub>**, IMEP = BMEP + FMEP
- Sürtünme: FMEP[bar] = 0,55 + 0,045·S<sub>p</sub> + 0,0035·S<sub>p</sub>² (+0,3 dizel), S<sub>p</sub> = 2·strok·n/60 (ort. piston hızı)
- Kısmi yük (gaz pedalı = tork isteği): T(n, a) = a·T<sub>tam</sub>(n) + (1 − a)·T<sub>min</sub>(n)
  - T<sub>min</sub> = −(sürtünme + pompalama) → gaz kapalıyken motor freni
- Emme basıncı (MAP):
  - Benzinli: λ = 1 çalışır → m<sub>hava</sub> = 14,7·W<sub>brüt</sub>/(η·H<sub>u</sub>), MAP = m<sub>hava</sub>·R·T/V<sub>IVC</sub> (sabit nokta iterasyonu),
    en az 0,3 bar (kapalı kelebek), en çok 1 + şarj basıncı (atmosferikte 0,98 bar)
  - Dizel: kelebek yok; MAP = 1 bar + turbo katkısı (yük ve devirle)
- Egzoz karşı basıncı: 1,05 bar + 0,9·(MAP − 1 bar) (turbolu)

## 4. Ateşleme sırası (`src/engine/firing.js`)
- Eşit aralıklı ateşleme: aralık = 720° / N. Sıradaki k. silindir θ = 360° + k·720°/N'de ateşlenir.
- Silindir i'nin çevrim açısı: α<sub>i</sub> = (θ<sub>genel</sub> − kaydırma<sub>i</sub>) mod 720
- Supap kalkması: L·sin²(π·t), t = (α − açılma)/süre. Eksantrik krank milinin yarı hızında döner.

## Basitleştirici varsayımlar (motor)
- Tek bölgeli model; alev cephesi, vuruntu, artık gaz, supap bindirmesi akışı modellenmez.
- Tüm silindirler aynı çevrimi yaşar (silindirler arası fark yok).
- Turbo/kompresör basıncı motor sayfasında kararlı durumdadır (turbo gecikmesi BİRLİKTE modunda).
- Tork eğrileri ve supap zamanlamaları temsilidir.

## 5. Elektrik motoru (`src/engine/electric.js`)
- Temel devir: ω<sub>b</sub> = P<sub>maks</sub> / T<sub>maks</sub> (150 kW / 310 Nm → ≈ 4621 d/dk)
- Sabit tork bölgesi (ω ≤ ω<sub>b</sub>): T<sub>sınır</sub> = T<sub>maks</sub>; sabit güç bölgesi (ω > ω<sub>b</sub>): T<sub>sınır</sub> = P<sub>maks</sub> / ω
- Rejeneratif fren: T<sub>rejen</sub> = min(T<sub>rejen</sub>,maks, P<sub>rejen</sub>,maks / ω), 300 d/dk altında doğrusal söner
- Kayıplar: P<sub>kayıp</sub> = 0,052·T² + 0,141·ω^1,5 + 1,0·ω + (0,01·|P| + 200 W); batarya gücü = T·ω + P<sub>kayıp</sub>
- Elektriksel frekans: f = p·n/60; 3 faz akım: i<sub>a</sub> = I·cos θ<sub>e</sub>, i<sub>b</sub> = I·cos(θ<sub>e</sub> − 120°), i<sub>c</sub> = I·cos(θ<sub>e</sub> − 240°)
- Üç bobinin alan toplamı büyüklüğü 1,5·I olan, θ<sub>e</sub> açısında dönen bir vektördür; θ<sub>e</sub> = p·θ<sub>rotor</sub> + 90° (motor modu)

## 6. Manuel şanzıman (`src/gearbox/manual.js`, `src/vehicle/powertrain.js`)
- Dişli oranı: i = z<sub>sürülen</sub> / z<sub>süren</sub>; toplam oran: i<sub>t</sub> = i<sub>vites</sub> · i<sub>son</sub>
- Hız: v = (n<sub>motor</sub> / i<sub>t</sub>)·2π·r/60; boştaki dişliler: n = n<sub>giriş</sub> · z1/z2
- Debriyaj: kapasite T<sub>kap</sub> = 1,5·T<sub>maks</sub>·e^1,5, e = (0,8 − pedal)/0,5 (0…1)
  - Kayarken: J<sub>m</sub>·dω<sub>m</sub>/dt = T<sub>m</sub> − T<sub>kap</sub>·sgn(Δω); tekerlek tarafına T<sub>kap</sub>·i·η
  - Hızlar eşitlenince açısal momentum korunarak kilitlenir; iletilmesi gereken tork kapasiteyi aşarsa yeniden kayar
- Senkromeç: giriş mili hızı, sabit sürtünme torkuyla (18 Nm) hedef dişli hızına yaklaşır: t = J·Δω / T
- Diferansiyel: n<sub>çember</sub> = (n<sub>sol</sub> + n<sub>sağ</sub>)/2; virajda n<sub>dış</sub>/n<sub>iç</sub> = (R + iz/2)/(R − iz/2)

## 7. Otomatik şanzıman (`src/gearbox/planetary.js`, `torqueConverter.js`, `automatic.js`)
- Basit planet seti (Willis): Zs·ωs + Zr·ωr = (Zs + Zr)·ωc
- Ravigneaux: Zs1·ωs1 + Zr·ωr − (Zs1 + Zr)·ωc = 0 (tek planetli yol), Zs2·ωs2 − Zr·ωr − (Zs2 − Zr)·ωc = 0 (çift planetli yol)
- Kavrama: ω<sub>a</sub> = ω<sub>b</sub>; fren: ω = 0 → doğrusal sistem Gauss eleme ile çözülür → oran = ω<sub>giriş</sub>/ω<sub>çember</sub>
- Tork konvertörü: T<sub>pompa</sub> = C(SR)·n<sub>p</sub>², C(SR) = C0·(1 − SR⁸), C0 = T<sub>tam</sub>(n<sub>stall</sub>)/n<sub>stall</sub>²;
  TR = 2 − (2 − 1)·SR/0,86 (SR < 0,86), sonra 1; T<sub>türbin</sub> = TR·T<sub>pompa</sub>; η = TR·SR
- Vites haritası: büyütme türbin devri n<sub>b</sub> = rölanti·2 … kırmızı çizgi·0,92 (gaza göre);
  küçültme: alt vitesteki devir < 0,72·n<sub>b</sub> ise
- Genel planet çözücü (`solveGearset`): her basit set için Zs·ωs + Zr·ωr − (Zs + Zr)·ωc = 0, çift planetli set için
  Zs·ωs − Zr·ωr − (Zs − Zr)·ωc = 0; set bağlantıları ω<sub>a</sub> = ω<sub>b</sub>; kavrama/fren kısıtları eklenir → doğrusal sistem.
  5 ileri = Ravigneaux + arka basit set (28/70), 9 ileri = Ravigneaux + iki arka set (18/72 ve 33/55, çift planetli); oranlar dişlerden.
- Manuel 5 ileri: 1. 38/11, 2. 36/19, 3. 36/28, 4. 33/34, 5. 30/39, geri 43/12 (ara dişli 20), son tahrik 61/16
- Geçiş: 0,45 s (5 ileri 0,4 s, 9 ileri 0,3 s) — doldurma %30, tork fazı %20, atalet fazı %50 (oran eski → yeni doğrusal geçer)

## 8. Araç dinamiği (`src/vehicle/vehicle.js`, `powertrain.js`, `traction.js`)
- Kuvvetler: F<sub>hava</sub> = ½·1,2·Cd·A·v², F<sub>yuv</sub> = Crr·m·g·cos θ, F<sub>eğim</sub> = m·g·sin θ
- Lastik: F<sub>x</sub> = μ·N·sin(1,5·atan(12·s)), s = (ω·r − v)/max(|v|, |ω·r|, 1 m/s)
- Ağırlık transferi: ΔN = m·a·h/L; önden çekişte tahrik aksı yükü azalır
- Kilitli aktarma: (J<sub>t</sub> + J<sub>m</sub>·i²)·dω<sub>t</sub>/dt = T<sub>m</sub>·i·η − r·F<sub>x</sub> − T<sub>fren</sub> (tekerlek hızı yarı-örtük çözülür)
- Araç: m·dv/dt = F<sub>x</sub> − F<sub>hava</sub> − F<sub>yuv</sub> − F<sub>eğim</sub> − F<sub>fren</sub>(tahriksiz aks)
- Çekiş diyagramı: F(v) = T<sub>tam</sub>(n)·i<sub>t</sub>·η / r; eşdeğer kütle m<sub>eş</sub> = m + ΣJ<sub>t</sub>/r² + (J<sub>m</sub> + J<sub>giriş</sub>)·i<sub>t</sub>²/r²
- Turbo gecikmesi: şarj basıncı τ = 0,15 + 1,2·(1000/n)^1,5 s zaman sabitiyle hedefe yaklaşır
- Çekiş kontrolü: kayma > %12 iken tork isteği kısılır; basit ABS: kayma < −%12 iken fren torku azaltılır
- Sayısal: 1 ms alt adım; frenler ve kavramalar Coulomb sürtünmesi (yapışma/kayma)

## Basitleştirici varsayımlar (şanzıman/araç)
- Dişli kayıpları sabit verimle (%92–97) temsil edilir; yağ çalkalama vb. modellenmez.
- Tahriksiz aks kaymasız kabul edilir; yanal dinamik (viraj) yoktur (diferansiyel sadece kinematik gösterilir).
- Vites geçişinde planet elemanlarının ataletleri ihmal edilir; oran atalet fazında doğrusal değişir.

## 9. Yeni motorlar (`data/engines.js`, `src/engine/wankel.js`, `src/engine/hybrid.js`)
- Boxer: silindirler karşılıklı 180°; ateşleme aralığı yine 720°/z (boxer 4: 180°, boxer 6: 120°)
- 3 silindir: 240°, 5 silindir: 144°, V10: 72° ateşleme aralığı; motor hacmi V = z·(π/4)·D²·S
- Wankel gövdesi (epitrokoid): x = e·cos 3t + R·cos t, y = e·sin 3t + R·sin t (R/e ≈ 6,7)
  - Rotor merkezi e·(cos φ, sin φ), rotor dönüşü φ/3 → apeksler hep gövdede; dişli oranı rotor : sabit = 3 : 2
  - Her rotor yüzü bir odacık: 4 zaman eksantrik milin 1080°'sinde tamamlanır → çevrim açısı α = φ / 1,5
  - Odacık hacmi sanal pistonla (sinüs biçimli) hesaplanır; mil torku T<sub>mil</sub> = T<sub>α</sub> · dα/dφ = T<sub>α</sub> · 2/3
  - 4 zamanlı eşdeğer hacim: 2 · rotor · V<sub>odacık</sub> (1,3 L → 2,6 L); T = BMEP · V<sub>eş</sub> / 4π
- Paralel hibrit: T<sub>toplam</sub> = T<sub>motor</sub>(n, gaz) + gaz · T<sub>EM,sınır</sub>(n)
  - T<sub>EM,sınır</sub> = min(T<sub>maks</sub>, P<sub>maks</sub>/ω); gaz kesilince/frende T<sub>rejen</sub> = −(0,25 + 0,75·fren)·T<sub>rejen,sınır</sub>
  - Batarya: dE/dt = −P<sub>elek</sub>; motor modunda P<sub>elek</sub> = T·ω / 0,9, jeneratörde P<sub>elek</sub> = T·ω · 0,9

## 10. Devir sınırlayıcı (`src/vehicle/powertrain.js`)
- Yumuşak sınırlama: tork isteği × k(n); k = 1 − smoothstep((n − (n<sub>kırmızı</sub> − 120)) / 140), kırmızı çizgi + 20 d/dk'da k = 0
- Aç-kapa olmadığı için motor tek bir denge devrinde durur; uyarı en az 1,2 s görünür kalır

## 11. Motor sesi (`src/audio/engineSound.js`)
- Ateşleme frekansı: f<sub>0</sub> = (n/60)·(z/2); Wankel: f<sub>0</sub> = (n/60)·rotor sayısı
- Ses = f<sub>0</sub>·k harmonikleri (süzgeç kesimi yükle açılır) + egzoz gürültüsü (f<sub>0</sub> ritminde genlik modülasyonu)
- V8 (düzlemsiz krank): f<sub>0</sub>/2 alt harmoniği (gurultu); dizel: 2,6 kHz bant gürültüsü f<sub>0</sub> ritminde (tıkırtı)
- Turbo ıslığı: f = 2600 + 5400·(p<sub>şarj</sub>/p<sub>şarj,maks</sub>) Hz; gaz kesilince yüksek geçiren gürültü patlaması (blow-off)
- Mekanik kompresör: f = (n/60)·2,5·8; elektrik motoru: oluk frekansı f = oluk·n/60, elektriksel f<sub>e</sub> = p·n/60
- Marş: krank ~200 d/dk, armatür vınlaması ≈ 120 Hz

### 11a. Gerçekçi ses sentezi (`src/audio/engineSynth.js`, 4. tur)
- Krank açısı her örnekte ilerler: θ += 360·(n/60)/f<sub>s</sub> (Wankel: ÷ 1,5). Sıradaki k. silindir θ = 360° + k·720°/z'de ateşler
- Her ateşlemede egzoz darbesi: genlik a = (0,22 + 0,78·yük)·kazanç<sub>c</sub>·(1 ± %6–15 rastgele), zarf e<sup>−t/τ</sup>, τ ∝ silindir hacmi ve 1/devir
- V8 (düzlemsiz krank): ikinci bank kazancı 0,68 ve 1,1 ms gecikme → düzensiz darbe dizisi ("gurultu"); boxer: silindir başına farklı manifold gecikmesi
- Egzoz borusu: tarak süzgeç y[n] = x[n] + g·y[n − D] (D = boru gidiş-dönüş süresi); 3 bant geçiren rezonans (gövde ~80–160 Hz, orta, tıslama)
- Susturucu: iki kademe alçak geçiren, kesim f<sub>c</sub> = f<sub>m</sub>·(0,55 + 0,45·yük)·(0,7 + n/6000)
- Ek kaynaklar: emme hışırtısı (gazla), supap tıkırtısı, dizel vuruntusu (2,6 kHz), gaz kesince egzoz patlamaları, turbo ıslığı + blow-off, kompresör vınlaması
- Elektrik motoru: f<sub>e</sub> = p·n/60; 6·f<sub>e</sub>, 12·f<sub>e</sub>, 24·f<sub>e</sub> harmonikleri (tork dalgalanması, yükle artar), redüktör kavrama z<sub>1</sub>·n/60 ve 2. kademe, PWM taşıyıcı ± 2·f<sub>e</sub>
- Her iki tür: lastik/yol gürültüsü ∝ v (90 km/h üstünde sabit; rüzgâr gürültüsü 8. turda kaldırıldı); çıkış tanh yumuşak kırpma
- Tarayıcıda AudioWorklet içinde çalışır (file:// için data: URL yedeği; yoksa ScriptProcessor)

## 12. Arkadan yol görünümü (`src/render/roadRearScene.js`)
- Perspektif izdüşüm: x = x<sub>0</sub> + f·X/z, y = y<sub>ufuk</sub> + f·h<sub>kamera</sub>/z (h<sub>kamera</sub> = 1,9 m, araç z = 7,5 m)
- Şerit genişliği 3,5 m, kesikli çizgi 3 m dolu + 9 m boş; çizgiler alınan yolla kayar
- Kuvvet oku uzunluğu √F ile ölçeklenir (küçük dirençler de görünsün); denge çubuğu doğrusal

## 13. 3D modeller (`src/three/`, `src/core/gearProfile.js`, `src/engine/layout3d.js`)
- Evolvent dişli: bölüm r = m·z/2, temel r<sub>b</sub> = r·cos 20°, diş başı r<sub>a</sub> = r + m, diş dibi r<sub>f</sub> = r − 1,25·m
  - Diş yarı açısı: ψ(R) = π/(2z) + inv(α) − inv(arccos(r<sub>b</sub>/R)), inv φ = tan φ − φ
  - Helis dişli: m<sub>t</sub> = m<sub>n</sub> / cos β; eksen boyunca dönme = z<sub>eksen</sub>·tan β / r; eksen mesafesi a = m<sub>t</sub>·(z<sub>1</sub> + z<sub>2</sub>)/2
  - Manuel şanzımanda tüm vites çiftleri aynı eksen mesafesinde (78 mm): m<sub>t</sub> = 2a/(z<sub>1</sub> + z<sub>2</sub>)
- Krank kolu fazı (3D): p<sub>c</sub> = a<sub>sıra</sub> − ofset<sub>c</sub> (mod 360); pim–silindir ekseni açısı her an α<sub>c</sub>
- Piston pimi yüksekliği: y = r·cos α + √(l² − r²·sin² α); biyel açısı = atan2(−r·sin α, y − r·cos α)
- Kam lobu fazı: burun yönü = −90° + θ/2 + faz → supap olay merkezinde supaba bakar: faz = 270° − (α<sub>merkez</sub> + ofset)/2
- EV redüktörü: 17:61 × 20:64 ≈ 11,48 (veri: 11,5)

## 14. Oyun fiziği (`src/game/`)
- Bisiklet modeli (arka aks merkezi): dψ/dt = v·tan δ / L, dx/dt = v·sin ψ, dy/dt = v·cos ψ; R = L / tan δ
- Direksiyon sınırı: δ<sub>maks</sub>(v) = δ<sub>0</sub> / (1 + (v/v<sub>ref</sub>)²) (sürüş: δ<sub>0</sub> = 30°, v<sub>ref</sub> = 7 m/s; park: 34°, 9 m/s)
- Çarpışma: dönmüş dikdörtgenler için ayırma ekseni teoremi (SAT, 4 eksen)
- Park başarısı: 4 köşe yuvada (tolerans 2 cm), |Δψ| ≤ 7–10°, |v| < 0,12 m/s, 1 s boyunca, çarpışma yok
- Park sensörü: en yakın engel mesafesi d; bip aralığı 0,08 + 0,5·(d − 0,3) s (d < 1,5 m), d < 0,3 m sürekli ses
- Sürüş skoru: mesafe/10 + 25 × geçilen araç


## 15. Araç görünümleri (`data/carStyles.js`, `src/three/carModel.js`, `src/render/carSide2d.js`, 4. tur)
- Her araç verisi için gövde tipi (hatchback, sedan, SUV, süper/hiper otomobil, elektrikli, coupe), ölçüler ve jant tipi; dingil mesafesi araç verisinden
- Lastik yarıçapı: r = jant·25,4/2000 + genişlik·oran/10⁵ (m) (ör. 225/45 R17 → 0,317 m)
- Gövde: süperelips kesitlerden (|y/a|ⁿ + |z/b|ᵐ = 1, n≈4,2, m≈3,6) boyuna "loft" (5. tur); kesitin üst/alt sınırı yanal konuma bağlı:
  yanlarda tekerlek yuvası (iç duvar y = iz/2 − 0,62·lastik genişliği), alçak kaputlu gövdelerde çamurluk tepesi tekerleğin ≈ 8 cm üstünde
- Oyun çarpışma kutusu ve trafik araçları görünümle aynı ölçüden gelir (uzunluk, genişlik, arka çıkıntı)
- BİRLİKTE 2D yan/arka çizimleri 3D modelle aynı gövde profillerinden üretilir (coupe elle çizilmiş görünümü korur)

## 16. 5. tur eklemeleri
- **Bastırma kuvveti (F1)**: F_z = ½·ρ·C_L·A·v² (C_L·A ≈ 4,3 m², ön pay %42) normal yüke eklenir → çekiş sınırı μ·F_z hızla artar; yarış lastiği tutuşu μ × 1,7
- **F1 motoru**: 1,6 L V6, çap 80 × strok 53 mm, 15 000 d/dk; en yüksek tork 470 N·m → BMEP = 4π·T/V_d ≈ 37 bar (yol motorları 15–26 bar); MGU-K 120 kW
- **Direksiyon hassasiyeti** k: δ_maks(v) = δ_0 / (1 + (v / (v_ref·k))²), dönüş hızı × k (k = 0,4…2)
- **Kolay geri vites**: |v| < 0,25 m/s iken ↓ → R, ↑ → D/1; ters yönde giderken basılan tuş fren
- **Çarpışma**: kalan hızla sönümlü savrulma ẋ, ẏ, ψ̇ ∝ e^(−2t); çarpılan araca hız farkının yarısı aktarılır; motor stop eder
- **Çarpışma sesi**: 45–70 Hz gövde darbesi (τ = 0,18 s) + gürültü patlaması (τ = 30 ms) + 6 uyumsuz sac modu (0,3–0,9 s) + 3–9 kHz cam çınlamaları + alçak geçiren sürtünme
- **Yüksek devir tizliği**: tonal bileşenler A(f) = 1 / (1 + (f/f_c)²) ile kısılır (f_c ≈ 1,6–1,8 kHz); turbo ıslığı 1,8–5,2 kHz dar bant gürültü; son 6–7 kHz alçak geçiren
- **Sonsuz yol**: kayan orijin (2 km'de bir sahne z'si kaydırılır) + örnekli süslerde görünüm dışı ayıklama kapalı
- **BİRLİKTE 3D**: motor + şanzıman boyuna; diferansiyel aks hizasında (aks milleri yanal ve düz); tüm dönüşler θ += ω·Δt/40 (1. ve 2. menüyle aynı yavaşlatma); tekerlek ω = v/r (tahrik tekerleği: simülasyondaki tekerlek devri)

## 17. 7. tur: X16 tank motoru ve tank uygulaması (`src/vehicle/tank.js`)
- **X düzeni**: 4 sıra × 4 silindir, sıralar 90° arayla (−45°, −135°, 135°, 45°); ortak krank, her krank muylusunda 4 biyel. Mevcut tork/BMEP modeli değişmeden kullanılır.
- **Hareket direnci**: F_R = m·g·(c_rr·cos θ + sin θ) + ½·ρ·C_dA·v², θ = atan(eğim/100); paletli araçta c_rr ≈ 0,045 (palet iç sürtünmesi dahil)
- **Güç dengesi (en yüksek hız)**: P_motor·η_aktarma = F_R(v)·v → ikiye bölme ile çözülür; üst sınır azami hız (68 km/h)
- **Palet çekiş sınırı**: F_çekiş ≤ μ·m·g·cos θ (μ ≈ 0,75) → tırmanılabilir en büyük eğim tan θ = μ − c_rr (≈ %70)
- **Çekiş kuvveti**: F = min(P·η / max(v, 1 m/s), μ·m·g·cos θ)
- **Yakıt**: ṁ_yakıt = BSFC·P (BSFC ≈ 215 g/kWh), L/sa = ṁ / ρ_dizel (0,835 kg/L); menzil = depo / (L/sa) × hız
- **Güç/ağırlık**: kW/t = P / m_t, hp/t = kW/t × 1,36

## 18. 7. tur: turbofan jet motoru (`src/engine/jet.js`)
- **Standart atmosfer (ISA)**: 11 km'ye kadar T = 288,15 − 0,0065·h, p = 101 325·(T/288,15)^5,256; üstünde T = 216,65 K, p = 22 632·e^(−(h−11 000)/6 341)
- **Giriş (durma koşulları)**: T_t0 = T·(1 + (γ−1)/2·M²), p_t0 = p·(1 + (γ−1)/2·M²)^(γ/(γ−1)); V_0 = M·√(γ·R·T); emme basınç geri kazanımı (veri: inletRecovery)
- **Kompresörler (fan, booster, YB)**: T_t,çıkış = T_t,giriş·(1 + (π^((γ−1)/γ) − 1)/η_c); basınç oranları mil devriyle ölçeklenir: fan ve booster π = 1 + (π_tasarım − 1)·N1², YB π = 1 + (π_tasarım − 1)·N2^2,6
- **Hava debisi**: ṁ = ṁ_tasarım·N1·(p_t2/101 325)/√(T_t2/288,15); baypas oranı BPR = ṁ_baypas / ṁ_çekirdek (düşük devirde %25'e kadar artar)
- **Yanma odası (Brayton ısı girişi)**: f = (c_pg·T_t4 − c_pa·T_t3) / (η_b·LHV − c_pg·T_t4); türbin giriş sıcaklığı yakıt programından: T_t4 = T_rölanti + (T_maks − T_rölanti)·x^1,35
- **Türbinler (mil iş dengesi)**: YB türbini = YB kompresörü işi, AB türbini = fan + booster işi; ΔT_t = W / (η_mek·(1+f)·ṁ_ç·c_pg); çıkış basıncı türbin veriminden (izentropik sıcaklık)
- **Nozullar (tam genleşme)**: v = √(2·c_p·T_t·η_noz·(1 − (p_0/p_t)^((γ−1)/γ)))
- **İtki**: F = ṁ_ç·((1+f)·v_9 − V_0) + ṁ_b·(v_19 − V_0); **TSFC** = ṁ_yakıt / F
- **Verimler**: ısıl η_th = ΔKE / (ṁ_yakıt·LHV); itme η_p = F·V_0 / ΔKE; toplam η_o = F·V_0 / (ṁ_yakıt·LHV)
- **T-s diyagramı**: s − s_0 = c_p·ln(T/T_0) − R·ln(p/p_0)
- **Çalıştırma**: marş N2'yi %27'ye çıkarır (τ = 2,2 s), %20'de ateşleme; rölantiye τ = 1,6 s; gaz kolunda N1 birinci derece gecikme (τ hızlanma 1,6 s, yavaşlama 1,0 s; gerçekte ≈ 5–8 s)
- **Ses**: fan kanat geçiş frekansı f = N1/60 × kanat sayısı (24), YB kompresörü f = N2/60 × 38 × 0,5 (yumuşatılmış alt bileşen) + geniş bantlı jet gürültüsü (itkiyle)
