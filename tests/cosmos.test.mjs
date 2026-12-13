import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, edible, newUniverse, retryZone, steer, ZONES } from '../js/game/cosmos/universe.js';

function play(s, seconds) {
  for (let i=0; i<Math.round(seconds*30); i++) advance(s,1/30);
}

test('dragging changes direction immediately and releasing brakes the hole', () => {
  const s=newUniverse();
  steer(s,{x:130,y:500},390,true);
  steer(s,{x:280,y:500},390);
  play(s,.5);
  assert.ok(s.x>1);
  const x=s.x;
  steer(s,{x:206,y:500},390);
  play(s,.4);
  assert.ok(s.x<x);
  s.stick=null;
  const at=s.x;
  play(s,1);
  assert.ok(Math.abs(s.x-at)<.35);
});

test('the central planet pushes back until invincibility and small bodies spiral before credit', () => {
  const s=newUniverse();
  s.x=0; s.z=2.9;
  const b={type:0,x:0,y:0,z:3.6,radius:.12};
  s.bodies=[s.boss,b];
  advance(s,.02);
  assert.ok(s.z>3.4);
  assert.ok(b.capture);
  assert.equal(s.score,0);
  play(s,.6);
  assert.equal(s.swallowed,1);
  assert.equal(s.score,10);
  assert.ok(!edible(s,s.boss));
  assert.deepEqual(s.bodies,[s.boss]);
});

test('a comet heals damage, doubles the next bite and expands capture range', () => {
  const s=newUniverse();
  s.lives=1;
  s.bodies=[s.boss, {type:0,comet:true,x:0,z:8,y:0,radius:.2},
    {type:0,x:2,z:8,y:0,radius:.2}];
  play(s,1.2);
  assert.equal(s.lives,2);
  assert.equal(s.score,100);
  assert.equal(s.swallowed,2);
  assert.ok(s.boost>0);
});

test('a stationary player is vulnerable once hunters appear, with a recovery interval', () => {
  const s=newUniverse();
  s.tier=1; s.mass=171;
  s.bodies=[s.boss, {type:0,x:0,z:8,y:0,radius:.13}];
  play(s,1);
  assert.equal(s.hunters.length,1);
  play(s,3);
  assert.equal(s.lives,2);
  assert.ok(s.safe>0);
  play(s,12);
  assert.equal(s.phase,'lost');
  const score=s.score;
  play(s,2);
  assert.equal(s.score,score);
});

test('retry keeps the cleared zones and discards points from the failed attempt', () => {
  const s=newUniverse();
  s.tier=4; s.invincibleAt=s.time;
  s.z=6;
  play(s,4);
  assert.equal(s.phase,'hunt');
  play(s,.8);
  assert.equal(s.phase,'feast');
  play(s,4);
  assert.equal(s.index,1);
  assert.equal(s.cleared,1);
  const score=s.checkpoint.score;
  s.score+=50000;
  s.phase='lost';
  retryZone(s);
  assert.equal(s.score,score);
  assert.equal(s.zone,ZONES[1]);
  assert.equal(s.lives,3);
  assert.equal(s.tier,0);
  assert.equal(s.phase,'hunt');
  assert.equal(s.stick,null);
});

// Use real targets and steering to exercise every milestone without injecting mass.
test('three zones can be cleared by steering alone', t => {
  const original=Math.random;
  t.after(()=>{Math.random=original;});
  let seed=24;
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const s=newUniverse();
  const stages=new Set();
  for(let i=0;i<3600 && s.phase!=='won' && s.phase!=='lost';i++){
    if(i%4===0 && s.phase==='hunt'){
      let food=s.boss, best=Infinity;
      for(const b of s.bodies) {
        if(s.tier===4 || b.capture || !edible(s,b)) continue;
        const cost=Math.hypot(b.x-s.x,b.z-s.z)/(b.comet ? 2.4 : 1+b.type*.72);
        if(cost<best){food=b;best=cost;}
      }
      let a=Math.atan2(food.z-s.z,food.x-s.x);
      if(s.tier<4 && Math.hypot(s.x,s.z)<s.radius+3.6 &&
         Math.cos(a)*s.x+Math.sin(a)*s.z < -2) a=Math.atan2(s.z,s.x)+1.35;
      steer(s,{x:195,y:560},390,true);
      steer(s,{x:195+80*Math.cos(a),y:560+80*Math.sin(a)},390);
    }
    advance(s,1/30);
    stages.add(s.index+'-'+s.tier);
    s.events.length=0;
  }
  assert.equal(s.phase,'won');
  assert.equal(s.cleared,3);
  assert.equal(stages.size,15);
  assert.ok(s.score>60000 && s.swallowed>600);
});
