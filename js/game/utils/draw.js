export function roundRect(ctx, x, y, width, height, radius) {
  const safeRadius = Math.max(0, Math.min(radius, Math.min(width, height) / 2));

  ctx.beginPath();
  ctx.moveTo(x + safeRadius, y);
  ctx.lineTo(x + width - safeRadius, y);
  ctx.arcTo(x + width, y, x + width, y + safeRadius, safeRadius);
  ctx.lineTo(x + width, y + height - safeRadius);
  ctx.arcTo(x + width, y + height, x + width - safeRadius, y + height, safeRadius);
  ctx.lineTo(x + safeRadius, y + height);
  ctx.arcTo(x, y + height, x, y + height - safeRadius, safeRadius);
  ctx.lineTo(x, y + safeRadius);
  ctx.arcTo(x, y, x + safeRadius, y, safeRadius);
  ctx.closePath();
}

export function drawPanel(ctx, x, y, width, height, radius, fillStyle, strokeStyle) {
  ctx.save();
  roundRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawProgressBar(ctx, x, y, width, height, progress, colors) {
  const ratio = Math.max(0, Math.min(1, progress));
  const fillWidth = Math.max(0, (width - 8) * ratio);

  drawPanel(ctx, x, y, width, height, height / 2, 'rgba(255, 255, 255, 0.12)', 'rgba(255, 255, 255, 0.16)');

  if (fillWidth <= 0) {
    return;
  }

  ctx.save();
  roundRect(ctx, x + 4, y + 4, fillWidth, height - 8, (height - 8) / 2);
  const gradient = ctx.createLinearGradient(x, y, x + width, y);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
}

export function drawCenteredText(ctx, text, x, y, font, fillStyle) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fillStyle;
  ctx.fillText(text, x, y);
  ctx.restore();
}
