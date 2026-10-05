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
