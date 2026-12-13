import { SATURN } from '../simulation/saturn.js';
import { clamp } from '../utils/math.js';
import { drawCenteredText } from '../utils/draw.js';

const TAU = Math.PI * 2;
const tilt = -.32;
const tones = ['#ac8661', '#e3c9a2', '#705a51', '#ffe4ac', '#bc9672', '#ddc9ad'];

function orbit(r, a) {
  const x = r * Math.cos(a), y = r * .31 * Math.sin(a);
  return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
}

function rings(ctx, s, start, end, t) {
  // Strands peel in sequence; the missing sector opens towards the black hole.
  ctx.save();
  ctx.rotate(tilt);
  ctx.scale(1, .31);
  const gap = s.ready ? .39 + t * 3.8 : 0;
  for (let band = 0; band < tones.length; band++) {
    ctx.strokeStyle = tones[band];
    ctx.lineWidth = s.radius * (band === 2 ? .019 : .048);
    const r = s.radius * (1.19 + band * .066);
    const a = start + gap * (.52 + .09 * band);
    const b = end - gap * .28;
    if (b <= a) continue;
    ctx.beginPath();
    ctx.arc(0, 0, r, a, b);
    ctx.stroke();
  }
  ctx.restore();
}

function globe(ctx, r) {
  ctx.save();
  ctx.rotate(-.13);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  const base = ctx.createLinearGradient(0, -r, 0, r);
  for (const [p,c] of [[0,'#a88565'],[.19,'#f0d39d'],[.32,'#d5ad7c'],[.46,'#fff0b9'],[.58,'#cb956b'],[.74,'#e4b883'],[1,'#705653']]) base.addColorStop(p,c);
  ctx.fillStyle = base;
  ctx.fillRect(-r,-r,2*r,2*r);
  for (let i = 0; i < 13; i++) {
    const y = r * (-.87 + i * .135);
    ctx.strokeStyle = i % 3 ? 'rgba(89,61,58,.18)' : 'rgba(255,240,202,.48)';
    ctx.lineWidth = r * (.016 + i % 3 * .009);
    ctx.beginPath();
    ctx.moveTo(-r,y);
    ctx.quadraticCurveTo(0,y+r*.17,r,y);
    ctx.stroke();
  }
  const night = ctx.createRadialGradient(-r*.49,-r*.47,0,0,0,r*1.15);
  night.addColorStop(0,'rgba(255,251,199,.34)');
  night.addColorStop(.55,'rgba(55,35,47,.02)');
  night.addColorStop(1,'rgba(32,22,42,.85)');
  ctx.fillStyle = night;
  ctx.fillRect(-r,-r,2*r,2*r);
  ctx.restore();
}

function shard(s, h, i, t) {
  const a = i * 2.399963;
  const [ox,oy] = orbit(s.radius * (1.2 + i % 6 * .066), a);
  const p = clamp((t - (i % 13) * .027) / .52, 0, 1);
  const spin = p * p * 1.85;
  const dx = s.x + ox - h.x, dy = s.y + oy - h.y;
  const k = 1 - p * p;
  return [h.x + k * (dx*Math.cos(spin)-dy*Math.sin(spin)), h.y + k * (dx*Math.sin(spin)+dy*Math.cos(spin)), p];
}

export function drawSaturn(ctx, run) {
  const s = run.saturn;
  if (!s || s.consumed) return;
  const h = run.blackHole;
  const t = (s.captureMs || 0) / SATURN.swallowMs;
  const drag = clamp((t - .39) / .55, 0, 1);
  const pull = drag * drag;
  const bulge = Math.sin(drag * Math.PI);
  ctx.save();
  ctx.translate(s.x,s.y);
  ctx.globalAlpha = Math.max(0, 1 - t * 1.6);
  rings(ctx,s,Math.PI,TAU,t);
  ctx.restore();
  if (drag < 1) {
    ctx.save();
    ctx.translate(s.x + (h.x-s.x)*pull, s.y + (h.y-s.y)*pull);
    const axis = Math.atan2(h.y-s.y,h.x-s.x);
    ctx.rotate(axis);
    ctx.scale((1-pull)*(1+bulge*.9),(1-pull)*(1-bulge*.58));
    ctx.rotate(-axis);
    globe(ctx,s.radius);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(s.x,s.y);
  ctx.globalAlpha = Math.max(0,1-t*1.6);
  rings(ctx,s,0,Math.PI,t);
  ctx.restore();

  // Wide splinters keep the shape of the original ring until they shear into dust.
  if (s.ready) {
    for (let i = 0; i < 19; i++) {
      const a = i * TAU / 19;
      const q = clamp((t - (i % 6) * .052) / .60, 0, 1);
      if (q >= 1 || (t === 0 && i % 6 !== 0)) continue;
      const [ox,oy] = orbit(s.radius * 1.46, a);
      const dx = s.x + ox - h.x, dy = s.y + oy - h.y;
      const theta = q * 1.15, k = 1 - q*q;
      ctx.save();
      ctx.translate(h.x + k*(dx*Math.cos(theta)-dy*Math.sin(theta)), h.y + k*(dx*Math.sin(theta)+dy*Math.cos(theta)));
      ctx.rotate(tilt + q * 3);
      ctx.scale((1 - q) * 1.08, (1 - q) * .34);
      // Re-center this band segment around its midpoint before sending it into orbit.
      const r = s.radius * 1.46;
      ctx.translate(-r*Math.cos(a), -r*Math.sin(a));
      ctx.strokeStyle = i%3 ? '#edc38c' : '#fff2bf';
      ctx.lineWidth = 4.8;
      ctx.beginPath();ctx.arc(0,0,r,a-.115,a+.115);ctx.stroke();
      ctx.restore();
    }
  }
  if (s.captureMs === null) {
    drawCenteredText(ctx, s.ready ? '土星 · 星环已裂开' : '土星', s.x, s.y-s.radius-17, '600 15px sans-serif', '#ffe4b1');
    return;
  }
  for (let i = 0; i < 72; i++) {
    const [x,y,p] = shard(s,h,i,t);
    if (p <= 0 || p >= 1) continue;
    const [tx,ty] = shard(s,h,i,Math.max(0,t-.033));
    ctx.strokeStyle = tones[i%6];
    ctx.lineWidth = (i%5+1)*(1-p*.65);
    ctx.beginPath();
    ctx.moveTo(tx,ty);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle = i%4 ? '#ffe0a3' : '#fff8dc';
    ctx.fillRect(x-1,y-1,2+i%3,2);
  }
}

export function drawSaturnBeacon(ctx, run, viewport) {
  const s=run.saturn;
  if (!s || !s.ready || s.captureMs !== null || run.finished) return;
  drawTargetBeacon(ctx, run.camera, viewport, s, '土星', '#ffe3a0');
}

export function drawTargetBeacon(ctx, c, viewport, s, label, color) {
  const x=(s.x-c.x)*c.zoom, y=(s.y-c.y)*c.zoom;
  const bx=clamp(x,48,viewport.width-48);
  const by=clamp(y,viewport.hudTop+160,viewport.height-90);
  if (bx===x && by===y) return;
  ctx.save();
  ctx.translate(bx,by);
  ctx.rotate(Math.atan2(y-by,x-bx));
  ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-5,-6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();
  ctx.restore();
  drawCenteredText(ctx,label,bx,by+18,'600 13px sans-serif',color);
}
