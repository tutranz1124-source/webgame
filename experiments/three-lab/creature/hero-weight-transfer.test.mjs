import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHeroWeightTransfer as sample,applyHeroWeightTransfer as apply} from './animation/hero-weight-transfer.mjs';
import {stepFeet} from '../ik.mjs';
import {handFloorClearance} from './animation/hand-floor-clearance.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const attack={id:1,weapon:'bioelectricHorn',phase:'active',progress:0,heading:Math.PI/2,releasedAt:1};
const base={time:1,progression:{bioelectricHorn:3,chitinBlades:3},attacks:[attack],heading:0};
const body={y:0,pitch:0,roll:0,scale:[1,1,1]};
const style={stance:{brace:0,weightShift:0},arms:[]};
test('accepted cast and contact drive bounded independent grounded load, never speculative phases',()=>{
 const h=sample(base);assert.equal(h.horn,1);assert.equal(h.chitin,0);assert.ok(h.y<0&&h.roll<0&&h.weightShift>0);
 const c=sample({...base,attacks:[],chitinWeight:.8});assert.equal(c.chitin,.8);assert.equal(c.roll,0);
 assert.equal(sample({...base,chitinWeight:1}).load,1);
 for(const a of [{...attack,phase:'anticipation'},{...attack,phase:'recovery'},{...attack,releasedAt:2},{...attack,heading:NaN},{...attack,progress:-1}])
  assert.equal(sample({...base,attacks:[a]}).load,0);
 assert.equal(sample({...base,attacks:[attack,attack]}).load,0);
 assert.equal(sample({...base,progression:{bioelectricHorn:0,chitinBlades:6},chitinWeight:1}).load,0);
});
test('neutral lateral axes have canonical positive zero for strict pose equality',()=>{
 for(const heading of [0,-0,Math.PI/2,Math.PI,-Math.PI]){
  const c=sample({...base,heading,attacks:[],chitinWeight:.8});
  assert.equal(c.roll,0);assert.equal(c.weightShift,0);
  assert.ok(!Object.is(c.roll,-0)&&!Object.is(c.weightShift,-0));
 }
 const forward=sample({...base,heading:attack.heading});
 assert.equal(forward.roll,0);assert.equal(forward.weightShift,0);
});
test('Horn recovery is continuous and symmetric across rank and headings, with exact neutral endpoint',()=>{
 for(const rank of [1,3,5])for(const heading of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
  let last=sample({...base,heading,progression:{bioelectricHorn:rank}});
  for(let i=0;i<=200;i++){
   const a=sample({...base,heading,progression:{bioelectricHorn:rank},attacks:[{...attack,phase:'follow-through',progress:i/200}]});
   assert.ok(Math.abs(a.y-last.y)<.005&&Math.abs(a.roll-last.roll)<.001);
   assert.ok(a.load>=0&&a.load<=1&&a.brace>=0&&a.brace<=.68);
   last=a;
  }
  assert.equal(last.load,0);
 }
 const a=sample(base),b=sample({...base,heading:Math.PI});
 assert.ok(Math.abs(a.roll+b.roll)<1e-12&&Math.abs(a.weightShift+b.weightShift)<1e-12);
 assert.ok(Math.abs(sample({...base,moving:true}).y)<Math.abs(a.y));
});
test('neutral and opt-out preserve original body/style; bounded composition keeps other channels',()=>{
 const neutral=sample({...base,neutral:true});assert.deepEqual(apply(body,style,neutral),{body,style});
 assert.equal(apply(body,style,neutral).body,body);
 const p=sample(base),s={...style,stance:{brace:.9,weightShift:.64}};
 const a=apply({...body,y:-5.9,roll:-.319},s,p);
 assert.equal(a.body.y,-6);assert.equal(a.body.roll,-.32);assert.equal(a.style.stance.brace,.9);assert.equal(a.style.stance.weightShift,.65);
 assert.equal(a.body.scale,body.scale);assert.equal(a.style.arms,s.arms);
 assert.deepEqual(sample(base),sample(base));
});
test('actual foot solver retains all stationary planted contacts through pilot load and recovery',()=>{
 for(const count of [4,6])for(const scale of [.7,1,1.8])for(const x of [0,500,1000]){
  const args={x,z:x,heading:0,scale,count,speed:0,world:1000,t:1};
  let state=stepFeet(null,args),initial=state.feet;
  for(let i=0;i<=120;i++){
   const p=sample({...base,attacks:[{...attack,phase:'follow-through',progress:i/120}],chitinWeight:1-i/120});
   const stance=apply(body,style,p).style.stance;
   state=stepFeet(state,{...args,t:1+i/120,stance});
   assert.deepEqual(state.feet,initial);
  }
 }
});
test('moving feet preserve already-planted anchors and hand clearance after compression',()=>{
 const args={x:500,z:500,heading:0,scale:1,count:6,speed:2,world:1000,t:1};
 const a=stepFeet(null,args),p=sample({...base,moving:true}),s=apply(body,style,p);
 const b=stepFeet(a,{...args,x:509,t:1.05,stance:s.style.stance});
 for(let i=0;i<b.feet.length;i++)if(!b.feet[i].step)assert.deepEqual(b.feet[i],a.feet[i]);
 const arm={middle:[4,1,0],end:[6,1,0],handRadius:3};
 const cleared=handFloorClearance(arm,s.body);
 assert.ok(cleared.bottom>=0&&cleared.lift>0);
 assert.ok(handFloorClearance(cleared.arm,s.body).bottom>=-1e-10);
});
test('player presentation opt-in composes stance before final socket clearance, without altering attack identity',()=>{
 const frame={...base,time:1,dt:1/60,animation:{attacks:[attack]},gait:{moving:false}};
 const a=samplePlayerPresentation(null,frame),b=samplePlayerPresentation(null,{...frame,animation:{...frame.animation,heroWeightTransfer:true}});
 assert.equal(a.heroWeightTransfer,undefined);assert.equal(b.heroWeightTransfer.horn,1);
 assert.ok(b.body.y<a.body.y);assert.deepEqual(a.animation.attacks,b.animation.attacks);
 assert.deepEqual(a.attack,b.attack);
 assert.equal(b.combatStyle.stance.brace,Math.max(a.combatStyle.stance.brace,b.heroWeightTransfer.brace));
 for(const arm of b.arms)assert.ok(handFloorClearance(arm,b.body).bottom>=-1e-8);
});
