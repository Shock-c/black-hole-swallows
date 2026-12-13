import { clamp } from '../utils/math.js';

export const GIANT = {
  radius: 168,
  feedScore: 145000,
  bonus: 48000,
  orbit: 316,
  shelter: 94,
  swallowMs: 1900,
};

// Each flare exposes a different cool spot on the corona.
const offsets = [0.74, -0.62, 1.05];
const warnings = [2900, 2350, 2050];

export function createSupergiant(run) {
  return {
    x: run.blackHole.x, y: run.blackHole.y - 310,
    stage: 'feed', entryScore: run.score, entryRadius: run.blackHole.radius,
    wave: 0, hits: 0, angle: 0, shelter: null, strikeAt: 0,
    lastPulse: -9999, burned: false, captureMs: 0,
  };
}

export function feedProgress(run) {
  return clamp((run.score - run.giant.entryScore) / GIANT.feedScore, 0, 1);
}

function prepareFlare(run) {
  const star = run.giant;
  const angle = star.angle + offsets[star.wave];
  star.shelter = { x: star.x + Math.cos(angle) * GIANT.orbit, y: star.y + Math.sin(angle) * GIANT.orbit };
  star.strikeAt = run.elapsedMs + warnings[star.wave];
}

export function inShelter(run) {
  const spot = run.giant.shelter;
  return !!spot && Math.hypot(run.blackHole.x - spot.x, run.blackHole.y - spot.y) <= GIANT.shelter;
}

export function updateSupergiant(run) {
  const star = run.giant;
  const h = run.blackHole;
  const distance = Math.hypot(h.x - star.x, h.y - star.y);
  if (star.stage !== 'exposed' && distance < GIANT.radius + h.radius * .62) {
    const angle = distance > 0 ? Math.atan2(h.y - star.y, h.x - star.x) : Math.PI / 2;
    const rim = GIANT.radius + h.radius * .62;
    h.x = star.x + Math.cos(angle) * rim;
    h.y = star.y + Math.sin(angle) * rim;
  }
  if (star.stage === 'feed') {
    const progress = feedProgress(run);
    if (progress < 1) return;
    star.stage = 'approach';
    run.pendingEvents.push({ type: 'giant-ready' });
  }
  if (star.stage === 'approach' && distance <= GIANT.orbit + 85) {
    star.stage = 'flare';
    star.angle = Math.atan2(h.y - star.y, h.x - star.x);
    prepareFlare(run);
  }
  if (star.stage === 'flare' && run.elapsedMs >= star.strikeAt) {
    star.burned = !inShelter(run);
    star.lastPulse = run.elapsedMs;
    if (star.burned) star.hits++;
    else star.wave++;
    run.pendingEvents.push({ type: star.burned ? 'flare-hit' : 'flare-dodge' });
    if (star.hits >= 2) return 'burned';
    if (star.wave < offsets.length) prepareFlare(run);
    else {
      star.shelter = null;
      star.stage = 'exposed';
    }
  }
  if (star.stage === 'exposed' && run.elapsedMs - star.lastPulse >= 560 && distance <= h.radius * .8) {
    star.stage = 'swallow';
    h.vx = h.vy = 0;
    run.pendingEvents.push({ type: 'giant-capture' });
  }
}
