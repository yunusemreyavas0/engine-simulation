// Oyun HUD'u için modern devir göstergesi (küçük, göz yormayan): ilerleme yayı, ölçek, kırmızı bölge, vites değiştir ışığı.
const TAU = Math.PI * 2;

export function drawGameTach(ctx, S, { rpm = 0, maxRpm = 7000, redline = 6500, running = true, ev = false } = {}) {
  const cx = S / 2;
  const cy = S / 2 + S * 0.03;
  const R = S * 0.44;
  const a0 = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const mk = Math.ceil(maxRpm / 1000);
  const max = mk * 1000;
  const ang = v => a0 + (Math.max(0, Math.min(max, v)) / max) * sweep;
  ctx.save();
  // zemin
  const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.08);
  g.addColorStop(0, 'rgba(22,28,38,0.82)');
  g.addColorStop(1, 'rgba(8,11,16,0.7)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, TAU); ctx.fill();
  // ölçek yayı
  ctx.lineCap = 'round';
  ctx.lineWidth = S * 0.035;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, a0, a0 + sweep); ctx.stroke();
  if (!ev && redline) {
    ctx.strokeStyle = 'rgba(255,70,60,0.85)';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, ang(redline), a0 + sweep); ctx.stroke();
  }
  // ilerleme yayı (renk devirle maviden turuncuya)
  const f = Math.min(1, rpm / max);
  if (running && rpm > 10) {
    const pg = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
    pg.addColorStop(0, '#3fa9ff');
    pg.addColorStop(0.6, '#7ee0c3');
    pg.addColorStop(1, '#ffb347');
    ctx.strokeStyle = pg;
    ctx.shadowColor = 'rgba(80,180,255,0.6)';
    ctx.shadowBlur = S * 0.06;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, a0, ang(rpm)); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // çentikler ve sayılar
  ctx.fillStyle = 'rgba(235,242,248,0.9)';
  ctx.font = `600 ${Math.round(S * 0.085)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = mk > 10 ? 2 : 1;
  for (let k = 0; k <= mk; k++) {
    const a = ang(k * 1000);
    ctx.strokeStyle = k * 1000 >= redline && !ev ? 'rgba(255,90,80,0.95)' : 'rgba(235,242,248,0.75)';
    ctx.lineWidth = S * 0.012;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.72, cy + Math.sin(a) * R * 0.72);
    ctx.lineTo(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78);
    ctx.stroke();
    if (k % step === 0) ctx.fillText(String(ev ? k : k), cx + Math.cos(a) * R * 0.58, cy + Math.sin(a) * R * 0.58);
  }
  // ibre
  const an = ang(running ? rpm : 0);
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = S * 0.02;
  ctx.beginPath(); ctx.moveTo(cx - Math.cos(an) * R * 0.1, cy - Math.sin(an) * R * 0.1); ctx.lineTo(cx + Math.cos(an) * R * 0.8, cy + Math.sin(an) * R * 0.8); ctx.stroke();
  ctx.fillStyle = '#e6edf3';
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.035, 0, TAU); ctx.fill();
  // dijital değer
  ctx.fillStyle = '#f2f5f8';
  ctx.font = `800 ${Math.round(S * 0.12)}px system-ui, sans-serif`;
  ctx.fillText(running ? Math.round(rpm).toLocaleString('tr-TR') : '—', cx, cy + R * 0.3);
  ctx.fillStyle = 'rgba(200,210,220,0.75)';
  ctx.font = `${Math.round(S * 0.07)}px system-ui, sans-serif`;
  ctx.fillText(running ? 'd/dk' : 'KAPALI', cx, cy + R * 0.52);
  // vites değiştir ışığı
  if (!ev && running && redline && rpm > redline - 450) {
    ctx.fillStyle = rpm > redline - 150 ? '#ff3b30' : '#ffcc00';
    ctx.beginPath(); ctx.arc(cx, cy - R * 0.32, S * 0.045, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
