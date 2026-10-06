// Sürüş oyunu mantığı (DOM'suz): 3 şeritli sonsuz yol, trafik, çarpışma, skor, geri sayım.
// Boyuna hareket gerçek simülasyondan (Powertrain: tork eğrisi, vites oranları, marş, devir sınırlayıcı) gelir;
// yanal hareket bisiklet modeliyle (hıza duyarlı direksiyon sınırı) hesaplanır.
import { Powertrain } from '../vehicle/powertrain.js';
import { bicycleStep, steerLimit, carBox, boxesOverlap, rng, CAR_DIMS } from './physics.js';

export const LANE_W = 3.6;
export const LANES = [-LANE_W, 0, LANE_W];
export const ROAD_HALF = LANE_W * 1.5; // yol yarı genişliği (kenar çizgileri)
export const RAIL_X = ROAD_HALF + 1.2; // bariyerler
export const COUNTDOWN = ['3', '2', '1', 'START'];

const TRAFFIC_COLORS = [0x2f6fd6, 0xe0e4ea, 0x2b2f35, 0x3a9a5a, 0xd9a520, 0x8a8f99, 0x6b2fd6];

export class DrivingGame {
  constructor({ engine, gearbox, vehicle, seed = 7, autoClutch = true } = {}) {
    this.cfg = { engine, gearbox, vehicle, seed, autoClutch };
    this.reset();
  }

  reset() {
    const { engine, gearbox, vehicle, seed } = this.cfg;
    this.pt = new Powertrain({ engine, gearbox, vehicle, engineOn: false });
    this.rand = rng(seed);
    this.pose = { x: 0, y: 0, psi: 0 };
    this.delta = 0;
    this.state = 'ready'; // ready → countdown → run → crash
    this.cd = 0;
    this.time = 0;
    this.traffic = [];
    this.passed = 0;
    this.score = 0;
    this.crashInfo = null;
    this.input = { throttle: 0, brake: 0, steer: 0, clutch: 0 };
    this.nextId = 1;
    this.autoShiftT = 0;
    for (let i = 0; i < 7; i++) this.spawn(60 + i * 45 + this.rand() * 20);
  }

  // Trafik aracı: şerit, konum, sabit hız (bazıları yavaş, bazıları hızlı)
  spawn(y) {
    const lane = Math.floor(this.rand() * 3);
    for (const t of this.traffic) if (t.lane === lane && Math.abs(t.y - y) < 22) return null;
    const fast = this.rand() < 0.35;
    const v = (fast ? 105 + this.rand() * 40 : 45 + this.rand() * 45) / 3.6;
    const car = { id: this.nextId++, lane, x: LANES[lane], y, v, len: 4.4, width: 1.85, color: TRAFFIC_COLORS[Math.floor(this.rand() * TRAFFIC_COLORS.length)], passed: false };
    this.traffic.push(car);
    return car;
  }

  start() {
    if (this.state !== 'ready') return;
    this.state = 'countdown';
    this.cd = 0;
    if (this.pt.engineState === 'off') this.pt.startEngine();
  }

  get countdownText() {
    if (this.state !== 'countdown') return this.state === 'run' && this.time < 0.8 ? 'START' : '';
    return COUNTDOWN[Math.min(3, Math.floor(this.cd))];
  }

  playerBox() {
    return carBox(this.pose, CAR_DIMS);
  }

  trafficBox(t) {
    return { cx: t.x, cy: t.y, hw: t.width / 2, hl: t.len / 2, psi: 0 };
  }

  step(dt) {
    const pt = this.pt;
    const inp = this.input;
    if (this.state === 'countdown') {
      this.cd += dt;
      if (pt.engineState === 'off' && !pt.crank) pt.startEngine();
      if (this.cd >= 3) {
        this.state = 'run';
        this.time = 0;
        if (pt.isAuto) pt.requestSelector('D');
      }
    }
    const live = this.state === 'run';
    pt.throttle = live ? inp.throttle : 0;
    pt.brake = live ? inp.brake : this.state === 'crash' ? 1 : 0.3;
    // Manuel + otomatik debriyaj yardımı: kalkışta santrifüj kavrama gibi devirle kavrar, vites değişiminde ayrılır
    if (!pt.isAuto && !pt.isEV) {
      if (this.cfg.autoClutch) {
        let c = 0;
        if (this.autoShiftT > 0) { this.autoShiftT -= dt; c = Math.min(1, this.autoShiftT / 0.3); }
        else if (pt.gear !== 'N' && Math.abs(pt.v) < 4) {
          const e = pt.engine;
          c = Math.max(0, Math.min(1, 1 - (pt.rpm - e.idleRpm - 150) / 1300));
          if (inp.throttle < 0.05 && Math.abs(pt.v) < 0.5) c = 1;
        }
        pt.clutch = Math.max(c, inp.clutch);
      } else pt.clutch = inp.clutch;
    }
    pt.step(dt);
    // Yanal: bisiklet modeli
    const v = pt.v;
    const lim = steerLimit(Math.abs(v), 30, 7);
    const target = (live ? inp.steer : 0) * lim;
    const rate = 1.6 * dt;
    this.delta += Math.max(-rate, Math.min(rate, target - this.delta));
    this.pose = bicycleStep(this.pose, v, this.delta, CAR_DIMS.wheelbase, dt);
    // Kendiliğinden düzelme (yön açısını yavaşça yola hizala; oyun hissi)
    if (live && Math.abs(inp.steer) < 0.05) this.pose.psi *= Math.exp(-dt * 0.8 * Math.min(1, Math.abs(v) / 10));
    this.time += dt;
    // Trafik
    for (const t of this.traffic) t.y += t.v * dt;
    const py = this.pose.y;
    this.traffic = this.traffic.filter(t => t.y > py - 80 && t.y < py + 420);
    while (this.traffic.length < 9) {
      const ahead = this.rand() < 0.8;
      const y = ahead ? py + 180 + this.rand() * 220 : py - 70 - this.rand() * 5;
      if (!ahead && Math.abs(v) < 20) break; // arkadan gelen hızlı araçlar yalnızca oyuncu hızlıyken
      this.spawn(y);
    }
    // Trafik araçları önlerindeki araca çarpmasın: yavaşlar
    for (const t of this.traffic) {
      for (const o of this.traffic) if (o !== t && o.lane === t.lane && o.y > t.y && o.y - t.y < 14) t.v = Math.min(t.v, o.v);
    }
    if (live) {
      for (const t of this.traffic) if (!t.passed && t.y < py - 3) { t.passed = true; this.passed++; }
      this.score = Math.max(0, Math.floor(this.pose.y / 10) + this.passed * 25);
      this.checkCrash();
    }
  }

  checkCrash() {
    const pb = this.playerBox();
    for (const t of this.traffic) {
      if (boxesOverlap(pb, this.trafficBox(t))) return this.crash(`Trafikteki bir araca çarptın (${Math.round(Math.abs(this.pt.v) * 3.6)} km/h).`);
    }
    // Bariyer: araç köşelerinden biri bariyeri geçtiyse
    const hw = Math.abs(pb.hw * Math.cos(pb.psi)) + Math.abs(pb.hl * Math.sin(pb.psi));
    if (Math.abs(pb.cx) + hw > RAIL_X) return this.crash('Yol kenarındaki bariyere çarptın.');
    return false;
  }

  crash(msg) {
    this.state = 'crash';
    this.crashInfo = { msg, kmh: Math.abs(this.pt.v) * 3.6, score: this.score, distance: this.pose.y };
    this.pt.haltVehicle();
    return true;
  }

  // Vites isteği (manuel): otomatik debriyaj yardımı açıkken debriyajı kısa süre ayırır
  shift(target) {
    const pt = this.pt;
    if (pt.isAuto || pt.isEV) return pt.isEV ? pt.requestEVSelector(target) : pt.requestSelector(target);
    if (this.cfg.autoClutch) { this.autoShiftT = 0.65; pt.clutch = 1; }
    return pt.requestGear(target);
  }
}
