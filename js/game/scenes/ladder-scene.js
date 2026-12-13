import BaseScene from './base-scene.js';
import Button from '../ui/button.js';
import { drawCenteredText, drawPanel } from '../utils/draw.js';
import { drawSpace } from '../render/space-art.js';

export default class LadderScene extends BaseScene {
  constructor(app) {
    super(app);
    const { width, height } = app.viewport;
    this.back = new Button({
      x: width / 2 - 100, y: height - 81, width: 200, height: 46,
      label: '返回', fill: '#b9f4ec', text: '#082929',
    });
  }

  enter({ fromResult }) {
    this.fromResult = fromResult;
  }

  onTouchStart(point) {
    if (!this.back.contains(point.x, point.y)) return;
    if (this.fromResult) {
      this.app.setScene('result', { snapshot: this.app.scenes.result.snapshot });
    } else this.app.showMenu();
  }

  render(ctx) {
    const { width, height, hudTop } = this.app.viewport;
    const { guards } = this.app.records;
    const x = width / 2;
    const top = hudTop + 84;
    const row = Math.min(56, (height - top - 140) / 8);
    drawSpace(ctx, this.app.assets['images.background.main'], width, height);
    ctx.fillStyle = 'rgba(3,10,24,.56)';
    ctx.fillRect(0, 0, width, height);
    drawCenteredText(ctx, '我的守护榜', x, hudTop + 18, '800 27px sans-serif', '#edfff9');
    drawCenteredText(ctx, '本机前 8 局 · 守护时间相同按总分排名', x, hudTop + 52, '500 13px sans-serif', '#abd5dc');
    const columns = [.12, .35, .62, .84];
    const line = (texts, y, color, font) => {
      texts.forEach((value, i) => drawCenteredText(ctx, String(value), width * columns[i], y, font, color));
    };
    line(['名次', '守护时间', '总分', '日期'], top + 12, '#a5cdd7', '500 12px sans-serif');
    if (guards.length === 0) {
      drawCenteredText(ctx, '完成第一局，留下你的守护纪录', x, height / 2, '600 16px sans-serif', '#ccf4ed');
    }
    guards.forEach((entry, i) => {
      const y = top + 36 + row * (i + .5);
      const date = new Date(entry.date);
      const current = this.fromResult && this.app.scenes.result.snapshot.rank === i + 1;
      drawPanel(ctx, 16, y - row * .43, width - 32, row * .86, 10,
        current ? '#153c48' : 'rgba(9,26,43,.88)', current ? '#85e9d3' : null);
      line([i + 1, (entry.elapsedMs / 1000).toFixed(1) + ' 秒', entry.score, (date.getMonth() + 1) + '/' + date.getDate()],
        y, i === 0 ? '#ffdf93' : '#dcf1f5', '600 15px sans-serif');
    });
    this.back.draw(ctx);
  }
}
