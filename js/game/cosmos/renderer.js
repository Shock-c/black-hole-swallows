import { bind, buffer, program, SCREEN, texture } from './gl.js';
import * as shader from './shaders.js';
import { TAU, SWALLOW, WARP, edible } from './universe.js';

function mesh(gl, segments, rows, ring = false) {
  const vertices = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    const phi = Math.PI * j / rows;
    const r = ring ? 1.19 + j / rows * .88 : Math.sin(phi);
    for (let i = 0; i <= segments; i++) {
      const a = TAU * i / segments;
      vertices.push(Math.cos(a) * r, ring ? 0 : Math.cos(phi), Math.sin(a) * r);
      if (i && j) {
        const k = j * (segments + 1) + i;
        indices.push(k, k-1, k-1-segments, k-1, k-2-segments, k-1-segments);
      }
    }
  }
  const verts = buffer(gl, vertices);
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  return { verts, elements, count: indices.length };
}

// Four periodic octaves shared by every planet and the accretion disk.
function noiseTexture(gl) {
  const tex = texture(gl);
  const bytes = new Uint8Array(256 * 256 * 4);
  let seed = 947;
  for (let c = 0; c < 4; c++) {
    const size = 8 << c;
    const random = new Uint8Array(size * size);
    for (let i = 0; i < random.length; i++) {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      random[i] = seed >>> 24;
    }
    const sample = (x,y) => random[(y % size)*size+x%size];
    for (let y = 0; y < 256; y++) {
      const v = y * size / 256, j = Math.floor(v), fy = v-j;
      for (let x = 0; x < 256; x++) {
        const u = x * size / 256, i = Math.floor(u), fx = u-i;
        bytes[(x+y*256)*4+c] = (1-fy)*((1-fx)*sample(i,j)+fx*sample(i+1,j)) +
          fy*((1-fx)*sample(i,j+1)+fx*sample(i+1,j+1));
      }
    }
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return tex;
}

export default class SpaceRenderer {
  constructor(renderer, background) {
    const { gl, width, height } = renderer;
    this.gl = gl;
    this.width = width;
    this.height = height;
    this.aspect = width / height;
    this.dpr = renderer.pixelRatio;
    this.planet = program(gl, shader.planetVertex, shader.planetFragment);
    this.sky = program(gl, SCREEN, shader.skyFragment);
    this.hole = program(gl, shader.spriteVertex, shader.holeFragment);
    this.glow = program(gl, shader.spriteVertex, shader.glowFragment);
    this.points = program(gl, shader.pointVertex, shader.pointFragment);
    this.paint = gl.getAttribLocation(this.points.p, 'paint');
    this.quad = buffer(gl, [-1,-1,1,-1,-1,1,1,1]);
    this.rock = mesh(gl, 7, 5);
    this.small = mesh(gl, 14, 9);
    this.large = mesh(gl, 44, 30);
    this.rings = mesh(gl, 84, 8, true);
    this.noise = noiseTexture(gl);
    this.background = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,background);
    this.pointData = new Float32Array(4096 * 7);
    this.pointBuffer = gl.createBuffer();
    this.stars = Array.from({length: 860}, (_,i) => ({
      x: Math.random()*2-1, y: Math.random()*2-1, z: Math.random(),
      light: i%3 ? 0x75a5c5 : 0xe9d6cb,
    }));
  }

  project(x,y,z,r = 0) {
    const dx = (x-this.cx)*this.cos - (z-this.cz)*this.sin;
    const dz = (x-this.cx)*this.sin + (z-this.cz)*this.cos;
    const d = this.depth - y*.8 - dz*.6;
    const k = this.width*this.focal/d;
    return { x: this.width*.5+dx*k, y: this.height*this.center+(dz*.8-y*.6)*k, r: r*k, d };
  }

  use(pass) {
    const gl = this.gl;
    gl.useProgram(pass.p);
    gl.uniform4f(pass.view, this.cx,this.cz,this.depth,this.aspect);
    gl.uniform2f(pass.yaw,this.cos,this.sin);
    gl.uniform2f(pass.framing,2*this.focal,1-2*this.center);
    if (pass.clock) gl.uniform1f(pass.clock, this.time%256);
  }

  point(x,y,z,size,color) {
    const a = this.pointData;
    if (this.used >= a.length) return;
    const i = this.used;
    a[i]=x; a[i+1]=y; a[i+2]=z;
    a[i+3]=(color>>16)/255; a[i+4]=((color>>8)&255)/255; a[i+5]=(color&255)/255;
    a[i+6]=size;
    this.used+=7;
  }

  particlePass(s, warp) {
    const gl = this.gl;
    // A deep star field travels independently of the orbital plane.
    for (const star of this.stars) {
      const t = (star.z + this.time*.009 + warp*.78)%1;
      const d = this.depth * (2.4 - t * 1.88);
      const x = star.x * this.depth*1.55 - s.x*.085;
      const up = star.y * this.depth*1.9/this.aspect - s.z*.065;
      const near = this.depth - d;
      this.point(this.cx+x, up*.6+near*.8, this.cz+near*.6-up*.8,
        (.0028+star.z*.003)*this.depth*(1+warp*2), star.light);
    }
    if (s.phase==='hunt' && Math.hypot(s.x,s.z)>12) {
      for(let i=0;i<220;i++) {
        const a=i*TAU/220;
        this.point(20.5*Math.cos(a),0,20.5*Math.sin(a),s.span*.008,0x4eb6e4);
      }
    }
    for (const p of s.sparkles) this.point(p.x,p.y,p.z,.096*s.span/10*p.life/p.max,p.color);
    this.use(this.points);
    gl.uniform1f(this.points.resolution,this.width*this.dpr*this.focal);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,this.pointData.subarray(0,this.used),gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
    gl.enableVertexAttribArray(this.paint);
    gl.vertexAttribPointer(this.paint,4,gl.FLOAT,false,28,12);
    gl.drawArrays(gl.POINTS,0,this.used/7);
    gl.disableVertexAttribArray(this.paint);
  }

  drawMesh(s, entry, ring) {
    const { b, r, screen } = entry;
    const gl = this.gl, p = this.planet;
    const model = ring ? this.rings : screen.r < 8 ? this.rock : screen.r < 32 ? this.small : this.large;
    const tear = b.boss && s.phase === 'feast' ? s.phaseTime/SWALLOW :
      b.capture ? b.capture.time/b.capture.length : 0;
    if (this.model !== model) {
      bind(gl,model.verts,3);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.elements);
      this.model = model;
    }
    gl.uniform4f(p.body,b.x,b.y,b.z,r);
    gl.uniform4f(p.orbit,b.phase+this.time*b.spin,b.tilt,b.seed,b.material ?? b.type);
    gl.uniform4f(p.sink,s.x,s.z,tear,ring?1:0);
    gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0);
  }

  draw(s, preview) {
    const gl = this.gl;
    this.time = s.time;
    // Swing behind the player for the final pull. The target stays above the horizon.
    const t = s.phase==='feast' ? s.phaseTime/SWALLOW : 0;
    const swing = Math.min(1,t*2.4);
    const ease = swing*swing*(3-2*swing);
    const yaw = s.phase==='warp' || s.phase==='feast' ?
      Math.atan2(s.feastX,s.feastZ)*(s.phase==='warp'?1:ease) : 0;
    this.cos = Math.cos(yaw);
    this.sin = Math.sin(yaw);
    this.cx = s.x*(1-.46*ease);
    this.cz = s.z*(1-.46*ease);
    this.center = preview ? .463 : .57;
    this.focal = 1.08;
    this.depth = s.span * this.focal * (1-.23*Math.sin(Math.PI*t));
    const warp = s.phase === 'warp' ? Math.sin(s.phaseTime/WARP*Math.PI) : 0;
    const holeRadius = s.radius * (1 + (s.pulse || 0)*.13 + warp*.78 - .25*Math.sin(Math.PI*t));
    const center = this.project(s.x,0,s.z,holeRadius);
    this.centerPoint = center;
    this.visible = [];
    this.model = null;
    this.used = 0;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.sky.p);
    bind(gl,this.quad,2);
    gl.bindTexture(gl.TEXTURE_2D,this.background);
    gl.uniform4f(this.sky.lens,center.x/this.width, center.y/this.height,center.r/this.width,1/this.aspect);
    gl.uniform4f(this.sky.drift, s.x*.002,s.z*.002,s.index,warp);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.use(this.planet);
    gl.bindTexture(gl.TEXTURE_2D,this.noise);
    for (const b of s.bodies) {
      if (b.eaten) continue;
      const r = b.radius*(b.shrink ?? 1);
      const screen = this.project(b.x,b.y,b.z,r);
      const extent = screen.r*(b.ring ? 2.3 : 1.2);
      if (screen.d < r+.35 || screen.x < -extent || screen.x > this.width+extent ||
          screen.y < -extent || screen.y > this.height+extent) continue;
      if (!preview && screen.d > this.depth*2.02 && !b.boss) continue;
      const entry = { b,r,screen };
      this.visible.push(entry);
      this.drawMesh(s,entry,false);
      if (b.capture) {
        const t = b.capture.time/b.capture.length;
        for (let j=0;j<7;j++) {
          const u = t-j*.021;
          if (u < 0) break;
          const a = b.capture.angle+u*(.94+u*1.56);
          const d = b.capture.gap*(1-u)*(1+u*.48);
          this.point(s.x+Math.cos(a)*d,b.y,s.z+Math.sin(a)*d,
            s.span*.011*(1-j/8),b.type ? 0xffc472 : 0x69faff);
        }
      }
      if (b.boss && s.phase==='feast') {
        const t = s.phaseTime/SWALLOW;
        for (let j=0;j<310;j++) {
          const f = Math.max(0,t*1.59-j%29/44);
          if(f>=1) continue;
          const a = j*2.4+f*f*7;
          const gap = (1-f)*(3.25+j%13*.165);
          this.point(s.x*f+Math.cos(a)*gap,Math.sin(a)*gap*.49+b.y*(1-f),s.z*f+Math.sin(a)*gap*.76,
            .15+j%3*.048, s.index===2 ? 0x8cfaff : 0xffb462);
        }
      }
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    for (const entry of this.visible) {
      if (entry.b.ring && !(entry.b.boss && t>.49)) this.drawMesh(s,entry,true);
    }
    gl.blendFunc(gl.ONE,gl.ONE);
    this.use(this.glow);
    bind(gl,this.quad,2);
    for (const {b,r} of this.visible) {
      const kind=b.material ?? b.type;
      if (kind<4 && !b.comet && !(b.type===0 && edible(s,b))) continue;
      const c = b.hunter && s.tier!==4 ? [1,.04,.01,1.65] : kind===4 ? [1,.34,.02,1.5] :
        b.comet ? [1,.76,.13,1.6] : [.04,.6,1,b.type===0 ? .47 : 1.2];
      gl.uniform4f(this.glow.body,b.x,b.y,b.z,r*(b.comet?4:2.35));
      gl.uniform4f(this.glow.tint,...c);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    this.particlePass(s,warp);
    // The horizon remains visible even when flying underneath a locked planet.
    gl.disable(gl.DEPTH_TEST);
    this.use(this.hole);
    bind(gl,this.quad,2);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(this.hole.body,s.x,0,s.z,holeRadius*3.42);
    const hot = preview || s.tier===4 || s.boost>0;
    gl.uniform4f(this.hole.tint,...(hot ? [1,.49,.126,1] : [.13,.77,1,1]));
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.depthMask(true);
  }
}
