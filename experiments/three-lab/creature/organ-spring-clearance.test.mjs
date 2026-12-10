import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptedOrganScale,createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
const ids=['acidTrail','parasiteSeeds','toxicGlands','bioelectricHorn'];
const profiles=[[.035,-.065],[-.024,.045],[.046,-.075],[.020,-.032]];
const spring=(i,strain)=>{const [a,b]=profiles[i],x=1+a*strain,y=1+b*strain;return {strain,scale:[x,y,1/(x*y)]};};
const coreScale=anatomyProfile('player').core;
test('spring contract validates all finite bounds and is neutral for invalid, reduced and unrelated inputs',()=>{
 for(let i=0;i<4;i++)for(let j=0;j<=100;j++){const r=spring(i,j/100);assert.deepEqual(acceptedOrganScale(ids[i],{[ids[i]]:r}),r.scale);}
 for(const row of [null,{}, {strain:NaN,scale:[1,1,1]},{strain:2,scale:[1,1,1]},{strain:.5,scale:[1,1,1.02]},{strain:1,scale:[.5,1,2]},{strain:0,scale:[1.01,1,1/1.01]},{strain:1,scale:[1,NaN,1]}])assert.deepEqual(acceptedOrganScale('acidTrail',{acidTrail:row}),[1,1,1]);
 assert.deepEqual(acceptedOrganScale('spit',{spit:spring(0,1)}),[1,1,1]);assert.deepEqual(acceptedOrganScale('acidTrail',{acidTrail:spring(0,1)},true),[1,1,1]);
 assert.deepEqual(acceptedOrganScale('acidTrail',Object.create({acidTrail:spring(0,1)})),[1,1,1]);
});
test('changed spring invalidates same-time clearance cache, including in-place changes and removal',()=>{
 const ctr=createCreatureController(),p={acidTrail:5,parasiteSeeds:5,toxicGlands:5,bioelectricHorn:5};ctr.sync(p,0);
 const a=ctr.pose({elapsed:0,coreScale}),motion={acidTrail:spring(0,1)};
 const b=ctr.pose({elapsed:0,coreScale,organMotion:motion});assert.ok(a.clearance!==b.clearance);
 const raw=a.organs.find(o=>o.id==='acidTrail').scale;
 assert.deepEqual(b.organs.find(o=>o.id==='acidTrail').scale,raw.map((v,i)=>v*motion.acidTrail.scale[i]));
 for(const o of b.organs.filter(o=>o.id!=='acidTrail'))assert.deepEqual(o.scale,a.organs.find(x=>x.id===o.id).scale);
 assert.equal(ctr.pose({elapsed:0,coreScale,organMotion:motion}).clearance,b.clearance);
 motion.acidTrail.scale.splice(0,3,...spring(0,.5).scale);motion.acidTrail.strain=.5;
 const c=ctr.pose({elapsed:0,coreScale,organMotion:motion});assert.ok(c.clearance!==b.clearance);
 const d=ctr.pose({elapsed:0,coreScale,organMotion:motion,reduced:true});assert.deepEqual(d.clearance,a.clearance);
 assert.deepEqual(ctr.pose({elapsed:0,coreScale}).clearance,a.clearance);
});
test('all four cast organs deform before clearance across mixed builds and preserve independent cues',()=>{
 let count=0;
 for(const progression of [{acidTrail:5,parasiteSeeds:5,toxicGlands:5,bioelectricHorn:5},{acidTrail:5,parasiteSeeds:3,bone:5,wiring:5},{toxicGlands:5,bioelectricHorn:3,spit:5,bubble:5}]){
  const ctr=createCreatureController();ctr.sync(progression,0);
  for(let i=0;i<=120;i++){
   const elapsed=i/60,weapon=Object.fromEntries(ids.map((id,k)=>[id+'Release',(1+Math.sin(elapsed*4+k))/2])),organMotion=Object.fromEntries(ids.map((id,k)=>[id,spring(k,(1+Math.sin(elapsed*3+k))/2)]));
   const a=ctr.pose({elapsed,coreScale,weapon}),b=ctr.pose({elapsed,coreScale,weapon,organMotion});
   for(const o of b.organs){
    const before=a.organs.find(x=>x.id===o.id),layout=b.clearance.layouts.find(x=>x.id===o.id),s=acceptedOrganScale(o.id,organMotion);
    assert.deepEqual(o.scale,before.scale.map((v,i)=>v*s[i]));assert.deepEqual(o.materialCues,before.materialCues);
    assert.deepEqual(o.frame,before.frame);assert.ok(layout.coreScale.every(v=>Number.isFinite(v)&&v>0));assert.ok(layout.factor>=.72&&layout.factor<=1);
   }
   assert.deepEqual(b.clearance.unresolved.filter(x=>ids.includes(x.a)||ids.includes(x.b)),[]);count++;
  }
 }assert.equal(count,363);
});
