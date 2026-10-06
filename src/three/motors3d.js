// Motor türüne göre doğru 3D modeli seçer: içten yanmalı (sıra/V/W/boxer), Wankel, elektrik, hibrit.
import { THREE } from './viewer.js';
import { buildEngine3D } from './engine3d.js';
import { buildWankel3D } from './wankel3d.js';
import { buildElectric3D, addMotorParts } from './electric3d.js';

export function buildMotor3D(e, opts = {}) {
  if (e.type === 'electric') return buildElectric3D(e, opts);
  if (e.type === 'wankel') return buildWankel3D(e, opts);
  if (e.hybrid) return buildHybrid3D(e, opts);
  return buildEngine3D(e, opts);
}

// Paralel hibrit: benzinli motor + volan arkasında ince "pankek" elektrik motoru + inverter + yüksek gerilim bataryası
export function buildHybrid3D(e, opts = {}) {
  return buildEngine3D(e, {
    ...opts,
    extra(M, { d, xMin, flyR, webT }) {
      const x = xMin - webT - 26 - 62;
      const mot = addMotorParts(M, { x, Rso: flyR * 0.95, Rsi: flyR * 0.62, L: 46, slots: 24, polePairs: 8, prefix: 'em_' });
      const inv = M.part('em_inv', 'Hibrit inverteri', 'Batarya doğru akımını elektrik motoru için 3 faz alternatif akıma çevirir; frenlemede ters yönde çalışıp bataryayı şarj eder.', [0, 140, 0]);
      inv.add(new THREE.BoxGeometry(110, 60, 140), 'aluDark', { pos: [x, flyR + 60, 0] });
      const bat = M.part('em_bat', `Yüksek gerilim bataryası (${e.hybrid.batteryKwh} kWh)`, `${e.hybrid.batteryV} V lityum-iyon hücre paketi. Elektrik motoruna enerji verir, rejeneratif frende dolar.`, [0, -60, 160], { ghost: 0.5 });
      const bz = d.B * 2.4;
      bat.add(new THREE.BoxGeometry(260, 90, 160), 'blue', { pos: [x + 80, -d.r - 120, bz] });
      const cells = M.part('em_cells', 'Batarya hücreleri', 'Seri bağlı silindirik hücreler; toplam gerilim hücre gerilimlerinin toplamıdır.', [0, -60, 200]);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) cells.add(new THREE.CylinderGeometry(9, 9, 70, 10), 'steel', { pos: [x - 25 + i * 30, -d.r - 120, bz - 50 + j * 33] });
      return ({ theta, load, running }) => {
        const th = (theta * Math.PI) / 180;
        mot.rg.rotation.x = th;
        mot.shG.rotation.x = th;
        const amp = running ? 0.25 + 0.9 * load : 0;
        const te = th * 8;
        mot.phases.forEach((p, i) => { p.mats.copper.emissiveIntensity = amp * Math.abs(Math.cos(te - (i * 2 * Math.PI) / 3)); });
      };
    },
  });
}
