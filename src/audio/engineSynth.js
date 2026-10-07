// Fiziksel esinli motor sesi sentezleyicisi (DOM'suz; Node'da test edilir, tarayıcıda AudioWorklet içinde çalışır).
// ÖNEMLİ: Sınıf dışarıdan hiçbir tanımlayıcı kullanmaz — EngineSynth.toString() ile worklet koduna gömülür.
//
// İçten yanmalı motor:
//   • Krank açısı her örnekte θ += 360·(n/60)/f_s ilerler (Wankel: çevrim açısı = mil açısı / 1,5).
//   • Her silindir ateşleme açısına gelince bir egzoz basınç darbesi üretilir: üstel sönen zarf × (gövde + yanma gürültüsü).
//     Darbe genliği yükle artar; silindirler arası küçük rastgele farklar (gerçek motorlar asla mükemmel değildir).
//     V8 (düzlemsiz krank) banklar arası yol farkı, boxer eşit olmayan manifold boyları → "gurultu"nun kaynağı.
//   • Egzoz sistemi: boru (tarak süzgeç: gecikme + geri besleme) + üç rezonans (gövde, orta, tıslama) + susturucu alçak geçiren.
//   • Emme hışırtısı (gazla), supap mekanizması tıkırtısı, dizel yanma vuruntusu, turbo ıslığı + "psşt", gaz kesince patlamalar.
// Elektrik motoru:
//   • Elektromanyetik tork dalgalanması: elektriksel frekansın 6. ve 12. harmonikleri (f_e = p·n/60).
//   • İnverter PWM anahtarlama tonu (taşıyıcı ± 2f_e yan bantları), redüktör dişli kavrama vınlaması (f = z·n/60).
// Her iki türde: lastik/yol ve rüzgâr gürültüsü (araç hızıyla).

export class EngineSynth {
  constructor(sampleRate = 48000) {
    this.fs = sampleRate;
    this.seed = 22222;
    this.p = null;
    // hedef ve yumuşatılmış parametreler
    this.t = { rpm: 0, load: 0, throttle: 0, on: 0, crank: 0, boost: 0, kmh: 0 };
    this.s = { rpm: 0, load: 0, throttle: 0, on: 0, crank: 0, boost: 0, kmh: 0 };
    this.theta = 0;
    this.pulses = [];
    this.ph = new Float64Array(16);
    this.delay = new Float32Array(4096);
    this.di = 0;
    this.bq = {};
    this.lastThr = 0;
    this.bov = 0;
    this.popT = 0;
    this.out1 = 0;
  }

  rand() {
    // xorshift32 → [0, 1)
    let x = this.seed;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4294967296;
  }

  // RBJ biquad katsayıları; type: 'lp' | 'hp' | 'bp'
  biquad(name, type, f, q) {
    let b = this.bq[name];
    if (!b) b = this.bq[name] = { x1: 0, x2: 0, y1: 0, y2: 0, f: -1, q: -1, type };
    if (Math.abs(b.f - f) > 0.5 || b.q !== q) {
      const w = (2 * Math.PI * Math.min(f, this.fs * 0.45)) / this.fs;
      const cw = Math.cos(w);
      const al = Math.sin(w) / (2 * q);
      let b0; let b1; let b2;
      if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
      else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
      else { b0 = al; b1 = 0; b2 = -al; }
      const a0 = 1 + al;
      b.b0 = b0 / a0; b.b1 = b1 / a0; b.b2 = b2 / a0; b.a1 = (-2 * cw) / a0; b.a2 = (1 - al) / a0;
      b.f = f; b.q = q;
    }
    return b;
  }

  run(b, x) {
    const y = b.b0 * x + b.b1 * b.x1 + b.b2 * b.x2 - b.a1 * b.y1 - b.a2 * b.y2;
    b.x2 = b.x1; b.x1 = x; b.y2 = b.y1; b.y1 = y;
    return y;
  }

  setProfile(p) {
    this.p = p;
    this.pulses = [];
    this.bq = {};
    this.delay.fill(0);
    this.theta = 0;
  }

  setParams(o) {
    const t = this.t;
    if (o.rpm !== undefined) t.rpm = Math.abs(o.rpm);
    if (o.load !== undefined) t.load = Math.max(0, Math.min(1, o.load));
    if (o.throttle !== undefined) t.throttle = Math.max(0, Math.min(1, o.throttle));
    if (o.boost !== undefined) t.boost = Math.max(0, Math.min(1.2, o.boost));
    if (o.kmh !== undefined) t.kmh = Math.abs(o.kmh);
    if (o.state !== undefined) {
      t.on = o.state === 'run' ? 1 : 0;
      t.crank = o.state === 'crank' ? 1 : 0;
    }
    // gaz aniden kesilince turbo tahliyesi ("psşt") ve patlama penceresi
    if (this.p && this.p.turbo && this.lastThr > 0.5 && t.throttle < 0.15 && t.boost > 0.25) this.bov = Math.min(1, t.boost);
    if (this.lastThr > 0.4 && t.throttle < 0.08) this.popT = 0.9;
    this.lastThr = t.throttle;
  }

  // Bir blok örnek üret (Float32Array); n örnek
  process(out, n = out.length) {
    const p = this.p;
    if (!p) { out.fill(0, 0, n); return; }
    if (p.kind === 'ev') this.processEV(out, n);
    else if (p.kind === 'jet') this.processJet(out, n);
    else this.processICE(out, n);
  }

  // Turbofan: fan kanat geçiş tonu (N1·z/60), süpersonik fan ucunda "testere" sesi (mil harmonikleri), YB kompresörü ıslığı,
  // jet karışım gürültüsü (hızla kalınlaşan geniş bant), yanma uğultusu, marş vınlaması. Parametreler: rpm = N1 [d/dk],
  // boost = N2 oranı, load = itki oranı, throttle = yanma var mı (0/1), state: 'run' (dönüyor) | 'crank' (marş) | 'off'.
  processJet(out, n) {
    const p = this.p;
    const s = this.s;
    const dt = 1 / this.fs;
    const TAU = Math.PI * 2;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) this.smooth(dt * 32);
      const on = Math.max(s.on, s.crank);
      const f1 = s.rpm / 60; // N1 [Hz]
      const n1f = Math.min(1.1, s.rpm / p.n1Max);
      const n2f = s.boost;
      let z = 0;
      if (on > 0.002) {
        // fan kanat geçiş tonu
        const bpf = f1 * p.fanBlades;
        this.ph[0] = (this.ph[0] + bpf * dt) % 1;
        z += Math.sin(TAU * this.ph[0]) * 0.045 * n1f * this.roll(bpf, 1500);
        // testere sesi: fan uç hızı ses hızını aşınca mil harmonikleri (N1'in katları) belirginleşir
        const saw = Math.max(0, n1f - 0.72) * 2.2;
        if (saw > 0) {
          this.ph[1] = (this.ph[1] + f1 * dt) % 1;
          let h = 0;
          for (let k = 3; k <= 14; k++) h += Math.sin(TAU * this.ph[1] * k + k * k * 0.7) * (0.6 + 0.4 * Math.sin(k * 1.7)) / k;
          z += h * 0.07 * saw;
        }
        // YB kompresörü ıslığı (kısılmış)
        const hp = (n2f * p.n2Max / 60) * p.hpcBlades * 0.5;
        this.ph[2] = (this.ph[2] + hp * dt) % 1;
        z += Math.sin(TAU * this.ph[2]) * 0.03 * n2f * this.roll(hp, 1800);
        // jet karışım gürültüsü: itkiyle güçlenir, hızla kalınlaşır (kesim frekansı jet hızıyla)
        const jet = this.noise();
        const fc = 250 + 1400 * s.load;
        const lo = this.run(this.biquad('jetlp', 'lp', fc, 0.6), jet);
        const lo2 = this.run(this.biquad('jetlp2', 'lp', fc * 1.4, 0.6), lo);
        z += lo2 * (0.06 + 0.5 * s.load ** 1.3) * Math.min(1, n1f * 2);
        // giriş havası hışırtısı (dönerken)
        z += this.run(this.biquad('inl', 'bp', 900 + 1800 * n1f, 0.7), this.noise()) * 0.04 * n1f;
        // yanma uğultusu
        if (s.throttle > 0.5) z += this.run(this.biquad('comb', 'bp', 90, 1.2), this.noise()) * (0.12 + 0.18 * s.load);
        // marş: hava türbini vınlaması
        if (s.crank > 0.01) {
          const fs = 600 + 2200 * n2f;
          this.ph[3] = (this.ph[3] + fs * dt) % 1;
          z += Math.sin(TAU * this.ph[3]) * 0.05 * s.crank;
        }
        z *= on;
      }
      z = this.run(this.biquad('outLp', 'lp', 7000, 0.6), z);
      out[i] = Math.tanh(z * p.gain * 1.8);
    }
  }

  smooth(dt) {
    const t = this.t;
    const s = this.s;
    const k = (tau) => 1 - Math.exp(-dt / tau);
    s.rpm += (t.rpm - s.rpm) * k(0.025);
    s.load += (t.load - s.load) * k(0.05);
    s.throttle += (t.throttle - s.throttle) * k(0.03);
    s.on += (t.on - s.on) * k(t.on > s.on ? 0.05 : 0.18);
    s.crank += (t.crank - s.crank) * k(0.03);
    s.boost += (t.boost - s.boost) * k(0.12);
    s.kmh += (t.kmh - s.kmh) * k(0.2);
  }

  noise() { return this.rand() * 2 - 1; }

  // Frekansla genlik azaltma (1. derece): f ≪ fc → 1, f = fc → 0,5
  roll(f, fc) { return 1 / (1 + (f / fc) * (f / fc)); }

  roadWind(dt) {
    const s = this.s;
    const v = s.kmh;
    if (v < 1) return 0;
    const r = this.run(this.biquad('road', 'bp', 260 + v * 4, 0.7), this.noise()) * Math.min(1, v / 90) * 0.12;
    const w = this.run(this.biquad('wind', 'lp', 500 + v * 6, 0.5), this.noise()) * (v / 140) ** 2 * 0.25;
    return r + w;
  }

  processICE(out, n) {
    const p = this.p;
    const s = this.s;
    const dt = 1 / this.fs;
    const TAU = Math.PI * 2;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) this.smooth(dt * 32);
      const crank = s.crank > 0.5;
      const rpm = crank ? 200 + 30 * Math.sin(this.ph[5]) : s.rpm;
      const level = Math.max(s.on, s.crank * 0.55);
      // çevrim açısı ilerlemesi ve ateşleme darbeleri
      const dTheta = (360 * (rpm / 60) * dt) / (p.cycleRatio || 1);
      const th0 = this.theta;
      this.theta = (this.theta + dTheta) % 720;
      const wrapped = this.theta < th0;
      if (level > 0.002) {
        for (let c = 0; c < p.fire.length; c++) {
          const fa = p.fire[c];
          const hit = wrapped ? (fa > th0 || fa <= this.theta) : (fa > th0 && fa <= this.theta);
          if (!hit) continue;
          const combust = s.on > 0.5 ? 1 : 0.15; // marşta yalnız sıkıştırma darbesi
          let amp = (0.22 + 0.78 * s.load) * combust + 0.12;
          amp *= p.cylGain[c] * (1 + (this.rand() - 0.5) * p.jitter);
          // gaz kesik + yüksek devir: ara sıra egzozda patlama (spor motorlarda)
          let pop = 0;
          if (s.on > 0.5 && this.popT > 0 && s.throttle < 0.08 && rpm > 2600 && this.rand() < p.pops) pop = 1;
          const tau = p.pulseTau * (1 + 900 / Math.max(rpm, 400)) * 0.5;
          if (this.pulses.length < 64) this.pulses.push({ a: amp, d: Math.exp(-dt / tau), delay: Math.round(p.cylDelay[c] * this.fs), age: 0, pop });
          if (p.diesel && s.on > 0.5) this.pulses.push({ a: 0.5 * (0.6 + 0.4 * s.load), d: Math.exp(-dt / 0.0006), delay: 0, age: 0, knock: 1 });
        }
      }
      if (this.popT > 0) this.popT -= dt;
      // darbe toplamı
      let x = 0;
      let knock = 0;
      for (let k = this.pulses.length - 1; k >= 0; k--) {
        const pu = this.pulses[k];
        if (pu.delay > 0) { pu.delay--; continue; }
        const e = pu.a;
        if (pu.knock) knock += e * this.noise();
        else {
          // gövde: yumuşak yükselen darbe + yanma gürültüsü
          const rise = 1 - Math.exp(-pu.age * dt / 0.00025);
          x += e * rise * (0.85 + 0.35 * this.noise() * p.rough);
          if (pu.pop) x += e * 2.2 * this.noise();
        }
        pu.a *= pu.d;
        pu.age++;
        if (pu.a < 0.002) this.pulses.splice(k, 1);
      }
      x *= level;
      // egzoz borusu: tarak süzgeç
      const dl = Math.max(8, Math.min(4000, Math.round(p.pipe * this.fs)));
      const ri = (this.di - dl + 4096) & 4095;
      const y = x + p.pipeFb * this.delay[ri];
      this.delay[this.di] = y;
      this.di = (this.di + 1) & 4095;
      // rezonanslar
      let z = 0.35 * y;
      for (let r = 0; r < p.res.length; r++) {
        const [f, q, g] = p.res[r];
        z += g * this.run(this.biquad(`r${r}`, 'bp', f * (1 + (rpm / 7000) * 0.15), q), y);
      }
      // susturucu: kesim frekansı devir ve yükle açılır
      const cut = p.muffler * (0.55 + 0.45 * s.load) * (0.75 + 0.45 * Math.min(1, rpm / 6500)); // yüksek devirde fazla açılmaz (tizlik)
      z = this.run(this.biquad('muf', 'lp', cut, 0.7), z);
      z = this.run(this.biquad('muf2', 'lp', cut * 1.3, 0.6), z);
      // dizel tıkırtısı (yüksek frekans)
      if (knock !== 0) z += 0.35 * this.run(this.biquad('knk', 'bp', 2600, 1.6), knock);
      // emme hışırtısı
      if (s.on > 0.1) z += this.run(this.biquad('intk', 'bp', 300 + rpm * 0.12, 0.9), this.noise()) * 0.05 * s.throttle * (rpm / 6000) * s.on;
      // supap mekanizması tıkırtısı (hafif)
      this.ph[3] = (this.ph[3] + (rpm / 60) * 0.5 * p.valveTicks * dt) % 1;
      if (this.ph[3] < (rpm / 60) * 0.5 * p.valveTicks * dt) this.ph[6] = 1;
      this.ph[6] *= 0.93;
      z += this.run(this.biquad('tick', 'bp', 2800, 0.9), this.ph[6] * this.noise()) * 0.025 * level;
      // turbo ıslığı + tahliye, mekanik kompresör uğultusu
      if (p.turbo) {
        // Turbo ıslığı: saf sinüs yerine dar bantlı gürültü + hafif ton; frekans 1,8–5,2 kHz (eskiden 8 kHz'e çıkıp tiz ve rahatsız ediciydi)
        const bst = Math.min(1, s.boost);
        const ft = 1800 + 3400 * bst;
        this.ph[0] = (this.ph[0] + ft * dt) % 1;
        const wl = bst ** 1.5 * s.on * (0.4 + 0.6 * s.throttle);
        z += (Math.sin(TAU * this.ph[0]) * 0.0035 + this.run(this.biquad('tw', 'bp', ft, 9), this.noise()) * 0.05) * wl;
        if (this.bov > 0.003) {
          z += this.run(this.biquad('bov', 'bp', 1400, 0.8), this.noise()) * 0.22 * this.bov;
          this.bov *= Math.exp(-dt / 0.14);
        }
      }
      if (p.sc) {
        const fsc = (rpm / 60) * 2.5 * 8;
        this.ph[1] = (this.ph[1] + fsc * dt) % 1;
        z += this.run(this.biquad('scw', 'lp', 2500, 0.7), this.ph[1] * 2 - 1) * 0.02 * s.on * (0.3 + s.load) * this.roll(fsc, 2500);
      }
      // marş motoru vınlaması
      if (s.crank > 0.01) {
        this.ph[2] = (this.ph[2] + 118 * dt) % 1;
        this.ph[5] += TAU * 3.3 * dt;
        z += this.run(this.biquad('st', 'lp', 900, 0.8), this.ph[2] * 2 - 1) * 0.14 * s.crank;
      }
      z += this.roadWind(dt);
      // son yumuşatma: kabin/kulak hissi için 6 kHz üstü kısılır
      z = this.run(this.biquad('outLp', 'lp', 6000, 0.6), z);
      // yumuşak sınırlama
      out[i] = Math.tanh(z * p.gain * 1.6);
    }
  }

  processEV(out, n) {
    const p = this.p;
    const s = this.s;
    const dt = 1 / this.fs;
    const TAU = Math.PI * 2;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) this.smooth(dt * 32);
      const on = s.on;
      const fm = s.rpm / 60;
      const fe = fm * p.poles;
      const tq = 0.12 + 0.88 * s.load;
      let z = 0;
      if (on > 0.002) {
        // elektromanyetik vınlama: 6. ve 12. elektriksel harmonik (+ 24. hafif)
        this.ph[0] = (this.ph[0] + 6 * fe * dt) % 1;
        this.ph[1] = (this.ph[1] + 12 * fe * dt) % 1;
        this.ph[2] = (this.ph[2] + 24 * fe * dt) % 1;
        const fade = Math.min(1, fm / 6);
        // yüksek frekanslı tonlar kısılır (yüksek devirde 6–12 kHz saf ton rahatsız edici olur)
        z += (Math.sin(TAU * this.ph[0]) * 0.05 * this.roll(6 * fe, 1600) + Math.sin(TAU * this.ph[1]) * 0.035 * this.roll(12 * fe, 1600) + Math.sin(TAU * this.ph[2]) * 0.012 * this.roll(24 * fe, 1600)) * tq * fade;
        // redüktör dişli kavraması
        const m1 = fm * p.z1;
        const m2 = fm * (p.z1 / p.z2) * p.z3;
        this.ph[3] = (this.ph[3] + m1 * dt) % 1;
        this.ph[4] = (this.ph[4] + m2 * dt) % 1;
        this.ph[7] = (this.ph[7] + 2 * m1 * dt) % 1;
        const g = Math.sqrt(tq) * Math.min(1, fm / 4);
        z += (Math.sin(TAU * this.ph[3]) * 0.04 * this.roll(m1, 1800) + Math.sin(TAU * this.ph[4]) * 0.05 * this.roll(m2, 1800) + Math.sin(TAU * this.ph[7]) * 0.012 * this.roll(2 * m1, 1800)) * g;
        // inverter PWM: taşıyıcı ± 2 f_e yan bantları (düşük hızda daha duyulur)
        const fc = p.carrier;
        this.ph[5] = (this.ph[5] + (fc - 2 * fe) * dt) % 1;
        this.ph[6] = (this.ph[6] + (fc + 2 * fe) * dt) % 1;
        const pw = (0.006 + 0.012 * s.load) * (1 - Math.min(0.7, fm / 200));
        z += (Math.sin(TAU * this.ph[5]) + Math.sin(TAU * this.ph[6])) * pw;
        // hazırken çok hafif uğultu (soğutma pompası)
        this.ph[8] = (this.ph[8] + 120 * dt) % 1;
        z += Math.sin(TAU * this.ph[8]) * 0.004;
        z *= on;
      }
      z += this.roadWind(dt);
      z = this.run(this.biquad('outLp', 'lp', 7000, 0.6), z);
      out[i] = Math.tanh(z * p.gain * 2);
    }
  }
}

// Motor verisinden ses profili (ana iş parçacığında hesaplanır, worklet'e mesajla gönderilir)
export function buildSynthProfile(engine) {
  if (!engine) return null;
  if (engine.type === 'jet') return { kind: 'jet', fanBlades: engine.fanBlades || 24, hpcBlades: 38, n1Max: engine.n1Max || 5000, n2Max: engine.n2Max || 15000, gain: 1 };
  if (engine.type === 'electric') {
    return { kind: 'ev', poles: engine.polePairs || 4, z1: 17, z2: 61, z3: 20, carrier: 8000, gain: 1 };
  }
  const z = engine.cylinders;
  const n = engine.firingOrder.length;
  // Ateşleme açısı: sıradaki k. silindir 360 + k·720/N'de ateşler
  const fire = engine.firingOrder.map((cyl, k) => (360 + (k * 720) / n) % 720);
  const cylGain = new Array(n).fill(1);
  const cylDelay = new Array(n).fill(0);
  const bankOf = cyl => engine.rows.findIndex(r => r.cyl.includes(cyl));
  const vdCyl = (Math.PI / 4) * engine.bore ** 2 * engine.stroke / 1e6; // cm³
  const big = Math.min(1.6, Math.max(0.6, vdCyl / 500));
  const p = {
    kind: 'ice', fire, cylGain, cylDelay, cycleRatio: engine.cycleShaftRatio || 1,
    jitter: 0.12, rough: 0.5, pulseTau: 0.0028 * big, pipe: 0.0042, pipeFb: 0.42,
    res: [[95 / big, 1.6, 0.9], [420, 1.4, 0.35], [1900, 1.1, 0.1]], muffler: 1900, valveTicks: 4,
    turbo: engine.aspiration === 'turbo', sc: engine.aspiration === 'supercharger', diesel: engine.type === 'diesel', pops: 0, gain: 1,
  };
  engine.firingOrder.forEach((cyl, k) => {
    const b = bankOf(cyl);
    if (engine.layout === 'V' && z === 8) { cylGain[k] = b === 0 ? 1.0 : 0.68; cylDelay[k] = b === 0 ? 0 : 0.0011; } // düzlemsiz krank: banklar düzensiz → gurultu
    else if (engine.layout === 'boxer') { cylDelay[k] = [0, 0.0011, 0.0004, 0.0015, 0.0007, 0.0002][cyl % 6]; cylGain[k] = 0.85 + 0.15 * ((cyl * 7) % 3) / 2; }
    else if (engine.layout === 'V' || engine.layout === 'W' || engine.layout === 'X') { cylDelay[k] = b * 0.00015; cylGain[k] = 1 - b * 0.04; }
  });
  if (engine.type === 'diesel') Object.assign(p, { pulseTau: 0.0034 * big, res: [[75, 1.4, 1.0], [320, 1.2, 0.3], [1500, 1.0, 0.08]], muffler: 1200, rough: 0.35, jitter: 0.08 });
  if (engine.layout === 'V' && z === 8) Object.assign(p, { res: [[78, 1.8, 1.1], [360, 1.4, 0.35], [1700, 1.0, 0.1]], pipe: 0.0055, pipeFb: 0.5, pops: 0.12, muffler: 2000 });
  if (z >= 10) Object.assign(p, { pulseTau: 0.0017, res: [[140, 1.6, 0.8], [620, 1.5, 0.45], [2600, 1.2, 0.18]], pipe: 0.0028, pipeFb: 0.35, muffler: 3600, jitter: 0.06, pops: 0.08, rough: 0.4 });
  if (engine.layout === 'boxer') Object.assign(p, { res: [[88, 1.6, 1.0], [380, 1.3, 0.35], [1800, 1.0, 0.1]], pipeFb: 0.48, pops: z >= 6 ? 0.08 : 0.04 });
  if (z === 5) Object.assign(p, { res: [[105, 1.7, 0.9], [480, 1.5, 0.45], [2100, 1.1, 0.14]], pops: 0.08, pipeFb: 0.46 });
  if (z === 3) Object.assign(p, { res: [[90, 1.5, 0.95], [400, 1.3, 0.3], [1700, 1.0, 0.08]], jitter: 0.15 });
  if (engine.type === 'wankel') Object.assign(p, { pulseTau: 0.0011, res: [[160, 1.5, 0.7], [800, 1.6, 0.5], [3000, 1.2, 0.2]], pipe: 0.0022, pipeFb: 0.3, muffler: 4200, pops: 0.1, valveTicks: 0, rough: 0.7 });
  if (engine.hybrid) Object.assign(p, { muffler: 1500, gain: 0.85 });
  return p;
}
