import { drawCore, drawDefense, drawGuardHud } from '../render/guard.js';
import { infallAngle, infallRadius } from '../simulation/game-system.js';
import { activateSkill } from '../simulation/guard.js';
import { drawFeeding } from '../render/kinetics.js';
import BaseScene from './base-scene.js';
import Button from '../ui/button.js';
import { GAME_CONFIG } from '../config.js';
import { drawCenteredText, drawPanel, drawProgressBar } from '../utils/draw.js';
import { clamp, randomRange } from '../utils/math.js';

import { createMinerals, drawAccretion, drawSpace, drawStar } from '../render/space-art.js';
import { drawImpact } from '../render/collapse.js';
import { drawCelebration } from '../render/celebration.js';

import { drawSaturn, drawSaturnBeacon, drawTargetBeacon } from '../render/saturn.js';
import { drawSupergiant, drawFlare } from '../render/supergiant.js';
import { GIANT, feedProgress, inShelter } from '../simulation/supergiant.js';
import { SATURN } from '../simulation/saturn.js';

export default class PlayScene extends BaseScene {
  constructor(app, mode) {
    super(app);
    this.run = app.gameSystem.createRun(mode);
    this.effects = [];
    this.minerals = createMinerals();
    this.toasts = [];
    this.lastAbsorbSound = -1000;
    this.endDelayMs = null;
    this.musicButton = new Button({
      x: 20,
      y: app.viewport.hudTop + 9,
      width: 74,
      height: 40,
      label: '音效开',
      fill: 'rgba(255, 255, 255, 0.08)',
    });
    this.starfields = [
      this.createStarfield('#7be4ff', 34),
      this.createStarfield('#ff9ce3', 42),
    ];
  }

  update(deltaSeconds, clockSeconds) {
    this.app.gameSystem.update(this.run, deltaSeconds, clockSeconds);
    this.processEvents();
    this.updateEffects(deltaSeconds);

    if (this.endDelayMs !== null) {
      this.endDelayMs -= deltaSeconds * 1000;
      if (this.endDelayMs <= 0) {
        this.app.showResult(this.app.gameSystem.createSnapshot(this.run));
      }
    }
  }

  onSecondaryTouch(point) {
    if (!this.run.guard) return false;
    for (const button of this.run.guard.buttons) {
      const { x, y, width, height, skill } = button;
      if (point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height) {
        activateSkill(this.run, skill.id);
        return true;
      }
    }
    return false;
  }

  onTouchStart(point) {
    if (!point) {
      return;
    }

    if (this.musicButton.contains(point.x, point.y)) {
      this.app.toggleAudio();
      return;
    }

    this.skillTouch = this.onSecondaryTouch(point) ? point : null;
    if (!this.skillTouch) this.app.gameSystem.beginPointer(this.run, point);
  }

  onTouchMove(point) {
    if (!point) {
      return;
    }

    if (this.skillTouch) {
      if (Math.hypot(point.x - this.skillTouch.x, point.y - this.skillTouch.y) < 12) return;
      this.skillTouch = null;
      this.app.gameSystem.beginPointer(this.run, point);
      return;
    }
    this.app.gameSystem.movePointer(this.run, point);
  }

  onTouchEnd() {
    this.skillTouch = null;
    this.app.gameSystem.endPointer(this.run);
  }

  processEvents() {
    while (this.run.pendingEvents.length > 0) {
      const event = this.run.pendingEvents.shift();

      if (event.type === 'absorb') {
        const last = this.effects[this.effects.length - 1];
        if (last && last.type === 'burst' && last.life > 0.31) {
          last.points += event.points;
          last.radius = Math.max(last.radius, event.radius);
        } else {
          this.effects.push({ ...event, type: 'burst', life: 0.45, maxLife: 0.45 });
        }
        if (this.run.elapsedMs - this.lastAbsorbSound >= 75) {
          this.app.audio.playAbsorb(this.run.stats.currentChain);
          this.lastAbsorbSound = this.run.elapsedMs;
        }
      } else if (event.type === 'saturn-capture' || event.type === 'giant-capture') {
        this.effects.length = 0;
        this.toasts.length = 0;
        this.app.audio.playSaturn();
      } else if (event.type === 'skill') {
        const h = this.run.blackHole;
        this.effects.push({ type: 'flash', x: h.x, y: h.y, radius: 12, life: .32, maxLife: .32, color: event.color });
        this.app.audio.playSurge();
      } else if (event.type === 'star-shower') {
        const h = this.run.blackHole;
        this.effects.push({ type: 'flash', x: h.x, y: h.y, radius: h.radius * 1.5,
          life: .72, maxLife: .72, color: '#ffdc91' });
        this.app.audio.playSurge();
      } else if (event.type === 'alarm') {
        this.app.audio.playAlarm();
      } else if (event.type === 'meteor-hit' || event.type === 'quake-hit' || event.type === 'flare-hit') {
        this.app.audio.playImpact();
      } else if (event.type === 'first-planet') {
        this.toasts.push({ text: '第一颗行星入腹', subText: '继续长大，整条星带都可以吞下', color: '#ffdb9a', life: 1.8, maxLife: 1.8 });
        this.app.audio.playSurge();
      } else if (event.type === 'surge' || event.type === 'giant-ready' || event.type === 'flare-dodge') {
        this.app.audio.playSurge();
      } else if (event.type === 'stage-clear') {
        this.toasts.length = 0;
        this.app.audio.playClear();
      } else if (event.type === 'map-change') {
        this.effects.length = 0;
      } else if (event.type === 'finish') {
        if (this.run.guard) {
          this.app.audio.playImpact();
          this.endDelayMs = 1050;
          continue;
        }
        this.effects.push({
          type: 'flash',
          x: this.run.blackHole.x,
          y: this.run.blackHole.y,
          radius: 56,
          life: 1,
          maxLife: 1,
          color: event.success ? '#8cf8ff' : '#ff8c8c',
        });
        if (event.success) this.app.audio.playClear();
        else this.app.audio.playImpact();
        this.endDelayMs = event.success ? 2600 : 500;
      }
    }
  }

  updateEffects(deltaSeconds) {
    for (let i = this.effects.length - 1; i >= 0; i -= 1) {
      const effect = this.effects[i];
      effect.life -= deltaSeconds;
      if (effect.life <= 0) {
        this.effects.splice(i, 1);
      }
    }

    for (let i = this.toasts.length - 1; i >= 0; i -= 1) {
      const toast = this.toasts[i];
      toast.life -= deltaSeconds;
      if (toast.life <= 0) {
        this.toasts.splice(i, 1);
      }
    }
  }

  render(ctx) {
    const level = this.run.levels[this.run.levelIndex];
    const width = this.app.viewport.width;
    const height = this.app.viewport.height;

    this.drawBackdrop(ctx, level, width, height);
    ctx.save();
    ctx.scale(this.run.camera.zoom, this.run.camera.zoom);
    ctx.translate(-this.run.camera.x, -this.run.camera.y);
    if (this.run.guard) drawDefense(ctx, this.run, this.run.finished ? 1 - this.endDelayMs / 1050 : 0);
    else this.drawWorldBounds(ctx);
    this.drawItems(ctx);
    if (this.run.guard) drawCore(ctx, this.run);
    const swallowingSaturn = this.run.saturn && this.run.saturn.captureMs !== null && !this.run.saturn.consumed;
    if (swallowingSaturn) {
      const cam = this.run.camera;
      ctx.fillStyle = 'rgba(4,7,18,' + Math.min(.65, this.run.saturn.captureMs / 400) + ')';
      ctx.fillRect(cam.x, cam.y, width / cam.zoom, height / cam.zoom);
    }
    const giant = this.run.giant;
    if (giant && giant.stage !== 'feed') {
      const cam = this.run.camera;
      ctx.fillStyle = giant.stage === 'swallow' ? 'rgba(12,4,20,.69)' : 'rgba(18,4,17,.46)';
      ctx.fillRect(cam.x, cam.y, width / cam.zoom, height / cam.zoom);
    }
    if (giant && (giant.stage === 'swallow' || this.isVisible(giant.x, giant.y, GIANT.radius * 1.6))) {
      drawSupergiant(ctx, this.run, this.app.assets['images.supergiant']);
    }
    drawSaturn(ctx, this.run);
    this.drawBlackHole(ctx);
    if (!swallowingSaturn && (!giant || giant.stage === 'feed' || giant.stage === 'exposed')) drawFeeding(ctx, this.run);
    if (this.run.guard) {
      this.drawEffects(ctx);
      ctx.restore();
      drawGuardHud(ctx, this.run, this.app.viewport);
      this.musicButton.label = this.app.isAudioEnabled() ? '音效开' : '音效关';
      this.musicButton.draw(ctx);
      return;
    }
    if (swallowingSaturn) {
      const t = this.run.saturn.captureMs / SATURN.swallowMs;
      const impact = clamp((t - .78) / .22, 0, 1);
      const h = this.run.blackHole;
      ctx.save();
      ctx.globalAlpha = Math.sin(impact * Math.PI);
      ctx.strokeStyle = '#ffda87';
      ctx.lineWidth = 6 * (1 - impact) + 1;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * (1 + 2.4 * impact), 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();
    } else drawImpact(ctx, this.run);
    drawFlare(ctx, this.run);
    this.drawFoodDirection(ctx);
    this.drawEffects(ctx);
    ctx.restore();
    if (swallowingSaturn || (giant && giant.stage === 'swallow' && !this.run.finished)) return;
    if (!this.run.crossingMs && !this.run.success) {
      drawSaturnBeacon(ctx, this.run, this.app.viewport);
      if (giant && giant.stage !== 'feed' && !this.run.finished) {
        const target = giant.shelter || giant;
        drawTargetBeacon(ctx, this.run.camera, this.app.viewport, target, giant.shelter ? '冷区' : '星核', giant.shelter ? '#8affdf' : '#ffd487');
      }
      this.drawStick(ctx);
      this.drawHud(ctx, level, width);
      const warning = this.run.ambush && !this.run.ambush.resolved;
      if (!warning && this.run.elapsedMs >= this.run.rushUntil && !this.run.collapse && (!giant || giant.stage === 'feed')) {
        this.drawToasts(ctx, width);
      }
      this.drawFailureShock(ctx, width, height);
    }
    if (this.run.crossingMs || this.run.success) {
      const progress = this.run.success ? 1 - this.endDelayMs / 2600 : 1 - this.run.crossingMs / GAME_CONFIG.crossingMs;
      drawCelebration(ctx, width, height, progress, this.run.success);
    }
  }

  drawBackdrop(ctx, level, width, height) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, level.backdrop.top);
    gradient.addColorStop(1, level.backdrop.bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const image = this.app.assets['images.background.main'];
    drawSpace(ctx, image, width, height, this.run.levelIndex === 1);

    const stars = this.starfields[this.run.levelIndex];
    for (let i = 0; i < stars.length; i += 1) {
      const star = stars[i];
      ctx.fillStyle = star.color;
      ctx.globalAlpha = star.alpha;
      ctx.beginPath();
      const drift = star.radius * 0.15;
      const x = ((star.x - this.run.camera.x * drift) % width + width) % width;
      const y = ((star.y - this.run.camera.y * drift) % height + height) % height;
      ctx.arc(x, y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

  }

  drawWorldBounds(ctx) {
    const world = this.run.world;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, world.width - 4, world.height - 4);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    const gridSize = 220;
    for (let x = gridSize; x < world.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, world.height);
      ctx.stroke();
    }
    for (let y = gridSize; y < world.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(world.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawItems(ctx, items = this.run.items) {
    const playerRadius = this.run.blackHole.radius;
    const level = this.run.levels[this.run.levelIndex];

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!this.isVisible(item.x, item.y, item.radius * 1.5)) {
        continue;
      }
      const danger = item.radius > playerRadius;
      const colors = danger ? level.palette.larger : level.palette.smaller;
      if (item.capture) {
        const trail = item.gold || item.capture.nova ? '#ffe5a6' : colors[1];
        this.drawInfall(ctx, item, item.damage === 2 ? '#ff8e45' : trail);
        continue;
      }
      if (item.kind >= 3) {
        this.drawPlanet(ctx, item, danger);
      } else {
        drawStar(ctx, this.minerals, item, danger || item.damage === 2, item.radius);
      }
      if (item.gold && !this.run.guard) {
        ctx.strokeStyle = '#ffd58e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius + 4, 0, 2 * Math.PI);
        ctx.stroke();
      }
      if (danger) {
        ctx.strokeStyle = 'rgba(255, 132, 139, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let segment = 0; segment < 6; segment += 1) {
          const angle = segment * Math.PI / 3 + item.phase * 0.15;
          const radius = item.radius * 1.1;
          ctx.moveTo(item.x + Math.cos(angle) * radius, item.y + Math.sin(angle) * radius);
          ctx.arc(item.x, item.y, radius, angle, angle + 0.68);
        }
        ctx.stroke();
      }
    }
  }

  drawPlanet(ctx, item, locked, r = item.radius) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(-0.34);
    const blue = item.kind === 4;
    const disk = ctx.createRadialGradient(-r * .34, -r * .44, 0, 0, 0, r);
    disk.addColorStop(0, blue ? '#d9f4ff' : '#ffdfaa');
    disk.addColorStop(.62, blue ? '#6879bb' : '#d48267');
    disk.addColorStop(1, '#322943');
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(0, 0, r * .77, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(1, .31);
    ctx.strokeStyle = locked ? '#ad8998' : '#ffe9ab';
    ctx.lineWidth = Math.max(3, r * .10);
    ctx.beginPath();
    ctx.arc(0, 0, r, -.36, Math.PI + .36);
    ctx.stroke();
    ctx.restore();
  }

  drawInfall(ctx, entity, color) {
    const capture = entity.capture;
    const hole = this.run.blackHole;
    const t = capture.progress;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 1; i <= 5; i += 1) {
      const tail = Math.max(0, t - i * 0.034);
      const angle = infallAngle(capture, tail);
      const r = infallRadius(capture, tail);
      if (i === 1) {
        ctx.beginPath();
        ctx.moveTo(entity.x, entity.y);
      }
      ctx.lineTo(hole.x + Math.cos(angle) * r, hole.y + Math.sin(angle) * r);
    }
    ctx.globalAlpha = 0.44;
    ctx.lineWidth = Math.max(2, entity.radius * (1 - t) * 0.7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const radius = Math.max(1, entity.radius * (1 - t));
    if (entity.kind >= 3) {
      this.drawPlanet(ctx, entity, false, radius);
    } else {
      drawStar(ctx, this.minerals, entity, false, radius);
    }
    ctx.restore();
  }

  drawBlackHole(ctx) {
    const blackHole = this.run.blackHole;
    const skinStep = Math.floor(this.run.score / GAME_CONFIG.skinUpgradeScoreStep);
    const skinIndex = Math.min(this.app.blackHoleSkins.length - 1, this.app.selectedBlackHoleSkinIndex + skinStep);
    const selectedSkin = this.app.blackHoleSkins[skinIndex] || this.app.getSelectedBlackHoleSkin();
    const imageKey = selectedSkin ? selectedSkin.key : 'images.blackhole.skin01';
    const image = this.app.assets[imageKey];
    const size = blackHole.radius * 2.85;
    const glowRadius = blackHole.radius * (2.35 + blackHole.pulse * 0.75);

    ctx.save();
    ctx.translate(blackHole.x, blackHole.y);
    ctx.rotate(blackHole.rotation);
    const feeding = this.run.elapsedMs - this.run.stats.lastSwallowAt < 140;
    const recoil = feeding ? 1 + .05 * Math.sin(this.run.elapsedMs / 42) :
      1 + Math.sin((1 - blackHole.pulse) * Math.PI * 2) * blackHole.pulse * .13;
    ctx.scale(recoil, recoil);
    if (this.run.elapsedMs < this.run.surgeUntil) {
      ctx.strokeStyle = '#ffda88';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const angle = blackHole.rotation * 1.8 + i * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.arc(0, 0, blackHole.radius + 20, angle, angle + 1.38);
        ctx.stroke();
      }
    }

    const glow = ctx.createRadialGradient(0, 0, blackHole.radius * 0.25, 0, 0, glowRadius);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(0.45, this.run.levelIndex === 0 ? 'rgba(97, 221, 255, 0.24)' : 'rgba(255, 156, 227, 0.24)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(image, -size / 2, -size / 2, size, size);

    drawAccretion(ctx, blackHole.radius, -blackHole.rotation * 0.55, this.run.levelIndex === 1);

    const core = ctx.createRadialGradient(0, 0, blackHole.radius * 0.2, 0, 0, blackHole.radius * 1.05);
    core.addColorStop(0, '#02040a');
    core.addColorStop(0.72, '#000000');
    core.addColorStop(1, 'rgba(54, 224, 255, 0.1)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, blackHole.radius * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.run.levelIndex === 0 ? 'rgba(125, 238, 255, 0.72)' : 'rgba(255, 172, 232, 0.72)';
    ctx.lineWidth = Math.max(2, blackHole.radius * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, blackHole.radius * 0.98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawEffects(ctx) {
    for (let i = 0; i < this.effects.length; i += 1) {
      const effect = this.effects[i];
      if (!this.isVisible(effect.x, effect.y, effect.radius + 48)) {
        continue;
      }
      const ratio = effect.life / effect.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const expansion = effect.type === 'flash' ? 150 : 38;
      ctx.arc(effect.x, effect.y, effect.radius + (1 - ratio) * expansion, 0, Math.PI * 2);
      ctx.stroke();

      if (effect.points && !this.run.guard && i === this.effects.length - 1) {
        drawCenteredText(ctx, '+' + effect.points, effect.x, effect.y - this.run.blackHole.radius - 12 - (1 - ratio) * 30, '600 14px sans-serif', '#ffffff');
      }
      ctx.restore();
    }
  }

  drawFoodDirection(ctx) {
    const { nearestFood, blackHole, stats, elapsedMs, finished, crossingMs, camera } = this.run;
    if ((this.run.giant && this.run.giant.stage !== 'feed') || (this.run.saturn && this.run.saturn.ready) || !nearestFood || finished || crossingMs || elapsedMs - stats.lastSwallowAt < 1500) return;
    const localX = (nearestFood.x - camera.x) * camera.zoom;
    const localY = (nearestFood.y - camera.y) * camera.zoom;
    const { width, height, hudTop } = this.app.viewport;
    if (localX > 12 && localX < width - 12 && localY > hudTop + 100 && localY < height - 44) return;
    ctx.save();
    ctx.translate(blackHole.x, blackHole.y);
    ctx.rotate(Math.atan2(nearestFood.y - blackHole.y, nearestFood.x - blackHole.x));
    ctx.translate(blackHole.radius * 1.6 + 16 / camera.zoom, 0);
    ctx.scale(1 / camera.zoom, 1 / camera.zoom);
    ctx.strokeStyle = '#bbffee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(2, 0);
    ctx.lineTo(-5, 5);
    ctx.stroke();
    ctx.restore();
  }

  drawStick(ctx) {
    const stick = this.run.pointer;
    if (!stick.active || this.run.finished) return;
    ctx.save();
    ctx.translate(stick.originX, stick.originY);
    ctx.fillStyle = 'rgba(6,18,35,0.38)';
    ctx.strokeStyle = 'rgba(210,245,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, GAME_CONFIG.stickRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(193,246,255,0.8)';
    ctx.beginPath();
    ctx.arc(stick.x, stick.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawHud(ctx, level, width) {
    const top = this.app.viewport.hudTop;
    drawPanel(ctx, 12, top, width - 24, 76, 20, 'rgba(4,13,27,0.86)', 'rgba(158,222,255,0.22)');
    const remainingMs = Math.max(0, this.run.durationMs - this.run.elapsedMs);
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const timeText = minutes + ':' + String(seconds).padStart(2, '0');
    const giant = this.run.giant;
    const progress = giant ? feedProgress(this.run) : clamp(this.run.score / SATURN.returnScore, 0, 1);

    ctx.font = '500 12px sans-serif';
    ctx.fillStyle = level.backdrop.accent;
    ctx.fillText(level.name, 106, top + 22);
    ctx.font = '700 18px sans-serif';
    ctx.fillStyle = '#ffffff';
    const scoreText = String(this.run.score);
    ctx.fillText(scoreText, 106, top + 46);
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = totalSeconds <= 15 ? '#ff9a9e' : '#ffffff';
    ctx.fillText(timeText, width - 25, top + 27);
    ctx.font = '500 12px sans-serif';
    const objective = giant ? (giant.stage === 'feed' ? '蓄能 ' + Math.floor(progress * 100) + '%' : '已躲 ' + giant.wave + '/3') :
      (this.run.saturn.ready ? '回吞土星' : '成长 ' + Math.floor(progress * 100) + '%');
    ctx.fillText(objective, width - 25, top + 47);
    ctx.textAlign = 'left';
    drawProgressBar(ctx, 22, top + 55, width - 44, 14, progress, [level.backdrop.accent, '#ffffff']);

    const surgeLeft = this.run.surgeUntil - this.run.elapsedMs;
    const chainLeft = GAME_CONFIG.chainWindowMs - (this.run.elapsedMs - this.run.stats.lastSwallowAt);
    const crisis = this.run.collapse;
    const ambush = this.run.ambush;
    const rush = this.run.rushUntil - this.run.elapsedMs;
    if (ambush && !ambush.resolved && !this.run.finished) {
      const left = (ambush.strikesAt - this.run.elapsedMs) / 1000;
      drawPanel(ctx, width / 2 - 111, top + 82, 222, 43, 14, 'rgba(49,13,29,.96)', '#ff8f78');
      drawCenteredText(ctx, '星震  ' + left.toFixed(1) + ' 秒', width / 2, top + 94, '700 16px sans-serif', '#ffbd9a');
      drawCenteredText(ctx, '拖动黑洞，让洞心离开红圈', width / 2, top + 113, '500 12px sans-serif', '#fff0df');
    } else if (giant && giant.stage === 'flare' && !this.run.finished) {
      const safe = inShelter(this.run);
      const left = Math.max(0, (giant.strikeAt - this.run.elapsedMs) / 1000);
      const color = safe ? '#8dffe0' : '#ffad83';
      drawPanel(ctx, width / 2 - 110, top + 82, 220, 44, 14, 'rgba(28,12,22,.95)', color);
      drawCenteredText(ctx, '耀斑 ' + (giant.wave + 1) + '/3  ·  ' + left.toFixed(1) + ' 秒', width / 2, top + 95, '700 16px sans-serif', color);
      drawCenteredText(ctx, giant.hits ? '已灼伤 · 再被击中将失败' : '爆发时让洞心留在青圈内', width / 2, top + 115, '500 12px sans-serif', '#fff0d9');
    } else if (crisis && !this.run.crossingMs && !this.run.finished) {
      const left = Math.max(0, Math.min(crisis.deadline, this.run.durationMs) - this.run.elapsedMs);
      const hit = crisis.impact && crisis.impact.hit && this.run.elapsedMs - crisis.impact.strikesAt < 850;
      const y = top + 105;
      drawPanel(ctx, width / 2 - 134, y - 23, 268, 49, 13, 'rgba(49,13,29,0.94)', '#e48871');
      drawCenteredText(ctx, '坍缩倒计时  ' + (left / 1000).toFixed(1) + ' 秒', width / 2, y - 8, '700 17px sans-serif', '#ffdbad');
      const mark = crisis.impact;
      const inside = mark && !mark.resolved && Math.hypot(this.run.blackHole.x - mark.x, this.run.blackHole.y - mark.y) < mark.radius;
      let instruction = inside ? '把黑洞中心移出红圈' : '追星补分';
      if (hit) instruction = '星震命中 −2 秒';
      drawCenteredText(ctx, (inside || hit ? instruction + ' · 回吞土星' : '沿金色指引返回土星'), width / 2, y + 13, '500 12px sans-serif', '#fff0df');
    } else if (!this.run.crossingMs && !this.run.finished && (surgeLeft > 0 || chainLeft > 0)) {
      const surge = surgeLeft > 0;
      const remaining = surge ? surgeLeft / (rush > 0 ? GAME_CONFIG.rushMs : GAME_CONFIG.surgeMs) : chainLeft / GAME_CONFIG.chainWindowMs;
      const color = surge ? '#ffdc89' : '#a1f5ff';
      const label = rush > 0 ? '躲开了！ · 星雨双倍' : surge ? '引力爆发 · 双倍得分' : '连吞 ' + this.run.stats.currentChain + ' · 五连爆发';
      const x = width / 2 - 82;
      drawPanel(ctx, x, top + 82, 164, 33, 15, 'rgba(4,13,27,0.88)');
      drawCenteredText(ctx, label, width / 2, top + 96, '600 13px sans-serif', color);
      ctx.fillStyle = color;
      ctx.fillRect(x + 14, top + 108, 136 * remaining, 2);
    }

    if (!this.run.finished && !this.run.crossingMs) {
      const radius = this.run.blackHole.radius;
      const factor = (radius / GAME_CONFIG.initialRadius).toFixed(1);
      const y = this.app.viewport.height - 42;
      const hint = this.run.stats.swallowed < 4 ? '拖动黑洞，贴近蓝色碎星' :
        (radius < 34 ? '碎星' : radius < 60 ? '星团' : radius < 98 ? '行星' : '星海') + '级  ·  初始半径 ×' + factor;
      drawPanel(ctx, width / 2 - 100, y - 15, 200, 30, 15, 'rgba(4,13,27,0.78)');
      let cue = hint;
      if (this.run.saturn) {
        cue = this.run.saturn.ready ? '星环已裂开 · 靠近土星' : this.run.stats.swallowed < 4 ? '按住拖动，先吃蓝色碎星' : '先吞碎星，长大后回来吞土星';
      }
      if (giant) {
        if (giant.stage === 'feed') cue = '沿星带连吞，为红超巨星蓄能';
        if (giant.stage === 'approach') cue = '引力已满 · 靠近红超巨星';
        if (giant.stage === 'flare') cue = inShelter(this.run) ? '已在冷区 · 松手等耀斑' : '跟随青色标记，移入冷区';
        if (giant.stage === 'exposed') cue = '日冕已破 · 冲进星核！';
      }
      drawCenteredText(ctx, cue, width / 2, y, '500 13px sans-serif', '#d6f6ee');
    }

    this.musicButton.label = this.app.isAudioEnabled() ? '音效开' : '音效关';
    this.musicButton.draw(ctx);
  }

  drawToasts(ctx, width) {
    if (this.toasts.length === 0) {
      return;
    }

    const toast = this.toasts[this.toasts.length - 1];
    const ratio = clamp(toast.life / toast.maxLife, 0, 1);
    const appear = clamp((toast.maxLife - toast.life) / 0.25, 0, 1);
    const alpha = Math.min(appear, clamp(toast.life / 0.45, 0, 1));
    const scale = 0.92 + appear * 0.08;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(width / 2, this.app.viewport.hudTop + 120);
    ctx.scale(scale, scale);
    drawPanel(ctx, -150, -32, 300, 70, 22, 'rgba(6, 10, 20, 0.78)', toast.color);
    drawCenteredText(ctx, toast.text, 0, -8, '700 17px sans-serif', '#ffffff');
    drawCenteredText(ctx, toast.subText, 0, 18, '500 12px sans-serif', toast.color);
    ctx.globalAlpha = alpha * ratio;
    ctx.restore();
  }

  drawFailureShock(ctx, width, height) {
    if (!this.run.finished || this.run.success) {
      return;
    }

    const shake = Math.sin(Date.now() / 24) * 4;
    ctx.save();
    ctx.translate(shake, -shake);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(-8, -8, width + 16, height + 16);
    drawCenteredText(ctx, this.run.ambush && this.run.ambush.hit ? '撞上星震' : this.run.giant && this.run.giant.hits >= 2 ? '耀斑灼毁' : this.run.collapse ? '星域已关闭' : '时间已到', width / 2, height * 0.45, '700 30px sans-serif', '#ff8694');
    drawCenteredText(ctx, this.run.stats.deathReason, width / 2, height * 0.45 + 42, '500 15px sans-serif', '#ffe2df');
    ctx.restore();
  }

  isVisible(x, y, radius) {
    const camera = this.run.camera;
    const width = this.app.viewport.width / camera.zoom;
    const height = this.app.viewport.height / camera.zoom;
    return x + radius >= camera.x && x - radius <= camera.x + width && y + radius >= camera.y && y - radius <= camera.y + height;
  }

  createStarfield(color, count) {
    const stars = [];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: randomRange(0, this.app.viewport.width),
        y: randomRange(0, this.app.viewport.height),
        radius: randomRange(0.8, 2.6),
        alpha: randomRange(0.15, 0.48),
        color,
      });
    }
    return stars;
  }
}
