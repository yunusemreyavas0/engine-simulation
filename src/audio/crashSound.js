// Çarpışma sesi sentezi (DOM'suz; Node'da test edilir). Tek seferlik örnek dizisi üretir:
//   • gövde darbesi: 45–70 Hz sönümlü sinüs (araç kütlesinin "güm"ü)
//   • darbe gürültüsü: hızla sönen geniş bant gürültü (ilk 80 ms)
//   • sac metal çınlaması: uyumsuz (inharmonik) 6 mod, 0,3–0,9 s sönüm
//   • cam kırılması: 3–9 kHz rastgele kısa çınlamalar (ilk 0,7 s, giderek seyrek)
//   • sürtünme: alçak geçiren gürültü, araç savrulurken (0,1–1,1 s)
// intensity: 0…1 (çarpma hızıyla); örnekler [-1, 1] aralığında.

export function crashSamples(fs = 48000, intensity = 1, seed = 1) {
  const k = Math.max(0.15, Math.min(1, intensity));
  const dur = 1.0 + 0.8 * k;
  const n = Math.floor(fs * dur);
  const out = new Float32Array(n);
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const nz = () => rnd() * 2 - 1;
  const TAU = Math.PI * 2;
  // metal modları (frekans, sönüm süresi, genlik)
  const modes = [];
  for (let i = 0; i < 6; i++) modes.push([380 + rnd() * 2600 * (0.4 + i / 6), 0.25 + rnd() * 0.6, 0.06 + rnd() * 0.08]);
  // cam çınlamaları (başlangıç zamanı, frekans, genlik)
  const pings = [];
  const nPing = Math.round(10 + 30 * k);
  for (let i = 0; i < nPing; i++) {
    const t = 0.02 + Math.pow(rnd(), 1.8) * 0.7;
    pings.push([Math.floor(t * fs), 3000 + rnd() * 6000, (0.05 + rnd() * 0.1) * (1 - t)]);
  }
  const f0 = 45 + rnd() * 25;
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    // gövde darbesi + gürültü
    let x = 0.9 * Math.sin(TAU * f0 * t * (1 - 0.25 * t)) * Math.exp(-t / 0.18);
    x += 0.8 * nz() * Math.exp(-t / 0.03);
    // metal
    for (const [f, tau, a] of modes) x += a * Math.sin(TAU * f * t + a * 40) * Math.exp(-t / tau) * (1 + 0.3 * Math.sin(TAU * 7 * t));
    // sürtünme (savrulma): alçak geçiren gürültü, yükselip sönen zarf
    lp += 0.08 * (nz() - lp);
    lp2 += 0.3 * (lp - lp2);
    const scrape = t > 0.08 ? Math.sin(Math.min(1, (t - 0.08) / 1.0) * Math.PI) : 0;
    x += 1.6 * lp2 * scrape * k;
    out[i] = x;
  }
  // cam: her çınlama 25–60 ms sönen yüksek sinüs + biraz gürültü
  for (const [i0, f, a] of pings) {
    const len = Math.floor(fs * 0.06);
    for (let j = 0; j < len && i0 + j < n; j++) {
      const t = j / fs;
      out[i0 + j] += a * (Math.sin(TAU * f * t) + 0.4 * nz()) * Math.exp(-t / 0.018);
    }
  }
  // genlik + yumuşak kırpma + sonda kısa kapanış rampası
  const g = 0.55 + 0.45 * k;
  const fade = Math.floor(fs * 0.05);
  for (let i = 0; i < n; i++) {
    let y = Math.tanh(out[i] * g * 1.2) * 0.9;
    if (i > n - fade) y *= (n - i) / fade;
    out[i] = y;
  }
  return out;
}
