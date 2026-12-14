import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWarriorLocomotion as sample,WARRIOR_TURN_STEP as cap} from './animation/bridgebound-warrior-locomotion.mjs';
const f=(tick,x,z,extra={})=>({runId:'r',tick,x,z,heading:0,...extra});
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
test('observed movement, bounded pivot, stationary settle and committed attack alignment',()=>{
 let p=sample(null,f(0,600,600));assert.equal(p.frame.speed,0);
 for(let i=1;i<=20;i++){
  const input=f(i,600,600-i*2.5),q=sample(p.state,input);
  assert.ok(q.frame.moving);assert.equal(q.frame.speed,5);
  assert.ok(Math.abs(angle(q.frame.heading-p.frame.heading))<=cap+1e-9);
  assert.deepEqual(sample(q.state,input),q);p=q;
 }
 assert.ok(Math.abs(angle(p.frame.heading-Math.PI))<1e-9);
 for(let i=21;i<=26;i++){p=sample(p.state,f(i,600,550));assert.equal(p.frame.speed,0);}
 assert.ok(p.frame.motionWeight<1e-9);
 const a=sample(p.state,f(27,600,550,{attack:{id:4,phase:'windup'},heading:0}));
 assert.equal(a.frame.heading,0);assert.equal(a.frame.attackAlignment,true);assert.equal(a.frame.bodyY,0);
 assert.equal(sample(a.state,f(27,601,550,{attack:{id:4,phase:'windup'}})),null);
 const gap=sample(a.state,f(40,610,550));assert.equal(gap.frame.speed,0);
 const teleport=sample(gap.state,f(41,660,550));assert.equal(teleport.frame.speed,0);
 assert.equal(sample(null,f(0,NaN,0)),null);
});
test('reduced motion retains heading and speed but attenuates body accents',()=>{
 const a=sample(null,f(0,600,600)),b=sample(null,f(0,600,600,{reduced:true}));
 const p=sample(a.state,f(1,602,600)),q=sample(b.state,f(1,602,600,{reduced:true}));
 assert.equal(p.frame.heading,q.frame.heading);assert.equal(p.frame.speed,q.frame.speed);
 assert.ok(Math.abs(q.frame.bodyY-p.frame.bodyY*.35)<1e-10);
 assert.deepEqual(p.frame.stance,q.frame.stance);
});
