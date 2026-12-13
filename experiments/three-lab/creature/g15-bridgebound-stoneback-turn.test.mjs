import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleStonebackVisualTurn as sample,STONEBACK_MAX_TURN_STEP as cap} from './animation/bridgebound-stoneback-turn.mjs';
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const f=(tick,yaw,phase='move',extra={})=>({runId:'r',actorId:1,tick,root:[tick*.1,0,600],yaw,phase,progress:0,attackId:phase==='move'||phase==='idle'?null:3,...extra});
test('shortest-path heavy pivot is bounded and same-tick replay is immutable',()=>{
 const start=sample(null,f(0,0,'idle'));let p=start;
 for(let i=1;i<=28;i++){
  const frame=f(i,2.6837598975472434),q=sample(p.state,frame);
  assert.ok(q);assert.ok(Math.abs(angle(q.frame.yaw-p.frame.yaw))<=cap+1e-9);
  assert.deepEqual(q.frame.root,frame.root);assert.equal(q.frame.authoritativeYaw,frame.yaw);
  assert.deepEqual(sample(q.state,frame),q);assert.equal(sample(q.state,{...frame,yaw:0}),null);
  p=q;
 }
 assert.ok(Math.abs(p.frame.remaining)<1e-9);assert.equal(p.frame.turning,false);
 const a=sample(null,f(0,Math.PI-.02)),b=sample(a.state,f(1,-Math.PI+.02));
 assert.ok(Math.abs(b.frame.angularStep-.04)<1e-9);
 assert.equal(sample(null,f(0,NaN)),null);
});
test('committed attack faces exact heading by contact and late attach is diagnosed',()=>{
 let p=sample(null,f(0,0,'idle'));
 for(let i=1;i<49;i++){
  const q=sample(p.state,f(i,Math.PI,'windup',{progress:i/49}));
  assert.ok(Math.abs(q.frame.angularStep)<=cap+1e-9);p=q;
 }
 const contact=sample(p.state,f(49,Math.PI,'contact',{progress:1}));
 assert.equal(contact.frame.yaw,Math.PI);assert.equal(contact.frame.deadlineCorrection,false);
 const late=sample(sample(null,f(0,0,'idle')).state,f(1,Math.PI,'contact',{progress:1}));
 assert.equal(late.frame.yaw,Math.PI);assert.equal(late.frame.deadlineCorrection,true);
 const entry=sample(null,f(1,0,'windup'),{entryYaw:Math.PI});
 assert.ok(Math.abs(entry.frame.angularStep)<=cap+1e-9);assert.ok(Math.abs(angle(entry.frame.yaw-Math.PI))<=cap+1e-9);
 const fresh=sample(p.state,f(0,.5,'idle',{runId:'new'}));assert.equal(fresh.frame.yaw,.5);
 const gap=sample(p.state,f(100,.7,'idle'));assert.ok(Math.abs(angle(gap.frame.yaw-.7))<1e-9);
});
