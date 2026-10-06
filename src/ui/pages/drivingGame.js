// 4. menü: Sürüş Oyunu — 3D, üst-arka kamera, 3 şeritli sonsuz yol, trafik, çarpışma, skor.
// Motor/şanzıman seçimi gerçek simülasyona (Powertrain) bağlıdır: tork eğrisi, oranlar, marş, devir sınırlayıcı, ses.
import { h } from '../../core/dom.js';
import { fmt } from '../../core/format.js';
import { rich } from '../../../data/glossary.js';
import { pageHeader, card, shouldIgnoreKey } from '../components.js';
import { gameSetup, gameHud, touchControls, gearLabel, pauseUi, gameOptions, gameOpts } from '../gameUi.js';
import { DrivingGame } from '../../game/driving.js';
import { DriveWorld } from '../../three/gameScene.js';
import { feedPowertrain, silenceSound, crashSound } from '../soundControl.js';
import { viewModePref, qualityPref } from '../view3d.js';

let best = 0;
try { best = Number(window.localStorage.getItem('mss-drive-best')) || 0; } catch { /* yok say */ }

export function createDrivingGamePage() {
  const ui = {};
  let game = null;
  let world = null;
  let failed = false;
  const keys = { gas: 0, brake: 0, left: 0, right: 0, clutch: 0 };
  const touch = { gas: 0, brakeT: 0, left: 0, right: 0 };
  let keyDown = null;
  let keyUp = null;
  let steerS = 0;

  function mount(root) {
    root.appendChild(pageHeader({
      crumbs: 'Oyun', title: 'Sürüş Oyunu',
      desc: 'Seçtiğin motor ve şanzımanla 3 şeritli yolda sür. Hız ve ivme gerçek simülasyondan gelir: tork eğrisi, vites oranları, devir sınırlayıcı ve motor sesi.',
    }));
    ui.setup = gameSetup({ onStart: cfg => newGame(cfg, true) });
    root.appendChild(ui.setupCard = card({ title: 'Kurulum' }, ui.setup.el,
      gameOptions(o => { if (world) world.setTime(o.time); }),
      h('p', { class: 'game-keys', html: rich(
        '<kbd>Esc</kbd> duraklat/devam · <kbd>↑</kbd>/<kbd>W</kbd> gaz · <kbd>↓</kbd>/<kbd>S</kbd> fren · <kbd>←</kbd>/<kbd>→</kbd> direksiyon · <kbd>K</kbd> marş · ' +
        'Manuel: <kbd>1</kbd>–<kbd>5</kbd>, <kbd>R</kbd>, <kbd>N</kbd>, <kbd>C</kbd> debriyaj · Otomatik: <kbd>D</kbd>, <kbd>R</kbd>, <kbd>N</kbd>, <kbd>P</kbd> · ' +
        '<kbd>Boşluk</kbd>/<kbd>Enter</kbd> başla / yeniden başla. Trafiğe ve bariyerlere çarpma! En sağdaki emniyet şeridi boştur (yalnızca sen).') })));
    ui.stage = h('div', { class: 'game-stage' });
    ui.hud = gameHud();
    ui.stage.appendChild(ui.hud.el);
    ui.pause = pauseUi({
      onToggle: v => togglePause(v),
      onRestart: () => newGame(ui.setup.config(), true),
      onSetup: () => { togglePause(true); ui.setupCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    });
    ui.stage.appendChild(ui.pause.btn);
    ui.stage.appendChild(ui.pause.menu);
    ui.vis = () => { if (document.hidden && game) togglePause(true); };
    document.addEventListener('visibilitychange', ui.vis);
    ui.restart = h('button', { type: 'button', class: 'btn primary hud-btn' }, '↺ Yeniden başlat');
    ui.restart.addEventListener('click', () => newGame(ui.setup.config(), true));
    let coarse = false;
    try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { /* yok */ }
    if (coarse) ui.stage.appendChild(touchControls(touch));
    root.appendChild(h('section', { class: 'card game-card' }, ui.stage));
    root.appendChild(card({ title: 'Nasıl çalışıyor?' }, h('div', { class: 'info', html: rich(
      'Gaz pedalı motorun [[tork|torkunu]] ister; tork vites ve [[sontahrik|son tahrik]] oranlarıyla çarpılıp tekerleğe gelir. ' +
      'Lastik bunu [[cekis|çekiş kuvvetine]] çevirir; [[aero|hava direnci]] hızla karesiyle arttığı için en yüksek hız bir yerde dengelenir. ' +
      'Direksiyon bir bisiklet modeliyle hesaplanır: dönüş yarıçapı R = L / tan δ (L dingil mesafesi, δ tekerlek açısı). ' +
      'Yüksek hızda direksiyon açısı otomatik olarak sınırlanır (gerçek araçlarda da hızla direksiyon hassasiyeti azalır).') })));
    keyDown = e => onKey(e, true);
    keyUp = e => onKey(e, false);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    newGame(ui.setup.config(), false);
    void viewModePref;
  }

  function newGame(cfg, autostart) {
    game = new DrivingGame({ ...cfg, seed: Math.floor(Math.random() * 1e6) });
    if (!world && !failed) {
      try {
        world = new DriveWorld(ui.stage, { vehicle: cfg.vehicle, paint: cfg.paint, quality: qualityPref(), time: gameOpts.time });
        world.viewer.canvas.classList.add('game-canvas');
      } catch (err) {
        failed = true;
        ui.hud.message('Bu tarayıcıda 3D (WebGL) kullanılamıyor.', 'show');
        console.warn(err);
      }
    }
    if (world && world.carKey !== `${cfg.vehicle && cfg.vehicle.id}|${cfg.paint}`) world.setCar(cfg.vehicle, cfg.paint);
    if (world) world.snap = true;
    ui.hud.message(autostart ? '' : '<div class="hud-big">Hazır?</div><div>Başla düğmesine veya <kbd>Boşluk</kbd> tuşuna bas.</div>', autostart ? '' : 'show');
    if (ui.pause) ui.pause.set(false);
    if (autostart) game.start();
  }

  function togglePause(v) {
    if (!game) return;
    const p = game.togglePause(v);
    ui.pause.set(p);
    if (p) { silenceSound(); ui.hud.message('', ''); ui.cdShown = true; }
  }

  function onKey(e, down) {
    if (shouldIgnoreKey(e)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (down) { e.preventDefault(); togglePause(); } return; }
    const map = { arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake', arrowleft: 'left', arrowright: 'right', c: 'clutch' };
    if (map[k] !== undefined) { keys[map[k]] = down ? 1 : 0; e.preventDefault(); return; }
    if (!down) return;
    if (game && game.paused && (k === ' ' || k === 'enter')) { e.preventDefault(); togglePause(false); return; }
    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (!game || game.state === 'crash') newGame(ui.setup.config(), true);
      else if (game.state === 'ready') game.start();
      return;
    }
    if (!game) return;
    const pt = game.pt;
    if (k === 'k') { pt.toggleEngine(); return; }
    if (pt.isAuto || pt.isEV) { if (['d', 'r', 'n', 'p'].includes(k)) game.shift(k.toUpperCase()); return; }
    if (['1', '2', '3', '4', '5', 'r', 'n'].includes(k)) game.shift(k.toUpperCase());
  }

  function update(dt) {
    if (!game) return;
    const inp = game.input;
    inp.throttle = Math.max(keys.gas, touch.gas);
    inp.brake = Math.max(keys.brake, touch.brakeT);
    inp.clutch = keys.clutch;
    const want = (keys.right || touch.right ? 1 : 0) - (keys.left || touch.left ? 1 : 0);
    const sens = gameOpts.steerSens || 1;
    game.steerSens = sens;
    steerS += (want - steerS) * Math.min(1, dt * 8 * sens);
    inp.steer = steerS;
    if (game.paused) return;
    game.step(Math.min(dt, 0.05));
    if (game.state !== 'crash') feedPowertrain(game.pt, game.pt.snapshot());
    if (game.state === 'crash' && !ui.crashShown) {
      ui.crashShown = true;
      const ci = game.crashInfo;
      silenceSound(); // motor stop etti: ses hemen kesilir
      crashSound(ci.intensity);
      if (world) world.crashFx(ci.point.x, ci.point.y, ci.hitColor, ci.intensity, ci.kmh / 3.6);
      best = Math.max(best, game.crashInfo.score);
      try { window.localStorage.setItem('mss-drive-best', String(best)); } catch { /* yok say */ }
      ui.hud.message('', '');
    }
    // Sonuç paneli savrulma görüldükten sonra (≈ 1 s) açılır
    if (game.state === 'crash' && !ui.crashMsg && (!game.crashAnim || game.crashAnim.t > 1.0)) {
      ui.crashMsg = true;
      ui.hud.message(`<div class="hud-big crash">Çarptın!</div><div>${game.crashInfo.msg}</div><div>Skor: <b>${game.crashInfo.score}</b> · Mesafe: ${fmt(game.crashInfo.distance / 1000, 2)} km · En iyi: ${best}</div>`, 'show crash');
      ui.hud.center.appendChild(ui.restart);
    }
    if (game.state !== 'crash') { ui.crashShown = false; ui.crashMsg = false; }
  }

  function draw(dt = 1 / 60) {
    if (!game) return;
    const pt = game.pt;
    const cd = game.countdownText;
    if (game.paused) { /* duraklatma menüsü görünür */ } else if (game.state === 'countdown' || (game.state === 'run' && cd)) {
      ui.hud.message(`<div class="hud-big ${cd === 'START' ? 'go' : ''}">${cd}</div>`, 'show');
      ui.cdShown = true;
    } else if (ui.cdShown && game.state === 'run') { ui.hud.message('', ''); ui.cdShown = false; }
    const e = pt.engine;
    ui.hud.update({
      rpm: pt.rpm, maxRpm: e.maxRpm, redline: pt.isEV ? null : e.redline, kmh: pt.v * 3.6, gearLabel: gearLabel(pt), running: pt.running,
      info: `Skor <b>${game.score}</b> · ${fmt(Math.max(0, game.pose.y) / 1000, 2)} km · Geçilen ${game.passed}${pt.limiterShown ? ' · <span class="warn">devir sınırı</span>' : ''}`,
    });
    if (world) { world.sync(game, dt); world.render(); }
  }

  function unmount() {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    document.removeEventListener('visibilitychange', ui.vis);
    if (world) world.dispose();
    world = null;
  }

  return { title: 'Sürüş Oyunu', mount, update, draw, unmount, get game() { return game; }, get world() { return world; } };
}
