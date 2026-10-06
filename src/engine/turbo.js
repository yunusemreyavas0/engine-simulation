// Turbo gecikmesi modeli (DOM'suz).
// Türbin hızlanması zaman aldığından şarj basıncı hedefe birinci dereceden gecikmeyle ulaşır:
//   τ_yükselme = 0,15 + 1,2·(1000/n)^1,5 s   (düşük devirde egzoz enerjisi az → daha yavaş)
//   τ_düşme   = 0,15 s (boşaltma valfi)
// Atmosfer basıncına kadar olan kısım (kelebek) anında gelir; sadece 1 barın üstü gecikir.
import { P_ATM, approach } from '../core/math.js';
import { fastManifoldPressure, loadForManifoldPressure, fullLoadTorque, minTorque, mepToTorque } from './torqueModel.js';

export function turboTimeConstant(rpm) {
  return 0.15 + 1.2 * (1000 / Math.max(rpm, 600)) ** 1.5;
}

export class TurboState {
  constructor(engine) {
    this.engine = engine;
    this.boost = 0; // gerçek şarj basıncı (atmosfer üstü) [Pa]
    this.target = 0;
  }

  // Dönen: bu andaki şarj basıncıyla ulaşılabilecek en yüksek yük (0–1)
  update(rpm, load, dt) {
    const e = this.engine;
    if (e.aspiration !== 'turbo') {
      this.boost = Math.max(0, fastManifoldPressure(e, rpm, load) - P_ATM);
      this.target = this.boost;
      return 1;
    }
    const mapTarget = fastManifoldPressure(e, rpm, load);
    this.target = Math.max(0, mapTarget - P_ATM);
    const tau = this.target > this.boost ? turboTimeConstant(rpm) : 0.15;
    this.boost = approach(this.boost, this.target, tau, dt);
    const mapActual = Math.min(mapTarget, P_ATM) + this.boost;
    let aMax = loadForManifoldPressure(e, rpm, Math.max(mapActual, Math.min(mapTarget, 0.98 * P_ATM)));
    if (e.type === 'diesel') {
      // Turbo basıncı olmadan da dizel, atmosferik dizel kadar (≈ 8 bar BMEP) tork verebilir
      const tNA = Math.min(fullLoadTorque(e, rpm), mepToTorque(e, 8e5));
      const tMin = minTorque(e, rpm);
      aMax = Math.max(aMax, (tNA - tMin) / (fullLoadTorque(e, rpm) - tMin));
    }
    return Math.max(aMax, 0);
  }

  get boostBar() {
    return this.boost / 1e5;
  }
}
