import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleImpactAngles,combineImpactPoses} from '../impact.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const hit={id:7,born:2,target:-1,amount:12,dx:1,dy:0,kind:'charge'};
const input={time:2,heading:0,progression:{spit:1},gait:{moving:false}};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('director impact axes rotate with actor heading and preserve directional sign',()=>{
 for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const p=sampleAnimationDirector(null,{...input,heading,hit}).pose;
  const a=sampleImpactAngles(hit,2,heading);
  near(p.body.roll,a.roll);near(p.body.pitch,a.pitch);
  const host=combineImpactPoses([hit],2,heading);
  near(p.body.roll/.16,host.tilt/.22);
 }
 const a=sampleAnimationDirector(null,{...input,heading:Math.PI/2,hit}).pose;
 near(a.body.roll,0);assert.ok(a.body.pitch>0);
 const b=sampleAnimationDirector(null,{...input,heading:Math.PI,hit}).pose;assert.ok(b.body.roll<0);
});
test('real damage amount and kind change angular weight without changing hit identity',()=>{
 const a=sampleAnimationDirector(null,{...input,hit:{...hit,amount:1}}).pose;
 const b=sampleAnimationDirector(null,{...input,hit:{...hit,amount:30}}).pose;
 const c=sampleAnimationDirector(null,{...input,hit:{...hit,amount:30,kind:'electric'}}).pose;
 assert.ok(b.body.roll>a.body.roll&&c.body.roll<b.body.roll);
 assert.equal(a.hitId,b.hitId);assert.equal(a.hitWeight,b.hitWeight);
 for(const amount of [1,100,1e9])for(const dx of [0,1,100,-100]){
  const p=sampleImpactAngles({...hit,amount,dx},2,0);
  assert.ok(Math.abs(p.roll)<=.16&&Math.abs(p.pitch)<=.08);
 }
});
test('duplicate receipt cannot extend hit, paused time freezes and terminal clears',()=>{
 const a=sampleAnimationDirector(null,{...input,hit});
 const b=sampleAnimationDirector(a.state,{...input,time:2.11,hit:{...hit,born:2.11}});
 assert.ok(Math.abs(b.pose.body.roll-a.pose.body.roll*.5)<1e-8);
 assert.deepEqual(sampleAnimationDirector(b.state,{...input,time:2.11,paused:true,hit}).pose,b.pose);
 assert.equal(sampleAnimationDirector(b.state,{...input,time:2.23,hit}).pose.body.roll,0);
 for(const extra of [{reduced:true},{defeated:true},{runPhase:'settlement'}]){
  const p=sampleAnimationDirector(a.state,{...input,hit,...extra}).pose;
  assert.equal(p.body.roll,0);assert.equal(p.body.pitch,0);
 }
});
test('invalid hit geometry and non-player events cannot create director reaction',()=>{
 for(const h of [{...hit,dx:NaN},{...hit,dy:Infinity},{...hit,born:-1},{...hit,target:2},{...hit,amount:0},{...hit,born:3}]){
  const p=sampleAnimationDirector(null,{...input,hit:h}).pose;assert.equal(p.hitId,null);assert.equal(p.body.roll,0);
 }
 const a=sampleAnimationDirector(null,{...input,hit:{...hit,dx:0,dy:0}}).pose;
 assert.equal(a.hitId,hit.id);assert.equal(a.body.roll,0);assert.equal(a.body.pitch,0);
});
test('director composition owns angular reaction once and ignores legacy hitTilt',()=>{
 const a=samplePlayerPresentation(null,{...input,animation:{attacks:[],hit},hitTilt:.22});
 const b=samplePlayerPresentation(null,{...input,animation:{attacks:[],hit},hitTilt:0});
 assert.deepEqual(a.body,b.body);assert.deepEqual(a.arms,b.arms);
 assert.equal(a.body.roll,a.animation.body.roll);assert.equal(a.body.pitch,a.animation.body.pitch);
 const legacy=samplePlayerPresentation(null,{...input,hitTilt:.22});near(legacy.body.roll,.22);
});
