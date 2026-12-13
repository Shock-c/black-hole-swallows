export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(start, end, alpha) {
  return start + (end - start) * alpha;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export function randomInt(min, max) {
  return Math.round(randomRange(min, max));
}

export function pickWeighted(items) {
  let total = 0;
  for (let i = 0; i < items.length; i += 1) {
    total += items[i].weight;
  }

  let threshold = Math.random() * total;

  for (let i = 0; i < items.length; i += 1) {
    threshold -= items[i].weight;
    if (threshold <= 0) {
      return items[i];
    }
  }

  return items[items.length - 1];
}
