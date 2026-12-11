import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHeroCounterpose as sample,applyHeroCounterpose as apply} from './animation/hero-counterpose.mjs';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
const attack={id:1,weapon:'bioelectricHorn',phase:'active',progress:0,heading:Math.PI/2,releasedAt:1};
const base={time:1,progression:{bioelectricHorn:3,chitinBlades:3},attacks:[attack],heading:0};
const norm=v=>Math.hypot(...v);
test('support-arm counterpose is receipt-shaped, rank-gated and directionally distinct',()=>{
 const a=sample(base),b=sample({...base,heading:Math.PI});
 assert.equal(a.horn,1);assert.equal(a.load,1);assert.ok(a.end[0]<b.end[0]);
 const c=sample({...base,attacks:[],chitinWeight:.8});
 assert.equal(c.horn,0);assert.equal(c.chitin,.8);assert.ok(c.end[0]<0&&c.end[1]>0);
 assert.deepEqual(sample({...base,chitinWeight:1}).end,a.end);
 assert.ok(norm(sample({...base,moving:true}).end)<norm(a.end));
 for(const patch of [{phase:'anticipation'},{phase:'recovery'},{releasedAt:2},{heading:NaN},{progress:-1}]){
  assert.equal(sample({...base,attacks:[{...attack,...patch}]}).load,0);
 }
 assert.equal(sample({...base,attacks:[attack,attack]}).load,0);
 assert.equal(sample({...base,progression:{bioelectricHorn:0,chitinBlades:6},chitinWeight:1}).load,0);
});
test('recovery joins exact endpoints, stays bounded and has no independent clock',()=>{
 for(const rank of [1,3,5])for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  const args={...base,heading,progression:{bioelectricHorn:rank}};
  let last=sample(args);
  for(let i=0;i<=200;i++){
   const next=sample({...args,time:1+i/200,attacks:[{...attack,phase:'follow-through',progress:i/200}]});
   assert.ok(norm(next.end)<=4.5&&norm(next.middle)<=4);
   assert.ok(norm(next.end.map((v,j)=>v-last.end[j]))<.06);
   if(i===0)assert.deepEqual(next,last);
   last=next;
  }
  assert.equal(last.load,0);assert.deepEqual(last.end,[0,0,0]);
 }
 const arms=[{start:[-9,25,1],middle:[-23,18,3],end:[-16,15,4],handRadius:4,tension:0},{end:[16,15,4]}];
 const p=sample(base),out=apply(arms,p);
 assert.equal(out[0].start,arms[0].start);assert.equal(out[1],arms[1]);
 assert.equal(out[0].handRadius,arms[0].handRadius);assert.equal(out[0].tension,arms[0].tension);
 assert.equal(apply(arms,sample({...base,neutral:true})),arms);
});
test('opt-in presentation changes only the support arm, preserves dominant hand and terminal gates',()=>{
 const frame={...base,dt:1/60,gait:{moving:false},animation:{attacks:[attack],heroWeightTransfer:true}};
 const a=samplePlayerPresentation(null,frame),b=samplePlayerPresentation(null,{...frame,animation:{...frame.animation,heroCounterpose:true}});
 assert.equal(a.heroCounterpose,undefined);assert.equal(b.heroCounterpose.load,1);
 assert.notDeepEqual(b.arms[0],a.arms[0]);assert.deepEqual(b.arms[1],a.arms[1]);
 for(const k of ['attack','body','animation','combatStyle','glandPosition','heroWeightTransfer'])assert.deepEqual(b[k],a[k]);
 for(const arm of b.arms)assert.ok(handFloorClearance(arm,b.body).bottom>=-1e-8);
 for(const gate of [{reduced:true},{runPhase:'settlement'},{defeated:true}]){
  const off=samplePlayerPresentation(null,{...frame,...gate}),on=samplePlayerPresentation(null,{...frame,...gate,animation:{...frame.animation,heroCounterpose:true}});
  assert.equal(on.heroCounterpose.load,0);assert.deepEqual(on.arms,off.arms);
 }
 const held=samplePlayerPresentation(b.state,{...frame,animation:{...frame.animation,attacks:[],paused:true,heroCounterpose:true}});
 assert.deepEqual(held.heroCounterpose,b.heroCounterpose);
});
