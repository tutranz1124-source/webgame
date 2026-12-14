import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWarriorGait as sample} from './animation/bridgebound-warrior-gait.mjs';
const at=(tick,x,extra={})=>({runId:'r',tick,x,z:0,motion:{moving:true,speed:5},...extra});
const zero=[[0,0,0],[0,0,0]];
test('guarded gait follows observed travel, settles, freezes on replay and resets on discontinuity',()=>{
 let p=sample(null,at(0,0));assert.deepEqual(p.frame.wrists,zero);
 for(let i=1;i<=30;i++){
  const input=at(i,i*2.5),q=sample(p.state,input);assert.ok(q.frame.active);
  assert.deepEqual(sample(q.state,input),q);
  assert.ok(Math.abs(q.frame.wrists[0][2])<=.065);
  assert.equal(q.frame.wrists[0][2],-q.frame.wrists[1][2]);p=q;
 }
 assert.equal(sample(p.state,at(30,76)),null);
 const phase=p.frame.phase;
 for(let i=31;i<=37;i++)p=sample(p.state,at(i,75,{motion:{moving:false,speed:0}}));
 assert.equal(p.frame.phase,phase);assert.deepEqual(p.frame.wrists,zero);
 assert.deepEqual(sample(p.state,at(40,100)).frame.wrists,zero);
 assert.deepEqual(sample(p.state,at(38,100)).frame.wrists,zero);
 assert.deepEqual(sample(p.state,at(38,75,{runId:'new'})).frame.wrists,zero);
});
test('guarded gait fades before fast riposte contact and is neutral in reduced motion',()=>{
 let p=sample(null,at(0,0));
 for(let i=1;i<=12;i++)p=sample(p.state,at(i,i*2.5));
 const attack={id:1,phase:'windup',windowId:0,startTick:13};
 for(let i=13;i<=25;i++){
  p=sample(p.state,at(i,30,{attack:{...attack,phase:i===25?'contact':'windup'}}));
  if(i<17)assert.ok(p.frame.carryingAttack);
  else assert.deepEqual(p.frame.wrists,zero);
 }
 const r=sample(null,at(0,0,{reduced:true}));
 assert.deepEqual(sample(r.state,at(1,2.5,{reduced:true})).frame.wrists,zero);
});
