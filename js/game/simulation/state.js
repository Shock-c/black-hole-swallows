import { GAME_CONFIG } from '../config.js';
import { LEVELS } from '../content/levels.js';

export function createRunState(viewport) {
  const worldWidth = Math.max(1800, viewport.width * GAME_CONFIG.mapScale);
  const worldHeight = Math.max(3400, viewport.height * GAME_CONFIG.mapScale);
  const centerX = worldWidth / 2;
  const centerY = worldHeight / 2;

  return {
    elapsedMs: 0,
    durationMs: GAME_CONFIG.durationMs,
    world: {
      width: worldWidth,
      height: worldHeight,
    },
    camera: {
      x: centerX - viewport.width / 2,
      y: centerY - viewport.height / 2,
      zoom: 1,
    },
    levelIndex: 0,
    levels: LEVELS,
    score: 0,
    surgeUntil: 0,
    crossingMs: 0,
    collapse: null,
    finished: false,
    success: false,
    blackHole: {
      x: centerX,
      y: centerY,
      vx: 0,
      vy: 0,
      radius: GAME_CONFIG.initialRadius,
      rotation: 0,
      pulse: 0,
    },
    pointer: {
      active: false,
      originX: 0,
      originY: 0,
      x: 0,
      y: 0,
    },
    items: [],
    ambush: null,
    rushUntil: 0,
    stats: {
      swallowed: 0,
      planets: 0,
      bestChain: 0,
      currentChain: 0,
      lastSwallowAt: -9999,
      levelReached: 1,
      deathReason: '',
    },
    pendingEvents: [],
  };
}
