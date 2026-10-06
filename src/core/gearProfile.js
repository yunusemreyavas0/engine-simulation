// Evolvent (involute) dişli profili (DOM'suz). 3D dişliler bu profilden üretilir.
//  Modül m, diş sayısı z, kavrama açısı α (20°):
//   bölüm dairesi r = m·z/2,  temel daire r_b = r·cos α,  diş başı r_a = r + m,  diş dibi r_f = r − 1,25·m
//   evolvent fonksiyonu inv(φ) = tan φ − φ;  R yarıçapında diş yarı açısal kalınlığı:
//   ψ(R) = π/(2z) + inv(α) − inv(arccos(r_b/R))
//  Helis dişli: alın modülü m_t = m_n / cos β; eksen boyunca dönme açısı = z_eksen · tan β / r
//  Kavrayan iki dişlinin eksen mesafesi: a = m_t·(z₁ + z₂)/2

export const PRESSURE_ANGLE = (20 * Math.PI) / 180;

export const inv = phi => Math.tan(phi) - phi;

export function gearRadii(m, z, alpha = PRESSURE_ANGLE) {
  const r = (m * z) / 2;
  return { r, rb: r * Math.cos(alpha), ra: r + m, rf: Math.max(r - 1.25 * m, 0.2 * r) };
}

// R yarıçapındaki diş yarı açısı (radyan)
export function halfToothAngle(m, z, R, alpha = PRESSURE_ANGLE) {
  const { rb } = gearRadii(m, z, alpha);
  const RR = Math.max(R, rb);
  return Math.PI / (2 * z) + inv(alpha) - inv(Math.acos(rb / RR));
}

// Kapalı dış profil: [[x, y], ...] (saat yönü tersine). flank: yan başına nokta sayısı
export function gearOutline(m, z, { alpha = PRESSURE_ANGLE, flank = 6, tip = 2, root = 2 } = {}) {
  const { rb, ra, rf } = gearRadii(m, z, alpha);
  const pts = [];
  const r0 = Math.max(rf, Math.min(rb, ra));
  const radii = [];
  if (rf < rb) radii.push(rf);
  for (let i = 0; i <= flank; i++) radii.push(r0 + ((ra - r0) * i) / flank);
  const pitch = (2 * Math.PI) / z;
  for (let k = 0; k < z; k++) {
    const c = k * pitch;
    // Sağ yan (alttan üste): açı c − ψ
    for (const R of radii) {
      const a = c - halfToothAngle(m, z, R, alpha);
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    // Diş başı yayı
    const psiA = halfToothAngle(m, z, ra, alpha);
    for (let i = 1; i < tip; i++) {
      const a = c - psiA + (2 * psiA * i) / tip;
      pts.push([ra * Math.cos(a), ra * Math.sin(a)]);
    }
    // Sol yan (üstten alta): açı c + ψ
    for (let i = radii.length - 1; i >= 0; i--) {
      const R = radii[i];
      const a = c + halfToothAngle(m, z, R, alpha);
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    // Diş dibi yayı (sonraki dişe)
    const a0 = c + halfToothAngle(m, z, rf, alpha);
    const a1 = c + pitch - halfToothAngle(m, z, rf, alpha);
    for (let i = 1; i < root; i++) {
      const a = a0 + ((a1 - a0) * i) / root;
      pts.push([rf * Math.cos(a), rf * Math.sin(a)]);
    }
  }
  return pts;
}

// Helis dişli için alın modülü
export function transverseModule(mn, helixDeg = 0) {
  return mn / Math.cos((helixDeg * Math.PI) / 180);
}

export function centerDistance(mt, z1, z2) {
  return (mt * (z1 + z2)) / 2;
}

// İç (çember) dişli profili: dişler içe doğru. Dönen dizi iç sınırın noktaları.
export function ringGearOutline(m, z, opts = {}) {
  // İç dişli: dış dişlinin boşluğu iç dişlinin dişidir → profil yarıçapları ters yönde
  const { r } = gearRadii(m, z);
  const ext = gearOutline(m, z, opts);
  // r etrafında ayna: R' = 2r − R (yaklaşık; görsel amaçlı)
  return ext.map(([x, y]) => {
    const R = Math.hypot(x, y);
    const a = Math.atan2(y, x) + Math.PI / z;
    const R2 = 2 * r - R;
    return [R2 * Math.cos(a), R2 * Math.sin(a)];
  });
}
