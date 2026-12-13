import { clamp, randomRange } from '../utils/math.js';
import { BURSTS, CORES, INTEGRITY, NOVA_MS, SKILLS, STORM_MS, WAVE_MS, skillButtons } from '../content/guard.js';

export function setupGuard(run, viewport) {
  const { width, height, hudTop = 0 } = viewport;
  run.world = { width, height };
  run.camera = { x: 0, y: 0, zoom: 1 };
  const buttons = skillButtons(viewport);
  const horizon = buttons[0].y - height * .115;
  const homeY = horizon - height * .154;
  Object.assign(run.blackHole, { x: width / 2, y: homeY, radius: width * .076 });
  run.guard = {
    target: width / 2, targetY: homeY, homeY, buttons, horizon, spawnY: hudTop + 74,
    core: null, collected: 0, shield: 0, blocked: 0, novaUntil: 0,
    integrity: INTEGRITY, hits: 0, craters: [], healed: 0,
    until: { magnet: 0, repair: 0, freeze: 0 }, ready: { magnet: 0, repair: 0, freeze: 0 },
    wave: 1, motionMs: 0, nextBurst: 0, burst: 0,
    lastHit: -1000, perfect: 0, waveHits: 0,
  };
  spawnBurst(run);
}

export function surfaceY(run, x) {
  const dx = x / run.world.width - .5;
  return run.guard.horizon + dx * dx * run.world.height * .176;
}

function notice(run, text, color, ms = 1000) {
  run.guard.notice = { text, color, until: run.elapsedMs + ms };
}

export function activateSkill(run, id) {
  const { guard: g, elapsedMs } = run;
  const skill = SKILLS.find(s => s.id === id);
  if (!skill || !g || run.finished || elapsedMs < g.ready[id]) return false;
  if (id === 'repair') {
    if (g.integrity === INTEGRITY) {
      notice(run, '母星完好', skill.color, 700);
      return false;
    }
    const heal = Math.min(INTEGRITY - g.integrity, skill.heal);
    g.integrity += heal;
    g.healed += heal;
    let left = heal;
    while (left && g.craters.length) {
      const crater = g.craters[g.craters.length - 1];
      const amount = Math.min(crater.damage, left);
      crater.damage -= amount;
      left -= amount;
      if (!crater.damage) g.craters.pop();
    }
    notice(run, '母星修复  +' + heal, skill.color);
  } else {
    notice(run, id === 'freeze' ? '时间冻结 · 扫走漏网碎石' : '引力爆发', skill.color);
  }
  g.until[id] = elapsedMs + skill.duration;
  g.ready[id] = elapsedMs + skill.cooldown;
  run.pendingEvents.push({ type: 'skill', color: skill.color });
  return true;
}

// The fall speed uses a fixed reference height, independent of where the player flies.
function spawnBurst(run) {
  const { world: { width }, guard: g } = run;
  const burst = BURSTS[g.burst++];
  const tier = Math.min(10, g.wave - 1);
  const storm = burst.at >= STORM_MS;
  const gold = !burst.lane && g.wave > 1;
  if (burst.at === 0) g.side = Math.random() < .5 ? -1 : 1;
  // Vary the second approach without adding extra reversals inside a group.
  if (burst.at === STORM_MS && tier && Math.random() < .5) g.side *= -1;
  const side = burst.lane * g.side;
  const lane = .5 + side * randomRange(.20, .31);
  const training = storm && g.wave === 1;
  const count = training ? 3 : gold ? 8 : Math.floor(randomRange(4, 7)) + Math.floor(tier / 4);
  const spread = !side ? .09 : storm && !training ? .17 : .115;
  const flight = (g.homeY - g.spawnY) / (2.55 - tier * .065);
  const strays = storm && !training ? 1 + Math.floor(tier / 3) : 0;
  for (let i = 0; i < count + strays; i++) {
    const stray = i >= count;
    const heavy = i === 0 && side && (training ? burst.at === STORM_MS : Math.random() < (storm ? .55 : .24));
    const radius = width * (heavy ? .044 : randomRange(.019, .033));
    const x = stray ? .5 - side * randomRange(.17, .35) :
      lane + ((i + .5) / count - .5) * 2 * spread + randomRange(-.025, .025);
    run.items.push({
      x: clamp(x * width, radius, width - radius),
      y: g.spawnY - flight * (stray ? .15 + .11 * (i - count) : i * .07 + randomRange(0, .14)),
      vx: randomRange(-.024, .024) * width, vy: flight * randomRange(.96, 1.04),
      radius, phase: randomRange(0, 18), kind: 0, damage: heavy ? 2 : 1,
      gold, points: heavy ? 120 : gold ? 60 : 30,
    });
  }
  if (burst.core) {
    g.core = {
      type: burst.core, x: width * (.5 - side * .20), y: g.spawnY + 48,
      vy: (g.horizon - g.spawnY - 48) / 3.45,
    };
  }
  const next = BURSTS[g.burst];
  g.nextBurst = (g.wave - 1) * WAVE_MS + (next ? next.at : WAVE_MS);
}

function updateCore(run, motion) {
  const { guard: g, blackHole: h, elapsedMs } = run;
  const core = g.core;
  if (!core) return;
  core.y += core.vy * motion / 1000;
  const reach = g.until.magnet > elapsedMs ? run.world.width * .55 : h.radius + 22;
  if (Math.hypot(core.x - h.x, core.y - h.y) <= reach) {
    const nova = core.type === 'nova';
    g.collected++;
    g.core = null;
    run.score += 250;
    if (nova) {
      g.novaStartScore = run.score - 250;
      g.novaUntil = elapsedMs + NOVA_MS;
      run.rushUntil = g.novaUntil;
      run.surgeUntil = g.novaUntil;
    } else {
      g.shield = 3;
    }
    const color = CORES[core.type].color;
    if (!nova) notice(run, '母星护盾  ×3', color, 1400);
    run.pendingEvents.push({ type: 'skill', color });
  } else if (core.y >= surfaceY(run, core.x) - 14) {
    g.core = null;
  }
}

export function updateGuard(run, dt) {
  const { guard: g, world, blackHole: h } = run;
  const frozenMs = clamp(g.until.freeze - run.elapsedMs, 0, dt * 1000);
  run.elapsedMs += dt * 1000;
  const travel = world.width * 2.32 * dt;
  const dx = g.target - h.x, dy = g.targetY - h.y;
  const fraction = Math.min(1 - Math.exp(-dt * 36), travel / (Math.hypot(dx, dy) || 1));
  h.x += dx * fraction;
  h.y += dy * fraction;
  h.radius = world.width * (.076 + .029 * Math.min(1, run.stats.swallowed / 210));
  h.pulse = Math.max(0, h.pulse - dt * 3);
  h.rotation += dt * (g.until.magnet > run.elapsedMs ? 6 : 2.4);
  const motion = Math.max(0, dt * 1000 - frozenMs);
  updateCore(run, motion);
  if (!motion) return;
  g.motionMs += motion;
  if (g.motionMs >= g.wave * WAVE_MS) {
    g.wave++;
    g.burst = 0;
    if (!g.waveHits) {
      g.perfect++;
      run.score += 500;
    }
    notice(run, g.waveHits ? '第 ' + g.wave + ' 波 · 黄金星雨' : '完美守护  +500', '#ffda82', 1400);
    g.waveHits = 0;
    run.rushUntil = run.elapsedMs + 3800;
    run.pendingEvents.push({ type: 'star-shower' });
  }
  for (const item of run.items) {
    if (item.capture) continue;
    item.y += item.vy * motion / 1000;
    item.x += item.vx * motion / 1000;
    if (item.x < item.radius || item.x > world.width - item.radius) {
      item.vx *= -1;
      item.x = clamp(item.x, item.radius, world.width - item.radius);
    }
    item.phase += motion * .002;
  }
  if (g.motionMs >= g.nextBurst) spawnBurst(run);
}

// Test the last possible catch before resolving ground contact.
export function resolveImpacts(run) {
  const { guard: g, items, elapsedMs } = run;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.capture || item.y + item.radius < surfaceY(run, item.x)) continue;
    items.splice(i, 1);
    if (g.shield > 0) {
      g.shield--;
      g.blocked++;
      g.block = { x: item.x, at: elapsedMs };
      continue;
    }
    g.integrity = Math.max(0, g.integrity - item.damage);
    g.hits++;
    g.waveHits++;
    g.craters.push({ x: item.x, at: elapsedMs, damage: item.damage });
    if (elapsedMs - g.lastHit > 150) run.pendingEvents.push({ type: 'meteor-hit' });
    g.lastHit = elapsedMs;
    run.stats.currentChain = 0;
    if (!g.integrity) return '母星破碎 · 遭受 ' + g.hits + ' 次撞击';
  }
}
