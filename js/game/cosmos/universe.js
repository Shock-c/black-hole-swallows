import { clamp, randomRange } from '../utils/math.js';

export const TAU = Math.PI * 2;
export const ZONES = [
  { name: '碎星环带', target: '土星', kind: 3, scale: 1, quota: 850, hunters: 1 },
  { name: '赤焰星云', target: '红超巨星', kind: 4, scale: 12, quota: 1090, hunters: 2 },
  { name: '天鹅座星团', target: '蓝巨星', kind: 6, scale: 144, quota: 1300, hunters: 3 },
];
export const FOOD = ['碎星', '卫星', '行星', '气态巨星', '恒星'];
export const GROWTH = [0, 42, 172, 425];
export const RADIUS = [.45, .66, 1.04, 1.66, 2.95];
export const SWEEP = 4.5;
export const SWALLOW = 2.35;
export const WARP = 1.65;
const VALUE = [1, 5, 14, 34, 60, 45, 80];
const LIMIT = 20;

function body(s, type, x, z, radius, y = 0) {
  const b = {
    x, y, z, radius, type, phase: randomRange(0, TAU), seed: Math.random(),
    spin: randomRange(.13, .6), tilt: randomRange(-.65, .65),
  };
  s.bodies.push(b);
  return b;
}

function cluster(s, x, z, count, spread) {
  const angle = randomRange(0, TAU);
  for (let i = 0; i < count; i++) {
    const t = (i / count - .5) * spread;
    const a = angle + t * .22;
    body(s, 0, x + Math.cos(a) * t + randomRange(-.38, .38),
      z + Math.sin(a) * t + randomRange(-.38, .38), randomRange(.085, .211), randomRange(-.28, .28));
  }
}

function populate(s, index) {
  s.checkpoint = { score:s.score, swallowed:s.swallowed, planets:s.planets, bestCombo:s.bestCombo };
  s.index = index;
  s.zone = ZONES[index];
  s.phase = 'hunt';
  s.age = 0;
  s.phaseTime = 0;
  s.mass = 0;
  s.tier = 0;
  s.x = 0;
  s.z = 8;
  s.vx = s.vz = 0;
  s.radius = RADIUS[0];
  s.span = 9.8;
  s.stick = null;
  s.bodies = [];
  s.sparkles = [];
  s.hunters = [];
  s.boss = body(s, s.zone.kind, 0, 0, 2.82, .24);
  s.boss.boss = true;
  s.boss.tilt = -.27;
  s.boss.seed = .34;
  s.boost = s.safe = s.combo = s.warning = 0;
  s.lives = 3;
  s.lastBite = -10;
  s.flash = s.pulse = 0;
  s.hint = null;
  // Opening vista. The near belt leads to both a satellite and the giant beyond it.
  cluster(s, -1.45, 6.75, 13, 3.1);
  cluster(s, 1.8, 6.18, 15, 3.6);
  cluster(s, 1, 10.1, 14, 3.3);
  body(s, 1, -2.6, 8.75, .43);
  body(s, 2, 3.22, 8.35, .91);
  body(s, 3, -5.2, 4.6, 1.35);
  for (let j = 0; j < 3; j++) {
    const n = [11, 14, 17][j];
    for (let i = 0; i < n; i++) {
      const a = (i + .45 + j * .16) / n * TAU + index * .65;
      const d = 7.4 + j * 5 + randomRange(-.65, .65);
      const x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (j === 0 && Math.abs(x) < 4 && z > 0) continue;
      const type = (i + j) % 3 === 0 ? 3 : 2;
      body(s, type, x, z, type === 3 ? randomRange(1.16, 1.52) : randomRange(.69, .94), randomRange(-.25, .25));
      const mx = x + Math.cos(a) * 1.8, mz = z - Math.sin(a) * 1.8;
      const moon = body(s, 1, mx, mz, randomRange(.32, .49));
      moon.parent = s.bodies[s.bodies.length - 2];
      moon.orbit = a;
      cluster(s, Math.sin(a) * (d + 1.84), Math.cos(a) * (d + 1.84), 8, 3.6);
    }
  }
  // Keep the central target distinct. Only a few outer giants have rings.
  for (const b of s.bodies) {
    b.ring = b.type === 3 && (b.boss || (b.seed < .28 && Math.hypot(b.x,b.z) > 10));
    b.material = b.type;
    if (index && !b.boss) {
      if (b.type === 1) b.material = 2;
      if (b.type === 2) b.material = 3;
      if (b.type === 3) b.material = index === 1 ? 6 : 4;
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + .41, d = 9 + (i % 3) * 3.8;
    const comet = body(s, 0, Math.sin(a) * d, Math.cos(a) * d, .24, .12);
    comet.comet = true;
  }
}

export function newUniverse(index = 0) {
  const s = { time: 0, score: 0, swallowed: 0, planets: 0, bestCombo: 0, events: [], cleared: index };
  populate(s, index);
  return s;
}

export function retryZone(s) {
  Object.assign(s, s.checkpoint);
  s.events.length=0;
  populate(s, s.index);
}

export function steer(s, point, width, begin = false) {
  if (s.phase !== 'hunt') return;
  if (begin) s.stick = { x: point.x, y: point.y, dx: 0, dz: 0 };
  const base = s.stick;
  if (!base) return;
  const reach = Math.min(49, width * .12);
  const x = point.x - base.x, y = point.y - base.y;
  const len = Math.hypot(x, y);
  const scale = Math.max(len, reach);
  base.dx = len < 3 ? 0 : x / scale;
  base.dz = len < 3 ? 0 : y / scale;
  if (len > reach) {
    base.x = point.x - base.dx * reach;
    base.y = point.y - base.dz * reach;
  }
}

export function edible(s, b) {
  if (b.boss || b.hunter) return s.tier === 4;
  return b.type <= s.tier;
}

export function hint(s, text, duration = 1.4) {
  s.hint = { text, until: s.time + duration };
}

function spray(s, x, z, count, color, scale) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const speed = scale * randomRange(1.7, 5);
    const life = randomRange(.32, .85);
    s.sparkles.push({ x, y: 0, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed,
      vy: randomRange(-1, 2) * scale, life, max: life, color });
  }
}

function awaken(s) {
  s.warning = 2.4;
  for (let i = 0; i < s.zone.hunters; i++) {
    const angle = i * TAU / s.zone.hunters + .5;
    const h = body(s, 5, s.x + 7.8 * Math.cos(angle), s.z + 7.8 * Math.sin(angle), .82);
    h.hunter = true;
    h.cooldown = 1.45;
    s.hunters.push(h);
  }
  s.events.push('alarm');
}

function consume(s, b) {
  b.eaten = true;
  const value = b.comet ? 8 : VALUE[b.type];
  s.swallowed++;
  if (b.type > 0) s.planets++;
  s.mass += value;
  s.score += value * 10 * (s.index + 1) * (s.boost > 0 ? 2 : 1);
  s.combo = s.time - s.lastBite < 1.55 ? s.combo + 1 : 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.lastBite = s.time;
  s.pulse = Math.max(s.pulse || 0, b.type ? 1 : .45);
  s.events.push(b.type >= 2 ? 'planet' : 'bite');
  if (b.type > 0 && s.sparkles.length < 240) spray(s, s.x, s.z, 12, 0xffd481, s.radius);
  if (b.comet) {
    s.boost = 3.4;
    s.lives = Math.min(3,s.lives+1);
    if (s.tier < 4) hint(s, '彗星爆发 · 强吸双倍');
    s.events.push('boost');
  }
  const next = s.tier === 3 ? s.zone.quota : GROWTH[s.tier + 1];
  if (s.tier < 4 && s.mass >= next) {
    s.tier++;
    s.flash = .48;
    s.events.push('grow');
    spray(s, s.x, s.z, 42, 0x7bffff, s.radius * 1.9);
    if (s.tier === 2) awaken(s);
    if (s.tier === 4) {
      s.invincibleAt = s.time;
      hint(s, '无敌 · 追击者也能吞了', 1.55);
    } else {
      hint(s, '引力跃升 · 可吞' + FOOD[s.tier]);
    }
  }
}

function chase(s, b, dt, gap) {
  b.cooldown -= dt;
  if (b.cooldown > 0) return;
  const speed = 3.3 + .45 * s.index + .36 * s.tier;
  if (gap > s.radius * .7 + b.radius) {
    b.x += (s.x - b.x) / gap * speed * dt;
    b.z += (s.z - b.z) / gap * speed * dt;
    return;
  }
  if (s.safe > 0) return;
  s.safe = 1.9;
  s.lives--;
  s.combo = 0;
  s.events.push('hit');
  spray(s, b.x, b.z, 24, 0xff5934, 1.4);
  const a = Math.atan2(b.z - s.z, b.x - s.x);
  b.x += Math.cos(a) * 6;
  b.z += Math.sin(a) * 6;
  b.cooldown = 1;
  hint(s, '避开红色追星 · 剩余 ' + s.lives + ' 次');
  if (!s.lives) {
    s.phase = 'lost';
    s.phaseTime = 0;
    s.stick = null;
  }
}

function move(s, dt) {
  const velocity = (3.95 + s.radius * 1.6) * (s.boost > 0 ? 1.15 : 1);
  const k = 1 - Math.exp(-dt * (s.stick ? 18 : 31));
  s.vx += ((s.stick?.dx || 0) * velocity - s.vx) * k;
  s.vz += ((s.stick?.dz || 0) * velocity - s.vz) * k;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  const distance = Math.hypot(s.x, s.z);
  const inner = s.tier === 4 ? 5.75 : 2.98 + s.radius;
  const factor = clamp(distance, inner, LIMIT) / Math.max(distance, .0001);
  s.x *= factor;
  s.z *= factor;
  if (distance < inner && s.tier < 4 && (!s.hint || s.time > s.hint.until)) hint(s, '先长大，再回来吞' + s.zone.target);
}

function pull(s, b, gap) {
  b.capture = {
    time: 0, angle: Math.atan2(b.z - s.z, b.x - s.x), gap,
    length: .27 + b.radius * .28 + Math.min(s.tier === 4 ? .85 : .22, gap * .035),
  };
}

function spiral(s, b, dt) {
  const c = b.capture;
  c.time += dt;
  const t = Math.min(1, c.time / c.length);
  const d = c.gap * (1 - t) * (1 + t * .48);
  const a = c.angle + t * (.94 + t * 1.56);
  b.x = s.x + Math.cos(a) * d;
  b.z = s.z + Math.sin(a) * d;
  b.y = Math.sin(t * Math.PI) * b.radius * .84;
  b.shrink = 1 - t ** 2;
  if (t >= 1) consume(s, b);
}

function hunt(s, dt) {
  move(s, dt);
  // In the last seconds gravity propagates from nearby orbits to the outer belt.
  const wave = s.tier === 4 ? clamp((s.time-s.invincibleAt)/SWEEP, 0, 1) : 0;
  const reach = s.tier === 4 ? s.radius*2.45 + 26*wave :
    s.radius*1.25 + .24 + (s.boost > 0 ? 1.55 : 0);
  for (const b of s.bodies) {
    if (b.capture) {
      spiral(s, b, dt);
      continue;
    }
    if (b.parent && !b.parent.capture && !b.parent.eaten) {
      b.orbit += dt * .35;
      b.x = b.parent.x + Math.cos(b.orbit) * 1.93;
      b.z = b.parent.z - Math.sin(b.orbit) * 1.93;
    }
    const gap = Math.hypot(b.x - s.x, b.z - s.z);
    if (b.hunter && !edible(s, b)) {
      chase(s, b, dt, gap);
      if (s.phase === 'lost') return;
    } else if (b.boss) {
      if (s.tier === 4 && s.time - s.invincibleAt > SWEEP && gap < 6.8) {
        s.phase = 'feast';
        s.phaseTime = 0;
        s.stick = null;
        s.events.push('feast');
        s.feastX = s.x;
        s.feastZ = s.z;
      }
    } else if (edible(s, b) && gap < reach + b.radius) {
      pull(s, b, gap);
    }
  }
  s.bodies = s.bodies.filter(b => !b.eaten);
}

function step(s, dt) {
  s.time += dt;
  s.age += dt;
  s.phaseTime += dt;
  for (const key of ['boost', 'safe', 'pulse', 'warning', 'flash']) s[key] = Math.max(0, (s[key] || 0) - dt);
  const progress = s.tier < 4 ? (s.mass - GROWTH[s.tier]) / ((GROWTH[s.tier + 1] || s.zone.quota) - GROWTH[s.tier]) : 0;
  const target = RADIUS[s.tier] + progress * (s.tier === 4 ? 0 : RADIUS[s.tier + 1] - RADIUS[s.tier]) * .72;
  s.radius += (target - s.radius) * (1 - Math.exp(-dt * 5));
  s.span += ((8.1 + s.radius * 4.35) - s.span) * (1 - Math.exp(-dt * 2.6));
  for (const p of s.sparkles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= dt;
  }
  s.sparkles = s.sparkles.filter(p => p.life > 0);
  if (s.phase === 'hunt') hunt(s, dt);
  else if (s.phase === 'feast') {
    const t = Math.min(1, s.phaseTime / SWALLOW);
    s.x = s.feastX * (1 - t ** 4);
    s.z = s.feastZ * (1 - t ** 4);
    s.boss.y = .24 + 1.85*Math.sin(t*Math.PI);
    s.boss.shrink = 1 - t ** 2.8;
    s.boss.phase += dt*(.5+t*4);
    for (const b of s.bodies) {
      if (b.capture && !b.eaten) spiral(s, b, dt);
    }
    if (t >= 1) {
      s.boss.eaten = true;
      s.swallowed++;
      s.planets++;
      s.cleared++;
      s.score += 10000 * s.cleared;
      s.phase = 'warp';
      s.phaseTime = 0;
      s.events.push('clear');
      spray(s, s.x, s.z, 125, 0xffcb76, 4);
    }
  } else if (s.phase === 'warp' && s.phaseTime >= WARP) {
    if (s.cleared < ZONES.length) populate(s, s.cleared);
    else {
      s.phase = 'won';
      s.phaseTime = 0;
    }
  }
}

export function advance(s, seconds) {
  let remaining = Math.min(seconds, .25);
  while (remaining > 0 && s.phase !== 'lost' && s.phase !== 'won') {
    const dt = Math.min(remaining, 1 / 45);
    step(s, dt);
    remaining -= dt;
  }
}
