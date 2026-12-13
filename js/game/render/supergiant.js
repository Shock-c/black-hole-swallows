import { GIANT, inShelter } from '../simulation/supergiant.js';
import { clamp } from '../utils/math.js';
import { drawCenteredText } from '../utils/draw.js';

const TAU = Math.PI * 2;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

export function drawSupergiant(ctx, run, image) {
  const s = run.giant;
  if (!s) return;
  const h = run.blackHole;
  const t = s.captureMs / GIANT.swallowMs;
  const time = (run.elapsedMs + s.captureMs) / 1000;
  const pull = t * t;
  const r = GIANT.radius;
  if (t < 1) {
    ctx.save();
    ctx.translate(s.x + (h.x - s.x) * pull, s.y + (h.y - s.y) * pull);
    const axis = Math.atan2(h.y - s.y, h.x - s.x);
    ctx.rotate(axis);
    ctx.scale(1 - pull, (1 - t) * (1 - .55 * Math.sin(t * Math.PI)));
    ctx.rotate(-axis);
    const hot = s.stage === 'flare';
    const corona = ctx.createRadialGradient(0, 0, r * .75, 0, 0, r * 1.55);
    corona.addColorStop(0, '#ff9a30');
    corona.addColorStop(.44, hot ? 'rgba(255,57,24,.66)' : 'rgba(255,89,29,.40)');
    corona.addColorStop(1, 'rgba(255,59,40,0)');
    ctx.fillStyle = corona;
    circle(ctx, 0, 0, r * 1.55); ctx.fill();
    for (let i = 0; i < 16; i++) {
      const angle = i * TAU / 16;
      const height = r * (.13 + .12 * (1 + Math.sin(time * 2 + i * 2.4)));
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = i % 3 === 0 ? '#ffd17a' : '#ff8439';
      ctx.lineWidth = i % 3 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(r * .95, -13);
      ctx.bezierCurveTo(r + height, -32, r + height * .68, 13, r * .98, 18);
      ctx.stroke();
      ctx.restore();
    }
    circle(ctx, 0, 0, r);
    ctx.clip();
    ctx.rotate(.055 * Math.sin(time * .12));
    ctx.drawImage(image, -r, -r, 2 * r, 2 * r);
    if (s.stage === 'exposed' || s.stage === 'swallow') {
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      core.addColorStop(0, '#fffadc');
      core.addColorStop(.27, '#ffce79');
      core.addColorStop(1, 'rgba(255,158,59,0)');
      ctx.fillStyle = core;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();
  }
  if (t > 0 && t < 1) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * t);
    for (let i = 0; i < 65; i++) {
      const phase = (t * 1.6 + i * .618) % 1;
      const a = i * 2.4 + phase * 2;
      const x = s.x + (h.x - s.x) * phase, y = s.y + (h.y - s.y) * phase;
      ctx.strokeStyle = i % 3 ? '#ff9c50' : '#fff5ad';
      ctx.lineWidth = 2 + 5 * (1 - phase);
      ctx.beginPath();
      ctx.arc(x, y, r * (1 - phase) + 3, a, a + .24);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawFlare(ctx, run) {
  const s = run.giant;
  if (!s) return;
  if (s.stage === 'swallow') {
    const t = s.captureMs / GIANT.swallowMs;
    const burst = clamp((t - .6) / .4, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.sin(burst * Math.PI);
    ctx.strokeStyle = '#ffcc79';
    ctx.lineWidth = 8 * (1 - burst) + 1;
    circle(ctx, run.blackHole.x, run.blackHole.y, run.blackHole.radius * (1 + 2.7 * burst));
    ctx.stroke();
    ctx.restore();
    return;
  }
  const passed = (run.elapsedMs - s.lastPulse) / 650;
  ctx.save();
  if (passed >= 0 && passed < 1) {
    ctx.globalAlpha = 1 - passed;
    ctx.strokeStyle = s.burned ? '#ff7158' : '#ffd58a';
    ctx.lineWidth = 14 * (1 - passed) + 1;
    circle(ctx, s.x, s.y, GIANT.radius + passed * 530); ctx.stroke();
  }
  if (s.stage === 'flare') {
    const spot = s.shelter;
    const safe = inShelter(run);
    const left = Math.max(0, (s.strikeAt - run.elapsedMs) / 1000);
    // A bright rim and rising prominences wind up before the pulse breaks.
    const charge = clamp(1 - left / 2, 0, 1);
    ctx.globalAlpha = .17 + .72 * charge;
    ctx.strokeStyle = '#ffaf66';
    ctx.lineWidth = 3 + 7 * charge;
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + run.elapsedMs / 3300;
      ctx.beginPath();
      ctx.arc(s.x, s.y, GIANT.radius * (1.04 + .27 * charge), a, a + .12 + .45 * charge);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 4 / run.camera.zoom;
    ctx.fillStyle = safe ? 'rgba(54,247,212,.29)' : 'rgba(39,194,182,.21)';
    ctx.strokeStyle = safe ? '#efffd8' : '#63ffdf';
    circle(ctx, spot.x, spot.y, GIANT.shelter); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2 / run.camera.zoom;
    circle(ctx, spot.x, spot.y, GIANT.shelter * (1 + Math.min(.35, left * .17))); ctx.stroke();
    drawCenteredText(ctx, safe ? '稳住' : '洞心入圈', spot.x, spot.y - GIANT.shelter - 25, '700 24px sans-serif', '#d7fff2');
    circle(ctx, run.blackHole.x, run.blackHole.y, 5 / run.camera.zoom);
    ctx.fillStyle = safe ? '#85ffe1' : '#ffd8b6'; ctx.fill();
  }
  ctx.restore();
}
