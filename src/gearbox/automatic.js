// Otomatik şanzıman kontrol mantığı (DOM'suz): vites seçici (P R N D M), vites geçiş haritası,
// geçiş evreleri (doldurma → tork fazı → atalet fazı), kilitleme kavraması ve sadeleştirilmiş hidrolik.
import { clamp, lerp } from '../core/math.js';
import { ravigneauxRatio, solveRavigneaux } from './planetary.js';

export const ELEMENT_NAMES = ['K1', 'K2', 'K3', 'B1', 'B2', 'F'];

export function autoGearRatios(gb) {
  const out = {};
  for (const g of [...gb.forwardGears, 'R']) out[g] = ravigneauxRatio(gb.teeth, gb.shiftTable[g]);
  return out;
}

export function autoFinalDrive(gb) {
  return gb.finalDrive.z2 / gb.finalDrive.z1;
}

// Vites büyütme devri [d/dk] (türbin): gaz arttıkça daha yüksek devirde büyütülür
export function upshiftRpm(gb, engine, thr) {
  const m = gb.shiftMap;
  const t = clamp(thr, 0, 1) ** 1.2;
  return lerp(engine.idleRpm * m.lowIdleFactor, engine.redline * m.highRedlineFraction, t);
}

// Küçültme: bir alt vitese geçince devir, büyütme devrinin %72'sinin altında kalacaksa
export function downshiftRpmInLower(gb, engine, thr) {
  return upshiftRpm(gb, engine, thr) * gb.shiftMap.downFraction;
}

// Harita çizimi için: vites geçiş hızı [km/h]
export function shiftSpeedKmh(rpm, ratio, fd, wheelRadius) {
  return ((rpm / (ratio * fd)) * 2 * Math.PI * wheelRadius * 3.6) / 60;
}

// Solenoid tablosu (TCU'nun açıp kapattığı vites solenoidleri) — temsili
export const SOLENOIDS = { 1: [1, 0], 2: [1, 1], 3: [0, 1], 4: [0, 0], R: [0, 0], P: [0, 0], N: [0, 0] };

export class AutomaticController {
  constructor(gb) {
    this.gb = gb;
    this.ratios = autoGearRatios(gb);
    this.fd = autoFinalDrive(gb);
    this.reset();
  }

  reset() {
    this.selector = 'P';
    this.gear = 1;
    this.shift = null; // { from, to, t, dur }
    this.lastShiftT = -10;
    this.time = 0;
    this.tccCmd = false;
    this.thrFilt = 0;
    this.manualMode = false;
    this.messages = [];
  }

  // Seçici kolu. state: { v (m/s), brake }
  requestSelector(pos, state) {
    const v = state.v;
    if (pos === this.selector) return { ok: true };
    if (this.selector === 'P' && state.brake < 0.1 && pos !== 'P') {
      return { ok: false, message: 'P konumundan çıkmak için frene bas (vites kilidi).' };
    }
    if (pos === 'P' && Math.abs(v) > 1) return { ok: false, message: 'Araç hareket halindeyken P\'ye alınamaz (park mandalı kırılır).' };
    if (pos === 'R' && v > 1.5) return { ok: false, message: 'İleri giderken R\'ye alınamaz. Önce dur.' };
    if ((pos === 'D' || pos === 'M') && v < -1.5) return { ok: false, message: 'Geri giderken D\'ye almak için önce dur.' };
    this.selector = pos;
    this.manualMode = pos === 'M';
    if (pos === 'D' || pos === 'M') {
      const wheelRpm = state.wheelRpm || 0;
      this.gear = this.bestGear(Math.abs(wheelRpm) * this.ratios[1] * this.fd);
      this.shift = null;
    }
    return { ok: true };
  }

  // Mevcut hızda uygun vites (D'ye alınırken)
  bestGear(turbineRpmInFirst) {
    let g = 1;
    while (g < 4 && turbineRpmInFirst * (this.ratios[g] / this.ratios[1]) > (this.engine ? upshiftRpm(this.gb, this.engine, this.thrFilt) : 2500)) g++;
    return g;
  }

  // M modunda + / −
  manualShift(dir, rpmNow, redline = 6000) {
    if (this.selector !== 'M' || this.shift) return { ok: false };
    const to = this.gear + dir;
    if (to < 1 || to > 4) return { ok: false };
    if (dir < 0 && rpmNow * (this.ratios[to] / this.ratios[this.gear]) > redline) {
      return { ok: false, message: 'Küçültme reddedildi: motor aşırı devre çıkardı.' };
    }
    this.startShift(to);
    return { ok: true };
  }

  startShift(to) {
    this.shift = { from: this.gear, to, t: 0, dur: this.gb.shiftTime };
    this.lastShiftT = this.time;
  }

  // Her karede çağrılır. s: { kmh, throttle, rpm, redline }
  update(dt, s) {
    this.time += dt;
    this.thrFilt += (s.throttle - this.thrFilt) * Math.min(1, dt / 0.3);
    if (this.shift) {
      this.shift.t += dt;
      if (this.shift.t >= this.shift.dur) {
        this.gear = this.shift.to;
        this.shift = null;
      }
    } else if (this.selector === 'D' && this.time - this.lastShiftT > 0.8 && this.engine) {
      // Gaz hızlı basılınca (kickdown) filtre beklenmez
      const thr = Math.max(this.thrFilt, s.throttle > 0.9 ? s.throttle : 0);
      const nT = Math.abs(s.rpmTurbine);
      const nUp = upshiftRpm(this.gb, this.engine, thr);
      const nLower = this.gear > 1 ? nT * (this.ratios[this.gear - 1] / this.ratios[this.gear]) : Infinity;
      if (this.gear < 4 && nT > nUp) this.startShift(this.gear + 1);
      else if (this.gear > 1 && nLower < downshiftRpmInLower(this.gb, this.engine, thr)) this.startShift(this.gear - 1);
    } else if (this.selector === 'M' && !this.shift) {
      // Manuel modda: kırmızı çizgide otomatik büyütme yok; çok düşük devirde otomatik küçültme
      if (this.gear > 1 && s.rpmTurbine < 1000) this.startShift(this.gear - 1);
    }
    // Kilitleme kavraması: 3. vitesten itibaren, yeterli hızda, vites geçişi yokken ve tam gaz değilken
    const conv = this.gb.converter;
    this.tccCmd = (this.selector === 'D' || this.selector === 'M') && !this.shift && this.gear >= conv.lockupFromGear &&
      Math.abs(s.kmh) >= conv.lockupMinKmh && s.throttle < 0.85;
  }

  get drive() {
    return this.selector === 'D' || this.selector === 'M' || this.selector === 'R';
  }

  // Etkin toplam oran (işaretli, son tahrik dahil). Geçişin atalet fazında eski → yeni oran.
  effectiveRatio() {
    if (this.selector === 'P' || this.selector === 'N') return 0;
    if (this.selector === 'R') return this.ratios.R * this.fd; // ratios.R zaten negatif (ters yön)
    if (!this.shift) return this.ratios[this.gear] * this.fd;
    const p = this.shiftPhase();
    const x = p.name === 'atalet' ? p.progress : p.name === 'bitti' ? 1 : 0;
    return lerp(this.ratios[this.shift.from], this.ratios[this.shift.to], x) * this.fd;
  }

  shiftPhase() {
    if (!this.shift) return { name: 'yok', progress: 0 };
    const f = this.shift.t / this.shift.dur;
    if (f < 0.3) return { name: 'doldurma', progress: f / 0.3 };
    if (f < 0.5) return { name: 'tork', progress: (f - 0.3) / 0.2 };
    if (f < 1) return { name: 'atalet', progress: (f - 0.5) / 0.5 };
    return { name: 'bitti', progress: 1 };
  }

  // Vites geçişinde motor torku azaltma (yumuşak geçiş için)
  torqueFactor() {
    const p = this.shiftPhase();
    if (p.name === 'atalet' && this.shift.to > this.shift.from) return 0.55;
    return 1;
  }

  currentGearLabel() {
    if (this.selector === 'P' || this.selector === 'N' || this.selector === 'R') return this.selector;
    return this.shift ? `${this.shift.from}→${this.shift.to}` : String(this.gear);
  }

  // Elemanların doluluk/basınç oranı (0–1) — görsel ve hidrolik şema için
  elementPressures() {
    const table = this.gb.shiftTable;
    const p = {};
    ELEMENT_NAMES.forEach(e => { p[e] = 0; });
    const key = this.selector === 'D' || this.selector === 'M' ? this.gear : this.selector;
    if (!this.shift) {
      (table[key] || []).forEach(e => { p[e] = 1; });
      return p;
    }
    const from = table[this.shift.from];
    const to = table[this.shift.to];
    const f = this.shift.t / this.shift.dur;
    const onRamp = clamp(f / 0.5, 0, 1); // dolum + tork fazında yükselir
    const offRamp = 1 - clamp((f - 0.3) / 0.25, 0, 1);
    ELEMENT_NAMES.forEach(e => {
      const inF = from.includes(e);
      const inT = to.includes(e);
      if (inF && inT) p[e] = 1;
      else if (inF) p[e] = offRamp;
      else if (inT) p[e] = onRamp;
    });
    return p;
  }

  // Hat basıncı [bar]: tork ihtiyacına göre artar
  linePressure(throttle) {
    if (this.selector === 'P' || this.selector === 'N') return 4;
    return 5 + 11 * clamp(throttle, 0, 1) + (this.selector === 'R' ? 3 : 0);
  }

  solenoids() {
    const k = this.selector === 'D' || this.selector === 'M' ? (this.shift ? this.shift.to : this.gear) : this.selector;
    return SOLENOIDS[k] || [0, 0];
  }

  // Planet elemanlarının hızları (giriş = türbin devri)
  memberSpeeds(turbineRpm, outputRpm) {
    const key = this.selector === 'D' || this.selector === 'M' ? this.gear : this.selector;
    const els = this.gb.shiftTable[key] || [];
    if (els.length === 2) return solveRavigneaux(this.gb.teeth, els, { member: 'R', value: outputRpm });
    // Boşta: çember çıkışla döner, giriş türbinle; diğerleri belirsiz → taşıyıcıyı 0 kabul et (gösterim)
    return solveRavigneaux(this.gb.teeth, ['B1'], { member: 'R', value: outputRpm }) || { IN: turbineRpm, S1: 0, S2: 0, C: 0, R: outputRpm };
  }
}
