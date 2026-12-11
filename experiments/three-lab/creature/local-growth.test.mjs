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

const window=(latestId,receipts=[],gap=false)=>({mutationReceipts:{latestId,receipts,gap}});
const receipt=(id,at,changes)=>({id,at,offerId:id,level:2,choice:'bioelectricHorn',changes});
const change=(id,from,to)=>({id,from,to});
test('receipt authority rejects inferred upgrades and initial history, accepts same-level real receipt',()=>{
 const a=run(null,0,base,window(0)),p={...base,bioelectricHorn:1};
 const b=run(a.state,.01,p,window(1,[receipt(1,.01,[change('bioelectricHorn',0,1)])]));
 const c=run(b.state,.06,p,window(1));assert.ok(c.organs.bioelectricHorn.weight>0);
 assert.deepEqual(run(c.state,.06,p,window(1,[receipt(1,.01,[change('bioelectricHorn',0,1)])])),c);
 assert.ok(neutral(run(a.state,.01,{...p,level:2},window(0)).organs.bioelectricHorn));
 assert.ok(neutral(run(null,.06,p,window(1,[receipt(1,.01,[change('bioelectricHorn',0,1)])])).organs.bioelectricHorn));
});
test('same-time receipts retarget in order without duplicate or consumed organ growth',()=>{
 const a=run(null,0,base,window(0)),p={...base,chitinBlades:2,bioelectricHorn:1};
 const events=[receipt(1,.01,[change('chitinBlades',0,1)]),receipt(2,.01,[change('chitinBlades',1,2),change('bioelectricHorn',0,1)])];
 const b=run(a.state,.06,p,window(2,events));
 assert.ok(b.organs.chitinBlades.weight>0&&b.organs.bioelectricHorn.weight>0);
 assert.deepEqual(run(b.state,.06,p,window(2,events)),b);
 const c=run(b.state,.07,{...p,chitinBlades:0},window(3,[receipt(3,.07,[change('chitinBlades',2,0)])]));
 assert.equal(c.organs.chitinBlades,undefined);assert.ok(c.organs.bioelectricHorn.weight>0);
});
test('gaps, malformed and future windows fail closed without rank inference',()=>{
 const a=run(null,0,base,window(0)),p={...base,level:2,bioelectricHorn:1},r=receipt(1,.01,[change('bioelectricHorn',0,1)]);
 for(const w of [window(1,[],true),window(2,[r]),window(1,[{...r,at:.2}]),window(1,[{...r,changes:[...r.changes,...r.changes]}]),{mutationReceipts:null}]){
  const b=run(a.state,.06,p,w);assert.ok(neutral(b.organs.bioelectricHorn));
  assert.ok(neutral(run(b.state,.07,p,window(1)).organs.bioelectricHorn));
 }
});
test('receipt clock uses original event time and resets on quiet, gap, rewind or mode change',()=>{
 const a=run(null,0,base,window(0)),p={...base,bioelectricHorn:1},r=receipt(1,.01,[change('bioelectricHorn',0,1)]);
 const b=run(a.state,.06,p,window(1,[r]));assert.ok(b.organs.bioelectricHorn.weight>0);
 for(const flags of [{quiet:true},{reduced:true},{reset:true}]){
  const c=run(b.state,.06,p,{...window(1),...flags});
  assert.ok(neutral(c.organs.bioelectricHorn));assert.ok(neutral(run(c.state,.07,p,window(1)).organs.bioelectricHorn));
 }
 assert.ok(neutral(run(b.state,.6,p,window(1)).organs.bioelectricHorn));
 assert.ok(neutral(run(b.state,.07,{...p,level:3}).organs.bioelectricHorn));
 const prior=run(null,.4,base,window(0));
 assert.ok(neutral(run(prior.state,.41,p,window(1,[r])).organs.bioelectricHorn));
});
test('receipt pilot suppresses inferred global growth while preserving local acknowledgment',()=>{
 const a={time:0,dt:1/60,heading:0,progression:base,animation:{attacks:[],localGrowth:true,...window(0)}};
 const p={...base,level:2,bioelectricHorn:1};
 const b={...a,time:.01,progression:p,animation:{...a.animation,...window(1,[receipt(1,.01,[change('bioelectricHorn',0,1)])])}};
 const c={...b,time:.06,animation:{...b.animation,...window(1)}};
 let state=null,out;for(const frame of [a,b,c]){out=samplePlayerPresentation(state,frame);state=out.state;}
 assert.equal(out.mutationGrowth,undefined);assert.ok(out.localGrowth.bioelectricHorn.weight>0);
});

const anatomy=(latestId,receipts=[],gap=false)=>({...window(latestId,receipts,gap),anatomicalTransition:true});
test('anatomical rank reveal uses accepted receipt clock, exact endpoints and no changed existing pulse',()=>{
 const a=run(null,0,base,anatomy(0)),p={...base,bioelectricHorn:3};
 const event=receipt(1,.01,[change('bioelectricHorn',0,3)]);
 const b=run(a.state,.01,p,anatomy(1,[event]));
 assert.deepEqual(b.organs.bioelectricHorn.reveal.weights,[0,0,0,0,0]);
 let state=b.state,last=0;
 for(let i=1;i<=1000;i++){
  const x=run(state,.01+i*.0005,p,anatomy(1)),o=x.organs.bioelectricHorn;state=x.state;
  assert.equal(o.rank,3);assert.equal(o.reveal.rank,3);
  assert.ok(o.reveal.weights.every(w=>w>=0&&w<=1));assert.ok(o.reveal.weights[0]>=last);
  assert.ok(o.reveal.weights[0]-last<.005);last=o.reveal.weights[0];
  assert.deepEqual(o.reveal.weights.slice(3),[0,0]);
 }
 const end=run(state,.52,p,anatomy(1)).organs.bioelectricHorn;
 assert.deepEqual(end.reveal,{rank:3,weights:[1,1,1,0,0],active:false});
 const legacy=run(null,.52,p,window(1)).organs.bioelectricHorn;
 const {reveal,...rest}=end;assert.deepEqual(rest,legacy);
});
test('rapid same-time rank retarget keeps existing decorative weights continuous',()=>{
 const a=run(null,0,base,anatomy(0)),p={...base,bioelectricHorn:1,chitinBlades:1};
 const b=run(a.state,.01,p,anatomy(1,[receipt(1,.01,[change('bioelectricHorn',0,1),change('chitinBlades',0,1)])]));
 const c=run(b.state,.11,p,anatomy(1)),q={...p,bioelectricHorn:5};
 const d=run(c.state,.11,q,anatomy(3,[receipt(2,.11,[change('bioelectricHorn',1,3)]),receipt(3,.11,[change('bioelectricHorn',3,5)])]));
 assert.deepEqual(c.organs.bioelectricHorn.reveal.weights,d.organs.bioelectricHorn.reveal.weights);
 assert.deepEqual(c.organs.chitinBlades,d.organs.chitinBlades);
 assert.deepEqual(run(d.state,.11,q,anatomy(3)),d);
 const e=run(d.state,.2,q,anatomy(3));
 assert.ok(e.organs.bioelectricHorn.reveal.weights[4]>0);
 assert.deepEqual(e.organs.chitinBlades.scale,[1,1,1]);
});
test('rank reveal snaps on first bind, missing history, quiet, reduced, removal and unaccepted rank edits',()=>{
 const p={...base,bioelectricHorn:3},event=receipt(1,.01,[change('bioelectricHorn',0,3)]);
 const a=run(null,0,base,anatomy(0)),b=run(a.state,.06,p,anatomy(1,[event]));
 assert.ok(b.organs.bioelectricHorn.reveal.active);
 const exact={rank:3,weights:[1,1,1,0,0],active:false};
 assert.deepEqual(run(null,.06,p,anatomy(1,[event])).organs.bioelectricHorn.reveal,exact);
 for(const flags of [{reset:true},{reduced:true},{quiet:true}]){
  const x=run(b.state,.07,p,{...anatomy(1),...flags});
  assert.deepEqual(x.organs.bioelectricHorn.reveal,exact);
  assert.deepEqual(run(x.state,.08,p,anatomy(1)).organs.bioelectricHorn.reveal,exact);
 }
 assert.deepEqual(run(b.state,.07,p,anatomy(2,[],true)).organs.bioelectricHorn.reveal,exact);
 assert.deepEqual(run(b.state,.07,{...p,bioelectricHorn:0},anatomy(1)).organs,{});
 assert.deepEqual(run(b.state,.07,{...p,bioelectricHorn:5},anatomy(1)).organs.bioelectricHorn.reveal,{rank:5,weights:[1,1,1,1,1],active:false});
 assert.equal(run(b.state,.07,p,window(1)).organs.bioelectricHorn.reveal,undefined);
 assert.equal(run(b.state,.07,p,{anatomicalTransition:true}).organs.bioelectricHorn.reveal,undefined);
});
test('enabling anatomical reveal mid-run starts at installed rank and does not replay history',()=>{
 const p={...base,bioelectricHorn:1},e=receipt(1,.01,[change('bioelectricHorn',0,1)]);
 const a=run(null,0,base,window(0)),b=run(a.state,.06,p,window(1,[e]));
 const c=run(b.state,.07,p,anatomy(1,[e]));
 assert.deepEqual(c.organs.bioelectricHorn.reveal,{rank:1,weights:[1,0,0,0,0],active:false});
 const d=run(c.state,.08,{...p,bioelectricHorn:2},anatomy(2,[receipt(2,.08,[change('bioelectricHorn',1,2)])]));
 assert.deepEqual(d.organs.bioelectricHorn.reveal.weights,[1,0,0,0,0]);
 assert.ok(d.organs.bioelectricHorn.reveal.active);
});
test('anatomical reveal is optional presentation metadata, independent of attack and pulse',()=>{
 const a={time:0,dt:1/60,heading:0,progression:base,animation:{attacks:[],localGrowth:true,...window(0)}};
 const p={...base,level:2,bioelectricHorn:3};
 const b={...a,time:.01,progression:p,animation:{...a.animation,...window(1,[receipt(1,.01,[change('bioelectricHorn',0,3)])])}};
 const c={...b,time:.06,animation:{...b.animation,...window(1)}};
 const frames=enabled=>{let state=null,out;for(const f of [a,b,c]){out=samplePlayerPresentation(state,{...f,animation:{...f.animation,anatomicalTransition:enabled}});state=out.state;}return out;};
 const old=frames(false),next=frames(true);
 assert.equal(old.localGrowth.bioelectricHorn.reveal,undefined);
 assert.ok(next.localGrowth.bioelectricHorn.reveal.active);
 const {reveal,...rest}=next.localGrowth.bioelectricHorn;
 assert.deepEqual(rest,old.localGrowth.bioelectricHorn);
 for(const key of ['body','arms','attack','animation','combatStyle','organMotion'])assert.deepEqual(next[key],old[key]);
});
