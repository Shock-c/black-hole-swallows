import { drawPanel, drawCenteredText } from '../utils/draw.js';

export default class Button {
  constructor(options) {
    this.x = options.x;
    this.y = options.y;
    this.width = options.width;
    this.height = options.height;
    this.label = options.label;
    this.fill = options.fill || 'rgba(255, 255, 255, 0.1)';
    this.stroke = options.stroke || 'rgba(255, 255, 255, 0.28)';
    this.text = options.text || '#ffffff';
  }

  contains(x, y) {
    return x >= this.x && x <= this.x + this.width && y >= this.y && y <= this.y + this.height;
  }

  draw(ctx) {
    drawPanel(ctx, this.x, this.y, this.width, this.height, 18, this.fill, this.stroke);
    drawCenteredText(ctx, this.label, this.x + this.width / 2, this.y + this.height / 2, '600 18px sans-serif', this.text);
  }
}
