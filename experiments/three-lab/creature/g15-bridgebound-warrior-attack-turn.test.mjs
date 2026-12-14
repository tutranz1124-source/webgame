import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWarriorLocomotion as sample,WARRIOR_TURN_STEP as cap} from './animation/bridgebound-warrior-locomotion.mjs';
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const f=(tick,heading,attack=null,extra={})=>({runId:'r',tick,x:600,z:600,heading,attack,smoothAttackTurn:true,...extra});
test('full 180-degree windup turn reaches exact contact without exceeding free turn budget',()=>{
 for(const heading of [Math.PI,-Math.PI,2.7,-2.7]){
  let p=sample(null,f(0,0));
  for(let i=1;i<=19;i++){
   const attack={id:1,phase:i===19?'contact':'windup',contactTick:19},input=f(i,heading,attack);
   const q=sample(p.state,input);assert.ok(q);assert.ok(Math.abs(angle(q.frame.heading-p.frame.heading))<=cap+1e-9);
   assert.equal(q.frame.authoritativeHeading,heading);assert.equal(q.frame.deadlineCorrection,false);
   assert.deepEqual(sample(q.state,input),q);
   p=q;
  }
  assert.equal(p.frame.heading,heading);
 }
});
test('late or short windup may correct at contact, never changes contact timing',()=>{
 const p=sample(null,f(0,0)),w=sample(p.state,f(1,Math.PI,{id:1,phase:'windup',contactTick:2}));
 assert.ok(w.frame.turningWindup);assert.ok(Math.abs(w.frame.remaining)>1);
 const q=sample(w.state,f(2,Math.PI,{id:1,phase:'contact',contactTick:2}));
 assert.equal(q.frame.heading,Math.PI);assert.equal(q.frame.deadlineCorrection,true);
 assert.equal(sample(p.state,f(1,0,{id:1,phase:'windup',contactTick:1})),null);
 const legacy=sample(p.state,f(1,Math.PI,{id:1,phase:'windup',contactTick:2},{smoothAttackTurn:false}));
 assert.equal(legacy.frame.heading,Math.PI);assert.equal(legacy.frame.attackAlignment,true);
});
