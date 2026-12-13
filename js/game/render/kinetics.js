const TAU = Math.PI * 2;

// A handful of short-lived arcs at the horizon stay legible even in dense streams.
export function drawFeeding(ctx, run) {
  const h = run.blackHole;
  const age = run.elapsedMs - run.stats.lastSwallowAt;
  const magnet = run.guard && run.elapsedMs < run.guard.until.magnet;
  const rush = magnet || run.rushUntil > run.elapsedMs;
  if (age > 380 && !rush) return;
  const phase = run.elapsedMs / 1000;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const color = rush ? '#f89e37' : '#48cce9';
  const intensity = rush ? 1 : Math.max(0, 1 - age / 380);
  for (let i = 0; i < (rush ? 32 : 12); i++) {
    const t = (i * .618 + phase * (1.75 + (i % 4) * .28)) % 1;
    const angle = i * 2.4 + t * 2.1;
    const radius = h.radius * (1.04 + (1 - t) * (rush ? 1.35 : .55));
    ctx.globalAlpha = intensity * Math.sin(t * Math.PI) * .76;
    ctx.strokeStyle = i % 4 === 0 ? '#fffbd3' : color;
    ctx.lineWidth = (1 + i % 3) / run.camera.zoom;
    ctx.beginPath();
    ctx.arc(0, 0, radius, angle, angle + .04 + .23 * t);
    ctx.stroke();
  }
  ctx.restore();
}
