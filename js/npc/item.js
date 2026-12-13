import Sprite from '../base/sprite.js';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../render.js';

/**
 * 可吞噬物体类
 */
export default class Item extends Sprite {
  constructor() {
    super('images/item.png', 30, 30);

    this.init();
  }

  init() {
    // 随机大小（20-80）
    this.size = Math.floor(Math.random() * 60) + 20;
    this.width = this.size;
    this.height = this.size;

    // 随机位置
    this.x = Math.random() * (SCREEN_WIDTH - this.width);
    this.y = Math.random() * (SCREEN_HEIGHT - this.height);

    // 根据大小设置分值
    this.score = Math.floor(this.size / 2);

    // 随机颜色
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
    this.color = colors[Math.floor(Math.random() * colors.length)];

    this.visible = true;
  }

  /**
   * 检查是否可以被黑洞吞噬
   */
  canBeSwallowed(blackHole) {
    return this.size <= blackHole.size;
  }

  render(ctx) {
    if (!this.visible) return;

    // 绘制物体（圆形）
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      this.x + this.width / 2,
      this.y + this.height / 2,
      this.width / 2,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.restore();
  }
}
