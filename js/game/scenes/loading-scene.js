import BaseScene from './base-scene.js';
import { GAME_CONFIG } from '../config.js';
import Button from '../ui/button.js';
import { drawCenteredText, drawProgressBar } from '../utils/draw.js';

export default class LoadingScene extends BaseScene {
  constructor(app) {
    super(app);
    this.progress = 0;
    this.assetLabel = '准备启动';
    this.loaded = 0;
    this.total = 0;
    this.error = '';
    this.musicButton = new Button({
      x: 20,
      y: 20,
      width: 74,
      height: 40,
      label: '音效开',
      fill: 'rgba(255, 255, 255, 0.08)',
    });
  }

  setProgress(progress, assetLabel, loaded, total) {
    this.progress = progress;
    this.assetLabel = assetLabel;
    this.loaded = loaded;
    this.total = total;
  }

  setError(message) {
    this.error = message;
  }

  onTouchStart(point) {
    if (!point) {
      return;
    }

    if (this.musicButton.contains(point.x, point.y)) {
      this.app.toggleAudio();
    }
  }

  render(ctx) {
    const width = this.app.viewport.width;
    const height = this.app.viewport.height;
    const panelWidth = width - 56;
    const barY = height * 0.58;

    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, '#020815');
    background.addColorStop(1, '#0c2340');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    drawCenteredText(ctx, GAME_CONFIG.title, width / 2, height * 0.28, '700 34px sans-serif', '#ffffff');
    drawCenteredText(ctx, '资源装配中', width / 2, height * 0.35, '400 16px sans-serif', 'rgba(255,255,255,0.72)');

    drawProgressBar(ctx, 28, barY, panelWidth, 22, this.progress, ['#61ddff', '#8effc9']);
    drawCenteredText(
      ctx,
      Math.round(this.progress * 100) + '%',
      width / 2,
      barY + 56,
      '600 18px sans-serif',
      '#ffffff'
    );

    const detail = this.error || (this.assetLabel + (this.total ? ' ' + this.loaded + '/' + this.total : ''));
    drawCenteredText(ctx, detail, width / 2, barY + 86, '400 14px sans-serif', 'rgba(255,255,255,0.62)');

    this.musicButton.label = this.app.isAudioEnabled() ? '音效开' : '音效关';
    this.musicButton.draw(ctx);
  }
}
