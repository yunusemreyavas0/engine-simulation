// Park oyunu mantığı (DOM'suz): senaryolar, düşük hızda bisiklet modeli, çarpışma sayımı, park sensörü ve başarı koşulu.
// Başarı: araç gövdesinin 4 köşesi yuvanın içinde, yön açısı toleransta, ~1 s durmuş ve o an çarpışma yok → "Tebrikler!"
import { Powertrain } from '../vehicle/powertrain.js';
import { bicycleStep, steerLimit, carBox, boxCorners, boxesOverlap, boxDistance, pointInBox, angleDiff, CAR_DIMS } from './physics.js';
import { carDimsFor } from '../../data/carStyles.js';
import { applyClutch, requestShift, countdownStep, countdownText } from './controls.js';

const D2R = Math.PI / 180;
export const HOLD_TIME = 1.0; // durma süresi [s]
export const STOP_SPEED = 0.12; // "durmuş" sayılan hız [m/s]

const car = (cx, cy, psiDeg, color = 0x8a8f99) => ({ kind: 'car', cx, cy, hw: 0.93, hl: 2.2, psi: psiDeg * D2R, color });
const wall = (cx, cy, hw, hl, psiDeg = 0, kind = 'wall') => ({ kind, cx, cy, hw, hl, psi: psiDeg * D2R });

// Dik park sırası: yuvalar x > 0 tarafında, aracın burnu +x'e (ψ = 90°) bakar
function perpendicular({ id, level, title, slotW, reverse, desc }) {
  const sy = 22;
  const sx = 5.6;
  const obs = [car(sx, sy - slotW, 90, 0x2f6fd6), car(sx, sy + slotW, reverse ? -90 : 90, 0xe0e4ea), car(sx, sy + 2 * slotW, 90, 0x3a9a5a), car(sx, sy - 2 * slotW, -90, 0xd9a520),
    wall(sx + 3.3, sy, 0.15, 14), wall(-5.2, sy, 0.12, 30, 0, 'curb')];
  return {
    id, level, title, type: reverse ? 'reversePerp' : 'perpendicular', desc,
    start: { x: -1.2, y: reverse ? 4 : 2, psi: 0 },
    slot: { cx: sx, cy: sy, hw: slotW / 2, hl: 2.75, psi: (reverse ? -90 : 90) * D2R },
    headingTol: 9 * D2R, obstacles: obs, lines: true,
  };
}

function parallel({ id, level, title, gap, desc }) {
  const cx = 2.35;
  const y0 = 18;
  const obs = [car(cx, y0 - gap / 2 - 2.25, 0, 0x2b2f35), car(cx, y0 + gap / 2 + 2.25, 0, 0xe0e4ea), car(cx, y0 + gap / 2 + 7.0, 0, 0x6b2fd6),
    wall(cx + 1.55, y0, 0.12, 30, 0, 'curb'), wall(cx + 4.0, y0, 0.2, 30)];
  return {
    id, level, title, type: 'parallel', desc,
    start: { x: -0.4, y: y0 + gap / 2 + 3.2, psi: 0 },
    slot: { cx, cy: y0, hw: 1.2, hl: gap / 2, psi: 0 },
    headingTol: 7 * D2R, obstacles: obs, lines: true,
  };
}

function angled({ id, level, title, desc }) {
  const a = 45;
  const sx = 4.6;
  const sy = 22;
  const step = 2.7 / Math.sin(a * D2R);
  const obs = [car(sx, sy - step, a, 0x2f6fd6), car(sx, sy + step, a, 0xd9a520), car(sx, sy + 2 * step, a, 0x2b2f35), wall(sx + 3.6, sy, 0.15, 16), wall(-5, sy, 0.12, 30, 0, 'curb')];
  return {
    id, level, title, type: 'angled45', desc,
    start: { x: -1.5, y: 2, psi: 0 },
    slot: { cx: sx, cy: sy, hw: 1.35, hl: 2.75, psi: a * D2R },
    headingTol: 10 * D2R, obstacles: obs, lines: true,
  };
}

export const SCENARIOS = [
  perpendicular({ id: 'dik1', level: 1, title: 'Dik park (ileri) — kolay', slotW: 3.0, reverse: false, desc: 'Burnu önde, iki aracın arasındaki geniş yuvaya gir.' }),
  angled({ id: 'capraz1', level: 2, title: '45° çapraz park', desc: 'Çapraz çizgili yuvaya ileri gir; açı 45°.' }),
  parallel({ id: 'paralel1', level: 3, title: 'Paralel park — orta', gap: 7.0, desc: 'Yuvayı geç, geri vitese tak; direksiyonu kırıp geri geri iki araç arasına gir.' }),
  perpendicular({ id: 'dikgeri1', level: 4, title: 'Geri geri dik park', slotW: 2.8, reverse: true, desc: 'Yuvayı geç, geri geri gir: burun koridora bakacak.' }),
  parallel({ id: 'paralel2', level: 5, title: 'Paralel park — zor (dar)', gap: 6.1, desc: 'Daha dar boşluk: birkaç ileri-geri manevra gerekebilir.' }),
  perpendicular({ id: 'dikgeri2', level: 6, title: 'Geri geri dik park — zor (dar yuva)', slotW: 2.5, reverse: true, desc: 'Dar yuva, iki yanda araç var.' }),
];

export class ParkingGame {
  constructor({ engine, gearbox, vehicle, scenario = SCENARIOS[0], autoClutch = true } = {}) {
    this.cfg = { engine, gearbox, vehicle, autoClutch };
    this.load(scenario);
  }

  load(scenario) {
    const { engine, gearbox, vehicle } = this.cfg;
    this.sc = scenario;
    this.pt = new Powertrain({ engine, gearbox, vehicle, engineOn: false });
    this.dims = vehicle ? carDimsFor(vehicle) : CAR_DIMS;
    this.pose = { ...scenario.start };
    this.lastFree = { ...this.pose };
    this.delta = 0;
    this.state = 'ready'; // ready → countdown → run → success
    this.cd = 0;
    this.time = 0;
    this.collisions = 0;
    this.colliding = false;
    this.hold = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, clutch: 0 };
    this.autoShiftT = 0;
    this.sensor = Infinity;
    this.result = null;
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

  get countdownText() { return countdownText(this); }

  box() { return carBox(this.pose, this.dims); }

  // Yuva içinde mi ve açı toleransta mı?
  parkedCheck() {
    const b = this.box();
    const s = this.sc.slot;
    const inside = boxCorners(b).every(c => pointInBox(c, s, 0.02));
    const herr = Math.abs(angleDiff(this.pose.psi, s.psi));
    return { inside, angleOk: herr <= this.sc.headingTol, herr };
  }

  step(dt) {
    if (this.state === 'paused') return;
    const pt = this.pt;
    const inp = this.input;
    if (this.state === 'countdown' && countdownStep(this, dt) && pt.isAuto) this.shift('D');
    const live = this.state === 'run';
    pt.throttle = live ? inp.throttle * 0.6 : 0; // park hızında yumuşak gaz
    pt.brake = live ? inp.brake : 0.6;
    applyClutch(pt, inp, this, this.cfg.autoClutch, dt);
    pt.step(dt);
    // Direksiyon: düşük hızda tam kilit (≈34°); bırakınca yavaşça ortalanır
    const sens = this.steerSens || 1; // direksiyon hassasiyeti (kullanıcı ayarı)
    const lim = steerLimit(Math.abs(pt.v), 34, 9 * sens);
    const target = (live ? inp.steer : 0) * lim;
    const rate = (Math.abs(inp.steer) > 0.05 ? 0.9 : 0.5) * sens * dt;
    this.delta += Math.max(-rate, Math.min(rate, target - this.delta));
    const next = bicycleStep(this.pose, pt.v, this.delta, this.dims.wheelbase, dt);
    // Çarpışma: hareketi geri al, aracı durdur, sayacı artır (temas başına bir kez)
    const nb = carBox(next, this.dims);
    const hit = this.sc.obstacles.some(o => boxesOverlap(nb, o));
    if (hit) {
      if (!this.colliding && live) this.collisions++;
      this.colliding = true;
      pt.haltVehicle();
      this.pose = { ...this.lastFree };
    } else {
      this.pose = next;
      this.lastFree = { ...next };
      this.colliding = false;
    }
    if (live) this.time += dt;
    // Park sensörü: en yakın engel mesafesi
    const b = this.box();
    this.sensor = Math.min(...this.sc.obstacles.map(o => boxDistance(b, o)));
    // Başarı koşulu
    if (live) {
      const pc = this.parkedCheck();
      const still = Math.abs(pt.v) < STOP_SPEED;
      if (pc.inside && pc.angleOk && still && !this.colliding) this.hold += dt; else this.hold = 0;
      this.parkState = pc;
      if (this.hold >= HOLD_TIME) {
        this.state = 'success';
        this.result = { time: this.time, collisions: this.collisions, angleErrDeg: (pc.herr * 180) / Math.PI };
      }
    }
  }

  shift(target) {
    return requestShift(this.pt, target, this, this.cfg.autoClutch);
  }

  // Sensör bip aralığı [s] (null: sessiz). 1,5 m'den başlar, 0,3 m'de sürekli ses
  beepInterval() {
    const d = this.sensor;
    if (!(d < 1.5)) return null;
    if (d < 0.3) return 0;
    return 0.08 + (d - 0.3) * 0.5;
  }
}
