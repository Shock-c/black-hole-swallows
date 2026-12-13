import { clamp } from '../utils/math.js';
import { SATURN } from './saturn.js';

function markImpact(run, warningMs, lead, radius) {
  const h = run.blackHole;
  return {
    x: clamp(h.x + h.vx * lead, h.radius, run.world.width - h.radius),
    y: clamp(h.y + h.vy * lead, h.radius, run.world.height - h.radius),
    radius,
    warningMs,
    strikesAt: run.elapsedMs + warningMs,
    resolved: false,
    hit: false,
  };
}

export function updateCollapse(run) {
  const level = run.levels[run.levelIndex];
  const rules = level.collapse;
  let crisis = run.collapse;
  if (!crisis) {
    const base = run.levelIndex ? run.levels[0].targetScore : 0;
    if (run.score < base + (level.targetScore - base) * rules.trigger) return;
    crisis = run.collapse = {
      deadline: Math.min(run.durationMs, run.elapsedMs + rules.windowMs),
      nextMark: run.elapsedMs + 900,
      impact: null, lastBeat: null,
    };
  }
  const impact = crisis.impact;
  if (impact && !impact.resolved && run.elapsedMs >= impact.strikesAt) {
    impact.resolved = true;
    const h = run.blackHole;
    if (Math.hypot(h.x - impact.x, h.y - impact.y) < impact.radius) {
      impact.hit = true;
      crisis.deadline -= rules.penaltyMs;
      run.pendingEvents.push({ type: 'quake-hit' });
    }
  }
  if (run.elapsedMs >= crisis.nextMark) {
    crisis.impact = markImpact(run, rules.warningMs, .52, Math.min(140, 65 + run.blackHole.radius * .36));
    crisis.nextMark = run.elapsedMs + rules.intervalMs;
  }
  const seconds = Math.ceil((Math.min(crisis.deadline, run.durationMs) - run.elapsedMs) / 1000);
  if (seconds <= 5 && seconds > 0 && crisis.lastBeat !== seconds) {
    run.pendingEvents.push({ type: 'alarm' });
    crisis.lastBeat = seconds;
  }
}

export function updateAmbush(run) {
  if (!run.ambush) {
    if (run.score < 5200 || run.score >= SATURN.returnScore) return;
    run.ambush = markImpact(run, 1450, .88, 118);
    run.pendingEvents.push({ type: 'alarm' });
    return;
  }
  const impact = run.ambush;
  if (impact.resolved || run.elapsedMs < impact.strikesAt) return;
  impact.resolved = true;
  const h = run.blackHole;
  impact.hit = Math.hypot(h.x - impact.x, h.y - impact.y) <= impact.radius;
  return impact.hit ? 'hit' : 'dodge';
}
