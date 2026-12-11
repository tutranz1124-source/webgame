import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleLocalGrowth as sample} from './animation/local-growth.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const base={level:1,chitinBlades:0,bioelectricHorn:0};
const run=(old,time,progression=base,extra={})=>sample(old,{time,progression,enabled:true,...extra});
const neutral=o=>o.weight===0&&o.surface===0&&o.scale.every(v=>v===1);
test('localized growth requires accepted level and rank gain, not offer, rank-only edit or initial preset',()=>{
 const a=run(null,0),b=run(a.state,.01,{...base,pending:{id:1}}),c=run(b.state,.02,{...base,bioelectricHorn:1});
 assert.deepEqual(a.organs,{});assert.deepEqual(b.organs,{});
 assert.ok(neutral(c.organs.bioelectricHorn));
 assert.ok(neutral(run(c.state,.03,{...base,level:2,bioelectricHorn:1}).organs.bioelectricHorn));
 assert.ok(neutral(run(null,0,{level:5,bioelectricHorn:5}).organs.bioelectricHorn));
 assert.equal(run(a.state,.01,base,{enabled:false}).state,null);
});
test('both rank pilots have continuous bounded envelopes, Horn volume preserved and Chitin scale exact',()=>{
 for(const id of ['chitinBlades','bioelectricHorn'])for(const rank of [1,3,5]){
  const a=run(null,0),p={...base,level:2,[id]:rank},b=run(a.state,.01,p);
  assert.ok(neutral(b.organs[id]));let state=b.state,prev=0,peak=0;
  for(let i=1;i<=1000;i++){
   const x=run(state,.01+i*.0004,p),o=x.organs[id];state=x.state;
   assert.ok(o.weight>=0&&o.weight<=1&&o.surface>=0&&o.surface<=1);
   assert.ok(Math.abs(o.weight-prev)<.01);prev=o.weight;peak=Math.max(peak,o.weight);
   assert.ok(o.scale.every(v=>Number.isFinite(v)&&v>=.96&&v<=1.04));
   assert.ok(Math.abs(o.scale.reduce((a,v)=>a*v,1)-1)<1e-12);
   if(id==='chitinBlades')assert.deepEqual(o.scale,[1,1,1]);
  }
  assert.ok(peak>.99);assert.ok(neutral(run(state,.411,p).organs[id]));
 }
});
test('rapid gains retarget only affected channel, simultaneous other growth and paused time remain independent',()=>{
 const a=run(null,0),p={...base,level:2,chitinBlades:1},b=run(a.state,.01,p),c=run(b.state,.06,p);
 const q={...p,level:3,bioelectricHorn:1},d=run(c.state,.06,q);
 assert.deepEqual(c.organs.chitinBlades,d.organs.chitinBlades);assert.ok(neutral(d.organs.bioelectricHorn));
 const e=run(d.state,.09,q),f=run(e.state,.09,{...q,level:4,chitinBlades:2});
 assert.equal(e.organs.chitinBlades.weight,f.organs.chitinBlades.weight);
 assert.deepEqual(e.organs.bioelectricHorn,f.organs.bioelectricHorn);
 assert.deepEqual(run(f.state,.09,{...q,level:4,chitinBlades:2}),f);
});
test('growth cancels on rank loss, reduced, quiet, reset, gap, rewind and opt-out without replay',()=>{
 const a=run(null,0),p={...base,level:2,bioelectricHorn:5},b=run(a.state,.01,p),c=run(b.state,.09,p);
 assert.ok(c.organs.bioelectricHorn.weight>0);
 for(const extra of [{reduced:true},{quiet:true},{reset:true},{enabled:false}]){
  const x=run(c.state,.09,p,extra);
  assert.ok(!x.organs.bioelectricHorn||neutral(x.organs.bioelectricHorn));
  assert.ok(neutral(run(x.state,.10,p).organs.bioelectricHorn));
 }
 for(const time of [0,.5])assert.ok(neutral(run(c.state,time,p).organs.bioelectricHorn));
 const d=run(c.state,.10,{...p,bioelectricHorn:3});assert.ok(neutral(d.organs.bioelectricHorn));
 assert.deepEqual(run(d.state,.11,{...p,bioelectricHorn:0}).organs,{});
});
test('localized growth presentation is opt-in and leaves existing attack and spring contracts untouched',()=>{
 const a={time:0,dt:1/60,heading:0,progression:base,animation:{attacks:[]}},b={...a,time:.01,progression:{...base,level:2,bioelectricHorn:1}};
 const c={...b,time:.09};
 const runFrames=enabled=>{let state=null,out;for(const frame of [a,b,c]){out=samplePlayerPresentation(state,{...frame,animation:{...frame.animation,localGrowth:enabled}});state=out.state;}return out;};
 const legacy=runFrames(false),pilot=runFrames(true);
 assert.equal(legacy.localGrowth,undefined);assert.ok(pilot.localGrowth.bioelectricHorn.weight>0);
 for(const key of ['body','arms','attack','animation','mutationGrowth','organMotion'])assert.deepEqual(pilot[key],legacy[key]);
});

 test('birth frame repetition and rank-tier retarget preserve exact local shape continuity',()=>{
 const a=run(null,0),p={...base,level:2,bioelectricHorn:1},b=run(a.state,.01,p);
 const same=run(b.state,.01,p);assert.deepEqual(same,b);
 const c=run(same.state,.06,p),q={...p,level:3,bioelectricHorn:3},d=run(c.state,.06,q);
 assert.ok(c.organs.bioelectricHorn.weight>0);assert.equal(c.organs.bioelectricHorn.weight,d.organs.bioelectricHorn.weight);
 assert.equal(c.organs.bioelectricHorn.surface,d.organs.bioelectricHorn.surface);
 assert.deepEqual(c.organs.bioelectricHorn.scale,d.organs.bioelectricHorn.scale);
 assert.deepEqual(run(d.state,.06,q),d);
 const e=run(d.state,.12,q);assert.ok(e.organs.bioelectricHorn.surface>d.organs.bioelectricHorn.surface);
 const f=run(e.state,.12,{...q,level:4,bioelectricHorn:5});assert.deepEqual(e.organs.bioelectricHorn.scale,f.organs.bioelectricHorn.scale);
});
