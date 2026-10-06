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
