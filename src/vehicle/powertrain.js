// Güç aktarma organları + araç boyuna dinamiği simülasyonu (DOM'suz).
// Manuel (debriyajlı), otomatik (tork konvertörlü) ve elektrikli (tek oranlı) aktarma desteklenir.
// Sayısal yöntem: 1 ms alt adımlı açık Euler; sert lastik kuvveti için tekerlek hızı yarı-örtük
// (doğrusallaştırılmış) çözülür; frenler ve kavramalar Coulomb sürtünmesi (yapışma/kayma) ile modellenir.
//
// Temel denklemler:
//  Motor:      J_m · dω_m/dt = T_motor − T_debriyaj
//  Tekerlek:   J_t · dω_t/dt = T_debriyaj · i · η − r · F_x − T_fren
//  Debriyaj kilitliyken ω_m = i · ω_t ve iki denklem tek eşdeğer ataletle birleşir:
//              (J_t + J_m · i²) · dω_t/dt = T_motor · i · η − r · F_x − T_fren
//  Araç:       m · dv/dt = F_x − F_aero − F_yuvarlanma − F_eğim − F_fren(tahriksiz aks)
//  Lastik:     F_x = μ · N · sin(C · atan(B · s)),  s = (ω_t·r − v) / max(|v|, |ω_t·r|, 1 m/s)
import { G, clamp, rpmToRadS, radSToRpm, approach } from '../core/math.js';
import { brakeTorque, minTorque, peakTorque, powerKw } from '../engine/torqueModel.js';
import { TurboState } from '../engine/turbo.js';
import { commandedTorque, regenTorqueLimit, motorLosses } from '../engine/electric.js';
import { assistTorque, regenTorque, electricPower, updateSoc } from '../engine/hybrid.js';
import { selectedRatio, finalDriveRatio } from '../gearbox/manual.js';
import { AutomaticController } from '../gearbox/automatic.js';
import { makeConverter, converterTorques } from '../gearbox/torqueConverter.js';
import { fullLoadTorque } from '../engine/torqueModel.js';
import {
  aeroDrag, rollingResistance, gradeForce, tireForceFactor, tireForceSlope, slipRatio, axleLoads,
  wheelRadiusOf, driveWheelInertia, brakeShareDrive,
} from './vehicle.js';

const H = 0.001; // alt adım [s]
const STALL_RPM = 380;
const BRAKE_MAX_G = 1.1;

// Yumuşak devir sınırlayıcı katsayısı: kırmızı çizgiden 120 d/dk önce 1'den başlayıp
// kırmızı çizgi + 20 d/dk'da 0'a inen yumuşak (smoothstep) eğri. Sürekli olduğu için devir salınmaz.
export const LIMITER_BAND = { before: 120, after: 20 };
export function revLimitFactor(rpm, limitRpm) {
  const a = limitRpm - LIMITER_BAND.before;
  const b = limitRpm + LIMITER_BAND.after;
  if (rpm <= a) return 1;
  if (rpm >= b) return 0;
  const x = (rpm - a) / (b - a);
  return 1 - x * x * (3 - 2 * x);
}

export function clutchEngagement(pedal) {
  // Pedal %0–30: tam bağlı, %30–80: kavrama bölgesi, %80+: tamamen ayrık
  return clamp((0.8 - pedal) / 0.5, 0, 1);
}

export class Powertrain {
  // engineOn: true → motor çalışır halde başlar (testler için); varsayılan: kapalı (kontak kapalı)
  constructor({ engine, gearbox, vehicle, mu = 1, engineOn = false }) {
    this.engineOn = engineOn;
    this.engine = engine;
    this.gb = gearbox;
    this.veh = vehicle;
    this.mu = mu;
    this.rw = wheelRadiusOf(vehicle);
    this.Jw = driveWheelInertia(vehicle);
    this.isEV = engine.type === 'electric';
    this.turbo = this.isEV ? null : new TurboState(engine);
    this.clutchCap = this.isEV ? 0 : (gearbox.clutchCapacityFactor || 1.5) * peakTorque(engine);
    this.isAuto = gearbox.type === 'automatic' && !this.isEV;
    if (this.isAuto) {
      this.auto = new AutomaticController(gearbox);
      this.auto.engine = engine;
      this.conv = makeConverter(gearbox.converter, fullLoadTorque(engine, gearbox.converter.stallRpm));
      this.tccMax = 1.3 * peakTorque(engine);
      this.Jt = 0.06; // türbin + planet seti ataleti (girişe indirgenmiş)
    }
    // Girdiler
    this.throttle = 0;
    this.brake = 0;
    this.clutch = 0; // pedal (1 = tam basılı)
    this.grade = 0; // [rad]
    this.onePedal = true; // EV: gaz bırakılınca hafif rejen
    this.tcs = true; // çekiş kontrolü (ASR): patinajda motor torkunu kısar
    this.reset();
  }

  reset() {
    const e = this.engine;
    this.time = 0;
    this.v = 0;
    this.ww = 0;
    this.we = this.engineOn && !this.isEV ? rpmToRadS(e.idleRpm) : 0;
    this.win = this.we;
    this.running = this.engineOn; // elektrikli araçta: "Hazır" durumu
    this.crank = null; // marş motoru çeviriyor: { t, dur }
    this.igniteGrace = 0;
    this.gear = this.isEV ? 'D' : 'N';
    this.locked = false;
    this.shift = null;
    this.idleI = 0.1;
    this.limiting = false;
    this.limiterHold = 0;
    this.limiterShown = false;
    this.aFilt = 0;
    this.accel = 0;
    this.distance = 0;
    this.messages = [];
    this.timer = { state: 'idle', t0: 0, result: null };
    this.out = {};
    this.energyWh = 0;
    this.soc = this.engine.hybrid ? 0.6 : 0.8;
    this.emTorque = 0;
    this.overRev = false;
    this.tcsFactor = 1;
    this.tcsActive = false;
    if (this.isAuto) {
      this.auto.reset();
      this.wt = 0;
      this.tccLocked = false;
      this.tccCap = 0;
      this.gear = 'P';
    }
  }

  message(text, level = 'warn') {
    this.messages.push({ text, level, t: this.time });
    if (this.messages.length > 6) this.messages.shift();
  }

  // Çarpışma (oyunlar): araç ve tekerlekler aniden durur. Manuelde kavrama kilidi açılır (gerekirse motor stop eder).
  haltVehicle() {
    this.v = 0;
    this.ww = 0;
    this.accel = 0;
    this.aFilt = 0;
    if (!this.isEV && !this.isAuto) this.locked = false;
    if (this.isAuto && this.auto.effectiveRatio() !== 0) this.wt = 0;
  }

  get rpm() {
    return radSToRpm(Math.abs(this.we));
  }

  // Manuel vites isteği. Dönen: { ok, message }
  requestGear(target) {
    target = String(target);
    if (this.isEV) return { ok: false };
    if (target === this.gear && !this.shift) return { ok: true };
    const e = clutchEngagement(this.clutch);
    if (e > 0.1) {
      const msg = 'Vites değiştirmek için önce debriyaja tam bas!';
      this.message(msg);
      return { ok: false, message: msg };
    }
    if (target === 'R' && this.v > 1.0) {
      const msg = 'Araç ileri giderken geri vites takılamaz (geri viteste senkromeç yok, dişliler çatırdar).';
      this.message(msg);
      return { ok: false, message: msg };
    }
    if (target !== 'R' && target !== 'N' && this.v < -1.0) {
      const msg = 'Araç geri giderken ileri vites takmak için önce dur.';
      this.message(msg);
      return { ok: false, message: msg };
    }
    // Kovan boşa alınır; hedef vites için senkromeç eşitlemesi başlar
    this.gear = 'N';
    this.locked = false;
    if (target === 'N') { this.shift = null; return { ok: true }; }
    this.shift = { target, start: this.time, dw0: null, progress: 0 };
    return { ok: true };
  }

  // Otomatik şanzıman seçici kolu: P, R, N, D, M
  requestSelector(pos) {
    if (!this.isAuto) return { ok: false };
    const r = this.auto.requestSelector(pos, { v: this.v, brake: this.brake, wheelRpm: radSToRpm(this.ww) });
    if (!r.ok && r.message) this.message(r.message);
    this.gear = this.auto.currentGearLabel();
    return r;
  }

  // Elektrikli araç seçici kolu: P, R, N, D
  requestEVSelector(pos) {
    if (!this.isEV) return { ok: false };
    if (pos === 'P' && Math.abs(this.v) > 1) { this.message('Araç hareket halindeyken P\'ye alınamaz.'); return { ok: false }; }
    if (pos === 'R' && this.v > 1.5) { this.message('İleri giderken R\'ye alınamaz. Önce dur.'); return { ok: false }; }
    if (pos === 'D' && this.v < -1.5) { this.message('Geri giderken D\'ye almak için önce dur.'); return { ok: false }; }
    this.gear = pos;
    return { ok: true };
  }

  manualShift(dir) {
    if (!this.isAuto) return { ok: false };
    const r = this.auto.manualShift(dir, radSToRpm(Math.abs(this.wt || 0)), this.engine.redline);
    if (!r.ok && r.message) this.message(r.message);
    return r;
  }

  currentTotalRatio() {
    if (this.isEV) return this.gb.ratio * (this.gear === 'R' ? -1 : 1);
    if (this.isAuto) return this.auto.effectiveRatio();
    return selectedRatio(this.gb, this.gear) * finalDriveRatio(this.gb);
  }

  // Kontak: motoru çalıştır. İçten yanmalıda önce marş motoru ~200 d/dk çevirir (dizelde daha uzun), sonra ateşleme.
  startEngine() {
    if (this.running || this.crank) return;
    if (this.isEV) {
      this.running = true;
      this.message('Hazır: elektrikli araçta marş yok, sistem sürüşe hazır.', 'ok');
      return;
    }
    if (this.isAuto) {
      if (!['P', 'N'].includes(this.auto.selector)) { this.message('Marş için vites kolunu P veya N konumuna al.'); return; }
    } else if (this.gear !== 'N' && clutchEngagement(this.clutch) > 0.1) {
      this.message('Marş için debriyaja bas veya boşa al.');
      return;
    }
    this.crank = { t: 0, dur: this.engine.type === 'diesel' ? 1.4 : 0.8 };
    this.message('Marş motoru çeviriyor…', 'ok');
  }

  stopEngine() {
    if (this.crank) this.crank = null;
    if (!this.running) return;
    this.running = false;
    this.message(this.isEV ? 'Sistem kapatıldı.' : 'Motor durduruldu (kontak kapalı).', 'ok');
  }

  toggleEngine() {
    if (this.running || this.crank) this.stopEngine();
    else this.startEngine();
  }

  get engineState() {
    return this.crank ? 'crank' : this.running ? 'run' : 'off';
  }

  // İçten yanmalı motor torku (yük komutu, rölanti ve devir sınırlayıcı dahil)
  engineTorque(we, aMax) {
    const e = this.engine;
    const n = radSToRpm(we);
    this.emTorque = 0;
    if (!this.running) {
      const fr = Math.abs(we) < 1 ? 0 : Math.sign(we) * -Math.abs(minTorque(e, Math.max(100, Math.abs(n))));
      if (this.crank) {
        // Marş motoru: motoru ~200 d/dk'ya çevirir (sürtünme + sıkıştırmayı yener)
        const target = rpmToRadS(200);
        return Math.max(0, (e.inertia * (target - we)) / 0.12);
      }
      return fr;
    }
    const fLim = revLimitFactor(n, e.redline);
    const err = e.idleRpm - n;
    const aIdleP = clamp(err / 300, -0.3, 0.6);
    let aIdle = clamp(aIdleP + this.idleI, 0, 0.6);
    const thr = Math.min(this.throttle, aMax);
    if (thr < aIdle) this.idleI = clamp(this.idleI + (err / 600) * H, 0, 0.4);
    else aIdle = 0;
    // Yumuşak devir sınırlayıcı: kırmızı çizgiye yaklaşırken tork isteği sürekli azalır (aç-kapa yok)
    const a = Math.max(thr, aIdle) * fLim;
    this.limiting = fLim < 0.97 && thr > 0.05;
    this.loadCmd = a;
    // Paralel hibrit: krank milindeki elektrik motoru gazla destek verir, gaz kesilince/frende şarj eder
    const hy = e.hybrid;
    if (hy) {
      let Tem = 0;
      if (thr > 0.02) Tem = assistTorque(hy, n, thr * fLim, this.soc);
      else if (n > e.idleRpm + 500) Tem = regenTorque(hy, n, 0.25 + 0.75 * this.brake, this.soc) * clamp((n - e.idleRpm - 500) / 500, 0, 1);
      this.emTorque = Tem;
      this.pBattery = electricPower(Tem, n);
      this.soc = updateSoc(hy, this.soc, Tem, n, H);
      return brakeTorque(e, Math.max(n, 300), a) + Tem;
    }
    return brakeTorque(e, Math.max(n, 300), a);
  }

  step(dt) {
    if (this.crank) {
      this.crank.t += dt;
      if (this.crank.t >= this.crank.dur) {
        this.crank = null;
        this.running = true;
        this.igniteGrace = 0.8; // rölantiye çıkarken stop sayılmaz
        this.idleI = 0.3;
        this.message('Motor çalıştı.', 'ok');
      }
    }
    this.igniteGrace = Math.max(0, this.igniteGrace - dt);
    // Çekiş kontrolü: tahrik tekerleği %12'den fazla patinaj yaparsa tork isteği kısılır
    const slip = this.lastSlip || 0;
    if (this.tcs && slip > 0.12 && this.throttle > 0.05) this.tcsFactor = Math.max(0.05, this.tcsFactor - dt * 4 * (slip - 0.08) * 5);
    else this.tcsFactor = Math.min(1, this.tcsFactor + dt * 1.5);
    this.tcsActive = this.tcsFactor < 0.98;
    const aMax0 = this.turbo ? this.turbo.update(Math.max(this.rpm, 500), this.throttle, dt) : 1;
    let aMax = Math.min(aMax0, this.tcs ? this.tcsFactor : 1);
    if (this.isAuto) {
      this.auto.update(dt, { kmh: this.v * 3.6, throttle: this.throttle, rpmTurbine: radSToRpm(Math.abs(this.wt)), redline: this.engine.redline });
      aMax *= this.auto.torqueFactor();
      this.tccCap = approach(this.tccCap, this.auto.tccCmd ? this.tccMax : 0, this.auto.tccCmd ? 0.4 : 0.05, dt);
      if (!this.auto.tccCmd && this.tccCap < 1) this.tccLocked = false;
      this.gear = this.auto.currentGearLabel();
    }
    const nSub = Math.max(1, Math.round(dt / H));
    for (let k = 0; k < nSub; k++) this.substep(aMax);
    this.postStep(dt);
  }

  substep(aMax) {
    const veh = this.veh;
    const r = this.rw;
    const mu = this.mu * (veh.mu || 1); // yüzey × lastik (yarış lastiği > 1)
    const m = veh.mass;
    const loads = axleLoads(veh, this.aFilt, this.grade, this.v);
    // Lastik
    const s = slipRatio(this.ww * r, this.v);
    const Fx = mu * loads.drive * tireForceFactor(s);
    const den = Math.max(Math.abs(this.v), Math.abs(this.ww * r), 1.0);
    const dFdw = (mu * loads.drive * Math.max(0, tireForceSlope(s)) * r) / den;
    // Fren
    const Fb = this.brake * BRAKE_MAX_G * m * G;
    const share = brakeShareDrive(veh);
    let Tbw = Fb * share * r;
    if (s < -0.12) Tbw *= 0.3; // basit ABS: tekerlek kilitlenmek üzereyse basıncı düşür
    let FbBody = Math.min(Fb * (1 - share), mu * loads.other);

    let res;
    if (this.isEV) res = this.substepEV(Fx, dFdw, Tbw, aMax);
    else if (this.gb.type === 'automatic') res = this.substepAuto(Fx, dFdw, Tbw, aMax);
    else res = this.substepManual(Fx, dFdw, Tbw, aMax);
    if (res && res.extraBodyBrake) FbBody += res.extraBodyBrake;

    // Araç gövdesi
    const Fres = aeroDrag(veh, this.v) + rollingResistance(veh, this.v, this.grade) + gradeForce(veh, this.grade);
    // Tekerlek tamamen durmuş ve araç neredeyse duruyorsa: lastik statik sürtünmeyle tutar (sünme olmaz)
    if (this.ww === 0 && Math.abs(this.v) < 0.05) {
      const need = Fres; // aracı yerinde tutmak için gereken kuvvet
      if (Math.abs(need) <= mu * loads.drive + FbBody) {
        this.accel = 0;
        this.v = 0;
        this.time += H;
        this.lastFx = Math.max(-mu * loads.drive, Math.min(mu * loads.drive, need));
        this.lastSlip = 0;
        this.lastLoads = loads;
        this.lastFres = Fres;
        return;
      }
    }
    let vNew = this.v + (H * (Fx - Fres)) / m;
    const dvB = (H * FbBody) / m;
    if (Math.abs(vNew) <= dvB) vNew = 0;
    else vNew -= Math.sign(vNew) * dvB;
    this.accel = (vNew - this.v) / H;
    this.v = vNew;
    this.distance += this.v * H;
    this.time += H;
    this.lastFx = Fx;
    this.lastSlip = s;
    this.lastLoads = loads;
    this.lastFres = Fres;
  }

  // Tekerleğe fren torku uygula (Coulomb: hız sıfırı geçmez, durunca tutar)
  applyWheelBrake(wwNew, Tb, J) {
    const d = (H * Tb) / J;
    if (Math.abs(wwNew) <= d) return 0;
    return wwNew - Math.sign(wwNew) * d;
  }

  substepManual(Fx, dFdw, Tbw, aMax) {
    const gb = this.gb;
    const r = this.rw;
    const Je = this.engine.inertia;
    const Jin = gb.inputInertia;
    const eClutch = clutchEngagement(this.clutch);
    const Tcap = this.clutchCap * eClutch ** 1.5;
    const Te = this.engineTorque(this.we, aMax);
    this.Te = Te;
    const inGear = this.gear !== 'N' && !this.shift;
    let Tcl = 0;
    if (inGear) {
      const i = selectedRatio(gb, this.gear) * finalDriveRatio(gb);
      const eta = gb.efficiency;
      if (this.locked) {
        const Jeq = this.Jw + (Je + Jin) * i * i;
        const Tw = Te * i * (Te * i * this.ww >= 0 ? eta : 1 / eta);
        let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
        wwNew = this.applyWheelBrake(wwNew, Tbw, Jeq);
        const dww = (wwNew - this.ww) / H;
        Tcl = Te - Je * i * dww;
        this.ww = wwNew;
        this.we = wwNew * i;
        this.win = this.we;
        if (Math.abs(Tcl) > Tcap * 1.0001) this.locked = false;
      } else {
        const win = this.ww * i;
        const dw = this.we - win;
        Tcl = Tcap * Math.sign(dw);
        const weNew = this.we + (H * (Te - Tcl)) / Je;
        const Jside = this.Jw + Jin * i * i;
        const Tw = Tcl * i * (Tcl * i * this.ww >= 0 ? eta : 1 / eta);
        let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jside + H * r * dFdw);
        wwNew = this.applyWheelBrake(wwNew, Tbw, Jside);
        const dwNew = weNew - wwNew * i;
        if (Tcap > 0 && (Math.sign(dwNew) !== Math.sign(dw) || Math.abs(dwNew) < 0.5)) {
          // Hızlar eşitlendi → kilitlen (açısal momentum korunarak)
          const Jref = Jside / (i * i);
          const wm = (Je * weNew + Jref * wwNew * i) / (Je + Jref);
          this.we = wm;
          this.ww = wm / i;
          this.locked = true;
        } else {
          this.we = weNew;
          this.ww = wwNew;
        }
        this.win = this.ww * i;
      }
    } else {
      // Boşta veya senkromeç eşitlemesi sırasında: tekerlek şanzımandan ayrık
      let wwNew = this.ww + (H * (-r * Fx)) / (this.Jw + H * r * dFdw);
      this.ww = this.applyWheelBrake(wwNew, Tbw, this.Jw);
      if (Tcap > 0.5) {
        const dw = this.we - this.win;
        if (Math.abs(dw) < 3) {
          this.we += (H * Te) / (Je + Jin);
          this.win = this.we;
          Tcl = 0;
        } else {
          Tcl = Tcap * Math.sign(dw);
          this.we += (H * (Te - Tcl)) / Je;
          this.win += (H * Tcl) / Jin;
        }
      } else {
        this.we += (H * Te) / Je;
        const drag = (H * 0.3) / Jin;
        this.win = Math.abs(this.win) <= drag ? 0 : this.win - Math.sign(this.win) * drag;
      }
      if (this.shift) this.updateSynchro(Tcap);
    }
    this.clutchTorque = Tcl;
    this.clutchCapNow = Tcap;
    if (!this.running && !this.crank && Math.abs(this.we) < 1) { this.we = 0; if (this.gear === 'N' || !this.locked) this.win = Math.abs(this.win) < 1 ? 0 : this.win; }
    if (this.running && this.igniteGrace <= 0 && radSToRpm(this.we) < STALL_RPM) {
      this.running = false;
      this.locked = this.locked && this.gear !== 'N';
      this.message('Motor stop etti! Devir çok düştü. Debriyaja basıp "Marş" düğmesine tıkla.', 'danger');
    }
    const maxW = rpmToRadS(this.engine.maxRpm + 400);
    if (this.we > maxW) {
      this.we = maxW;
      if (this.locked) this.ww = this.we / (selectedRatio(gb, this.gear) * finalDriveRatio(gb));
      if (!this.overRev) this.message('Aşırı devir! Bu hızda bu kadar küçük vites motoru zorlar.', 'danger');
      this.overRev = true;
    } else if (this.we < maxW * 0.9) this.overRev = false;
  }

  updateSynchro(Tcap) {
    const gb = this.gb;
    const sh = this.shift;
    const i = selectedRatio(gb, sh.target) * finalDriveRatio(gb);
    const wt = this.ww * i; // hedef dişlinin (dolayısıyla giriş milinin olması gereken) hızı
    const dw = this.win - wt;
    if (sh.dw0 === null) sh.dw0 = Math.abs(dw) || 1e-6;
    if (Tcap > gb.syncTorque * 0.6) {
      this.message('Cızırtı! Debriyaja tam basmadan senkromeç hızları eşitleyemez.', 'danger');
      this.shift = null;
      return;
    }
    const step = (H * gb.syncTorque) / gb.inputInertia;
    if (Math.abs(dw) <= step * 1.5 || (sh.target === 'R' && Math.abs(this.v) < 1)) {
      this.win = wt;
      this.gear = sh.target;
      this.locked = false;
      this.shift = null;
      return;
    }
    this.win -= Math.sign(dw) * step;
    sh.progress = clamp(1 - Math.abs(this.win - wt) / sh.dw0, 0, 1);
    sh.dw = this.win - wt;
  }

  substepEV(Fx, dFdw, Tbw) {
    const m = this.engine;
    const gb = this.gb;
    const r = this.rw;
    const dir = this.gear === 'R' ? -1 : 1;
    const i = gb.ratio * dir; // işaretli toplam oran
    const eta = gb.efficiency;
    const nMotor = Math.abs(radSToRpm(this.ww * i));
    // Pedal → motor torku. Fren pedalı önce rejeneratif freni kullanır, yetmeyen kısmı sürtünme freni karşılar.
    let Tm;
    let brakeLeft = Tbw;
    this.limiting = false;
    if (this.gear === 'P' || this.gear === 'N' || !this.running) {
      Tm = 0;
      if (this.gear === 'P') brakeLeft += 20000; // park kilidi
    } else if (this.throttle > 0.001) {
      // yön, i'nin işaretinde; en yüksek devirde yumuşak sınırlama
      const fLim = revLimitFactor(nMotor, m.maxRpm);
      Tm = commandedTorque(m, nMotor, Math.min(this.throttle, this.tcs ? this.tcsFactor : 1)) * fLim;
      this.limiting = fLim < 0.97;
    }
    else {
      const regenLim = regenTorqueLimit(m, nMotor);
      let want = 0;
      if (this.brake > 0) want = (this.brake * BRAKE_MAX_G * this.veh.mass * G * r * brakeShareDrive(this.veh)) / Math.abs(i);
      else if (this.onePedal) want = 0.35 * regenLim;
      const Treg = Math.min(regenLim, want);
      Tm = Math.abs(this.ww) > 0.05 ? -Math.sign(this.ww * i) * Treg : 0;
      if (this.brake > 0) brakeLeft = Math.max(0, Tbw - Treg * Math.abs(i));
    }
    this.Te = Tm;
    const Jeq = this.Jw + m.inertia * i * i;
    const Tw = Tm * i * (Tm * i * this.ww >= 0 ? eta : 1 / eta);
    let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
    wwNew = this.applyWheelBrake(wwNew, brakeLeft, Jeq);
    this.ww = wwNew;
    this.we = wwNew * i;
    this.win = this.we;
    const wm = Math.abs(this.we);
    const active = Math.abs(Tm) > 0.5 || wm > 1;
    const pMech = Tm * this.we;
    this.pBattery = pMech + (active ? motorLosses(m, Tm, radSToRpm(wm)).total : 0);
    this.energyWh += (this.pBattery * H) / 3600;
    this.locked = true;
    this.clutchTorque = Tm;
  }

  // Otomatik şanzıman: motor → tork konvertörü (+ kilitleme kavraması) → planet seti → son tahrik
  substepAuto(Fx, dFdw, Tbw, aMax) {
    const r = this.rw;
    const Je = this.engine.inertia;
    const Jt = this.Jt;
    const eta = this.gb.efficiency;
    const Te = this.engineTorque(this.we, aMax);
    this.Te = Te;
    const i = this.auto.effectiveRatio();
    let Tcl = 0;
    if (i === 0) {
      // P veya N: tekerlek şanzımandan ayrık (P'de park mandalı çıkışı kilitler)
      const Tpark = this.auto.selector === 'P' ? 20000 : 0;
      let wwNew = this.ww + (H * (-r * Fx)) / (this.Jw + H * r * dFdw);
      this.ww = this.applyWheelBrake(wwNew, Tbw + Tpark, this.Jw);
      const ct = converterTorques(this.conv, radSToRpm(this.we), radSToRpm(this.wt));
      this.we += (H * (Te - ct.pump)) / Je;
      const drag = 0.8 * Math.sign(this.wt);
      this.wt += (H * (ct.turbine - drag)) / Jt;
      this.tccLocked = false;
      this.convState = ct;
    } else if (this.tccLocked) {
      const Jeq = this.Jw + (Je + Jt) * i * i;
      const Tw = Te * i * (Te * i * this.ww >= 0 ? eta : 1 / eta);
      let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jeq + H * r * dFdw);
      wwNew = this.applyWheelBrake(wwNew, Tbw, Jeq);
      const dww = (wwNew - this.ww) / H;
      Tcl = Te - Je * i * dww;
      this.ww = wwNew;
      this.we = wwNew * i;
      this.wt = this.we;
      if (Math.abs(Tcl) > this.tccCap) this.tccLocked = false;
      this.convState = { pump: 0, turbine: 0, sr: 1, tr: 1, eff: 1, locked: true };
    } else {
      this.wt = this.ww * i;
      const ct = converterTorques(this.conv, radSToRpm(this.we), radSToRpm(this.wt));
      const dw = this.we - this.wt;
      const Ttcc = this.tccCap > 1 ? this.tccCap * Math.sign(dw) : 0;
      const Tp = ct.pump + Ttcc;
      const Tt = ct.turbine + Ttcc;
      const weNew = this.we + (H * (Te - Tp)) / Je;
      const Jside = this.Jw + Jt * i * i;
      const Tw = Tt * i * (Tt * i * this.ww >= 0 ? eta : 1 / eta);
      let wwNew = this.ww + (H * (Tw - r * Fx)) / (Jside + H * r * dFdw);
      wwNew = this.applyWheelBrake(wwNew, Tbw, Jside);
      const dwNew = weNew - wwNew * i;
      if (this.tccCap > 1 && (Math.sign(dwNew) !== Math.sign(dw) || Math.abs(dwNew) < 1)) {
        const Jref = Jside / (i * i);
        const wm = (Je * weNew + Jref * wwNew * i) / (Je + Jref);
        this.we = wm;
        this.ww = wm / i;
        this.tccLocked = true;
      } else {
        this.we = weNew;
        this.ww = wwNew;
      }
      this.wt = this.ww * i;
      Tcl = Tt;
      this.convState = ct;
    }
    this.win = this.wt;
    this.clutchTorque = Tcl;
    this.locked = this.tccLocked;
    if (!this.running && !this.crank && Math.abs(this.we) < 1) { this.we = 0; if (this.gear === 'N' || !this.locked) this.win = Math.abs(this.win) < 1 ? 0 : this.win; }
    if (this.running && this.igniteGrace <= 0 && radSToRpm(this.we) < STALL_RPM) {
      this.running = false;
      this.message('Motor stop etti!', 'danger');
    }
  }

  postStep(dt) {
    // Uyarı göstergesi titremesin: sınırlayıcı devreye girince en az 1,2 s görünür kalır
    if (this.limiting) this.limiterHold = 1.2;
    else this.limiterHold = Math.max(0, (this.limiterHold || 0) - dt);
    this.limiterShown = this.limiterHold > 0;
    this.aFilt = approach(this.aFilt, this.accel, 0.15, dt);
    const kmh = this.v * 3.6;
    const t = this.timer;
    if (t.state === 'idle' && Math.abs(kmh) < 0.5 && this.throttle > 0.05) { t.state = 'armed'; }
    if (t.state === 'armed' && kmh >= 0.5) { t.state = 'run'; t.t0 = this.time; }
    if (t.state === 'armed' && this.throttle <= 0.05 && Math.abs(kmh) < 0.5) t.state = 'idle';
    if (t.state === 'run' && kmh >= 100) { t.state = 'done'; t.result = this.time - t.t0; }
    if (t.state === 'run' && kmh < 0.3) t.state = 'idle';
    if (t.state === 'done' && Math.abs(kmh) < 0.5) t.state = 'idle';
    if (this.isEV) this.soc = clamp(0.8 - this.energyWh / 1000 / this.engine.batteryKwh, 0, 1);
  }

  // Ekran için özet
  snapshot() {
    const veh = this.veh;
    const loads = this.lastLoads || axleLoads(veh, 0, this.grade);
    const iTot = this.gear === 'N' || this.gear === 'P' ? 0 : this.currentTotalRatio();
    const Te = this.Te || 0;
    const rpm = this.rpm;
    return {
      time: this.time,
      kmh: this.v * 3.6,
      v: this.v,
      rpm,
      running: this.running,
      gear: this.gear,
      shift: this.shift,
      locked: this.locked,
      clutchEngagement: this.isEV ? 1 : clutchEngagement(this.clutch),
      clutchTorque: this.clutchTorque || 0,
      clutchCap: this.clutchCapNow || 0,
      inputRpm: radSToRpm(this.win),
      wheelRpm: radSToRpm(this.ww),
      outputRpm: radSToRpm(this.ww * (this.isEV ? 1 : this.isAuto ? this.auto.fd : finalDriveRatio(this.gb))),
      engineTorque: Te,
      enginePower: powerKw(Te, rpm),
      totalRatio: iTot,
      wheelTorque: (this.lastFx || 0) * this.rw,
      tractionForce: this.lastFx || 0,
      tractionLimit: this.mu * (veh.mu || 1) * loads.drive,
      slip: this.lastSlip || 0,
      accel: this.aFilt,
      resistance: this.lastFres || 0,
      aero: aeroDrag(veh, this.v),
      rolling: rollingResistance(veh, this.v, this.grade),
      gradeF: gradeForce(veh, this.grade),
      loads,
      boostBar: this.turbo ? this.turbo.boostBar : 0,
      boostTargetBar: this.turbo ? this.turbo.target / 1e5 : 0,
      load: this.loadCmd || 0,
      cut: this.limiterShown,
      limiting: !!this.limiting,
      distance: this.distance,
      timer: this.timer,
      messages: this.messages,
      pBattery: this.pBattery || 0,
      soc: this.soc,
      emTorque: this.emTorque || 0,
      hybrid: !!this.engine.hybrid,
      tcsActive: this.tcsActive,
      engineState: this.engineState,
      turbineRpm: this.isAuto ? radSToRpm(this.wt) : 0,
      conv: this.convState || null,
      tccLocked: !!this.tccLocked,
      tccCap: this.tccCap || 0,
    };
  }
}
