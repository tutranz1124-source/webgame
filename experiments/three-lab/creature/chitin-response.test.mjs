import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleChitinResponse as sample,applyChitinBody} from './animation/chitin-response.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const base={time:2,progression:{chitinBlades:5}};
const cue=(id=1,bladeId=1,extra={})=>({id,bladeId,targetId:90+id,born:2,x:130,y:140,hpDamage:0,...extra});
const run=(old,extra={})=>sample(old,{...base,...extra});
test('Chitin orbit or rank alone never implies contact; accepted shield-only contact remains truthful',()=>{
 const a=run(null,{snapshots:[{id:1,angle:0,x:130,y:140}]});
 assert.equal(a.pose.weight,0);assert.deepEqual(a.pose.contacts,[]);
 const e=cue(),b=run(a.state,{receipts:[e]});
 assert.equal(b.pose.weight,1);assert.equal(b.pose.contacts[0].hpDamage,0);assert.equal(b.pose.contacts[0].bladeId,1);
 assert.ok(Object.isFrozen(b.pose.contacts[0])&&Object.isFrozen(b.state.recent[1]));
 e.x=0;assert.equal(b.pose.contacts[0].x,130);
});
test('Chitin per-blade response is capped, distinct, and nonstacking across many contacts',()=>{
 const a=run(null,{receipts:[cue()]}),b=run(null,{receipts:[cue(4,4),cue(2,1),cue(3,2),cue(1,1)]});
 assert.deepEqual(b.pose.contacts.map(e=>[e.bladeId,e.id]),[[1,2],[2,3],[4,4]]);
 assert.deepEqual(a.pose.body,b.pose.body);
 assert.equal(run(null,{progression:{chitinBlades:1},receipts:[cue(1,3)]}).pose.weight,0);
 for(let rank=1;rank<=5;rank++){
  const c=run(null,{progression:{chitinBlades:rank},receipts:[1,2,3,4].map(i=>cue(i,i))});
  assert.equal(c.pose.contacts.length,[2,2,3,3,4][rank-1]);
 }
});
test('Chitin rejects malformed, ambiguous, future, stale, and unowned contact receipts',()=>{
 for(const receipts of [[cue(),cue()],[cue(1,0)],[cue(1,5)],[cue(1,1,{targetId:0})],[cue(1,1,{hpDamage:-1})],[cue(1,1,{x:Infinity})],[cue(1,1,{born:3})],[cue(1,1,{born:1})],Array.from({length:129},(_,i)=>cue(i+1))])assert.equal(run(null,{receipts}).pose.weight,0);
 for(const rank of [0,1.5,6,NaN])assert.equal(run(null,{progression:{chitinBlades:rank},receipts:[cue()]}).pose.weight,0);
});
test('Chitin contact decays once on simulation time and does not replay duplicate receipts',()=>{
 const a=run(null,{receipts:[cue()]}),b=run(a.state,{time:2.09,receipts:[cue()]});
 assert.ok(Math.abs(b.pose.weight-.25)<1e-9);
 assert.deepEqual(run(b.state,{time:2.09,receipts:[cue()]}),b);
 assert.equal(run(b.state,{time:2.19,receipts:[cue()]}).pose.weight,0);
 assert.deepEqual(run(b.state,{time:2.09,paused:true}),b);
 const paused=run(b.state,{time:2.09,paused:true,receipts:[cue(2,2,{born:2.09})]});
 assert.equal(paused.pose.contacts.length,1);
 assert.equal(run(paused.state,{time:2.10,receipts:[cue(2,2,{born:2.09})]}).pose.contacts.length,1);
});
test('Chitin clears terminal, reduced, reset and removed slots without replaying old events',()=>{
 const a=run(null,{receipts:[cue(1,4)]});
 for(const extra of [{reduced:true},{defeated:true},{runPhase:'victory'},{reset:true},{progression:{chitinBlades:1}}]){
  const b=run(a.state,{...extra,receipts:[cue(1,4)]});
  assert.equal(b.pose.weight,0);assert.equal(run(b.state,{time:2.02,receipts:[cue(1,4)]}).pose.weight,0);
 }
 assert.equal(run(a.state,{time:1}).pose.weight,0);
});
test('Chitin cosmetic contact body stays bounded and does not alter arms, scale, or inputs',()=>{
 const b=Object.freeze({y:-5.99,pitch:.419,roll:.1,scale:Object.freeze([1,1,1])});
 const p=applyChitinBody(b,run(null,{receipts:[cue()]}).pose);
 assert.equal(p.y,-6);assert.equal(p.pitch,.42);assert.equal(p.roll,b.roll);assert.equal(p.scale,b.scale);
 assert.equal(applyChitinBody(b,run(null).pose),b);
});
test('actual Chitin composition has no invented cast or stance and keeps existing arm roots',()=>{
 const input={time:2,heading:0,progression:{chitinBlades:3,spit:1},animation:{attacks:[]},dt:1/60};
 const a=samplePlayerPresentation(null,{...input,chitinResponse:{receipts:[cue()]}}),b=samplePlayerPresentation(null,input);
 assert.equal(a.chitinResponse.weight,1);assert.ok(a.body.y<b.body.y);
 assert.deepEqual(a.animation,b.animation);assert.deepEqual(a.combatStyle,b.combatStyle);
 assert.deepEqual(a.arms.map(x=>x.start),b.arms.map(x=>x.start));
 assert.deepEqual(a.attack.gland,b.attack.gland);
 assert.equal(samplePlayerPresentation(null,{...input,reduced:true,chitinResponse:{receipts:[cue()]}}).chitinResponse.weight,0);
});
