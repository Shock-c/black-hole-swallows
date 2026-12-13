import Sprite from '../base/sprite.js';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../render.js';

/**
 * 黑洞类 - 玩家控制的角色
 */
export default class BlackHole extends Sprite {
  constructor() {
    super('images/black_hole_01.png', 60, 60);

    // 初始位置在屏幕中央
    this.x = SCREEN_WIDTH / 2 - this.width / 2;
    this.y = SCREEN_HEIGHT / 2 - this.height / 2;

    this.initSize = 60; // 初始大小
    this.size = this.initSize; // 当前大小
    this.maxSize = 200; // 最大大小
    this.growthRate = 2; // 每次吞噬增长的大小

    // 触摸控制相关
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.isTouching = false;

    // 绑定触摸事件
    wx.onTouchStart(this.onTouchStart.bind(this));
    wx.onTouchMove(this.onTouchMove.bind(this));
    wx.onTouchEnd(this.onTouchEnd.bind(this));
  }

  onTouchStart(event) {
    if (GameGlobal.databus.isGameOver) return;

    const touch = event.touches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.isTouching = true;
  }

  onTouchMove(event) {
    if (GameGlobal.databus.isGameOver || !this.isTouching) return;

    const touch = event.touches[0];
    const deltaX = touch.clientX - this.touchStartX;
    const deltaY = touch.clientY - this.touchStartY;

    // 更新黑洞位置
    this.x += deltaX;
    this.y += deltaY;

    // 限制黑洞在屏幕范围内
    this.x = Math.max(0, Math.min(SCREEN_WIDTH - this.width, this.x));
    this.y = Math.max(0, Math.min(SCREEN_HEIGHT - this.height, this.y));

    // 更新触摸起始位置
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
  }

  onTouchEnd() {
    this.isTouching = false;
  }

  /**
   * 吞噬物体，黑洞增大
   */
  swallow() {
    if (this.size < this.maxSize) {
      this.size += this.growthRate;
      this.width = this.size;
      this.height = this.size;
    }
  }

  /**
   * 重置黑洞状态
   */
  reset() {
    this.size = this.initSize;
    this.width = this.initSize;
    this.height = this.initSize;
    this.x = SCREEN_WIDTH / 2 - this.width / 2;
    this.y = SCREEN_HEIGHT / 2 - this.height / 2;
  }

  render(ctx) {
    if (!this.visible) return;

    // 绘制黑洞（圆形）
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      this.x + this.width / 2,
      this.y + this.height / 2,
      this.width / 2,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();
  }
}
