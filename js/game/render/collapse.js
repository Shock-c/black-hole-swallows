import { clamp } from '../utils/math.js';

export function drawImpact(ctx, run) {
  const impact = (run.collapse && run.collapse.impact) || run.ambush;
  if (!impact || run.crossingMs || run.finished) return;
  const dt = run.elapsedMs - impact.strikesAt;
  if (dt > 430) return;
  const charge = clamp(1 + dt / impact.warningMs, 0, 1);
  const r = impact.radius;
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.globalAlpha = dt < 0 ? 1 : 1 - dt / 430;
  ctx.fillStyle = dt < 0 ? 'rgba(241,72,64,0.19)' : 'rgba(255,106,74,0.42)';
  ctx.strokeStyle = '#ff9475';
  ctx.lineWidth = 3 / run.camera.zoom;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  // The moving ring reaches the fixed boundary at impact.
  ctx.arc(0, 0, r * (dt < 0 ? charge : 1 + dt / 470), 0, Math.PI * 2);
  ctx.strokeStyle = '#ffdcc3';
  ctx.stroke();
  if (dt < 0 && impact === run.ambush) {
    const h = run.blackHole;
    const inside = Math.hypot(h.x - impact.x, h.y - impact.y) <= r;
    ctx.beginPath();
    ctx.arc(h.x - impact.x, h.y - impact.y, 5 / run.camera.zoom, 0, Math.PI * 2);
    ctx.fillStyle = inside ? '#ffbd99' : '#96ffe1';
    ctx.fill();
  }
  ctx.restore();
}
