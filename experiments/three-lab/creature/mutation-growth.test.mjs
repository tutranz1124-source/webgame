import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMutationGrowth as sample,applyMutationGrowth} from './animation/mutation-growth.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const base={level:1,spit:1,slappy:1};
const call=(old,time,progression=base,extra={})=>sample(old,{time,progression,...extra});
test('only committed level and installed rank gain start a bounded cosmetic pulse',()=>{
 const a=call(null,1),b=call(a.state,1.02,{...base,pending:{id:1}}),c=call(b.state,1.04,{...base,level:2});
 assert.equal(a.weight,0);assert.equal(b.weight,0);assert.equal(c.weight,0);
 const d=call(c.state,1.06,{...base,level:3,spit:2}),e=call(d.state,1.14,{...base,level:3,spit:2});
 assert.equal(d.weight,0);assert.ok(e.weight>.99);assert.deepEqual(e.changed,['spit']);
 const f=call(e.state,1.22,{...base,level:3,spit:2});assert.ok(f.weight>0&&f.weight<1);
 assert.equal(call(f.state,1.4,{...base,level:3,spit:2}).weight,0);
 assert.equal(call(a.state,1.1,{...base,spit:2}).weight,0);
});
test('fusion consumption and multiple committed levels coalesce without replaying retired ranks',()=>{
 const a=call(null,2),p={...base,level:3,spit:0,slappy:0,neural:1,kinetic:1},b=call(a.state,2.02,p);
 assert.deepEqual(b.changed,['neural','kinetic']);
 const c=call(b.state,2.1,p);assert.ok(c.weight>.99);
 const d=call(c.state,2.12,{...p,neural:0});assert.deepEqual(d.changed,['kinetic']);
 const e=call(d.state,2.14,{...p,neural:0,kinetic:0});assert.equal(e.weight,0);
});
test('same simulation time freezes pulse; reduced, terminal, reset and rewind do not replay',()=>{
 const a=call(null,1),p={...base,level:2,spit:2},b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(call(c.state,1.10,p),c);
 for(const extra of [{reduced:true},{quiet:true},{reset:true}]){
  const d=call(c.state,1.10,p,extra);assert.equal(d.weight,0);assert.equal(call(d.state,1.12,p).weight,0);
 }
 assert.equal(call(c.state,.5,p).weight,0);assert.equal(call(c.state,2,p).weight,0);
 assert.equal(call(c.state,1.12,base).weight,0);
});
test('bounded scale preserves input and other body transforms',()=>{
 const body=Object.freeze({y:3,pitch:.1,roll:-.1,scale:Object.freeze([1,1,1])}),p=applyMutationGrowth(body,1);
 assert.deepEqual(p,{y:3,pitch:.1,roll:-.1,scale:[1.022,1.035,1.022]});
 assert.equal(applyMutationGrowth(body,0),body);assert.deepEqual(applyMutationGrowth(body,100),p);
 assert.deepEqual(body.scale,[1,1,1]);
});
test('actual presentation composes growth without delaying accepted attacks or modifying locomotion',()=>{
 const input={time:1,dt:1/60,heading:0,progression:base,gait:{moving:true},bounce:2,animation:{attacks:[]}};
 const a=samplePlayerPresentation(null,input),p={...base,level:2,spit:2},b=samplePlayerPresentation(a.state,{...input,time:1.02,progression:p});
 const frame={...input,time:1.10,progression:p,animation:{attacks:[{id:9,weapon:'spit',phase:'active',progress:0,releasedAt:1.10,heading:0}]}};
 const c=samplePlayerPresentation(b.state,frame),control=samplePlayerPresentation(null,frame);
 assert.ok(c.mutationGrowth.weight>.99);assert.deepEqual(c.animation.cues,control.animation.cues);assert.equal(c.animation.primary,'active');assert.equal(c.body.y,control.body.y);
 assert.ok(c.body.scale[1]>control.body.scale[1]);
 const reduced=samplePlayerPresentation(c.state,{...frame,reduced:true});assert.equal(reduced.mutationGrowth.weight,0);
 const legacy=samplePlayerPresentation(null,{...frame,animation:undefined});assert.equal(legacy.mutationGrowth,undefined);
});
