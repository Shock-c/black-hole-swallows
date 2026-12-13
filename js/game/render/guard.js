import { CORES, INTEGRITY, NOVA_MS, STORM_MS, WAVE_MS } from '../content/guard.js';
import { surfaceY } from '../simulation/guard.js';
import { drawCenteredText, drawPanel } from '../utils/draw.js';
import { clamp } from '../utils/math.js';

const TAU = Math.PI * 2;
const mint = '#8cfbea';
const amber = '#ffd17b';

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function rim(ctx, run, offset) {
  const w = run.world.width;
  ctx.beginPath();
  ctx.moveTo(0, surfaceY(run, 0) + offset);
  ctx.quadraticCurveTo(w / 2, 2 * run.guard.horizon - surfaceY(run, 0) + offset,
    w, surfaceY(run, w) + offset);
}

function drawImpact(ctx, run, crater) {
  const age = run.elapsedMs - crater.at;
  const r = crater.damage === 2 ? 19 : 12;
  const x = crater.x;
  const y = surfaceY(run, x);
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.rotate((x / run.world.width - .5) * .66);
  const flare = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.4);
  flare.addColorStop(0, '#ff7121');
  flare.addColorStop(1, 'rgba(255,51,0,0)');
  circle(ctx, 0, 0, r * 2.4, flare);
  ctx.save();
  ctx.scale(1, .44);
  circle(ctx, 0, 0, r, '#ff8544');
  circle(ctx, 0, -1, r * .78, '#461932');
  circle(ctx, 0, -2, r * .53, '#180e26');
  ctx.restore();
  ctx.strokeStyle = '#ff803d';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(5, r);
  ctx.lineTo(0, r * 1.3);
  ctx.lineTo(9, r * 2);
  ctx.stroke();
  if (age < 550) {
    const t = age / 550;
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < 15; i++) {
      const vx = Math.sin(i * 17) * 54;
      const vy = -48 - (i * 27) % 90;
      circle(ctx, vx * t, vy * t + 74 * t * t, 1 + i % 3, i % 2 ? '#ff9541' : '#fff6c3');
    }
    drawCenteredText(ctx, '−' + crater.damage, 0, -24 - t * 52, '800 19px sans-serif', '#ffb896');
  }
  ctx.restore();
}

// Draw the visible limb of the planet, with the same curve used for collisions.
function drawPlanet(ctx, run) {
  const { width: w, height: h } = run.world;
  const { guard: g, elapsedMs } = run;
  const y = g.horizon;
  const healing = g.until.repair > elapsedMs;
  const danger = g.integrity <= 5;
  ctx.save();
  const ocean = ctx.createLinearGradient(0, y, 0, h);
  ocean.addColorStop(0, healing ? '#88ffbf' : '#8cfaff');
  ocean.addColorStop(.09, '#207ec6');
  ocean.addColorStop(.35, '#0e397e');
  ocean.addColorStop(1, '#030b20');
  rim(ctx, run, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = ocean;
  ctx.fill();
  ctx.clip();
  // Broken coastlines and night-side lights.
  for (let j = 0; j < 9; j++) {
    ctx.fillStyle = j % 3 === 0 ? 'rgba(193,247,255,.32)' : 'rgba(10,94,103,.58)';
    const ox = (j * .379 % 1) * w;
    const oy = y + 19 + (j * 46) % 72;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const a = TAU * i / 46;
      const r = 1 + .24 * Math.sin(i * 5 + j) + .17 * Math.sin(i * 13);
      ctx.lineTo(ox + Math.cos(a) * w * .19 * r, oy + Math.sin(a) * (j % 3 ? 21 : 4) * r + Math.cos(a) * 9);
    }
    ctx.fill();
  }
  for (let i = 0; i < 116; i++) {
    const x = w * ((i * .618) % 1);
    const py = surfaceY(run, x) + 20 + 15 * Math.sin(x * .05) + (i * 37) % 46;
    ctx.fillStyle = i % 4 ? '#ffda8e' : '#fffbe2';
    ctx.fillRect(x, py, i % 3 === 0 ? 2 : 1, 1.2);
  }
  const shade = ctx.createLinearGradient(0, y, 0, h);
  shade.addColorStop(0, 'rgba(2,7,36,0)');
  shade.addColorStop(.6, 'rgba(2,7,36,.8)');
  shade.addColorStop(1, '#02071b');
  ctx.fillStyle = shade;
  ctx.fillRect(0, y, w, h - y);
  ctx.restore();
  ctx.save();
  const rimColor = healing ? '#73ffbc' : danger ? '#ff7769' : '#71dfff';
  ctx.strokeStyle = rimColor;
  for (const width of [42, 24, 10, 4, 1.5]) {
    ctx.globalAlpha = Math.min(1, 2.8 / width);
    ctx.lineWidth = width;
    rim(ctx, run, -1);
    ctx.stroke();
  }
  if (healing) {
    const progress = (g.until.repair - elapsedMs) / 850;
    ctx.globalAlpha = progress;
    ctx.lineWidth = 4;
    rim(ctx, run, (progress - 1) * 70);
    ctx.stroke();
    for (let i = 0; i < 11; i++) {
      drawCenteredText(ctx, '+', (i + .5) * w / 11, y - 65 * (1 - progress) + i % 3 * 14, 'bold 22px sans-serif', '#92ffdb');
    }
  }
  ctx.restore();
  for (const crater of g.craters) drawImpact(ctx, run, crater);
}

function drawBreakup(ctx, run, t) {
  const { width: w, height: h } = run.world;
  const y = run.guard.horizon;
  ctx.save();
  ctx.globalAlpha = 1 - t;
  for (let i = 0; i < 72; i++) {
    const start = (i * .618 % 1) * w;
    const x = start + (start - w / 2) * t * 1.4;
    const py = y + (i * 73 % 120) - t * (140 + i * 87 % 380) + 300 * t * t;
    const radius = 4 + i % 13 * 1.8;
    ctx.save();
    ctx.translate(x, py);
    ctx.rotate(i + t * 8);
    ctx.fillStyle = i % 4 ? '#1a5c9a' : '#ff943f';
    ctx.strokeStyle = i % 2 ? '#ffd990' : '#83e8fa';
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(0, -radius * .7);
    ctx.lineTo(radius * 1.4, radius);
    ctx.lineTo(-radius * .7, radius * .7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const glow = ctx.createRadialGradient(w / 2, y, 0, w / 2, y, w);
  glow.addColorStop(0, '#fffed0');
  glow.addColorStop(.28, '#ff792e');
  glow.addColorStop(1, 'rgba(255,41,0,0)');
  ctx.globalAlpha = (1 - t) ** 3;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawCore(ctx, run) {
  const { core } = run.guard;
  if (!core || run.finished) return;
  const nova = core.type === 'nova';
  const color = CORES[core.type].color;
  const time = run.elapsedMs / 1000;
  ctx.save();
  ctx.translate(core.x, core.y);
  const scale = 1 + Math.sin(time * 7) * .07;
  ctx.scale(scale, scale);
  const flare = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
  flare.addColorStop(0, color);
  flare.addColorStop(.44, nova ? 'rgba(255,147,20,.52)' : 'rgba(54,255,166,.46)');
  flare.addColorStop(1, 'rgba(10,21,43,0)');
  circle(ctx, 0, 0, 44, flare);
  circle(ctx, 0, 0, 17, nova ? '#58280c' : '#063638');
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = time * 2.6 + i * TAU / 3;
    ctx.beginPath();
    ctx.arc(0, 0, 23, a, a + 1.25);
    ctx.stroke();
    circle(ctx, Math.cos(a) * 23, Math.sin(a) * 23, 2.5, '#fffbe9');
  }
  ctx.beginPath();
  if (nova) {
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * i / 6;
      const r = i % 2 ? 5 : 13;
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
  } else {
    ctx.moveTo(0, -11);
    ctx.lineTo(10, -7);
    ctx.quadraticCurveTo(10, 6, 0, 12);
    ctx.quadraticCurveTo(-10, 6, -10, -7);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawRewards(ctx, run) {
  const { guard: g, elapsedMs, blackHole: hole, world } = run;
  ctx.save();
  if (g.shield) {
    ctx.strokeStyle = CORES.shield.color;
    for (let i = 0; i < g.shield; i++) {
      ctx.lineWidth = 2.5;
      rim(ctx, run, -9 - 6 * i);
      ctx.stroke();
    }
  }
  if (g.block && elapsedMs - g.block.at < 470) {
    const t = (elapsedMs - g.block.at) / 470;
    const x = g.block.x, y = surfaceY(run, x);
    ctx.globalAlpha = 1 - t;
    circle(ctx, x, y - 10, 6 + t * 34, 'rgba(90,255,190,.55)');
    drawCenteredText(ctx, '格挡', clamp(x, 22, world.width - 22), y - 35 - t * 44, '700 16px sans-serif', '#baffdf');
    ctx.globalAlpha = 1;
  }
  if (g.novaUntil > elapsedMs) {
    const t = 1 - (g.novaUntil - elapsedMs) / NOVA_MS;
    ctx.translate(hole.x, hole.y);
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, hole.radius, 0, 0, world.width);
    glow.addColorStop(0, 'rgba(255,144,33,.52)');
    glow.addColorStop(1, 'rgba(255,135,10,0)');
    circle(ctx, 0, 0, world.width, glow);
    ctx.strokeStyle = '#ffcc6f';
    for (let i = 0; i < 52; i++) {
      const p = (i * .618 + t * 2) % 1;
      const a = i * 2.4 + p * p;
      const r = hole.radius + world.width * (1 - p) ** 2;
      ctx.lineWidth = 1 + (i % 3);
      ctx.globalAlpha = Math.sin(Math.PI * p) * (1 - t);
      ctx.beginPath();
      ctx.moveTo(r * Math.cos(a), r * Math.sin(a));
      ctx.lineTo((r + 26) * Math.cos(a - .075), (r + 26) * Math.sin(a - .075));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawDefense(ctx, run, breakup) {
  const { guard: g, elapsedMs, world, blackHole: hole } = run;
  const frozen = elapsedMs < g.until.freeze;
  const magnet = elapsedMs < g.until.magnet;
  ctx.save();
  if (frozen || magnet) {
    const reach = world.width * .55;
    const light = ctx.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, reach);
    light.addColorStop(0, frozen ? 'rgba(45,186,255,.52)' : 'rgba(255,153,24,.52)');
    light.addColorStop(1, 'rgba(20,22,84,0)');
    circle(ctx, hole.x, hole.y, reach, light);
    if (magnet) {
      for (let i = 0; i < 4; i++) {
        const p = (i / 4 + elapsedMs / 760) % 1;
        ctx.strokeStyle = 'rgba(255,208,108,' + (.55 * p) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.radius + (reach - hole.radius) * (1 - p), 0, TAU);
        ctx.stroke();
      }
    }
  }
  if (run.finished) drawBreakup(ctx, run, breakup);
  else {
    drawPlanet(ctx, run);
    drawRewards(ctx, run);
  }
  for (const item of run.items) {
    if (item.capture || item.y < -item.radius) continue;
    const { x, y, radius: r } = item;
    const danger = y > g.horizon - world.height * .12;
    const big = item.damage > 1;
    if (frozen) {
      ctx.strokeStyle = '#a7f3ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = i * TAU / 6;
        ctx.lineTo(x + (r + 5) * Math.cos(a), y + (r + 5) * Math.sin(a));
      }
      ctx.stroke();
      continue;
    }
    const length = r * (big ? 5 : 3.8);
    const flame = ctx.createLinearGradient(x, y, x, y - length);
    flame.addColorStop(0, danger || big ? '#ff6127' : item.gold ? '#ffbb40' : '#81cef2');
    flame.addColorStop(1, 'rgba(42,72,113,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(x - r * .86, y);
    ctx.lineTo(x - item.vx * length / item.vy, y - length);
    ctx.lineTo(x + r * .86, y);
    ctx.fill();
    if (danger && !run.finished) {
      circle(ctx, x, surfaceY(run, x), 4 + 2 * Math.sin(elapsedMs / 50), '#ff8261');
    }
  }
  ctx.restore();
}

function drawIcon(ctx, id, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.1;
  if (id === 'repair') {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.stroke();
  } else {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      ctx.beginPath();
      if (id === 'freeze') {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 11);
        ctx.moveTo(-3, 8);
        ctx.lineTo(0, 5);
        ctx.lineTo(3, 8);
      } else {
        ctx.moveTo(0, 12);
        ctx.quadraticCurveTo(8, 5, 3, 0);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawGuardHud(ctx, run, viewport) {
  const { width: w, height: h, hudTop: y } = viewport;
  const { guard: g, elapsedMs, stats } = run;
  const low = g.integrity <= 5;
  ctx.save();
  if (!run.finished && (low || elapsedMs - g.lastHit < 260)) {
    ctx.globalAlpha = elapsedMs - g.lastHit < 260 ? .45 : .19 + Math.sin(elapsedMs / 130) * .09;
    const halo = ctx.createRadialGradient(w / 2, h * .6, w * .28, w / 2, h * .6, w * .91);
    halo.addColorStop(0, 'rgba(255,40,5,0)');
    halo.addColorStop(1, '#ff340d');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  drawPanel(ctx, 12, y, w - 24, 71, 19, 'rgba(4,13,32,.94)', 'rgba(124,210,255,.27)');
  drawCenteredText(ctx, '第 ' + g.wave + ' 波', w / 2, y + 24, '800 19px sans-serif', '#f6faff');
  drawCenteredText(ctx, (elapsedMs / 1000).toFixed(1) + 's', w - 65, y + 24, '800 19px sans-serif', amber);
  const color = low ? '#ff7562' : mint;
  const step = (w - 138) / INTEGRITY;
  for (let i = 0; i < INTEGRITY; i++) {
    ctx.fillStyle = i < g.integrity ? color : '#3d3549';
    ctx.fillRect(25 + step * i, y + 51, step - 2, 9);
  }
  drawCenteredText(ctx, '母星 ' + g.integrity + '/' + INTEGRITY, w - 68, y + 55, '700 14px sans-serif', color);
  if (run.finished) {
    drawCenteredText(ctx, '母星破碎', w / 2, h * .42, '800 30px sans-serif', '#ffb69e');
    ctx.restore();
    return;
  }
  const phase = g.motionMs % WAVE_MS;
  let cue = '', tint = mint;
  if (g.novaUntil > elapsedMs) {
    cue = '全屏吞噬 ×2    +' + (run.score - g.novaStartScore);
    tint = amber;
  } else if (g.notice && g.notice.until > elapsedMs) {
    cue = g.notice.text;
    tint = g.notice.color;
  } else if (g.core) {
    cue = CORES[g.core.type].cue;
    tint = CORES[g.core.type].color;
  } else if (phase > 11500 && !run.items.length) {
    cue = '下一波  ' + Math.ceil((WAVE_MS - phase) / 1000) + ' 秒';
  } else if (low && elapsedMs >= g.ready.repair) {
    cue = '母星告急 · 点击修复';
    tint = '#ff9982';
  } else if (elapsedMs < 3500) {
    cue = '单指自由拖动，松手停住';
  } else if (phase > STORM_MS - 400 && phase < STORM_MS + 950) {
    cue = '陨石暴来袭';
    tint = '#ffae7f';
  } else if (stats.currentChain >= 3 && elapsedMs - stats.lastSwallowAt < 850) {
    cue = stats.currentChain + ' 连吞    ' + run.score + ' 分';
    tint = amber;
  }
  if (cue) {
    drawPanel(ctx, w / 2 - 104, y + 78, 208, 29, 14, 'rgba(3,14,33,.82)');
    drawCenteredText(ctx, cue, w / 2, y + 93, '700 14px sans-serif', tint);
  }
  for (const { skill, x, y: top, width, height } of g.buttons) {
    const { id, name, color, cooldown } = skill;
    const active = g.until[id] - elapsedMs;
    const cd = g.ready[id] - elapsedMs;
    const ready = cd <= 0;
    const bright = active > 0 || ready;
    const ink = bright ? color : '#849bb8';
    drawPanel(ctx, x, top, width, height, 15, active > 0 ? '#194157' : '#07162e', bright ? color : '#30425d');
    const cx = x + width / 2;
    drawIcon(ctx, id, cx - 22, top + height * .37, ink);
    drawCenteredText(ctx, name, cx + 13, top + height * .37, '700 16px sans-serif', ink);
    const label = ready ? (id === 'repair' ? '恢复 +' + skill.heal : skill.duration / 1000 + ' 秒') :
      active > 0 ? '生效中' : (Math.ceil(cd / 100) / 10).toFixed(1) + 's';
    drawCenteredText(ctx, label, cx, top + height * .74, '600 12px sans-serif', bright ? '#e2ecff' : '#9eb9cb');
    if (!ready) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 14, top + height - 4, (width - 28) * (1 - cd / cooldown), 2);
    }
  }
  ctx.restore();
}
