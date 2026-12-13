import { clamp, randomRange } from '../utils/math.js';

// Fixed world sizes let the player return to a landmark and swallow it later.
function rock(level, x, y, kind) {
  const radius = level.sizes[kind] * randomRange(0.88, 1.12);
  const angle = randomRange(0, Math.PI * 2);
  const speed = kind < 2 ? randomRange(2, 7) : randomRange(0.3, 2);
  return { x, y, kind, radius, points: Math.round(radius * level.scoreFactor),
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    phase: angle, wobbleSpeed: randomRange(0.3, 0.8) };
}

function vein(run, cx, cy, heading, count, rich) {
  const level = run.levels[run.levelIndex];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) - 0.5;
    const along = t * (rich ? 265 : 185);
    const across = Math.sin(t * 4.5) * 30 + randomRange(-17, 17);
    const n = Math.random();
    const kind = n < 0.50 ? 0 : n < 0.82 ? 1 : 2;
    const x = cx + along * Math.cos(heading) - across * Math.sin(heading);
    const y = cy + along * Math.sin(heading) + across * Math.cos(heading);
    const item = rock(level, x, y, kind);
    item.x = clamp(x, item.radius, run.world.width - item.radius);
    item.y = clamp(y, item.radius, run.world.height - item.radius);
    run.items.push(item);
  }
}

export function populateField(run) {
  const level = run.levels[run.levelIndex];
  const { width, height } = run.world;
  const cols = Math.max(3, Math.round(width / 330));
  const rows = Math.max(4, Math.round(height / 350));
  run.items = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = width * (col + randomRange(.32, .68)) / cols;
      const y = height * (row + randomRange(.32, .68)) / rows;
      if (Math.hypot(x - width / 2, y - height / 2) < 215) continue;
      const heading = run.levelIndex ? Math.atan2(y - height / 2, x - width / 2) + Math.PI / 2 : randomRange(-1.2, 1.2);
      vein(run, x, y, heading, run.levelIndex ? 14 : 7, !!run.levelIndex);
      const landmark = rock(level, x, y, Math.random() < .72 ? 3 : 4);
      run.items.push(landmark);
    }
  }
  const h = run.blackHole;
  // A readable first approach on both maps, followed by a fork into the wider field.
  for (let i = 0; i < (run.levelIndex ? 20 : 10); i++) {
    run.items.push(rock(level, h.x + Math.sin(i * .45) * 42, h.y + (run.levelIndex ? 84 : 31) + i * 28, i % 4 === 3 ? 1 : 0));
  }
  if (run.saturn) {
    const s = run.saturn;
    // Crescent of food starting between the hole and Saturn, then looping around it.
    for (let i = 0; i < 52; i++) {
      const angle = 1.95 + i * .095;
      const orbit = 134 + (i % 3) * 25 + i * 1.2;
      run.items.push(rock(level, s.x + Math.cos(angle) * orbit,
        s.y + Math.sin(angle) * orbit, i % 6 === 5 ? 2 : i % 3 === 2 ? 1 : 0));
    }
  } else {
    // Two outward streams branch from the star. Larger bodies sit downstream.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 68; i++) {
        const t = i / 67;
        const x = h.x + side * (90 + 475 * Math.sin(t * 2.55)) + randomRange(-24, 24);
        const y = h.y + 120 + t * 1040 + randomRange(-28, 28);
        const kind = i % 10 === 8 ? 3 : i % 4 === 1 ? 2 : i % 2;
        run.items.push(rock(level, x, y, kind));
      }
    }
  }
}

export function releaseStarShower(run) {
  const h = run.blackHole;
  const level = run.levels[run.levelIndex];
  const count = run.levelIndex ? 54 : 38;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const spread = h.radius + 27 + Math.sqrt(i / count) * (h.radius * .8 + 30);
    const kind = run.levelIndex && i % 4 === 0 ? 3 : i % 5 === 0 ? 1 : 0;
    const item = rock(level, h.x + Math.cos(angle) * spread, h.y + Math.sin(angle) * spread, kind);
    item.radius = Math.min(item.radius, h.radius * .92);
    item.x = clamp(item.x, item.radius, run.world.width - item.radius);
    item.y = clamp(item.y, item.radius, run.world.height - item.radius);
    item.points = Math.round(item.radius * level.scoreFactor);
    item.gold = true;
    run.items.push(item);
  }
}
