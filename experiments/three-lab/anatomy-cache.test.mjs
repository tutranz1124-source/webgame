import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './creature/controller.mjs';
import {createSocketSampler,socketFrame,SOCKET_NAMES} from './creature/sockets.mjs';
import {createBodySurface} from './creature/asymmetry.mjs';
const pose=(c,t,options={})=>c.pose({elapsed:t,coreScale:[12,15,10],...options});

test('cached sampler needs only five sculpt calls across repeated posed scales',()=>{
  const base=createBodySurface({spit:5,bubble:3}).sculpt;
  for(const name of SOCKET_NAMES){
    let calls=0;const f=createSocketSampler('player',name,(...args)=>{calls++;return base(...args);});
    assert.equal(calls,5);
    for(const scale of [[12,15,10],[18,9,13],[10,20,8]])assert.deepEqual(f(scale),socketFrame('player',name,scale,{sculpt:base}));
    assert.equal(calls,5);
  }
});
test('idle and hit-only frames reuse frozen socket and clearance data',()=>{
  const c=createCreatureController();c.sync({spit:5,bubble:5,wiring:5},0);
  const a=pose(c,0);
  for(let i=1;i<=120;i++){
    const b=pose(c,i/60,{hit:i%2});
    assert.equal(b.clearance,a.clearance);
    for(let j=0;j<a.organs.length;j++){assert.equal(b.organs[j].frame,a.organs[j].frame);assert.equal(b.organs[j].neckDirty,false);}
  }
  assert.ok(Object.isFrozen(a.clearance.layouts[0].coreScale));assert.ok(Object.isFrozen(a.organs[0].frame.position));
});
test('scale, center, weapon cues and rank changes invalidate appropriate caches',()=>{
  const c=createCreatureController();c.sync({spit:1},0);
  const a=pose(c,0),b=pose(c,1,{coreScale:[13,15,10]});
  assert.notEqual(a.organs[0].frame,b.organs[0].frame);assert.notEqual(a.clearance,b.clearance);
  const d=pose(c,2,{coreScale:[13,15,10],weapon:{spitCharge:1}});
  assert.equal(b.organs[0].frame,d.organs[0].frame);assert.notEqual(b.clearance,d.clearance);
  const e=pose(c,3,{coreScale:[13,15,10],center:[1,24,0]});assert.notEqual(d.organs[0].frame,e.organs[0].frame);
  c.sync({spit:2},4);const f=pose(c,4,{coreScale:[13,15,10],center:[1,24,0]});
  assert.notEqual(e.organs[0].frame,f.organs[0].frame);assert.equal(e.organs[0].neck,f.organs[0].neck);
});
test('custom mutable protected bounds are recomputed and never poison default cache',()=>{
  const c=createCreatureController();c.sync({spit:1},0);const a=pose(c,0);
  const b=[{id:'face',center:[0,0,0],radius:1}];
  const p=pose(c,1,{protectedBounds:b});b[0].radius=100;
  const q=pose(c,2,{protectedBounds:b});assert.notEqual(p.clearance,q.clearance);assert.ok(q.clearance.unresolved.length>0);
  assert.deepEqual(pose(c,3).clearance,a.clearance);
});
test('same-rank fast path still rejects invalid ranks and reduced motion finishes growth',()=>{
  const c=createCreatureController({growthDuration:1});c.sync({},0);const a=c.sync({spit:1},1);
  assert.equal(c.sync({spit:1,level:20},1.1,{reduced:true}).plan,a.plan);
  assert.equal(pose(c,1.1).organs[0].growth,1);assert.throws(()=>c.sync({spit:'1'},2));assert.throws(()=>c.sync(null,2));
});
test('invalid protected bounds do not advance growth; reset invalidates caches',()=>{
  const c=createCreatureController({growthDuration:1});c.sync({},0);c.sync({spit:1},1);const a=pose(c,1.1);
  assert.throws(()=>pose(c,3,{protectedBounds:[{id:'bad',center:[0,0,0],radius:-1}]}));
  assert.ok(pose(c,1.2).organs[0].growth<1);
  c.reset();c.sync({spit:1},0);const b=pose(c,0);assert.notEqual(a.organs[0].neck,b.organs[0].neck);assert.notEqual(a.organs[0].frame,b.organs[0].frame);
});
