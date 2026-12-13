import BaseScene from './base-scene.js';
import Button from '../ui/button.js';
import { drawSpace } from '../render/space-art.js';
import { drawCenteredText, drawPanel } from '../utils/draw.js';

export default class ResultScene extends BaseScene {
  constructor(app) {
    super(app);
    const width = app.viewport.width;
    const height = app.viewport.height;
    this.snapshot = null;
    this.retryButton = new Button({
      x: width / 2 - 110,
      y: Math.max(height * 0.70, height * 0.34 + 222),
      width: 220,
      height: 54,
      label: '再来一局',
      fill: 'rgba(97, 221, 255, 0.2)',
      stroke: 'rgba(128, 239, 255, 0.54)',
    });
    this.homeButton = new Button({
      x: width / 2 - 110,
      y: Math.max(height * 0.70, height * 0.34 + 222) + 70,
      width: 220,
      height: 54,
      label: '返回首页',
      fill: 'rgba(255, 255, 255, 0.08)',
    });
    this.ladderButton = new Button({
      x: width / 2 + 6, y: this.homeButton.y, width: 104, height: 50,
      label: '守护榜', fill: '#233348', text: '#ffdf93',
    });
    this.musicButton = new Button({
      x: 20,
      y: app.viewport.hudTop,
      width: 74,
      height: 40,
      label: '音效开',
      fill: 'rgba(255, 255, 255, 0.08)',
    });
  }

  enter(data) {
    this.snapshot = data.snapshot;
    this.age = 0;
    this.homeButton.width = this.snapshot.mode === 'guard' ? 104 : 220;
    this.retryButton.label = this.snapshot.success ? '再来一局' : '立即重开';
  }

  update(dt) { this.age += dt; }

  onTouchStart(point) {
    if (!point || !this.snapshot) {
      return;
    }

    if (this.musicButton.contains(point.x, point.y)) {
      this.app.toggleAudio();
      return;
    }

    if (this.retryButton.contains(point.x, point.y)) {
      this.app.startGame(this.snapshot.mode);
      return;
    }

    if (this.snapshot.mode === 'guard' && this.ladderButton.contains(point.x, point.y)) {
      this.app.setScene('ladder', { fromResult: true });
      return;
    }
    if (this.homeButton.contains(point.x, point.y)) {
      this.app.showMenu();
    }
  }

  render(ctx) {
    const width = this.app.viewport.width;
    const height = this.app.viewport.height;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, this.snapshot.success ? '#081a2b' : '#2b0811');
    gradient.addColorStop(1, this.snapshot.success ? '#123f63' : '#571a2d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const guard = this.snapshot.mode === 'guard';
    const recordRun = guard && this.snapshot.rank === 1 && this.snapshot.swallowed > 0;
    if (guard || this.snapshot.success) {
      drawSpace(ctx, this.app.assets['images.background.main'], width, height, this.snapshot.success);
      if (guard) {
        ctx.fillStyle = 'rgba(3,10,24,.53)';
        ctx.fillRect(0, 0, width, height);
      }
    }
    if (recordRun || this.snapshot.success) {
      ctx.save();
      for (let i = 0; i < 35; i++) {
        const x = (i * 79 + Math.sin(this.age + i) * 9) % width;
        const y = (i * 157 + this.age * (12 + i % 7)) % height;
        ctx.globalAlpha = .50 + .32 * Math.sin(this.age * 2 + i);
        ctx.fillStyle = i % 3 ? '#ffe19a' : '#f4c6ef';
        ctx.fillRect(x, y, 2 + i % 3, 3 + i % 5);
      }
      ctx.restore();
    }

    if (recordRun && height * .2 - 41 > this.app.viewport.hudTop + 40) {
      drawCenteredText(ctx, '✦  守护新纪录  ✦', width / 2, height * .2 - 41, '700 16px sans-serif', '#ffda82');
    }
    const title = guard ? '守护了 ' + (this.snapshot.elapsedMs / 1000).toFixed(1) + ' 秒' :
      (this.snapshot.success ? '双星域通关' : '闯关失败');
    const reason = this.snapshot.reason;
    drawCenteredText(ctx, title, width / 2, height * 0.2, '700 34px sans-serif', recordRun || this.snapshot.success ? '#ffe7ae' : '#ffffff');
    drawCenteredText(ctx, reason, width / 2, height * 0.26, '400 15px sans-serif', 'rgba(255,255,255,0.76)');

    drawPanel(ctx, 28, height * 0.34, width - 56, 208, 24, 'rgba(6, 12, 25, 0.52)', 'rgba(255,255,255,0.12)');

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 18px sans-serif';
    if (guard) {
      const y = height * .34;
      const best = this.app.records.guards[0];
      const place = this.snapshot.rank ? '本机第 ' + this.snapshot.rank + ' 名' : '未进前 8';
      ctx.fillStyle = '#ffdf93';
      ctx.font = '600 16px sans-serif';
      ctx.fillText(place + '   ·   最佳 ' + (best.elapsedMs / 1000).toFixed(1) + ' 秒', 46, y + 37);
      ctx.fillStyle = '#e0ecfa';
      ctx.font = '500 15px sans-serif';
      ctx.fillText('第 ' + this.snapshot.wave + ' 波    ·    总分 ' + this.snapshot.score, 46, y + 76);
      ctx.fillText('拦截 ' + this.snapshot.swallowed + ' 颗  ·  星核 ' + this.snapshot.collected + ' 颗', 46, y + 109);
      ctx.fillText('完美守护 ' + this.snapshot.perfect + ' 波    ·    最高 ' + this.snapshot.bestChain + ' 连吞', 46, y + 142);
      const defended = this.snapshot.swallowed + this.snapshot.blocked;
      const ratio = defended / (defended + this.snapshot.hits);
      drawPanel(ctx, 46, y + 172, width - 180, 8, 4, '#663f51');
      drawPanel(ctx, 46, y + 172, (width - 180) * ratio, 8, 4, '#80f9dc');
      ctx.fillText('拦截 ' + Math.round(ratio * 100) + '%', width - 122, y + 181);
      this.ladderButton.draw(ctx);
    } else {
      const record = this.snapshot.newScore ? '刷新最高分！' : this.snapshot.newTime ? '刷新最快通关！' : '个人最高分  ' + this.app.records.score;
      ctx.fillText(record, 48, height * .34 + 38);
      ctx.font = '400 16px sans-serif';
      ctx.fillText('最终得分：' + this.snapshot.score, 48, height * .34 + 84);
      ctx.fillText(this.snapshot.success ? '通关用时  ' + (this.snapshot.elapsedMs / 1000).toFixed(1) + ' 秒' : '到达第 ' + this.snapshot.levelReached + ' 关', 48, height * .34 + 118);
      ctx.fillText('吞下 ' + this.snapshot.swallowed + ' 颗星体，含 ' + this.snapshot.planets + ' 颗行星', 48, height * .34 + 152);
      ctx.fillText('最佳连吞：x' + this.snapshot.bestChain, 48, height * .34 + 186);
    }

    this.musicButton.label = this.app.isAudioEnabled() ? '音效开' : '音效关';
    this.musicButton.draw(ctx);
    this.retryButton.draw(ctx);
    this.homeButton.draw(ctx);
  }
}
