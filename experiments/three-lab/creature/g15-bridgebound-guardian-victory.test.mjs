import test from 'node:test';
import assert from 'node:assert/strict';
import {captureGuardianVictory as capture,sampleGuardianVictory as sample} from './animation/bridgebound-guardian-victory.mjs';
const p={x:600,y:600},before={mode:'bridgebound',version:1,runId:'r',tick:8,status:'running',finale:{profile:'guardianPractice',actorId:3,state:'engaged'},creatures:[{id:3,guardian:true,state:'active',hp:2}]};
const after={...before,tick:9,status:'victory',finale:{...before.finale,state:'cleared'},creatures:[],player:{hp:60,position:p}};
const es=[{kind:'contact',sourceId:0,targetId:3,attackId:4,result:'fatal',targetHp:0,hpDamage:2,eventId:10},{kind:'kill',actorId:3,attackId:4,causeEventId:10,eventId:11},{kind:'victory',actorId:3,causeEventId:10,eventId:12}].map(e=>({...e,tick:9,runId:'r'}));
const deaths=[{runId:'r',tick:9,actorId:3,eventId:10,terminalEventId:11,position:p}];
test('victory cue needs exact guardian kill and heavy fatal capture',()=>{
 const c=capture(before,after,es,deaths);assert.ok(c);assert.equal(c.eventId,12);
 assert.equal(capture(before,after,es,[]),null);
 assert.equal(capture(before,after,es.slice(1),deaths),null);
 assert.equal(capture(before,after,[es[0],{...es[1],causeEventId:9},es[2]],deaths),null);
 assert.equal(capture(before,after,[es[0],es[1],{...es[2],actorId:4}],deaths),null);
 assert.equal(capture({...before,creatures:[{...before.creatures[0],guardian:false}]},after,es,deaths),null);
 assert.equal(capture(before,{...after,status:'defeat'},es,deaths),null);
 assert.equal(capture(before,{...after,runId:'other'},es,deaths),null);
 assert.equal(capture(after,after,es,deaths),null);
});
test('victory cue settles before salute, ends neutral, reduced motion and invalid ages',()=>{
 const c=capture(before,after,es,deaths);
 for(let i=0;i<=100;i++){
  const q=sample(c,i),r=sample(c,i,{reduced:true});assert.deepEqual(sample(c,i),q);
  assert.ok(q.salute>=0&&q.salute<=1);assert.equal(r.salute,0);assert.deepEqual(r.wristOffsets,[[0,0,0],[0,0,0]]);
  if(i<=24||i>=88)assert.equal(q.salute,0);
 }
 assert.equal(sample(c,46).salute,1);assert.equal(sample(c,88).finished,true);assert.equal(sample(c,-1),null);
});
