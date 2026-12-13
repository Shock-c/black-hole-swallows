import { GAME_CONFIG } from '../config.js';

export const SATURN = {
  radius: 64,
  returnScore: 30000,
  points: 12000,
  swallowMs: 1900,
};

export function createSaturn(hole) {
  const x = hole.x + 62, y = hole.y - 100;
  return { x, y, homeX: x, homeY: y, radius: SATURN.radius, ready: false,
    captureMs: null, consumed: false, bumped: false };
}

export function growTowardSaturn(run) {
  // The same mass threshold drives the visible size, HUD and ring unlock.
  run.blackHole.radius = Math.min(GAME_CONFIG.maxRadius,
    GAME_CONFIG.initialRadius + (SATURN.radius - GAME_CONFIG.initialRadius) * run.score / SATURN.returnScore);
}

export function approachSaturn(run, dt) {
  const s = run.saturn, h = run.blackHole;
  if (!s || s.consumed) return;
  const dx = s.x - h.x, dy = s.y - h.y;
  const gap = Math.hypot(dx, dy);
  s.ready = h.radius >= s.radius;
  if (s.ready && gap <= h.radius + s.radius * .86 + 30) {
    s.captureMs = 0;
    h.vx = h.vy = 0;
    run.pendingEvents.push({ type: 'saturn-capture' });
    return;
  }
  // A locked Saturn yields a little on contact, then settles back into its orbit.
  const overlap = h.radius + s.radius - gap;
  if (!s.ready && overlap > 0) {
    s.bumped = true;
    const offset = Math.min(22, overlap);
    const angle = Math.atan2(dy, dx);
    s.x = s.homeX + Math.cos(angle) * offset;
    s.y = s.homeY + Math.sin(angle) * offset;
    h.x = s.x - Math.cos(angle) * (s.radius + h.radius);
    h.y = s.y - Math.sin(angle) * (s.radius + h.radius);
  } else {
    const ease = 1 - Math.exp(-4 * dt);
    s.x += (s.homeX - s.x) * ease;
    s.y += (s.homeY - s.y) * ease;
  }
}
