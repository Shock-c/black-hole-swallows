/**
 * 游戏基础精灵类
 */
export default class Sprite {
  constructor(imgSrc = '', width = 0, height = 0, x = 0, y = 0) {
    this.img = wx.createImage();
    this.img.src = imgSrc;

    this.width = width;
    this.height = height;

    this.x = x;
    this.y = y;

    this.visible = true;
  }

  /**
   * 绘制精灵到画布上
   */
  render(ctx) {
    if (!this.visible) return;

    ctx.drawImage(
      this.img,
      this.x,
      this.y,
      this.width,
      this.height
    );
  }

  /**
   * 检测碰撞
   */
  isCollideWith(sprite) {
    const spriteCenterX = sprite.x + sprite.width / 2;
    const spriteCenterY = sprite.y + sprite.height / 2;

    const thisCenterX = this.x + this.width / 2;
    const thisCenterY = this.y + this.height / 2;

    const distance = Math.sqrt(
      Math.pow(spriteCenterX - thisCenterX, 2) +
      Math.pow(spriteCenterY - thisCenterY, 2)
    );

    return distance < (this.width / 2 + sprite.width / 2);
  }
}
