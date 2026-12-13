// node --test tests/guard.test.mjs (Node 22.7+)
import test from 'node:test';
import assert from 'node:assert/strict';
import GameSystem from '../js/game/simulation/game-system.js';
import { activateSkill, surfaceY } from '../js/game/simulation/guard.js';
import { INTEGRITY } from '../js/game/content/guard.js';
import { loadRecords, recordRun } from '../js/game/simulation/records.js';
import TouchController from '../js/game/input/touch-controller.js';
import PlayScene from '../js/game/scenes/play-scene.js';

const viewport = { width: 390, height: 844, hudTop: 84 };
const system = new GameSystem(viewport);

function arena() {
  const run = system.createRun('guard');
  run.items.length = 0;
  run.guard.nextBurst = Infinity;
  return run;
}

function rock(x, y, damage = 1) {
  return { x, y, damage, vx: 0, vy: 100, phase: 0, radius: 10, points: 30, kind: 0 };
}

test('missed rocks strike the curved horizon once, captured rocks never hit', () => {
  const r = arena();
  const h = r.blackHole;
  r.items.push(rock(24, surfaceY(r, 24) - 11, 2), rock(h.x, h.y));
  system.update(r, .6);
  assert.equal(r.stats.swallowed, 1);
  assert.equal(r.guard.integrity, INTEGRITY - 2);
  assert.equal(r.guard.hits, 1);
  assert.equal(r.guard.craters.length, 1);
  assert.equal(r.items.length, 0);
});

test('repair consumes no cooldown at full health and removes five damage from actual craters', () => {
  const r = arena();
  assert.equal(activateSkill(r, 'repair'), false);
  for (const x of [30, 80, 300]) r.items.push(rock(x, surfaceY(r, x) - 10, 2));
  system.update(r, .02);
  assert.equal(activateSkill(r, 'repair'), true);
  assert.equal(r.guard.integrity, INTEGRITY - 1);
  assert.deepEqual(r.guard.craters.map(c => c.damage), [1]);
  assert.equal(activateSkill(r, 'repair'), false);
  system.update(r, 13.01);
  assert.equal(activateSkill(r, 'repair'), true);
  assert.equal(r.guard.integrity, INTEGRITY);
  assert.equal(r.guard.craters.length, 0);
});

test('freeze pauses falling and spawning but allows a last-second rescue below the hole', () => {
  const r = arena();
  r.guard.nextBurst = 100;
  const y = surfaceY(r, 32) - 12;
  r.items.push(rock(32, y));
  activateSkill(r, 'freeze');
  system.update(r, 1);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].y, y);
  system.beginPointer(r, { x: 32, y: 500 });
  system.update(r, .9);
  assert.equal(r.stats.swallowed, 1);
  assert.equal(r.guard.integrity, INTEGRITY);
  system.update(r, .4);
  assert.ok(r.items.length > 0);
  assert.ok(Math.abs(r.guard.motionMs - 200) < 1e-5);
});

test('magnet extends suction temporarily without moving the hole', () => {
  const r = arena();
  const spawn = () => r.items.push(rock(38, r.blackHole.y - 10));
  spawn();
  system.update(r, .05);
  assert.ok(!r.items[0].capture);
  activateSkill(r, 'magnet');
  system.update(r, .6);
  assert.equal(r.stats.swallowed, 1);
  system.update(r, 2.2);
  spawn();
  system.update(r, .05);
  assert.ok(!r.items[0].capture);
  assert.equal(r.blackHole.x, 195);
});

test('fatal impact ends survival exactly once and skills cannot undo the result', () => {
  const r = arena();
  r.guard.integrity = 1;
  r.items.push(rock(55, surfaceY(r, 55) - 10, 2));
  system.update(r, .1);
  const result = system.createSnapshot(r);
  assert.equal(r.guard.integrity, 0);
  assert.equal(activateSkill(r, 'repair'), false);
  system.update(r, 1);
  assert.deepEqual(system.createSnapshot(r), result);
  assert.equal(r.pendingEvents.filter(e => e.type === 'finish').length, 1);
  assert.match(result.reason, /母星破碎/);
});

test('a second finger can activate a skill without stealing the drag', t => {
  globalThis.wx = { onTouchStart() {}, onTouchMove() {}, onTouchEnd() {}, onTouchCancel() {} };
  t.after(() => { delete globalThis.wx; });
  const scene = Object.create(PlayScene.prototype);
  scene.run = arena();
  scene.app = { gameSystem: system };
  scene.musicButton = { contains: () => false };
  const input = new TouchController(() => scene);
  const move = { identifier: 1, clientX: 50, clientY: 600 };
  const skill = { identifier: 2, clientX: 320, clientY: 770 };
  input.handleStart({ touches: [move], changedTouches: [move] });
  input.handleStart({ touches: [move, skill], changedTouches: [skill] });
  assert.equal(scene.run.guard.until.freeze, 2100);
  assert.equal(scene.run.guard.target, 50);
  input.handleEnd({ touches: [move], changedTouches: [skill] });
  input.handleMove({ changedTouches: [{ ...move, clientX: 195 }] });
  assert.equal(scene.run.guard.target, 195);
  input.handleEnd({ touches: [], changedTouches: [move] });
  assert.equal(scene.run.pointer.active, false);
});

test('guard times rank separately from earlier scores and survive reload', t => {
  let saved = { score: 8120, time: 40000, tide: 1000, ladder: [{ passed: 5 }] };
  globalThis.wx = {
    getStorageSync: () => structuredClone(saved),
    setStorageSync: (_, data) => { saved = structuredClone(data); },
  };
  t.after(() => { delete globalThis.wx; });
  const records = loadRecords();
  const submit = (elapsedMs, score) => recordRun(records, { mode: 'guard', elapsedMs, score }).rank;
  for (let i = 1; i <= 9; i++) assert.equal(submit(i * 1000, 50000 - i), 1);
  assert.equal(submit(9000, 60000), 1);
  assert.equal(submit(50, 99999), 0);
  assert.deepEqual(loadRecords(), records);
  assert.equal(records.guards.length, 8);
  assert.equal(records.guards[0].score, 60000);
  assert.equal(records.ladder[0].passed, 5);
  assert.deepEqual([records.score, records.time, records.tide], [8120, 40000, 1000]);
});

test('a tap aims above the thumb in two dimensions and stops there after release', () => {
  const r = arena();
  const h = r.blackHole;
  const startY = h.y;
  system.beginPointer(r, { x: 85, y: 340 });
  system.endPointer(r);
  system.update(r, .6);
  assert.ok(h.y < startY - 130);
  assert.ok(h.y < 340 && h.y > 290);
  assert.ok(Math.abs(h.x - 85) < .1);
  const y = h.y;
  system.update(r, .5);
  assert.ok(Math.abs(h.y - y) < .01);
  system.beginPointer(r, { x: 270, y: 10000 });
  system.update(r, .7);
  assert.ok(h.y > startY && h.y < r.guard.horizon);
  system.movePointer(r, { x: 270, y: 0 });
  system.update(r, .7);
  assert.ok(h.y > r.guard.spawnY && h.y < startY);
});

test('moving up cannot change fall speed, and the end of each wave leaves breathing room', () => {
  for (const size of [viewport, { width: 320, height: 568, hudTop: 60 }]) {
    const game = new GameSystem(size);
    const r = game.createRun('guard');
    const g = r.guard;
    const flight = item => (g.homeY - g.spawnY) / item.vy;
    assert.ok(r.items.every(o => flight(o) > 2.4));
    game.beginPointer(r, { x: 18, y: 10 });
    game.update(r, 1.2);
    assert.ok(r.items.every(o => flight(o) > 2.4));
    // Clear the early drops manually so this only tests the end of the schedule.
    for (let i = 0; i < 5; i++) {
      game.update(r, 1.6);
      r.items.length = 0;
    }
    game.update(r, 4.8);
    assert.equal(g.wave, 1);
    assert.equal(r.items.length, 0);
    assert.equal(g.core, null);
    game.update(r, 1.1);
    assert.equal(g.wave, 2);
    assert.ok(r.items.every(item => item.gold));
  }
});

test('a gold core pulls from across the screen and locks in double points', () => {
  const r = arena();
  const g = r.guard;
  g.core = { type: 'nova', x: r.blackHole.x, y: r.blackHole.y, vy: 0 };
  r.items.push(rock(28, 175), rock(350, 280));
  system.update(r, 1.4);
  assert.equal(g.collected, 1);
  assert.equal(r.score, 250 + 2 * 60);
  assert.equal(g.core, null);
  r.items.push(rock(35, 188));
  system.update(r, 1);
  assert.equal(r.score, 250 + 3 * 60);
  r.items.push(rock(35, 188));
  system.update(r, .1);
  assert.equal(r.items[0].capture, undefined);
});

test('shield absorbs three impacts including heavy rocks, a missed core is harmless', () => {
  const r = arena();
  const g = r.guard;
  g.core = { type: 'nova', x: 10, y: surfaceY(r, 10), vy: 30 };
  system.update(r, .05);
  assert.equal(g.core, null);
  assert.equal(g.hits, 0);
  assert.equal(g.collected, 0);
  g.core = { type: 'shield', x: r.blackHole.x, y: r.blackHole.y, vy: 0 };
  for (let i = 0; i < 4; i++) r.items.push(rock(42, surfaceY(r, 42) - 10, 2));
  system.update(r, .05);
  assert.equal(g.collected, 1);
  assert.equal(g.blocked, 3);
  assert.equal(g.hits, 1);
  assert.equal(g.shield, 0);
  assert.equal(g.integrity, INTEGRITY - 2);
});
