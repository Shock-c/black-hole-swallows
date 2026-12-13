// Crop the portrait artwork to the window while retaining its proportions.
export function drawSpace(ctx, image, width, height, rift = false) {
  if (!image) return;
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.save();
  if (rift) {
    ctx.translate(width, height);
    ctx.rotate(Math.PI);
  }
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  if (rift) {
    const veil = ctx.createLinearGradient(0, height, width, 0);
    veil.addColorStop(0, 'rgba(70,9,75,0.60)');
    veil.addColorStop(1, 'rgba(38,5,41,0.16)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

const crystal = [[0,-0.99],[0.64,-0.42],[0.76,0.27],[0.12,0.96],[-0.63,0.44],[-0.77,-0.20]];
const meteor = [[-0.28,-0.92],[0.39,-0.88],[0.85,-0.44],[0.98,0.23],[0.47,0.78],[-0.11,0.94],[-0.78,0.59],[-0.94,-0.14]];
const iceFaces = ['#d2fffd','#8de8ee','#469fbe','#256482','#4796ae','#a1ecf1'];
const rockFaces = ['#e38d74','#b46159','#7a4048','#4d2c40','#643c47','#84535a','#ad6760','#d97e69'];

const goldFaces = ['#fff9d8','#ffdf76','#ed9c29','#ad531c','#e47e27','#ffbf52'];

function drawMineral(ctx, danger, gold) {
  const outline = danger ? meteor : crystal;
  const faces = danger ? rockFaces : gold ? goldFaces : iceFaces;
  const cx = danger ? -0.29 : -0.14;
  const cy = danger ? -0.23 : -0.49;
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    ctx.fillStyle = faces[i];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = danger ? '#ff9a78' : '#e5ffff';
  ctx.lineWidth = 0.032;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  ctx.lineTo(cx, cy);
  ctx.lineTo(danger ? 0.11 : 0.12, danger ? 0.12 : 0.96);
  if (danger) {
    ctx.lineTo(-0.06, 0.28);
    ctx.lineTo(0.47, 0.78);
  }
  ctx.stroke();
}

// Share mineral textures across the entire field, including swallowed stars.
export function createMinerals() {
  if (typeof wx.createOffscreenCanvas !== 'function') return [];
  return [0, 1, 2].map(kind => {
    const canvas = wx.createOffscreenCanvas({type: '2d', width: 192, height: 192});
    const ctx = canvas.getContext('2d');
    ctx.translate(96, 96);
    ctx.scale(96, 96);
    drawMineral(ctx, kind === 1, kind === 2);
    return canvas;
  });
}

export function drawStar(ctx, textures, item, danger, radius) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.phase * 0.3);
  const texture = textures[item.gold ? 2 : Number(danger)];
  if (texture) ctx.drawImage(texture, -radius, -radius, radius * 2, radius * 2);
  else {
    ctx.scale(radius, radius);
    drawMineral(ctx, danger, item.gold);
  }
  ctx.restore();
}

// The bright inner filaments wind into the horizon as the accretion disk rotates.
export function drawAccretion(ctx, radius, phase, rift = false) {
  ctx.save();
  ctx.rotate(phase);
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm += 1) {
    ctx.rotate(Math.PI * 2 / 3);
    const gradient = ctx.createLinearGradient(radius * 1.52, 0, -radius * 0.68, radius);
    gradient.addColorStop(0, 'rgba(146,224,255,0)');
    gradient.addColorStop(0.62, rift ? '#e5a4ee' : '#72c7d4');
    gradient.addColorStop(1, '#e7f9ee');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(1, radius * 0.055);
    ctx.beginPath();
    ctx.moveTo(radius * 1.60, 0);
    ctx.bezierCurveTo(radius * 1.54, radius * 0.94, radius * 0.46, radius * 1.53, -radius * 0.59, radius * 0.9);
    ctx.stroke();
  }
  ctx.restore();
}
