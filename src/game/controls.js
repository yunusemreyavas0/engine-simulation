// İki oyunun ortak sürüş kontrolleri (DOM'suz): geri sayım + otomatik marş, debriyaj yardımı, vites isteği.
export const COUNTDOWN = ['3', '2', '1', 'START'];

// Manuel şanzımanda otomatik debriyaj: kalkışta devirle kavrar (santrifüj kavrama gibi), vites değişiminde ayrılır.
// st: { autoShiftT } durum nesnesi (çağıran tutar)
export function applyClutch(pt, input, st, autoClutch, dt) {
  if (pt.isAuto || pt.isEV) return;
  if (!autoClutch) { pt.clutch = input.clutch; return; }
  let c = 0;
  if (st.autoShiftT > 0) { st.autoShiftT -= dt; c = Math.min(1, st.autoShiftT / 0.3); }
  else if (pt.gear !== 'N' && Math.abs(pt.v) < 4) {
    const e = pt.engine;
    c = Math.max(0, Math.min(1, 1 - (pt.rpm - e.idleRpm - 150) / 1300));
    if (input.throttle < 0.05 && Math.abs(pt.v) < 0.5 && input.creep !== true) c = 1;
  }
  // Frenlerken devir rölantiye yaklaşınca debriyaja bas (motor stop etmesin)
  if (st.autoShiftT <= 0 && pt.gear !== 'N' && (input.brake || 0) > 0.1 && input.throttle < 0.05 && pt.rpm < pt.engine.idleRpm + 500) c = 1;
  pt.clutch = Math.max(c, input.clutch);
}

export function requestShift(pt, target, st, autoClutch) {
  if (pt.isEV) return pt.requestEVSelector(target);
  if (pt.isAuto) {
    // Oyunda vites kilidi kolaylığı: seçici değişirken fren basılı sayılır
    const b = pt.brake;
    pt.brake = Math.max(b, 1);
    const r = pt.requestSelector(target);
    pt.brake = b;
    return r;
  }
  if (autoClutch) { st.autoShiftT = 0.65; pt.clutch = 1; }
  return pt.requestGear(target);
}

// Geri sayım adımı: true dönerse START anı
export function countdownStep(game, dt) {
  const pt = game.pt;
  game.cd += dt;
  if (pt.engineState === 'off' && !pt.crank) pt.startEngine();
  if (game.cd >= 3) {
    game.state = 'run';
    game.time = 0;
    return true;
  }
  return false;
}

export function countdownText(game) {
  if (game.state !== 'countdown') return game.state === 'run' && game.time < 0.8 ? 'START' : '';
  return COUNTDOWN[Math.min(3, Math.floor(game.cd))];
}

// Geri viteste mi? (otomatik: seçici, elektrikli/manuel: vites)
export function inReverse(pt) {
  return pt.isAuto ? pt.auto.selector === 'R' : pt.gear === 'R';
}

// Kolay sürüş (park oyunu): ↑ ileri, ↓ geri. Araç dururken ↓ basılıysa R'ye, ↑ basılıysa D/1'e kendiliğinden geçer;
// ters yönde giderken basılan tuş önce fren olur. Dönen değer: { throttle, brake }. g: { pt, time, shift() }
export function arcadeDrive(g, up, down) {
  const pt = g.pt;
  const rev = inReverse(pt);
  const still = Math.abs(pt.v) < 0.25;
  const canShift = (g.time || 0) - (g.arcadeShiftAt ?? -9) > 0.5;
  const fwdGear = pt.isAuto || pt.isEV ? 'D' : '1';
  const want = (target) => { if (still && canShift) { g.arcadeShiftAt = g.time || 0; g.shift(target); } };
  if (down && !rev) { want('R'); return { throttle: 0, brake: down }; }
  if (up && rev) { want(fwdGear); return { throttle: 0, brake: up }; }
  if (down && rev) return { throttle: down, brake: 0 };
  if (up) {
    const neutral = pt.isAuto ? ['P', 'N'].includes(pt.auto.selector) : ['N', 'P'].includes(pt.gear);
    if (neutral) want(fwdGear);
    return { throttle: up, brake: 0 };
  }
  return { throttle: 0, brake: 0 };
}
