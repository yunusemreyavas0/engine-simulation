// Açık diferansiyel kinematiği (DOM'suz).
//  Çember (halka) dişli devri = sol ve sağ aks devirlerinin ortalaması:  n_c = (n_sol + n_sağ) / 2
//  Virajda: n_sol / n_sağ = (R − iz/2) / (R + iz/2)   (R: viraj yarıçapı, iz: tekerlek iz genişliği)
//  Planet (örümcek) dişliler, aks dişlilerinin farkı kadar kendi ekseninde döner.

export function differentialSpeeds(carrierRpm, turnRadius, track = 1.55) {
  if (!turnRadius || !Number.isFinite(turnRadius)) return { left: carrierRpm, right: carrierRpm, spider: 0 };
  // turnRadius > 0: sağa dönüş (sağ tekerlek içte, yavaş); < 0: sola dönüş
  const R = Math.abs(turnRadius);
  const outer = (carrierRpm * (R + track / 2)) / R;
  const inner = (carrierRpm * (R - track / 2)) / R;
  const left = turnRadius > 0 ? outer : inner;
  const right = turnRadius > 0 ? inner : outer;
  return { left, right, spider: (left - right) / 2 };
}
