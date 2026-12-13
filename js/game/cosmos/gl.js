// Small WebGL 1 helpers shared by the space renderer and the transparent HUD.
export function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, 'precision mediump float;\n' + fragment);
  gl.bindAttribLocation(p, 0, 'position');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const locations = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name;
    locations[name] = gl.getUniformLocation(p, name);
  }
  return { p, ...locations };
}

export function buffer(gl, data) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return b;
}

export function bind(gl, b, size) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
}

export function texture(gl) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export const SCREEN = `
attribute vec2 position;
varying mediump vec2 uv;
void main(){
  uv = vec2(position.x,-position.y)*.5+.5;
  gl_Position = vec4(position,0.,1.);
}`;

export function overlay(gl, canvas) {
  const pass = program(gl, SCREEN, `
    varying mediump vec2 uv;
    uniform sampler2D image;
    void main(){ gl_FragColor = texture2D(image, uv); }`);
  const quad = buffer(gl, [-1,-1,1,-1,-1,1,1,1]);
  const hud = texture(gl);
  return () => {
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pass.p);
    bind(gl, quad, 2);
    gl.bindTexture(gl.TEXTURE_2D, hud);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
