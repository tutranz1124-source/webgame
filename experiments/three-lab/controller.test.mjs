import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './creature/controller.mjs';
import {socketFrame} from './creature/sockets.mjs';
const pose=(c,t,options={})=>c.pose({elapsed:t,coreScale:[12,15,10],...options});
const byId=(p,id)=>p.organs.find(o=>o.id===id);

test('initial build is mature; sync reuses plan and surface for identical ranks',()=>{
  const c=createCreatureController(),a=c.sync({spit:1},0),b=c.sync({spit:1,level:5},0);
  assert.equal(a.plan,b.plan);assert.equal(a.surface,b.surface);assert.equal(b.delta,null);
  const p=pose(c,0);assert.equal(p.organs[0].growth,1);assert.ok(Object.isFrozen(a.plan.organs[0]));
});
test('new organs grow in sim time while rank upgrades reuse buffers',()=>{
  const c=createCreatureController({growthDuration:1});c.sync({spit:1},0);
  const old=byId(pose(c,0),'spit').neck;
  const s=c.sync({spit:2,bubble:1},1);
  assert.deepEqual(s.delta.changed,['spit']);assert.deepEqual(s.delta.added,['bubble']);
  const start=pose(c,1);assert.equal(byId(start,'spit').neck,old);assert.equal(byId(start,'bubble').visible,false);
  const mid=pose(c,1.5);assert.equal(byId(mid,'bubble').growth,.5);
  const pause=pose(c,1.5);assert.equal(byId(pause,'bubble').neckDirty,false);assert.equal(byId(pause,'bubble').neck,byId(mid,'bubble').neck);
  assert.equal(byId(pose(c,2),'bubble').growth,1);
});
test('confirmed fusion replaces consumed nodes, leaves unrelated organs intact',()=>{
  const c=createCreatureController();c.sync({spit:2,bubble:3,wiring:3},0);
  const old=byId(pose(c,0),'spit').neck;
  const change=c.sync({spit:2,shock:1},1);
  assert.deepEqual(change.delta.removed,['bubble','wiring-left','wiring-right']);
  const p=pose(c,1);
  assert.deepEqual(p.organs.map(o=>o.id),['spit','shock-gut','shock-left','shock-right']);
  assert.equal(byId(p,'spit').neck,old);assert.equal(byId(p,'shock-gut').growth,0);
});
test('same sculpt is used for torso and all socket frames',()=>{
  const c=createCreatureController(),s=c.sync({spit:5,slappy:4,bubble:3,wiring:2},0);
  const coreScale=[18,9,13],center=[1,22,3],p=pose(c,0,{coreScale,center});
  for(const o of p.organs)assert.deepEqual(o.frame,socketFrame('player',o.descriptor.socket,coreScale,{center,sculpt:s.surface.sculpt}));
  assert.equal(byId(p,'slappy').anchorMode,'existing-arm-ik');assert.equal(byId(p,'spit').anchorMode,'neck-tip');
});
test('weapon cues affect only their own organs and hit retains precedence',()=>{
  const c=createCreatureController();c.sync({spit:2,bubble:2,wiring:2},0);
  const idle=pose(c,0),active=pose(c,1,{weapon:{electricCharge:1}});
  assert.deepEqual(byId(active,'spit').scale,byId(idle,'spit').scale);assert.deepEqual(byId(active,'bubble').material,byId(idle,'bubble').material);
  assert.ok(byId(active,'wiring-left').material.params.emissiveIntensity>byId(idle,'wiring-left').material.params.emissiveIntensity);
  const hit=pose(c,1,{weapon:{electricCharge:1},hit:1});assert.ok(byId(hit,'wiring-left').material.key.endsWith(':hit'));
});
test('reduced motion snaps growth and does not regress when disabled',()=>{
  const c=createCreatureController({growthDuration:1});c.sync({},0);c.sync({spit:1},1);
  assert.equal(byId(pose(c,1.1,{reduced:true,weapon:{spitCharge:1}}),'spit').growth,1);
  const normal=byId(pose(c,1.2),'spit');assert.equal(normal.growth,1);assert.equal(normal.neckDirty,false);
});
test('invalid input leaves prior plan intact; reset clears time and storage',()=>{
  const c=createCreatureController();assert.throws(()=>pose(c,0));c.sync({spit:1},2);
  const old=byId(pose(c,2),'spit').neck;
  assert.throws(()=>c.sync({spit:9},3));assert.throws(()=>pose(c,1));assert.throws(()=>pose(c,3,{coreScale:[0,1,1]}));
  assert.equal(byId(pose(c,2),'spit').neck,old);
  c.reset();assert.throws(()=>pose(c,0));c.sync({spit:1},0);assert.notEqual(byId(pose(c,0),'spit').neck,old);
});
