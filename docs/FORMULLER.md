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
- Hacim: V(θ) = V_c + A·x(θ), A = πD²/4, V_d = A·strok, **V_c = V_d / (ε − 1)** (ε: sıkıştırma oranı)
- Gaz kuvvetinden krank torku (sanal iş ilkesi): **T = (P − P_karter)·A·dx/dθ**
- Atalet torku (ω sabit): T_at = −m_ig·ω²·(d²x/dθ²)·(dx/dθ); m_ig ≈ 1,5·10⁻⁶·D³ kg (D mm, dizelde ×1,3) — tahmini

## 2. Termodinamik çevrim (`src/engine/cycle.js`) — tek bölgeli model
- Çevrim açısı α: 0–180 emme, 180–360 sıkıştırma, 360–540 yanma/iş, 540–720 egzoz
- Emme (0 → IVC): P = MAP. Egzoz zamanı (540 → 720): P = P_egzoz
- IVC → EVO, birinci yasa: **dP/dα = −n·(P/V)·dV/dα + (n − 1)/V · dQ/dα**
  - Isı salınımı yoksa bu denklem **politropik P·Vⁿ = sabit** eğrisini verir
  - n: sıkıştırmada 1,33 → yanma ilerledikçe 1,29 (yanmış gaz + duvar ısı kaybı etkisi)
- Yanma, **Wiebe fonksiyonu**: x_b = 1 − exp(−a·((α − α₀)/Δα)^(m+1)); a = 5,
  benzinli: α₀ = ÜÖN − 15°, Δα = 50°, m = 2; dizel: α₀ = ÜÖN − 6°, Δα = 50°, m = 1,2
- EVO → AÖN: üstel boşalma ile P_egzoz'a iniş (sadeleştirme)
- Sayısal çözüm: RK4, 1° (testlerde 0,5°) adım
- İş: W = ∮P dV (yamuk kuralı). IMEP = W / V_d. Pompalama: PMEP = −(egzoz+emme döngüsünün işi)/V_d
- **Kalibrasyon:** denklem P ve Q'ya göre doğrusal olduğundan W(Q) doğrusaldır. Q = 0 ve Q = 1000 J
  ile iki çözüm yapılıp hedef IMEP'i veren Q tek adımda bulunur. Hedef IMEP, tork verisinden gelir.
- Sıcaklık (kapalı çevrim): T = P·V / (m·R), m = MAP·V_IVC / (R·T_IVC), T_IVC = 320 K, R = 287 J/(kg·K)
- İndike verim varsayımı: η = η_maks · IMEPg / (IMEPg + 0,8 bar), η_maks = 0,42 (benzinli) / 0,45 (dizel)
- Yakıt enerjisi = W_brüt / η; yakıt kütlesi = enerji / H_u (H_u = 43 / 42,8 MJ/kg)
- λ = m_hava / (m_yakıt · AFR_st), AFR_st = 14,7 (benzin) / 14,5 (dizel)

## 3. Tork, güç ve basınçlar (`src/engine/torqueModel.js`)
- Tam yük torku: temsili üretici eğrisinden parçalı doğrusal ara değerleme
- **Güç: P = T·ω, ω = 2πn/60 → P[kW] = T[Nm]·n[d/dk] / 9549**
- 4 zamanlı ortalama basınçlar: **BMEP = 4π·T / V_d**, IMEP = BMEP + FMEP
- Sürtünme: FMEP[bar] = 0,55 + 0,045·S_p + 0,0035·S_p² (+0,3 dizel), S_p = 2·strok·n/60 (ort. piston hızı)
- Kısmi yük (gaz pedalı = tork isteği): T(n, a) = a·T_tam(n) + (1 − a)·T_min(n)
  - T_min = −(sürtünme + pompalama) → gaz kapalıyken motor freni
- Emme basıncı (MAP):
  - Benzinli: λ = 1 çalışır → m_hava = 14,7·W_brüt/(η·H_u), MAP = m_hava·R·T/V_IVC (sabit nokta iterasyonu),
    en az 0,3 bar (kapalı kelebek), en çok 1 + şarj basıncı (atmosferikte 0,98 bar)
  - Dizel: kelebek yok; MAP = 1 bar + turbo katkısı (yük ve devirle)
- Egzoz karşı basıncı: 1,05 bar + 0,9·(MAP − 1 bar) (turbolu)

## 4. Ateşleme sırası (`src/engine/firing.js`)
- Eşit aralıklı ateşleme: aralık = 720° / N. Sıradaki k. silindir θ = 360° + k·720°/N'de ateşlenir.
- Silindir i'nin çevrim açısı: α_i = (θ_genel − kaydırma_i) mod 720
- Supap kalkması: L·sin²(π·t), t = (α − açılma)/süre. Eksantrik krank milinin yarı hızında döner.

## Basitleştirici varsayımlar (motor)
- Tek bölgeli model; alev cephesi, vuruntu, artık gaz, supap bindirmesi akışı modellenmez.
- Tüm silindirler aynı çevrimi yaşar (silindirler arası fark yok).
- Turbo/kompresör basıncı motor sayfasında kararlı durumdadır (turbo gecikmesi BİRLİKTE modunda).
- Tork eğrileri ve supap zamanlamaları temsilidir.

## 5. Elektrik motoru (`src/engine/electric.js`)
- Temel devir: ω_b = P_maks / T_maks (150 kW / 310 Nm → ≈ 4621 d/dk)
- Sabit tork bölgesi (ω ≤ ω_b): T_sınır = T_maks; sabit güç bölgesi (ω > ω_b): T_sınır = P_maks / ω
- Rejeneratif fren: T_rejen = min(T_rejen,maks, P_rejen,maks / ω), 300 d/dk altında doğrusal söner
- Kayıplar: P_kayıp = 0,052·T² + 0,141·ω^1,5 + 1,0·ω + (0,01·|P| + 200 W); batarya gücü = T·ω + P_kayıp
- Elektriksel frekans: f = p·n/60; 3 faz akım: i_a = I·cos θ_e, i_b = I·cos(θ_e − 120°), i_c = I·cos(θ_e − 240°)
- Üç bobinin alan toplamı büyüklüğü 1,5·I olan, θ_e açısında dönen bir vektördür; θ_e = p·θ_rotor + 90° (motor modu)

## 6. Manuel şanzıman (`src/gearbox/manual.js`, `src/vehicle/powertrain.js`)
- Dişli oranı: i = z_sürülen / z_süren; toplam oran: i_t = i_vites · i_son
- Hız: v = (n_motor / i_t)·2π·r/60; boştaki dişliler: n = n_giriş · z1/z2
- Debriyaj: kapasite T_kap = 1,5·T_maks·e^1,5, e = (0,8 − pedal)/0,5 (0…1)
  - Kayarken: J_m·dω_m/dt = T_m − T_kap·sgn(Δω); tekerlek tarafına T_kap·i·η
  - Hızlar eşitlenince açısal momentum korunarak kilitlenir; iletilmesi gereken tork kapasiteyi aşarsa yeniden kayar
- Senkromeç: giriş mili hızı, sabit sürtünme torkuyla (18 Nm) hedef dişli hızına yaklaşır: t = J·Δω / T
- Diferansiyel: n_çember = (n_sol + n_sağ)/2; virajda n_dış/n_iç = (R + iz/2)/(R − iz/2)

## 7. Otomatik şanzıman (`src/gearbox/planetary.js`, `torqueConverter.js`, `automatic.js`)
- Basit planet seti (Willis): Zs·ωs + Zr·ωr = (Zs + Zr)·ωc
- Ravigneaux: Zs1·ωs1 + Zr·ωr − (Zs1 + Zr)·ωc = 0 (tek planetli yol), Zs2·ωs2 − Zr·ωr − (Zs2 − Zr)·ωc = 0 (çift planetli yol)
- Kavrama: ω_a = ω_b; fren: ω = 0 → doğrusal sistem Gauss eleme ile çözülür → oran = ω_giriş/ω_çember
- Tork konvertörü: T_pompa = C(SR)·n_p², C(SR) = C0·(1 − SR⁸), C0 = T_tam(n_stall)/n_stall²;
  TR = 2 − (2 − 1)·SR/0,86 (SR < 0,86), sonra 1; T_türbin = TR·T_pompa; η = TR·SR
- Vites haritası: büyütme türbin devri n_b = rölanti·2 … kırmızı çizgi·0,92 (gaza göre);
  küçültme: alt vitesteki devir < 0,72·n_b ise
- Geçiş: 0,45 s — doldurma %30, tork fazı %20, atalet fazı %50 (oran eski → yeni doğrusal geçer)

## 8. Araç dinamiği (`src/vehicle/vehicle.js`, `powertrain.js`, `traction.js`)
- Kuvvetler: F_hava = ½·1,2·Cd·A·v², F_yuv = Crr·m·g·cos θ, F_eğim = m·g·sin θ
- Lastik: F_x = μ·N·sin(1,5·atan(12·s)), s = (ω·r − v)/max(|v|, |ω·r|, 1 m/s)
- Ağırlık transferi: ΔN = m·a·h/L; önden çekişte tahrik aksı yükü azalır
- Kilitli aktarma: (J_t + J_m·i²)·dω_t/dt = T_m·i·η − r·F_x − T_fren (tekerlek hızı yarı-örtük çözülür)
- Araç: m·dv/dt = F_x − F_hava − F_yuv − F_eğim − F_fren(tahriksiz aks)
- Çekiş diyagramı: F(v) = T_tam(n)·i_t·η / r; eşdeğer kütle m_eş = m + ΣJ_t/r² + (J_m + J_giriş)·i_t²/r²
- Turbo gecikmesi: şarj basıncı τ = 0,15 + 1,2·(1000/n)^1,5 s zaman sabitiyle hedefe yaklaşır
- Çekiş kontrolü: kayma > %12 iken tork isteği kısılır; basit ABS: kayma < −%12 iken fren torku azaltılır
- Sayısal: 1 ms alt adım; frenler ve kavramalar Coulomb sürtünmesi (yapışma/kayma)

## Basitleştirici varsayımlar (şanzıman/araç)
- Dişli kayıpları sabit verimle (%92–97) temsil edilir; yağ çalkalama vb. modellenmez.
- Tahriksiz aks kaymasız kabul edilir; yanal dinamik (viraj) yoktur (diferansiyel sadece kinematik gösterilir).
- Vites geçişinde planet elemanlarının ataletleri ihmal edilir; oran atalet fazında doğrusal değişir.
