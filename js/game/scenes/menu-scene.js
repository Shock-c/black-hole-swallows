import BaseScene from './base-scene.js';
import { GAME_CONFIG } from '../config.js';
import Button from '../ui/button.js';
import { drawCenteredText } from '../utils/draw.js';
import { drawAccretion, drawSpace } from '../render/space-art.js';

export default class MenuScene extends BaseScene {
  constructor(app) {
    super(app);
    const { width, height, hudTop } = app.viewport;
    const buttonY = height - Math.max(137, height * 0.19);
    const inset = Math.max(18, (width - 370) / 2);
    this.startButton = new Button({
      x: inset, y: buttonY, width: width - inset * 2, height: 50,
      label: '母星守护  ·  无尽生存', fill: '#b9f4ec', text: '#082929', stroke: '#dcfff9',
    });
    this.storyButton = new Button({
      x: inset, y: buttonY + 59, width: width - inset * 2, height: 44,
      label: '双星闯关  ·  150 秒', fill: 'rgba(21,42,60,.9)', stroke: '#668fa0',
    });
    this.effectsButton = new Button({
      x: 16, y: hudTop, width: 74, height: 40, label: '音效',
      fill: 'rgba(5,14,25,0.58)',
    });
    this.musicButton = new Button({
      x: 100, y: hudTop, width: 74, height: 40, label: '音乐关',
      fill: 'rgba(5,14,25,0.58)',
    });
    this.ladderButton = new Button({
      x: width - inset - 100, y: hudTop, width: 100, height: 40, label: '守护榜',
      fill: 'rgba(25,41,58,.82)', stroke: '#bda672', text: '#ffdf93',
    });
    this.returnButton = new Button({
      x: width / 2 - 84, y: buttonY - 80, width: 168, height: 43, label: '返回 3D 星域',
    });
    this.heroAngle = 0;
  }

  update(deltaSeconds) {
    this.heroAngle += deltaSeconds * 0.38;
  }

  onTouchStart(point) {
    if (!point) return;
    if (this.app.scenes.cosmos && this.returnButton.contains(point.x, point.y)) this.app.setScene('cosmos');
    else if (this.startButton.contains(point.x, point.y)) this.app.startGame('guard');
    else if (this.storyButton.contains(point.x, point.y)) this.app.startGame('story');
    else if (this.ladderButton.contains(point.x, point.y)) this.app.setScene('ladder');
    else if (this.musicButton.contains(point.x, point.y)) this.app.audio.toggleMusic();
    else if (this.effectsButton.contains(point.x, point.y)) this.app.toggleAudio();
  }

  render(ctx) {
    const { width, height, hudTop } = this.app.viewport;
    ctx.fillStyle = '#071323';
    ctx.fillRect(0, 0, width, height);
    drawSpace(ctx, this.app.assets['images.background.main'], width, height);
    const bottom = ctx.createLinearGradient(0, height * 0.55, 0, height);
    bottom.addColorStop(0, 'rgba(2,10,20,0)');
    bottom.addColorStop(1, 'rgba(2,10,20,0.94)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 0, width, height);

    const titleY = Math.max(height * 0.20, hudTop + 70);
    drawCenteredText(ctx, GAME_CONFIG.title, width / 2, titleY, '800 ' + Math.min(44, Math.floor(width / 8.1)) + 'px sans-serif', '#edfff9');
    drawCenteredText(ctx, '从一粒碎星，长成吞星黑洞', width / 2, titleY + 35, '500 14px sans-serif', '#b1d9db');

    const heroY = (titleY + 35 + this.startButton.y - 90) / 2;
    const size = Math.min(width * 0.59, height * 0.26);
    ctx.save();
    ctx.translate(width / 2, heroY);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.66);
    glow.addColorStop(0, 'rgba(50,165,175,0.34)');
    glow.addColorStop(1, 'rgba(50,165,175,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.rotate(this.heroAngle);
    const skin = this.app.getSelectedBlackHoleSkin();
    ctx.drawImage(this.app.assets[skin.key], -size / 2, -size / 2, size, size);
    drawAccretion(ctx, size * 0.28, this.heroAngle * 0.2);
    ctx.restore();

    const records = this.app.records;
    const best = records.guards[0];
    if (this.app.scenes.cosmos) this.returnButton.draw(ctx);
    else drawCenteredText(ctx, '单指拖动黑洞，自由拦截陨石', width / 2, this.startButton.y - 56, '600 18px sans-serif', '#e7faf7');
    const line = best ? '最佳  ' + (best.elapsedMs / 1000).toFixed(1) + ' 秒   ·   ' + best.score + ' 分' : '吞金星核清屏，吞绿星核保护母星';
    drawCenteredText(ctx, line, width / 2, this.startButton.y - 27, '500 14px sans-serif', '#ffdf93');
    this.ladderButton.draw(ctx);
    this.startButton.draw(ctx);
    this.storyButton.draw(ctx);
    if (records.score && height - this.storyButton.y > 78) {
      const time = records.time ? '   ·   最快 ' + (records.time / 1000).toFixed(1) + ' 秒' : '';
      drawCenteredText(ctx, '双星最高 ' + records.score + time, width / 2, this.storyButton.y + 61, '500 12px sans-serif', '#b1c6cb');
    }
    this.effectsButton.label = this.app.isAudioEnabled() ? '音效开' : '音效关';
    this.effectsButton.draw(ctx);
    this.musicButton.label = this.app.audio.musicEnabled ? '音乐开' : '音乐关';
    this.musicButton.draw(ctx);
  }
}
