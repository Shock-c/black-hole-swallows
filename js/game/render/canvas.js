import { overlay } from '../cosmos/gl.js';

export function createRenderer() {
  const canvas = wx.createCanvas();
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  const width = info.windowWidth;
  const height = info.windowHeight;
  const pixelRatio = Math.min(2, info.pixelRatio || 1);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: true });
  const layer = gl ? wx.createCanvas() : canvas;
  layer.width = canvas.width;
  layer.height = canvas.height;
  const ctx = layer.getContext('2d');
  ctx.scale(pixelRatio, pixelRatio);
  const capsule = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
  return {
    hudTop: Math.max(12, (capsule && capsule.bottom || 0) + 6),
    canvas, gl, ctx, width, height, pixelRatio,
    present: gl ? overlay(gl, layer) : () => {},
    clear() {
      ctx.clearRect(0, 0, width, height);
      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.depthMask(true);
        gl.clearColor(.015, .024, .058, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }
    },
  };
}
