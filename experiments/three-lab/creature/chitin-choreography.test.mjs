import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleChitinResponse as sample,applyChitinBody} from './animation/chitin-response.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const cue=(id=1,bladeId=1,born=0)=>({id,bladeId,targetId:id+90,born,x:130,y:140,hpDamage:0});
const input=(rank=5,extra={})=>({time:0,progression:{chitinBlades:rank},choreography:true,...extra});
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e);
test('G13 Chitin pilot preserves contact and neutral endpoints, adds only torso recovery',()=>{
 for(const rank of [1,3,5]){
  const a=sample(null,input(rank,{receipts:[cue()]})),legacy=sample(null,input(rank,{choreography:false,receipts:[cue()]}));
  assert.deepEqual(a,legacy);
  let prior=a.pose.body,different=false;
  for(let i=1;i<=1000;i++){
   const time=.18*i/1000;
   const x=sample(a.state,input(rank,{time})),y=sample(a.state,input(rank,{time,choreography:false}));
   assert.deepEqual(x.state,y.state);assert.deepEqual(x.pose.contacts,y.pose.contacts);
   assert.equal(x.pose.weight,y.pose.weight);assert.equal(x.pose.body.roll,0);
   assert.ok(x.pose.body.y>=-.22&&x.pose.body.y<=.20&&x.pose.body.pitch>=-.028&&x.pose.body.pitch<=.016);
   assert.ok(Math.abs(x.pose.body.y-prior.y)<.002&&Math.abs(x.pose.body.pitch-prior.pitch)<.002);
   if(x.pose.body.y!==y.pose.body.y)different=true;
   prior=x.pose.body;
  }
  assert.ok(different);assert.deepEqual(prior,{y:0,pitch:0,roll:0});
 }
});
test('G13 Chitin recovery never stacks by blade count or replays rejected receipts',()=>{
 const a=sample(null,input(5,{receipts:[cue()]}));
 const b=sample(null,input(5,{receipts:[1,2,3,4].map(i=>cue(i,i))}));
 for(const time of [.03,.09,.15]){
  const x=sample(a.state,input(5,{time})),y=sample(b.state,input(5,{time}));
  assert.deepEqual(x.pose.body,y.pose.body);
  assert.deepEqual(sample(x.state,input(5,{time,paused:true,receipts:[cue()]})),x);
 }
 for(const receipts of [[cue(),cue()],[cue(1,5)],[cue(1,1,1)],[{...cue(),hpDamage:-1}]]){
  assert.equal(sample(null,input(5,{receipts})).pose.weight,0);
 }
});
test('G13 Chitin pilot clears on reduced, terminal, rank removal and reset',()=>{
 const a=sample(null,input(5,{receipts:[cue(1,4)]}));
 const b=sample(a.state,input(5,{time:.09}));assert.ok(b.pose.body.y>0);assert.ok(b.pose.body.pitch<0);
 for(const options of [{reduced:true},{defeated:true},{runPhase:'settlement'},{reset:true},{progression:{chitinBlades:1}}]){
  const x=sample(b.state,input(5,{time:.09,...options,receipts:[cue(1,4)]}));
  assert.equal(x.pose.weight,0);assert.deepEqual(x.pose.body,{y:0,pitch:0,roll:0});
  assert.equal(sample(x.state,input(5,{time:.10,receipts:[cue(1,4)]})).pose.weight,0);
 }
 const body=Object.freeze({y:6.99,pitch:-.419,roll:.1,scale:Object.freeze([1,1,1])});
 const result=applyChitinBody(body,b.pose);assert.equal(result.y,7);assert.equal(result.pitch,-.42);
 assert.equal(result.roll,body.roll);assert.equal(result.scale,body.scale);
});
test('G13 Chitin pilot integrates through existing presentation and leaves attack identity intact',()=>{
 const start={time:0,heading:0,dt:1/60,progression:{chitinBlades:3,spit:1},animation:{attacks:[]},chitinResponse:{receipts:[cue()]}};
 const base=samplePlayerPresentation(null,start),pilot=samplePlayerPresentation(null,{...start,animation:{attacks:[],directChoreography:true}});
 assert.deepEqual(base.body,pilot.body);
 const next={...start,time:.09,chitinResponse:{receipts:[]}};
 const a=samplePlayerPresentation(base.state,next),b=samplePlayerPresentation(pilot.state,{...next,animation:{attacks:[],directChoreography:true}});
 assert.deepEqual(a.animation,b.animation);assert.deepEqual(a.combatStyle,b.combatStyle);
 assert.deepEqual(a.chitinResponse.contacts,b.chitinResponse.contacts);assert.equal(a.chitinResponse.weight,b.chitinResponse.weight);
 assert.deepEqual(a.arms.map(x=>x.start),b.arms.map(x=>x.start));
 assert.ok(b.body.y>a.body.y);assert.ok(b.body.pitch<a.body.pitch);
});
