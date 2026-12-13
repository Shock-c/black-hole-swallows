import BaseScene from '../scenes/base-scene.js';
import Button from '../ui/button.js';
import { drawCenteredText as text, drawPanel as panel } from '../utils/draw.js';
import { clamp } from '../utils/math.js';
import SpaceRenderer from './renderer.js';
import { advance, edible, FOOD, GROWTH, newUniverse, retryZone, steer, SWALLOW, SWEEP, TAU, WARP, ZONES } from './universe.js';

const gold = '#ffda95', cyan = '#90f8ff', white = '#f1fbff', red = '#ff826c';
const KEY = 'cosmic_feast_v1';

function ring(ctx, x, y, r, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x,y,r,0,TAU);
  ctx.stroke();
}

function preview() {
  const s = newUniverse();
  s.x = 0;
  s.z = 0;
  s.radius = 1.04;
  s.span = 9.6;
  s.bodies = [
    { type: 3, ring:true, x: 3.48, y: .1, z: -4.45, radius: 1.22, tilt: .36, seed: .3 },
    { type: 2, x: -2.4, y: 0, z: 3.58, radius: 1.12, tilt: -.2, seed: .25 },
    { type: 1, x: -2, y: .32, z: 2.85, radius: .22, tilt: .3, seed: .8 },
    { type: 6, x: -3.6, y: .35, z: -3.4, radius: .33, tilt: .2, seed: .7 },
  ];
  for (let i=0;i<68;i++) {
    const a = TAU*i/68, r = 3.5 + .6*Math.sin(i*53);
    s.bodies.push({type:0,x:0,y:0,z:0,radius:.026+(i%5)*.011,tilt:i,seed:i/69,a,r});
  }
  for (const b of s.bodies) { b.spin=.12; b.phase=b.seed*5; }
  return s;
}

export default class CosmosScene extends BaseScene {
  constructor(app) {
    super(app);
    this.gpu = new SpaceRenderer(app.renderer, app.assets['images.background.main']);
    const { width:w, height:h, hudTop:y } = app.viewport;
    const bw = Math.min(w-48,360);
    const btn = (x,y,width,height,label,bright=false) => new Button({
      x,y,width,height,label, fill:bright ? '#ffd28a' : 'rgba(9,21,40,.84)',
      text:bright ? '#301c0e' : white, stroke:bright ? '#fff1cd' : 'rgba(169,219,244,.35)',
    });
    this.primary = btn((w-bw)/2,h-Math.max(138,h*.194),bw,54,'开始吞噬',true);
    this.secondary = btn((w-bw)/2,this.primary.y+65,bw,43,'经典模式');
    this.sound = btn(15,y,76,38,'音效开');
    this.music = btn(w-91,y,76,38,'音乐关');
    this.pause = btn(w-63,y+4,46,40,'Ⅱ');
    this.best = 0;
    try { this.best = Number(wx.getStorageSync(KEY)) || 0; } catch {}
  }

  enter() {
    this.mode = 'menu';
    this.run = preview();
  }

  start() {
    this.mode = 'play';
    this.run = newUniverse();
    this.lastAudio = -1;
    this.record = false;
  }

  onTouchStart(p) {
    const hit = button => button.contains(p.x,p.y);
    if (this.mode==='play') {
      if (hit(this.pause)) this.suspend();
      else steer(this.run,p,this.app.viewport.width,true);
      return;
    }
    if (hit(this.sound)) this.app.toggleAudio();
    else if (hit(this.music)) this.app.audio.toggleMusic();
    else if (hit(this.primary)) {
      if (this.mode==='paused') this.mode='play';
      else if (this.run.phase==='lost') {
        retryZone(this.run);
        this.mode='play';
        this.record=false;
      } else this.start();
    } else if (hit(this.secondary)) {
      if (this.mode==='menu') this.app.showMenu();
      else this.enter();
    }
  }

  suspend() {
    if (this.mode==='play') {
      this.run.stick = null;
      this.mode='paused';
    }
  }

  onTouchMove(p) {
    if (this.mode==='play') steer(this.run,p,this.app.viewport.width);
  }

  onTouchEnd() { this.run.stick = null; }

  update(dt,clock) {
    const s=this.run;
    if (this.mode==='menu') {
      s.time+=dt;
      for (const b of s.bodies) {
        if (b.type!==0) continue;
        const a=b.a+s.time*.16;
        b.x=Math.cos(a)*b.r;
        b.z=Math.sin(a)*b.r*.7;
        b.y=Math.cos(a)*b.r*.33;
      }
      return;
    }
    if (this.mode!=='play') return;
    advance(s,clock);
    const audio=this.app.audio;
    for (const event of s.events) {
      if (event==='clear') audio.playClear();
      else if (event==='grow' || event==='boost') audio.playSurge();
      else if (event==='hit') audio.playImpact();
      else if (event==='alarm') audio.playAlarm();
      else if (event==='feast') audio.playSaturn();
      else if (s.time-this.lastAudio>.082) {
        audio.playAbsorb(Math.max(1,s.combo));
        this.lastAudio=s.time;
      }
    }
    s.events.length=0;
    if (s.phase==='lost' || s.phase==='won') {
      this.mode='result';
      this.record=s.score>this.best;
      this.best=Math.max(s.score,this.best);
      if (this.record) {
        try { wx.setStorageSync(KEY,this.best); } catch {}
      }
    }
  }

  render(ctx) {
    const {width:w,height:h,hudTop:top}=this.app.viewport;
    const s=this.run, x=w/2;
    this.gpu.draw(s,this.mode==='menu');
    ctx.save();
    if (this.mode==='play') {
      this.hud(ctx,s,w,h,top);
      ctx.restore();
      return;
    }
    const home=this.mode==='menu', paused=this.mode==='paused';
    if (home) {
      const shade=ctx.createLinearGradient(0,h*.58,0,h);
      shade.addColorStop(0,'rgba(2,6,19,0)');
      shade.addColorStop(1,'#020719');
      ctx.fillStyle=shade;
      ctx.fillRect(0,h*.58,w,h*.42);
      const titleY=Math.max(top+72,h*.205);
      text(ctx,'黑洞吞噬计划',x,titleY,'800 '+Math.min(43,Math.floor(w/8.5))+'px sans-serif','#fff4df');
      text(ctx,'碎星环带   /   赤焰星云   /   天鹅座星团',x,titleY+37,'600 13px sans-serif',gold);
      text(ctx,this.best ? '最佳吞噬   '+this.best+' 分' : '从第一粒星尘，到吞下整颗恒星',x,this.primary.y-28,'600 16px sans-serif',white);
    } else {
      ctx.fillStyle='rgba(2,6,18,.76)';
      ctx.fillRect(0,0,w,h);
      const won=s.phase==='won';
      const title=paused ? '已暂停' : won ? '吞尽三大星域' : '黑洞溃散';
      text(ctx,title,x,h*.323,'800 32px sans-serif',won ? gold : white);
      text(ctx,paused ? s.zone.name : won ? '最后一颗蓝巨星也被你吞下了' : '红色追星击穿了引力场',x,h*.323+41,'500 16px sans-serif',won ? gold : cyan);
      text(ctx,s.score+' 分',x,h*.49,'800 30px sans-serif',gold);
      text(ctx,'吞噬 '+s.swallowed+' 颗   ·   最高 '+s.bestCombo+' 连吞',x,h*.49+43,'600 16px sans-serif',white);
      text(ctx,paused ? '拖动控制方向，松手停下' : '攻破 '+s.cleared+' 个星域   ·   '+(this.record?'新纪录！':'最佳 '+this.best+' 分'),x,h*.49+79,'500 15px sans-serif',cyan);
    }
    this.sound.label=this.app.isAudioEnabled()?'音效开':'音效关';
    this.music.label=this.app.audio.musicEnabled?'音乐开':'音乐关';
    this.sound.draw(ctx);
    this.music.draw(ctx);
    this.primary.label=home?'开始吞噬':paused?'继续探索':s.phase==='lost'?'重试本星域':'再吞一次';
    this.secondary.label=home?'经典模式':'返回首页';
    this.primary.draw(ctx);
    this.secondary.draw(ctx);
    ctx.restore();
  }

  hud(ctx,s,w,h,top) {
    const {gpu}=this, x=w/2;
    const invincible=s.tier===4;
    const color=invincible ? gold : cyan;
    if (s.phase==='hunt') {
      for (const {b,screen:p} of gpu.visible) {
        if (b.capture) continue;
        if (b.boss && !invincible && p.x>64 && p.x<w-64 && p.y>top+118 && p.y<h-80) {
          const y=p.y-p.r-16;
          if(y>top+105) {
            panel(ctx,p.x-63,y-13,126,26,13,'rgba(6,10,25,.84)');
            text(ctx,s.zone.target+' · 尚不可吞',p.x,y,'600 12px sans-serif',gold);
          }
        }
        if (b.hunter || b.comet || (!invincible && b.type && edible(s,b) && p.r>6)) {
          const danger=b.hunter && !invincible;
          const tint=danger ? red : b.comet ? gold : cyan;
          const r=p.r+4+(b.hunter||b.comet ? 2*Math.sin(s.time*6) : 0);
          ctx.globalAlpha=b.hunter || b.comet ? .96 : .48;
          ring(ctx,p.x,p.y,r,tint,b.hunter?2.5:1.4);
          ctx.globalAlpha=1;
          if (danger) text(ctx,'!',p.x,p.y,'800 19px sans-serif',white);
        }
      }
      this.guide(ctx,s,w,h,top);
    }
    if (s.flash>0 || s.safe>1.2) {
      ctx.fillStyle=s.safe>1.2 ? 'rgba(255,45,32,'+((s.safe-1.2)*.65)+')' : 'rgba(255,218,135,'+s.flash*.38+')';
      ctx.fillRect(0,0,w,h);
    }
    if (s.phase==='warp') {
      const p=s.phaseTime/WARP;
      ctx.fillStyle='rgba(8,13,31,'+Math.sin(Math.PI*p)*.8+')';
      ctx.fillRect(0,0,w,h);
      text(ctx,s.zone.target+' 入腹',x,h*.43,'800 30px sans-serif',gold);
      text(ctx,'+'+10000*s.cleared+' 分',x,h*.43+44,'700 23px sans-serif',white);
      const next=ZONES[s.index+1];
      text(ctx,next ? '跃迁至 '+next.name+' · 尺度 ×12' : '三大星域全部吞噬',x,h*.43+92,'600 16px sans-serif',cyan);
      return;
    }
    panel(ctx,13,top,w-85,72,17,'rgba(3,11,27,.85)','rgba(149,224,255,.25)');
    ctx.textBaseline='middle';
    ctx.fillStyle=white;
    ctx.font='700 16px sans-serif';
    ctx.fillText('0'+(s.index+1)+'   '+s.zone.name,26,top+21);
    ctx.fillStyle=gold;
    ctx.textAlign='right';
    ctx.font='700 14px sans-serif';
    ctx.fillText(s.score+' 分',w-85,top+21);
    ctx.textAlign='left';
    const bar=w-111;
    panel(ctx,26,top+39,bar,7,4,'#263d55');
    panel(ctx,26,top+39,bar*Math.min(1,s.mass/s.zone.quota),7,4,color);
    for (const v of GROWTH.slice(1)) {
      ctx.fillStyle=gold;
      ctx.fillRect(25+bar*v/s.zone.quota,top+38,2,9);
    }
    ctx.fillStyle=color;
    ctx.font='600 12px sans-serif';
    const need=(GROWTH[s.tier+1]||s.zone.quota)-s.mass;
    ctx.fillText(invincible ? '无敌 · 万物可吞' : s.tier===3 ? '还差 '+need+' 质量 · 无敌' : '还差 '+need+' 质量 · 吞'+FOOD[s.tier+1],26,top+59);
    for(let i=0;i<3;i++){
      ctx.fillStyle=s.lives>i ? red : '#564051';
      ctx.fillRect(w-123+i*13,top+56,9,6);
    }
    this.pause.draw(ctx);
    let msg='';
    if(s.phase==='feast') msg='撕裂'+s.zone.target+'  '+Math.floor(s.phaseTime/SWALLOW*100)+'%';
    else if(s.warning>0) msg='红色追星来袭 · 绕开它';
    else if(s.hint && s.hint.until>s.time) msg=s.hint.text;
    else if(s.age<4.2) msg='按住滑动 · 沿箭头吞碎星';
    else if(s.tier<4 && Math.hypot(s.x,s.z)>19.85) msg='星域边缘 · 向内探索';
    else if(s.tier<4 && s.time-s.lastBite>4) msg='沿箭头找食物 · 金色彗星可回血';
    else if(invincible) msg=s.time-s.invincibleAt<SWEEP?'星域吞噬  ·  '+s.combo+' 连吞':'靠近'+s.zone.target+' · 完成吞噬';
    else if(s.combo>2 && s.time-s.lastBite<1.2) msg=s.combo+' 连吞'+(s.boost>0?'   ×2':'');
    if(msg) {
      panel(ctx,x-118,top+82,236,32,16,'rgba(4,9,23,.82)');
      text(ctx,msg,x,top+98,'700 15px sans-serif',s.warning>0?red:gold);
    }
    if(s.stick) {
      const stick=s.stick, reach=Math.min(49,w*.12);
      ring(ctx,stick.x,stick.y,reach,'rgba(184,243,255,.45)',2);
      ctx.fillStyle='rgba(162,242,255,.55)';
      ctx.beginPath();
      ctx.arc(stick.x+stick.dx*reach,stick.y+stick.dz*reach,13,0,TAU);
      ctx.fill();
    }
    const size=(s.radius*s.zone.scale/.45).toFixed(1);
    text(ctx,'体量 ×'+size+'    ·    已吞 '+s.swallowed+' 颗',x,h-38,'600 14px sans-serif',white);
  }

  guide(ctx,s,w,h,top) {
    let target=s.boss, best=Infinity;
    if(s.tier!==4){
      for(const b of s.bodies) {
        if(b.capture || !edible(s,b)) continue;
        const d=Math.hypot(s.x-b.x,s.z-b.z)/(1+b.type*.65);
        if(d<best){best=d;target=b;}
      }
    }
    const x=target.x-s.x, z=(target.z-s.z)*.8;
    let angle=Math.atan2(z,x);
    if (s.tier!==4 && Math.hypot(s.x,s.z)<s.radius+3.45 &&
        s.x*Math.cos(angle)+s.z*Math.sin(angle)<-2) {
      angle=Math.atan2(s.z,s.x)+1.34;
    }
    const cx=w/2, cy=this.gpu.centerPoint.y;
    const r=this.gpu.centerPoint.r;
    if(best>.3 && Math.hypot(x,z)>s.radius*1.65) {
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(angle);
      const d=r*1.61+14;
      ctx.fillStyle=target.boss?gold:cyan;
      ctx.beginPath();
      ctx.moveTo(d+10,0); ctx.lineTo(d-4,-6); ctx.lineTo(d,0); ctx.lineTo(d-4,6);
      ctx.closePath();ctx.fill();
      ctx.restore();
    }
    for(const b of s.hunters){
      if(b.eaten || b.capture || s.tier===4) continue;
      const p=this.gpu.project(b.x,b.y,b.z,b.radius);
      if(p.d>0 && p.x>0 && p.x<w && p.y>top+100 && p.y<h-22) continue;
      const a=Math.atan2((b.z-s.z)*.8,b.x-s.x);
      const px=cx+Math.cos(a)*w*.42, py=cy+Math.sin(a)*w*.42;
      ring(ctx,px,py,11,red,2);
      text(ctx,'!',px,py,'800 15px sans-serif',red);
    }
  }
}
