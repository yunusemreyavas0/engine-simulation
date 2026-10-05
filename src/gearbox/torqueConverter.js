// Tork konvertörü modeli (DOM'suz).
//  Hız oranı:      SR = n_türbin / n_pompa
//  Pompa torku:    T_p = C(SR) · n_p²     (C = 1/K², K: kapasite faktörü [d/dk/√Nm])
//                  C(SR) = C0 · (1 − SR⁸)  → SR = 1'de tork iletilmez
//  Tork oranı:     TR = TR0 − (TR0 − 1)·SR/SR_k   (SR < SR_k, tork artırma bölgesi)
//                  TR = 1                          (SR ≥ SR_k, hidrolik kavrama bölgesi)
//  Türbin torku:   T_t = TR · T_p,   verim η = TR · SR
//  Geri akış (motor freni, SR > 1): T_p = −0,5·C0·(n_t² − n_p²)
//  C0, durma (stall) devrinde motorun tam yük torkuna eşitlenerek bulunur: C0 = T_tam(n_stall) / n_stall²

export function makeConverter(spec, stallTorque) {
  const nS = spec.stallRpm;
  return {
    C0: stallTorque / (nS * nS),
    TR0: spec.stallTorqueRatio,
    SRc: spec.couplingSR,
    stallRpm: nS,
  };
}

export function torqueRatio(conv, sr) {
  if (sr >= conv.SRc) return 1;
  return conv.TR0 - ((conv.TR0 - 1) * Math.max(0, sr)) / conv.SRc;
}

export function capacity(conv, sr) {
  const x = Math.min(Math.max(sr, 0), 1);
  return conv.C0 * (1 - x ** 8);
}

// n_p, n_t [d/dk] → { pump, turbine (Nm), sr, tr, eff, K }
export function converterTorques(conv, np, nt) {
  if (np <= 1) return { pump: 0, turbine: 0, sr: 0, tr: torqueRatio(conv, 0), eff: 0, K: Infinity };
  const sr = nt / np;
  if (sr <= 1) {
    const C = capacity(conv, sr);
    const tp = C * np * np;
    const tr = torqueRatio(conv, sr);
    return { pump: tp, turbine: tp * tr, sr, tr, eff: tr * Math.max(sr, 0), K: C > 0 ? 1 / Math.sqrt(C) : Infinity };
  }
  const tp = -0.5 * conv.C0 * (nt * nt - np * np);
  return { pump: tp, turbine: tp, sr, tr: 1, eff: 0, K: Infinity };
}
