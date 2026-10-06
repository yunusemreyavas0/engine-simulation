// Sürüş oyunu mantığı (DOM'suz): 3 şeritli sonsuz yol + sağda boş emniyet şeridi, trafik, çarpışma, skor, geri sayım.
// Boyuna hareket gerçek simülasyondan (Powertrain: tork eğrisi, vites oranları, marş, devir sınırlayıcı) gelir;
// yanal hareket bisiklet modeliyle (hıza duyarlı direksiyon sınırı) hesaplanır.
import { Powertrain } from '../vehicle/powertrain.js';
import { bicycleStep, steerLimit, carBox, boxesOverlap, rng, CAR_DIMS } from './physics.js';
import { carDimsFor, npcVehicle } from '../../data/carStyles.js';
import { COUNTDOWN, applyClutch, requestShift, countdownStep, countdownText } from './controls.js';

export const LANE_W = 3.6;
export const LANES = [-LANE_W, 0, LANE_W];
export const ROAD_HALF = LANE_W * 1.5; // trafik şeritlerinin yarı genişliği (sol kenar çizgisi = −ROAD_HALF)
// Emniyet şeridi: en sağda, trafiğe kapalı; yalnızca oyuncu girebilir
export const EMERGENCY_W = 3.2;
export const EMERGENCY_X = ROAD_HALF + EMERGENCY_W / 2; // şerit ortası
export const ROAD_RIGHT = ROAD_HALF + EMERGENCY_W; // sağ kenar çizgisi
export const RAIL_L = -(ROAD_HALF + 1.2); // sol bariyer
export const RAIL_R = ROAD_RIGHT + 1.0; // sağ bariyer
export const RAIL_X = ROAD_HALF + 1.2; // (eski ad) sol bariyer uzaklığı
export { COUNTDOWN };

const TRAFFIC_COLORS = [0x2f6fd6, 0xe0e4ea, 0x2b2f35, 0x3a9a5a, 0xd9a520, 0x8a8f99, 0x6b2fd6];

export class DrivingGame {
  constructor({ engine, gearbox, vehicle, seed = 7, autoClutch = true } = {}) {
    this.cfg = { engine, gearbox, vehicle, seed, autoClutch };
    this.steerSens = 1; // direksiyon hassasiyeti (kullanıcı ayarı, 0,4…2)
    this.reset();
  }

  reset() {
    const { engine, gearbox, vehicle, seed } = this.cfg;
    this.pt = new Powertrain({ engine, gearbox, vehicle, engineOn: false });
    this.dims = vehicle ? carDimsFor(vehicle) : CAR_DIMS; // gövde ölçüleri araçla eşleşir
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
    this.crashAnim = null;
    this.input = { throttle: 0, brake: 0, steer: 0, clutch: 0 };
    this.nextId = 1;
    this.autoShiftT = 0;
    // Başlangıç trafiği: yakın ve çoğu yavaş (oyuncu henüz hızlanmadı)
    for (let i = 0; i < 7; i++) this.spawn(35 + i * 32 + this.rand() * 15, i < 4);
  }

  // Trafik aracı: şerit, konum, sabit hız (bazıları yavaş, bazıları hızlı)
  spawn(y, slow = false) {
    const lane = Math.floor(this.rand() * 3);
    for (const t of this.traffic) if (t.lane === lane && Math.abs(t.y - y) < 22) return null;
    const fast = !slow && this.rand() < 0.35;
    const v = (fast ? 105 + this.rand() * 40 : slow ? 35 + this.rand() * 35 : 45 + this.rand() * 45) / 3.6;
    const id = this.nextId++;
    const dims = carDimsFor(npcVehicle(id)); // görünümle aynı ölçü
    const car = { id, lane, x: LANES[lane], y, v, len: dims.length, width: dims.width, color: TRAFFIC_COLORS[Math.floor(this.rand() * TRAFFIC_COLORS.length)], passed: false };
    this.traffic.push(car);
    return car;
  }


  // Duraklat / devam: yalnızca geri sayım veya sürüş sırasında
  get paused() { return this.state === 'paused'; }

  togglePause(force) {
    const want = force === undefined ? this.state !== 'paused' : force;
    if (want && (this.state === 'countdown' || this.state === 'run')) { this.prevState = this.state; this.state = 'paused'; }
    else if (!want && this.state === 'paused') this.state = this.prevState || 'run';
    return this.state === 'paused';
  }

  start() {
    if (this.state !== 'ready') return;
    this.state = 'countdown';
    this.cd = 0;
    if (this.pt.engineState === 'off') this.pt.startEngine();
  }

  get countdownText() {
    return countdownText(this);
  }

  playerBox() {
    return carBox(this.pose, this.dims);
  }

  trafficBox(t) {
    return { cx: t.x, cy: t.y, hw: t.width / 2, hl: t.len / 2, psi: 0 };
  }

  step(dt) {
    if (this.state === 'paused') return;
    const pt = this.pt;
    const inp = this.input;
    if (this.state === 'countdown' && countdownStep(this, dt) && pt.isAuto) pt.requestSelector('D');
    const live = this.state === 'run';
    pt.throttle = live ? inp.throttle : 0;
    pt.brake = live ? inp.brake : this.state === 'crash' ? 1 : 0.3;
    // Manuel + otomatik debriyaj yardımı: kalkışta santrifüj kavrama gibi devirle kavrar, vites değişiminde ayrılır
    applyClutch(pt, inp, this, this.cfg.autoClutch, dt);
    pt.step(dt);
    // Yanal: bisiklet modeli
    const v = pt.v;
    const sens = this.steerSens;
    const lim = steerLimit(Math.abs(v), 30, 7 * sens); // hassasiyet: yüksek hızdaki sınır gevşer
    const target = (live ? inp.steer : 0) * lim;
    const rate = 1.6 * sens * dt;
    this.delta += Math.max(-rate, Math.min(rate, target - this.delta));
    this.pose = bicycleStep(this.pose, v, this.delta, this.dims.wheelbase, dt);
    if (this.state === 'crash') this.crashStep(dt);
    // Kendiliğinden düzelme (yön açısını yavaşça yola hizala; oyun hissi)
    if (live && Math.abs(inp.steer) < 0.05) this.pose.psi *= Math.exp(-dt * 0.8 * Math.min(1, Math.abs(v) / 10));
    this.time += dt;
    // Trafik
    if (live) for (const t of this.traffic) t.y += t.v * dt; // geri sayımda trafik bekler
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
      if (boxesOverlap(pb, this.trafficBox(t))) return this.crash(`Trafikteki bir araca çarptın (${Math.round(Math.abs(this.pt.v) * 3.6)} km/h).`, t);
    }
    // Bariyer: araç köşelerinden biri bariyeri geçtiyse
    const hw = Math.abs(pb.hw * Math.cos(pb.psi)) + Math.abs(pb.hl * Math.sin(pb.psi));
    if (pb.cx - hw < RAIL_L) return this.crash('Yol kenarındaki bariyere çarptın.', null, 1);
    if (pb.cx + hw > RAIL_R) return this.crash('Yol kenarındaki bariyere çarptın.', null, -1);
    return false;
  }

  // Çarpışma: motor stop eder, araç kalan hızla savrulur (≈ 2 s sönümlü kayma + dönme); çarpılan araç da itilir
  crash(msg, hit = null, railSide = 0) {
    const v = this.pt.v;
    const kmh = Math.abs(v) * 3.6;
    this.state = 'crash';
    const side = hit ? (this.pose.x >= hit.x ? 1 : -1) : railSide; // itilme yönü (x)
    const sp = Math.min(1, Math.abs(v) / 35);
    const turn = (hit ? -side : railSide) || 1;
    this.crashAnim = { t: 0, vx: side * (0.8 + 4.5 * sp), vy: v * (hit ? 0.25 : 0.6), w: turn * (0.6 + 3.2 * sp) };
    if (hit) {
      hit.vx = -side * (0.6 + 3 * sp);
      hit.w = side * (0.5 + 2.5 * sp);
      hit.psi = 0;
      hit.v = hit.v + Math.max(0, v - hit.v) * 0.5; // momentum aktarımı (kabaca)
    }
    const pb = this.playerBox();
    const front = { x: pb.cx + Math.sin(this.pose.psi) * pb.hl, y: pb.cy + Math.cos(this.pose.psi) * pb.hl };
    this.crashInfo = {
      msg, kmh, score: this.score, distance: this.pose.y,
      intensity: Math.min(1, 0.25 + kmh / 120),
      point: hit ? { x: (front.x + hit.x) / 2, y: Math.min(front.y, hit.y - hit.len / 2) } : { x: railSide > 0 ? RAIL_L : RAIL_R, y: front.y },
      hitColor: hit ? hit.color : 0xb5bdc6,
      hitId: hit ? hit.id : null,
    };
    this.pt.stopEngine(); // motor stop eder: "Çarptın!" sonrası motor sesi kesilir
    this.pt.haltVehicle();
    return true;
  }

  // Çarpışma sonrası savrulma (görsel; fizik dışı basit sönümlü hareket)
  crashStep(dt) {
    const a = this.crashAnim;
    if (!a || a.t > 2.2) return;
    a.t += dt;
    const d = Math.exp(-dt * 2.0);
    this.pose = { x: this.pose.x + a.vx * dt, y: this.pose.y + a.vy * dt, psi: this.pose.psi + a.w * dt };
    a.vx *= d; a.vy *= d; a.w *= d;
    // bariyerin içinde kal
    const lim = this.dims.width / 2 + 0.1;
    this.pose.x = Math.max(RAIL_L + lim, Math.min(RAIL_R - lim, this.pose.x));
    for (const t of this.traffic) {
      if (t.w === undefined) continue;
      t.x += t.vx * dt; t.psi += t.w * dt; t.y += t.v * dt * 0.3;
      t.vx *= d; t.w *= d; t.v *= d;
    }
  }

  // Vites isteği (manuel): otomatik debriyaj yardımı açıkken debriyajı kısa süre ayırır
  shift(target) {
    return requestShift(this.pt, target, this, this.cfg.autoClutch);
  }
}
