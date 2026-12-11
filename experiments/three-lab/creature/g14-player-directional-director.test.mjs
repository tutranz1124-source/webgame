import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleAnimationDirector as sample} from './animation/director.mjs';
import {samplePlayerPresentation as present} from './creature-presentation.mjs';
import {sampleDirectionalReaction} from './animation/directional-reaction.mjs';
import {sampleImpactAngles} from '../impact.mjs';
const hit={id:7,target:-1,born:1,amount:25,dx:1,dy:0,dead:false,kind:'slap'};
const attack={id:2,weapon:'spit',phase:'active',progress:0,heading:0,releasedAt:1};
const base={time:1,heading:0,progression:{spit:1},attacks:[attack],gait:{moving:false},heroLocomotion:true,hit};
test('directional replacement preserves hit load, attack identity, cue and unclamped pitch ownership',()=>{
 const legacy=sample(null,base),newer=sample(null,{...base,directionalImpact:true});
 assert.equal(newer.pose.impactAngularMode,'replace');assert.equal(newer.pose.impactAngularId,7);
 for(const k of ['hitId','hitWeight','primary','attacks','cues','heroLocomotion'])assert.deepEqual(newer.pose[k],legacy.pose[k]);
 assert.deepEqual(newer.state.hit,legacy.state.hit);
 const neutral=sample(null,{...base,hit:null}),reaction=sampleDirectionalReaction(hit,1,0,{actorKind:'player'});
 assert.equal(newer.pose.body.roll,Math.max(-.22,Math.min(.22,neutral.pose.body.roll+reaction.roll)));
 const front={...hit,dx:0,dy:-1};
 const a=sample(null,{...base,hit:front,directionalImpact:true}),b=sample(null,{...base,hit:front});
 assert.ok(Math.abs(a.pose.body.pitch-b.pose.body.pitch-(sampleDirectionalReaction(front,1,0).pitch-sampleImpactAngles(front,1,0).pitch))<1e-12);
});
test('held real hit recovers, pause holds, opt-out and invalid or fatal records fall back safely',()=>{
 const f=sample(null,{...base,directionalImpact:true});
 assert.deepEqual(sample(f.state,{...base,directionalImpact:true,paused:true}),f);
 const q=sample(f.state,{...base,time:1.1,hit:null,directionalImpact:true});
 assert.equal(q.pose.impactAngularId,7);assert.ok(q.pose.hitWeight<f.pose.hitWeight);
 const ended=sample(q.state,{...base,time:1.23,hit:null,directionalImpact:true});
 assert.equal(ended.pose.impactAngularMode,'legacy');assert.equal(ended.pose.hitId,null);
 for(const patch of [{reduced:true},{defeated:true},{runPhase:'settlement'},{hit:{...hit,dead:true}},{hit:{...hit,dead:undefined}},{hit:{...hit,target:9}}]){
  const a=sample(null,{...base,directionalImpact:true,...patch}),b=sample(null,{...base,...patch});
  assert.equal(a.pose.impactAngularMode,'legacy');assert.deepEqual(a.pose.body,b.pose.body);
 }
 const off=sample(f.state,{...base,directionalImpact:false,paused:true});
 assert.equal(off.pose.impactAngularMode,undefined);assert.equal(off.pose.hitId,7);
 assert.equal(sample(null,base).pose.impactAngularMode,undefined);
});
test('player presentation forwards replacement before existing attack styling and final clearance',()=>{
 const input={time:1,heading:0,progression:{spit:1},gait:{moving:false},dt:0,animation:{attacks:[attack],hit,heroLocomotion:true}};
 const a=present(null,input),b=present(null,{...input,animation:{...input.animation,directionalImpact:true}});
 assert.equal(b.animation.impactAngularMode,'replace');assert.equal(b.animation.impactAngularId,7);
 assert.deepEqual(b.animation.attacks,a.animation.attacks);assert.deepEqual(b.animation.cues,a.animation.cues);
 assert.equal(b.animation.hitWeight,a.animation.hitWeight);assert.notEqual(b.body.roll,a.body.roll);
 assert.ok([b.body.y,b.body.pitch,b.body.roll,...b.arms.flatMap(a=>a.end)].every(Number.isFinite));
});
