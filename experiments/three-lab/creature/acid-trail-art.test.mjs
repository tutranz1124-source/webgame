import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './morphology.mjs';
import {organPoint,ORGAN_SHAPES} from './organ-shapes.mjs';
import {secretionGalleryFixtures} from './gallery-catalog.mjs';
import {createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
test('Acid Trail follows accepted rank, stable ID and distinct rear socket without consuming Acid Pop',()=>{
 let old=creatureMorphology({});
 for(let rank=1;rank<=5;rank++){
  const plan=creatureMorphology({acidTrail:rank}),o=plan.organs[0];
  assert.equal(o.id,'acidTrail');assert.equal(o.socket,'secretionRear');assert.equal(o.rank,rank);
  assert.equal(o.material,'acid');assert.ok(o.scale.every(v=>v>0&&v<=12));assert.ok(ORGAN_SHAPES.includes(o.shape));
  assert.equal(o.details.length,rank);
  const delta=morphologyDelta(old,plan);assert.deepEqual(delta.added,rank===1?['acidTrail']:[]);assert.deepEqual(delta.changed,rank===1?[]:['acidTrail']);assert.deepEqual(delta.removed,[]);
  old=plan;
 }
 const mixed=creatureMorphology({acidTrail:5,acid:5,wiring:3,bone:3});assert.ok(mixed.organs.some(o=>o.id==='acid-gut'));assert.ok(mixed.organs.some(o=>o.id==='acidTrail'));assert.equal(new Set(mixed.organs.map(o=>o.socket)).size,mixed.organs.length);
 for(const bad of [-1,6,1.5,'1',NaN])assert.throws(()=>creatureMorphology({acidTrail:bad}));
 assert.equal(creatureMorphology({acidTrail:0}).organs.length,0);
});
test('rank 1/3/5 secretion shapes remain within clearance sphere and differ',()=>{
 const shapes=[1,3,5].map(rank=>creatureMorphology({acidTrail:rank}).organs[0].shape);assert.equal(new Set(shapes).size,3);
 let distinct=0;
 for(let i=0;i<=24;i++)for(let j=0;j<=48;j++){
  const theta=i*Math.PI/24,phi=j*Math.PI/24,d=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
  const p=shapes.map(s=>organPoint(s,...d));for(const v of p)assert.ok(v.every(Number.isFinite)&&Math.hypot(...v)<=1+1e-9);
  if(Math.hypot(...p[0].map((v,k)=>v-p[2][k]))>.01)distinct++;
 }assert.ok(distinct>500);
});
test('gallery uses four explicit art-only snapshots, including coexistence',()=>{
 const rows=secretionGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(rows.map(f=>f.id)).size,4);
 for(const f of rows){assert.equal(f.art,true);assert.equal(f.secretionArt,true);assert.ok(creatureMorphology(f.progression).organs.some(o=>o.id==='acidTrail'));}
});

test('Acid Trail rear organ retains full scale and clears existing organ/face proxies in five builds',()=>{
 const builds=[{acidTrail:5},{acidTrail:5,acid:5,wiring:3,bone:3},{acidTrail:5,spit:5,slappy:5,tendril:5},{acidTrail:5,fortress:5,neural:5,bone:5},{acidTrail:5,bubble:5,wiring:5,tendril:5}];
 for(const progression of builds){
  const controller=createCreatureController({bodyDuration:.45});
  for(let i=0;i<=60;i++){
   const time=i/60;controller.sync(progression,time);
   const pose=controller.pose({elapsed:time,coreScale:anatomyProfile('player').core,weapon:{acidTrailRelease:(1+Math.sin(time*5))/2,spitCharge:.5,bubbleCharge:.5,electricCharge:.5}});
   const layout=pose.clearance.layouts.find(x=>x.id==='acidTrail');
   assert.ok(layout);assert.equal(layout.factor,1);
   assert.deepEqual(pose.clearance.unresolved.filter(x=>x.a==='acidTrail'||x.b==='acidTrail'),[]);
   assert.ok(layout.coreScale.every(v=>Number.isFinite(v)&&v>0));
  }
 }
});
