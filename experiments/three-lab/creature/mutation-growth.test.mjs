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

test('rapid committed gains retarget from the exact current envelope without scale jumps',()=>{
 const p={...base,level:2,spit:2},a=call(null,1),b=call(a.state,1.02,p);
 for(const time of [1.04,1.10,1.18,1.32,1.35]){
  let state=b.state;
  for(let t=1.04;t<time-1e-9;t+=.02)state=call(state,t,p).state;
  const before=call(state,time,p),q={...p,level:3,slappy:2},after=call(state,time,q);
  assert.ok(Math.abs(before.weight-after.weight)<1e-9);
  assert.ok(after.weight>=0&&after.weight<=1);
  assert.deepEqual(after.changed,time>=1.35?['slappy']:['spit','slappy']);
  assert.deepEqual(call(after.state,time,q),after);
  const peak=call(after.state,time+.08,q);assert.ok(peak.weight>.99);
  const falling=call(peak.state,time+.20,q);
  const expired=call(falling.state,time+.33,q);assert.equal(expired.weight,0);
 }
});
test('rapid fusion replaces consumed source identity without dropping ongoing pulse',()=>{
 const a=call(null,2),p={...base,level:2,spit:2},b=call(a.state,2.02,p);
 const before=call(b.state,2.10,p),q={level:3,spit:0,slappy:0,slobber:1},after=call(b.state,2.10,q);
 assert.deepEqual(after.changed,['slobber']);assert.equal(after.weight,before.weight);
 const r=call(after.state,2.10,{...q,level:4,slobber:2});assert.equal(r.weight,after.weight);
 assert.deepEqual(r.changed,['slobber']);
});
test('cosmetic-only skin and wallet changes never trigger or restart mutation envelope',()=>{
 const a=call(null,1),p={...base,skin:'moss',gold:120},b=call(a.state,1.04,p);
 assert.equal(b.weight,0);
 const q={...p,level:2,spit:2},c=call(b.state,1.06,q),d=call(c.state,1.14,q);
 const e=call(c.state,1.14,{...q,skin:'obsidian',gold:0});
 assert.deepEqual(e,d);
});
test('live sequential upgrade composition preserves scale continuity and accepted contact',()=>{
 const input={time:1,dt:1/60,heading:0,progression:base,gait:{moving:true},bounce:2,animation:{attacks:[]}};
 const a=samplePlayerPresentation(null,input),p={...base,level:2,spit:2},b=samplePlayerPresentation(a.state,{...input,time:1.02,progression:p});
 const frame={...input,time:1.10,progression:p,animation:{attacks:[{id:9,weapon:'spit',phase:'active',progress:0,releasedAt:1.10,heading:0}]}};
 const c=samplePlayerPresentation(b.state,frame),d=samplePlayerPresentation(b.state,{...frame,progression:{...p,level:3,slappy:2}});
 assert.deepEqual(c.body.scale,d.body.scale);assert.deepEqual(c.animation.cues,d.animation.cues);
 assert.equal(d.animation.primary,'active');assert.deepEqual(d.mutationGrowth.changed,['spit','slappy']);
 assert.ok(d.arms.every(a=>[...a.start,...a.middle,...a.end].every(Number.isFinite)));
});

test('committed Acid Trail acquisition triggers existing growth pulse, pending or rank-only edits do not',()=>{
 const a=call(null,1),p={...base,level:2,acidTrail:1};
 assert.equal(call(a.state,1.02,{...base,acidTrail:1}).weight,0);
 const b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(c.changed,['acidTrail']);assert.ok(c.weight>.99);
 assert.equal(call(c.state,1.11,{...p,acidTrail:0}).weight,0);
});

test('Parasite Seeds committed acquisition uses shared growth pulse and clears consumed identity',()=>{
 const a=call(null,1),p={...base,level:2,parasiteSeeds:1};
 assert.equal(call(a.state,1.02,{...base,parasiteSeeds:1}).weight,0);
 const b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(c.changed,['parasiteSeeds']);assert.ok(c.weight>.99);
 assert.equal(call(c.state,1.11,{...p,parasiteSeeds:0}).weight,0);
});

test('Chitin Blades acquisition uses committed growth but does not add an attack snapshot',()=>{
 const a=call(null,1),p={...base,level:2,chitinBlades:1};
 assert.equal(call(a.state,1.02,{...base,chitinBlades:1}).weight,0);
 const b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(c.changed,['chitinBlades']);assert.ok(c.weight>.99);
 assert.equal(call(c.state,1.11,{...p,chitinBlades:0}).weight,0);
});

test('Toxic Glands committed acquisition uses shared growth pulse without inferring release',()=>{
 const a=call(null,1),p={...base,level:2,toxicGlands:1};
 assert.equal(call(a.state,1.02,{...base,toxicGlands:1}).weight,0);
 const b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(c.changed,['toxicGlands']);assert.ok(c.weight>.99);
 assert.equal(call(c.state,1.11,{...p,toxicGlands:0}).weight,0);
});

test('Bioelectric Horn committed acquisition participates in shared direct mutation growth',()=>{
 const a=call(null,1),p={...base,level:2,bioelectricHorn:1};
 assert.equal(call(a.state,1.02,{...base,bioelectricHorn:1}).weight,0);
 const b=call(a.state,1.02,p),c=call(b.state,1.10,p);
 assert.deepEqual(c.changed,['bioelectricHorn']);assert.ok(c.weight>.99);
});
