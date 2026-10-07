// Turbofan jet motoru modeli (DOM'suz, Node'da test edilir): Brayton çevrimi, iki mil (N1: fan + booster + LPT, N2: HPC + HPT).
// İstasyonlar (SAE ARP755): 0 ortam · 2 fan girişi · 13 fan çıkışı (baypas) · 25 booster çıkışı · 3 HPC çıkışı · 4 yanma odası çıkışı
//   · 45 HPT çıkışı · 5 LPT çıkışı · 9 çekirdek nozulu çıkışı · 19 baypas nozulu çıkışı.
// Basitleştirmeler: sabit özgül ısılar (hava cp = 1005, γ = 1,4; yanmış gaz cp = 1150, γ = 1,33), nozullar ortam basıncına tam genişler,
// basınç oranları mil devrinin karesiyle ölçeklenir, düzeltilmiş hava debisi N1 ile orantılıdır, türbin giriş sıcaklığı yakıt programından gelir.

export const CPA = 1005;
export const GA = 1.4;
export const CPG = 1150;
export const GG = 1.33;
const KA = (GA - 1) / GA;
const KG = (GG - 1) / GG;
const R = 287;

// Uluslararası standart atmosfer (0–20 km)
export function isa(alt = 0) {
  let T;
  let p;
  if (alt <= 11000) {
    T = 288.15 - 0.0065 * alt;
    p = 101325 * (T / 288.15) ** 5.2559;
  } else {
    T = 216.65;
    p = 22632 * Math.exp(-(alt - 11000) / 6341.6);
  }
  return { T, p, rho: p / (R * T), a: Math.sqrt(GA * R * T) };
}

// İki milin devir ilişkisi (çalışma hattı): N2/N2max ≈ N2rölanti + (1 − N2rölanti)·(N1 − N1rölanti)/(1 − N1rölanti)
export function n2From(J, n1f) {
  const x = (n1f - J.n1Idle) / (1 - J.n1Idle);
  return J.n2Idle + (1 - J.n2Idle) * Math.max(0, x);
}

// Kararlı yakıt programı: türbin giriş sıcaklığı N1'e göre
export function steadyT4(J, n1f) {
  const x = Math.max(0, Math.min(1, (n1f - J.n1Idle) / (1 - J.n1Idle)));
  return J.t4Idle + (J.t4Max - J.t4Idle) * x ** 1.35;
}

// Gaz kolu (0 rölanti … 1 kalkış) → hedef N1
export function n1Target(J, throttle) {
  return J.n1Idle + (1 - J.n1Idle) * Math.max(0, Math.min(1, throttle)) ** 0.75;
}

// Çevrim: n1f, n2f (tasarımın oranı), t4 [K] (null → yanma yok), mach, alt [m]
export function jetCycle(J, { n1f, n2f = n2From(J, n1f), t4 = null, mach = 0, alt = 0 } = {}) {
  const amb = isa(alt);
  const V0 = mach * amb.a;
  const ram = 1 + ((GA - 1) / 2) * mach * mach;
  const Tt2 = amb.T * ram;
  const pt2 = amb.p * ram ** (GA / (GA - 1)) * J.inletRecovery;
  const n1 = Math.max(0, n1f);
  const n2 = Math.max(0, n2f);
  const piF = 1 + (J.piFan - 1) * n1 * n1;
  const piB = 1 + (J.piBooster - 1) * n1 * n1;
  const piC = 1 + (J.piHpc - 1) * n2 ** 2.6;
  // hava debisi: düzeltilmiş debi N1 ile orantılı
  const mdot = J.massFlow * n1 * (pt2 / 101325) / Math.sqrt(Tt2 / 288.15);
  const bpr = J.bypassRatio * (1 + 0.25 * (1 - Math.min(1, n1)));
  const mc = mdot / (1 + bpr);
  const mb = mdot - mc;
  const comp = (Tin, pi, eta) => Tin * (1 + (pi ** KA - 1) / eta);
  const T13 = comp(Tt2, piF, J.etaFan);
  const p13 = pt2 * piF;
  const T25 = comp(T13, piB, J.etaComp);
  const p25 = p13 * piB;
  const T3 = comp(T25, piC, J.etaComp);
  const p3 = p25 * piC;
  // yanma
  const burning = t4 !== null && t4 > T3 + 5;
  const T4 = burning ? t4 : T3;
  const p4 = p3 * (1 - J.combLoss);
  const f = burning ? Math.max(0, (CPG * T4 - CPA * T3) / (J.etaComb * J.lhv - CPG * T4)) : 0;
  const mg = mc * (1 + f);
  // türbinler: güç dengesi (HPT → HPC; LPT → fan + booster)
  const wHpc = mc * CPA * (T3 - T25);
  const wLp = mdot * CPA * (T13 - Tt2) + mc * CPA * (T25 - T13);
  const cpgEff = burning ? CPG : CPA; // yanma yokken gaz = hava
  const kg = burning ? KG : KA;
  const turb = (Tin, pin, w) => {
    const dT = mg > 0 ? w / (J.etaMech * mg * cpgEff) : 0;
    const Tout = Math.max(Tin * 0.3, Tin - dT);
    const Tis = Tin - (Tin - Tout) / J.etaTurb;
    const pout = pin * Math.max(0.01, Tis / Tin) ** (1 / kg);
    return { T: Tout, p: pout };
  };
  const s45 = turb(T4, p4, wHpc);
  const s5 = turb(s45.T, s45.p, wLp);
  // nozullar (ortam basıncına tam genişleme)
  const noz = (T, p, cp, k) => (p > amb.p ? Math.sqrt(2 * cp * T * J.etaNoz * (1 - (amb.p / p) ** k)) : 0);
  const v9 = noz(s5.T, s5.p, cpgEff, kg);
  const v19 = noz(T13, p13, CPA, KA);
  const T9 = s5.T - (v9 * v9) / (2 * cpgEff);
  const T19 = T13 - (v19 * v19) / (2 * CPA);
  const Fcore = mg * v9 - mc * V0;
  const Fbyp = mb * (v19 - V0);
  const thrust = Fcore + Fbyp;
  const fuel = f * mc;
  // verimler
  const dKE = 0.5 * (mg * v9 * v9 + mb * v19 * v19 - mdot * V0 * V0);
  const etaTh = fuel > 0 ? dKE / (fuel * J.lhv) : 0;
  const etaP = dKE > 0 && V0 > 0 ? (thrust * V0) / dKE : 0;
  const st = (T, p, v = 0) => ({ T, p, v });
  return {
    amb, V0, mdot, mc, mb, bpr, f, fuel, thrust, Fcore, Fbyp, burning,
    tsfc: thrust > 1 ? fuel / thrust : 0, // kg/(N·s)
    etaTh, etaP, etaO: fuel > 0 ? (thrust * V0) / (fuel * J.lhv) : 0,
    pr: { fan: piF, booster: piB, hpc: piC, opr: p3 / pt2 },
    power: { hpc: wHpc, lp: wLp },
    st: {
      0: st(amb.T, amb.p, V0), 2: st(Tt2, pt2), 13: st(T13, p13), 25: st(T25, p25), 3: st(T3, p3), 4: st(T4, p4),
      45: st(s45.T, s45.p), 5: st(s5.T, s5.p), 9: st(T9, amb.p, v9), 19: st(T19, amb.p, v19),
    },
    n1: n1 * J.n1Max, n2: n2 * J.n2Max,
  };
}

// Entropi değişimi (T-s diyagramı için) s − s_ref = cp·ln(T/Tref) − R·ln(p/pref)
export function entropy(T, p, cp = CPA, Tref = 288.15, pref = 101325) {
  return cp * Math.log(T / Tref) - R * Math.log(p / pref);
}

// Zamanla değişen motor: çalıştırma sırası (marş → ateşleme → rölanti), mil dinamiği, gaz kolu, kapatma.
// Gerçekte çalıştırma ≈ 40–60 s sürer; burada ≈ 3 kat hızlandırılmıştır.
export class JetEngine {
  constructor(J) {
    this.J = J;
    this.state = 'off'; // off → starter → lightoff → run → off
    this.n1 = 0;
    this.n2 = 0;
    this.throttle = 0;
    this.mach = 0;
    this.alt = 0;
    this.t = 0;
    this.t4 = null;
    this.message = 'Motor kapalı.';
    this.cyc = jetCycle(J, { n1f: 0, n2f: 0, t4: null });
  }

  get running() { return this.state === 'run' || this.state === 'lightoff'; }

  start() {
    if (this.state !== 'off') return;
    this.state = 'starter';
    this.t = 0;
    this.message = 'Marş: hava türbinli marş motoru yüksek basınç milini (N2) döndürüyor…';
  }

  stop() {
    if (this.state === 'off') return;
    this.state = 'off';
    this.message = 'Yakıt kesildi; miller yavaşlayarak duruyor.';
  }

  toggle() { if (this.state === 'off') this.start(); else this.stop(); }

  step(dt) {
    const J = this.J;
    this.t += dt;
    let t4 = null;
    if (this.state === 'starter') {
      // marş N2'yi ≈ %25'e çıkarır; %20'de ateşleme (yakıt + ateşleyici)
      this.n2 += (0.27 - this.n2) * (1 - Math.exp(-dt / 2.2));
      this.n1 += (0.06 - this.n1) * (1 - Math.exp(-dt / 3));
      if (this.n2 > 0.2) { this.state = 'lightoff'; this.message = 'Ateşleme: yakıt püskürtüldü, ateşleyiciler yanma odasını tutuşturdu.'; }
    } else if (this.state === 'lightoff') {
      // kendi kendine hızlanma: rölantiye
      this.n2 += (J.n2Idle - this.n2) * (1 - Math.exp(-dt / 1.6));
      this.n1 += (J.n1Idle - this.n1) * (1 - Math.exp(-dt / 2.0));
      t4 = J.t4Idle * (0.75 + 0.35 * Math.min(1, this.n2 / J.n2Idle));
      if (this.n2 > J.n2Idle * 0.97) { this.state = 'run'; this.message = 'Rölantide kararlı çalışıyor. Gaz kolunu ileri it.'; }
    } else if (this.state === 'run') {
      // N1 hedefe birinci derece gecikmeyle (hızlanma ≈ 5 s, yavaşlama daha hızlı); N2 çalışma hattında
      const target = n1Target(J, this.throttle);
      const tau = target > this.n1 ? 1.6 : 1.0;
      const prev = this.n1;
      this.n1 += (target - this.n1) * (1 - Math.exp(-dt / tau));
      this.n2 = n2From(J, this.n1);
      // hızlanırken yakıt fazlası türbin giriş sıcaklığını biraz aşırtır
      const accel = (this.n1 - prev) / Math.max(dt, 1e-3);
      t4 = Math.min(J.t4Max * 1.04, steadyT4(J, this.n1) + Math.max(0, accel) * 600);
      this.message = this.throttle < 0.02 ? 'Rölantide kararlı çalışıyor. Gaz kolunu ileri it.'
        : Math.abs(target - this.n1) > 0.01 ? (target > this.n1 ? 'Hızlanıyor: yakıt artırıldı, miller hedef devre çıkıyor (motor gaza gecikmeli yanıt verir).' : 'Yavaşlıyor: yakıt azaltıldı, miller hedef devre iniyor.')
        : `Kararlı çalışma: gaz kolu %${Math.round(this.throttle * 100)}.`;
    } else {
      this.n2 *= Math.exp(-dt / 4);
      this.n1 *= Math.exp(-dt / 6);
    }
    this.t4 = t4;
    this.cyc = jetCycle(J, { n1f: this.n1, n2f: this.n2, t4, mach: this.mach, alt: this.alt });
    return this.cyc;
  }
}
