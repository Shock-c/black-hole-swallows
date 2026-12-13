import { drawCenteredText } from '../utils/draw.js';
import { GIANT } from '../simulation/supergiant.js';
import { clamp } from '../utils/math.js';

// The midpoint is fully opaque: the map can change underneath without a camera jump.
export function drawCelebration(ctx, width, height, progress, victory) {
  const x = width / 2, y = height * 0.46;
  const t = clamp(progress, 0, 1);
  const veil = victory ? Math.min(.91, t * 5) : Math.min(1, t * 9, (1 - t) * 7);
  ctx.save();
  ctx.globalAlpha = !victory && t > .5 ? veil * Math.max(.48, 1 - (t - .5) * 3) : veil;
  ctx.fillStyle = victory ? '#101826' : '#111225';
  ctx.fillRect(0, 0, width, height);
  const warm = victory || t < .5;
  for (let i = 0; i < 54; i++) {
    const phase = (t * 1.6 + (i * 0.617) % 1) % 1;
    const angle = i * 2.39996 + t * 0.15;
    const distance = 42 + phase * phase * width;
    const tail = distance + phase * (victory ? 18 : 38);
    ctx.strokeStyle = i % 3 === 0 ? '#fff5c9' : warm ? '#e5ad65' : '#be88df';
    ctx.globalAlpha = veil * Math.sin(phase * Math.PI) * 0.8;
    ctx.lineWidth = 1 + phase * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance);
    ctx.lineTo(x + Math.cos(angle) * tail, y + Math.sin(angle) * tail);
    ctx.stroke();
  }
  ctx.globalAlpha = veil;
  const title = victory ? '红超巨星入腹' : warm ? '土星入腹' : '第二关 · 红超巨星';
  const sub = victory ? '终极吞噬  ·  +' + GIANT.bonus + ' 分' :
    warm ? '碎星轨道通关  ·  +12000 分' : '吃穿星带，躲过耀斑，吞下恒星';
  drawCenteredText(ctx, title, x, y, '800 32px sans-serif', warm ? '#ffe8a6' : '#f4d7ff');
  drawCenteredText(ctx, sub, x, y + 42, '500 15px sans-serif', '#d5e2ed');
  ctx.restore();
}
