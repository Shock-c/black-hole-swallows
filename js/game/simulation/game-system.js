import { GAME_CONFIG } from '../config.js';
import { setupGuard, updateGuard, resolveImpacts } from './guard.js';
import { createRunState } from './state.js';
import { updateAmbush, updateCollapse } from './collapse.js';
import { SATURN, createSaturn, growTowardSaturn, approachSaturn } from './saturn.js';
import { GIANT, createSupergiant, feedProgress, updateSupergiant } from './supergiant.js';
import { populateField, releaseStarShower } from './starfield.js';
import { clamp, distance, lerp } from '../utils/math.js';

// Long-range pulls shrink first and turn closer to the hole, keeping the arc on screen.
export function infallAngle(capture, t) {
  return capture.angle + (capture.nova ? t * t * 1.9 : t * (1.2 + t));
}

export function infallRadius(capture, t) {
  return capture.distance * (capture.nova ? (1 - t) * (1 - t * .32) : 1 - t * t);
}

export default class GameSystem {
  constructor(viewport) {
    this.viewport = viewport;
  }

  createRun(mode) {
    const run = createRunState(this.viewport);
    if (mode === 'guard') {
      setupGuard(run, this.viewport);
      return run;
    }
    run.saturn = createSaturn(run.blackHole);
    populateField(run);
    return run;
  }

  getLevel(run) {
    return run.levels[run.levelIndex];
  }

  beginPointer(run, point) {
    run.pointer.active = true;
    run.pointer.originX = point.x;
    run.pointer.originY = point.y;
    this.movePointer(run, point);
  }

  movePointer(run, point) {
    const stick = run.pointer;
    if (!stick.active) return;
    if (run.guard) {
      const g = run.guard;
      const margin = run.world.width * .084;
      g.target = clamp(point.x, margin, run.world.width - margin);
      // Keep the hole just above the thumb while still allowing a direct tap on a rock.
      g.targetY = clamp(point.y - margin, g.spawnY + margin + 30, g.horizon - margin);
      return;
    }
    const radius = GAME_CONFIG.stickRadius;
    const dx = point.x - stick.originX;
    const dy = point.y - stick.originY;
    const scale = Math.min(1, radius / (Math.hypot(dx, dy) || 1));
    // Carry the base with a long swipe, so reversing never requires retracing it.
    stick.originX = point.x - dx * scale;
    stick.originY = point.y - dy * scale;
    const roomX = dx < 0 ? stick.originX : this.viewport.width - stick.originX;
    const roomY = dy < 0 ? stick.originY : this.viewport.height - stick.originY;
    const x = dx * scale * radius / clamp(roomX, 5, radius);
    const y = dy * scale * radius / clamp(roomY, 5, radius);
    const limit = Math.min(1, radius / (Math.hypot(x, y) || 1));
    stick.x = x * limit;
    stick.y = y * limit;
  }

  endPointer(run) {
    run.pointer.active = false;
  }

  update(run, deltaSeconds, clockSeconds = deltaSeconds) {
    if (run.finished) return;
    if (run.guard) {
      let remaining = clockSeconds;
      while (remaining > 0 && !run.finished) {
        const step = Math.min(remaining, 1 / 60);
        updateGuard(run, step);
        this.resolveCollisions(run);
        const reason = resolveImpacts(run);
        if (reason) this.finishRun(run, false, reason);
        remaining -= step;
      }
      return;
    }
    if (run.crossingMs > 0) {
      const before = run.crossingMs;
      run.crossingMs = Math.max(0, before - clockSeconds * 1000);
      if (before > GAME_CONFIG.crossingMs / 2 && run.crossingMs <= GAME_CONFIG.crossingMs / 2) {
        this.advanceLevel(run);
      }
      return;
    }
    const saturn = run.saturn;
    if (saturn && saturn.captureMs !== null && !saturn.consumed) {
      saturn.captureMs = Math.min(SATURN.swallowMs, saturn.captureMs + deltaSeconds * 1000);
      const focus = 1 - Math.exp(-3.8 * deltaSeconds);
      const framing = Math.min(this.viewport.width / (saturn.radius * 5), 1.14);
      run.camera.zoom = lerp(run.camera.zoom, framing, focus);
      run.camera.x = lerp(run.camera.x, (saturn.x + run.blackHole.x) / 2 - this.viewport.width / (2 * run.camera.zoom), focus);
      run.camera.y = lerp(run.camera.y, (saturn.y + run.blackHole.y) / 2 - this.viewport.height / (2 * run.camera.zoom), focus);
      if (saturn.captureMs >= SATURN.swallowMs) {
        saturn.consumed = true;
        run.score += SATURN.points;
        run.stats.planets++;
        run.stats.swallowed++;
        run.blackHole.pulse = 1;
        run.crossingMs = GAME_CONFIG.crossingMs;
        run.pendingEvents.push({ type: 'stage-clear' });
      }
      return;
    }
    const giant = run.giant;
    if (giant && giant.stage === 'swallow') {
      giant.captureMs = Math.min(GIANT.swallowMs, giant.captureMs + deltaSeconds * 1000);
      if (giant.captureMs === GIANT.swallowMs) {
        run.score += GIANT.bonus;
        run.stats.swallowed++;
        this.finishRun(run, true, '红超巨星已吞没');
      }
      return;
    }
    const deadline = run.collapse ? Math.min(run.durationMs, run.collapse.deadline) : run.durationMs;
    run.elapsedMs = Math.min(deadline, run.elapsedMs + clockSeconds * 1000);
    this.updateBlackHole(run, deltaSeconds);
    this.updateItems(run, deltaSeconds);
    this.resolveCollisions(run);
    this.updateCamera(run, deltaSeconds);
    if (saturn) {
      const ambush = updateAmbush(run);
      if (ambush === 'hit') {
        this.finishRun(run, false, '星震爆发时，让洞心离开红圈');
        return;
      }
      if (ambush === 'dodge') this.startRush(run);
    }
    approachSaturn(run, deltaSeconds);
    if (saturn && saturn.captureMs !== null) return;
    if (giant) {
      const previousStage = giant.stage;
      if (updateSupergiant(run) === 'burned') this.finishRun(run, false, '被耀斑击中两次 · 爆发时让洞心留在青圈内');
      if (previousStage === 'flare' && giant.stage === 'exposed') this.startRush(run);
      if (giant.stage === 'swallow') return;
    } else updateCollapse(run);

    if (run.elapsedMs >= run.durationMs) {
      this.finishRun(run, false, '单局时间已到');
    } else if (run.collapse && run.elapsedMs >= run.collapse.deadline) {
      this.finishRun(run, false, '星域坍缩，未能及时吞下土星');
    }
  }

  updateBlackHole(run, deltaSeconds) {
    const blackHole = run.blackHole;
    const growthSpan = GAME_CONFIG.maxRadius - GAME_CONFIG.initialRadius || 1;
    const growthNormalized = clamp((blackHole.radius - GAME_CONFIG.initialRadius) / growthSpan, 0, 1);
    const effectiveSpeed = GAME_CONFIG.blackHoleSpeed * (1 + growthNormalized * GAME_CONFIG.blackHoleSpeedGrowthFactor);
    const stick = run.pointer;
    const length = Math.hypot(stick.x, stick.y);
    const speed = stick.active ? effectiveSpeed * clamp((length - 2) / (GAME_CONFIG.stickRadius - 2), 0, 1) : 0;
    const targetVx = stick.x / (length || 1) * speed;
    const targetVy = stick.y / (length || 1) * speed;
    const turningBack = targetVx * blackHole.vx + targetVy * blackHole.vy < 0;
    const rate = !speed || turningBack ? 48 : 29;
    const response = 1 - Math.exp(-rate * deltaSeconds);
    // Integrate the velocity ramp so short corrections travel equally far at 30 or 120 Hz.
    blackHole.x += targetVx * deltaSeconds + (blackHole.vx - targetVx) * response / rate;
    blackHole.y += targetVy * deltaSeconds + (blackHole.vy - targetVy) * response / rate;
    blackHole.vx = lerp(blackHole.vx, targetVx, response);
    blackHole.vy = lerp(blackHole.vy, targetVy, response);

    blackHole.x = clamp(blackHole.x, blackHole.radius, run.world.width - blackHole.radius);
    blackHole.y = clamp(blackHole.y, blackHole.radius, run.world.height - blackHole.radius);
    blackHole.rotation += deltaSeconds * (run.levelIndex === 0 ? 1.8 : 2.6);
    blackHole.pulse = Math.max(0, blackHole.pulse - deltaSeconds * 2.4);
  }

  updateItems(run, deltaSeconds, items = run.items) {
    const width = run.world.width;
    const height = run.world.height;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];

      if (item.capture) continue;

      item.x += item.vx * deltaSeconds;
      item.y += item.vy * deltaSeconds;
      item.phase += deltaSeconds * item.wobbleSpeed;

      if (item.x < item.radius || item.x > width - item.radius) {
        item.vx *= -1;
        item.x = clamp(item.x, item.radius, width - item.radius);
      }

      if (item.y < item.radius || item.y > height - item.radius) {
        item.vy *= -1;
        item.y = clamp(item.y, item.radius, height - item.radius);
      }
    }
  }

  resolveCollisions(run) {
    const star = run.giant;
    const rushSize = run.guard ? run.world.width * .075 : 105;
    const rushReach = run.elapsedMs < run.rushUntil ? rushSize : 0;
    const guard = run.guard;
    const beltReach = star ? run.blackHole.radius * feedProgress(run) * .55 : 0;
    let nearestGap = Infinity;
    run.nearestFood = null;
    for (let i = run.items.length - 1; i >= 0; i -= 1) {
      const entity = run.items[i];
      const hole = run.blackHole;
      if (!entity.capture) {
        const gap = distance(hole.x, hole.y, entity.x, entity.y);
        const contact = hole.radius + entity.radius * 0.72;
        // Oversized bodies drift aside on contact and remain available to revisit.
        if (entity.radius > hole.radius) {
          if (gap < contact * 0.76) {
            const angle = Math.atan2(entity.y - hole.y, entity.x - hole.x);
            entity.x = clamp(hole.x + Math.cos(angle) * contact * 0.76, entity.radius, run.world.width - entity.radius);
            entity.y = clamp(hole.y + Math.sin(angle) * contact * 0.76, entity.radius, run.world.height - entity.radius);
          }
          continue;
        }

        const reach = 9 + rushReach + beltReach + (hole.radius - GAME_CONFIG.initialRadius) * 1.12 + (run.elapsedMs < run.surgeUntil ? hole.radius * 0.6 : 0);
        let pullRadius = contact + reach;
        if (guard) {
          const width = run.world.width;
          const active = guard.until.magnet > run.elapsedMs;
          pullRadius = active ? width * .55 : contact + width * .044 + rushReach;
          if (guard.novaUntil > run.elapsedMs) pullRadius = Infinity;
          // A frozen rock can be rescued anywhere below the hole by lining up horizontally.
          if (guard.until.freeze > run.elapsedMs && entity.y > hole.y &&
              Math.abs(entity.x - hole.x) <= pullRadius) pullRadius = Math.max(pullRadius, gap);
        }
        if (gap > pullRadius) {
          if (gap < nearestGap) {
            nearestGap = gap;
            run.nearestFood = entity;
          }
          continue;
        }
        const nova = guard && guard.novaUntil > run.elapsedMs;
        entity.capture = {
          start: run.elapsedMs, nova,
          duration: nova ? 340 + Math.min(490, gap * 1.25) : 230 + Math.min(190, gap),
          angle: Math.atan2(entity.y - hole.y, entity.x - hole.x),
          distance: gap,
          progress: 0,
        };
      }

      const capture = entity.capture;
      const t = Math.min(1, (run.elapsedMs - capture.start) / capture.duration);
      capture.progress = t;
      const angle = infallAngle(capture, t);
      const radius = infallRadius(capture, t);
      entity.x = hole.x + Math.cos(angle) * radius;
      entity.y = hole.y + Math.sin(angle) * radius;
      if (t === 1) this.absorbItem(run, entity, i);
    }
  }

  recordSwallow(run, points, nova = false) {
    const stats = run.stats;
    const surge = run.elapsedMs < run.surgeUntil;
    const awarded = points * (nova || surge ? 2 : 1);
    run.score += awarded;
    stats.swallowed += 1;
    if (run.saturn) growTowardSaturn(run);
    else if (run.giant && run.giant.stage === 'feed') {
      const star = run.giant;
      run.blackHole.radius = Math.max(star.entryRadius, star.entryRadius + (GIANT.radius - star.entryRadius) * feedProgress(run));
    }
    run.blackHole.pulse = 1;
    const chainWindow = run.guard ? 1150 : GAME_CONFIG.chainWindowMs;
    const continuing = run.elapsedMs - stats.lastSwallowAt <= chainWindow;
    stats.currentChain = continuing ? stats.currentChain + 1 : 1;
    stats.bestChain = Math.max(stats.bestChain, stats.currentChain);
    stats.lastSwallowAt = run.elapsedMs;
    if (!run.guard && !surge && stats.currentChain % GAME_CONFIG.surgeChain === 0) {
      run.surgeUntil = run.elapsedMs + GAME_CONFIG.surgeMs;
      run.pendingEvents.push({ type: 'surge' });
    }
    return awarded;
  }

  absorbItem(run, item, index, items = run.items) {
    items.splice(index, 1);
    const points = this.recordSwallow(run, item.points, item.capture?.nova);
    if (item.kind >= 3) {
      run.stats.planets += 1;
      if (!run.guard && run.stats.planets === 1) run.pendingEvents.push({ type: 'first-planet' });
    }

    run.pendingEvents.push({
      type: 'absorb',
      x: item.x,
      y: item.y,
      radius: item.radius,
      points,
      color: item.gold ? '#ffdc91' : this.getLevel(run).palette.smaller[0],
    });
  }

  startRush(run) {
    run.rushUntil = run.elapsedMs + GAME_CONFIG.rushMs;
    run.surgeUntil = run.rushUntil;
    releaseStarShower(run);
    run.pendingEvents.push({ type: 'star-shower' });
  }

  advanceLevel(run) {
    run.levelIndex = 1;
    run.saturn = null;
    run.collapse = null;
    run.stats.levelReached = 2;
    run.surgeUntil = 0;
    run.rushUntil = 0;
    run.ambush = null;
    run.stats.currentChain = 0;
    run.stats.lastSwallowAt = -9999;
    run.pendingEvents.push({ type: 'map-change' });
    run.blackHole.x = run.world.width / 2;
    run.blackHole.y = run.world.height / 2;
    run.blackHole.vx = 0;
    run.blackHole.vy = 0;
    run.blackHole.radius = Math.min(GAME_CONFIG.maxRadius, run.blackHole.radius + GAME_CONFIG.growthStep);
    run.camera.x = run.blackHole.x - this.viewport.width / (2 * run.camera.zoom);
    run.camera.y = run.blackHole.y - this.viewport.height / (2 * run.camera.zoom);
    run.giant = createSupergiant(run);
    populateField(run);
  }

  finishRun(run, success, reason) {
    if (run.finished) {
      return;
    }

    run.finished = true;
    run.success = success;
    run.stats.deathReason = success ? '' : reason;
    run.pendingEvents.push({
      type: 'finish',
      success,
      reason,
    });
  }

  updateCamera(run, deltaSeconds) {
    const hole = run.blackHole;
    const minZoom = Math.max(this.viewport.width / run.world.width, this.viewport.height / run.world.height);
    const targetZoom = clamp(this.viewport.width * 0.21 / hole.radius, minZoom, 1);
    const zoomAlpha = 1 - Math.exp(-4 * deltaSeconds);
    run.camera.zoom = lerp(run.camera.zoom, targetZoom, zoomAlpha);

    const viewWidth = this.viewport.width / run.camera.zoom;
    const viewHeight = this.viewport.height / run.camera.zoom;
    const hudHeight = (84 + (this.viewport.hudTop || 0)) / run.camera.zoom;
    const lookX = clamp(hole.vx * 0.24, -viewWidth * 0.16, viewWidth * 0.16);
    const lookY = clamp(hole.vy * 0.24, -viewHeight * 0.12, viewHeight * 0.12);
    const targetX = clamp(hole.x + lookX - viewWidth / 2, 0, run.world.width - viewWidth);
    const targetY = clamp(hole.y + lookY - (viewHeight + hudHeight) / 2, -hudHeight, run.world.height - viewHeight);

    const alpha = 1 - Math.exp(-GAME_CONFIG.cameraSmoothing * deltaSeconds);
    run.camera.x = clamp(lerp(run.camera.x, targetX, alpha), 0, run.world.width - viewWidth);
    run.camera.y = clamp(lerp(run.camera.y, targetY, alpha), -hudHeight, run.world.height - viewHeight);
  }

  createSnapshot(run) {
    return {
      mode: run.guard ? 'guard' : 'story',
      wave: run.guard?.wave,
      perfect: run.guard?.perfect,
      hits: run.guard?.hits,
      collected: run.guard?.collected,
      blocked: run.guard?.blocked,
      healed: run.guard?.healed,
      success: run.success,
      score: run.score,
      elapsedMs: run.elapsedMs,
      levelReached: run.stats.levelReached,
      swallowed: run.stats.swallowed,
      planets: run.stats.planets,
      radius: Math.round(run.blackHole.radius),
      bestChain: run.stats.bestChain,
      reason: run.success ? '从第一颗碎星，到吞下红超巨星' : run.stats.deathReason,
    };
  }
}
