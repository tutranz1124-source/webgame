import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './morphology.mjs';
import {organPoint,ORGAN_SHAPES} from './organ-shapes.mjs';
import {seedGalleryFixtures} from './gallery-catalog.mjs';
import {createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
test('Parasite Seeds has stable rank identity, distinct socket and bounded decorative husks',()=>{
 let old=creatureMorphology({});
 for(let rank=1;rank<=5;rank++){
  const plan=creatureMorphology({parasiteSeeds:rank}),o=plan.organs[0];
  assert.equal(o.id,'parasiteSeeds');assert.equal(o.socket,'seedShoulder');assert.equal(o.rank,rank);assert.equal(o.details.length,rank);assert.ok(ORGAN_SHAPES.includes(o.shape));
  assert.ok(o.scale.every(v=>Number.isFinite(v)&&v>0&&v<=12));assert.equal(new Set(o.details.map(d=>d.id)).size,rank);
  const d=morphologyDelta(old,plan);assert.deepEqual(d.added,rank===1?['parasiteSeeds']:[]);assert.deepEqual(d.changed,rank===1?[]:['parasiteSeeds']);assert.deepEqual(d.removed,[]);old=plan;
 }
 for(const bad of [-1,6,1.5,'1',NaN])assert.throws(()=>creatureMorphology({parasiteSeeds:bad}));
 assert.equal(creatureMorphology({parasiteSeeds:0}).organs.length,0);
});
test('seed shape rank silhouettes differ and remain unit-sphere contained',()=>{
 const shapes=[1,3,5].map(rank=>creatureMorphology({parasiteSeeds:rank}).organs[0].shape);assert.equal(new Set(shapes).size,3);
 let changed=0;for(let i=0;i<=24;i++)for(let j=0;j<=48;j++){
  const t=i*Math.PI/24,p=j*Math.PI/24,d=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)],v=shapes.map(s=>organPoint(s,...d));
  for(const x of v)assert.ok(x.every(Number.isFinite)&&Math.hypot(...x)<=1+1e-9);
  if(Math.hypot(...v[0].map((x,k)=>x-v[2][k]))>.01)changed++;
 }assert.ok(changed>500);
});
test('seed gallery includes independent Acid Trail coexistence and no simulated infection',()=>{
 const rows=seedGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(rows.map(f=>f.id)).size,4);
 for(const f of rows){assert.ok(f.art&&f.seedArt);const p=creatureMorphology(f.progression);assert.equal(new Set(p.organs.map(o=>o.socket)).size,p.organs.length);assert.ok(p.organs.some(o=>o.id==='parasiteSeeds'));}
 assert.ok(creatureMorphology(rows.at(-1).progression).organs.some(o=>o.id==='acidTrail'));
});
test('seed pod mixed builds preserve minimum scale and avoid unresolved seed core proxy overlap',()=>{
 const builds=[{parasiteSeeds:5},{parasiteSeeds:5,acidTrail:5,wiring:3,bone:3},{parasiteSeeds:5,spit:5,slappy:5,tendril:5},{parasiteSeeds:5,fortress:5,neural:5,bone:5},{parasiteSeeds:5,bubble:5,wiring:5,acidTrail:5}];
 for(const progression of builds){
  const controller=createCreatureController({bodyDuration:.45});
  for(let i=0;i<=60;i++){
   const elapsed=i/60;controller.sync(progression,elapsed);
   const pose=controller.pose({elapsed,coreScale:anatomyProfile('player').core,weapon:{parasiteSeedsRelease:(1+Math.sin(elapsed*5))/2,acidTrailRelease:.5,spitCharge:.5,bubbleCharge:.5,electricCharge:.5}});
   const layout=pose.clearance.layouts.find(x=>x.id==='parasiteSeeds');
   assert.ok(layout&&layout.factor>=.72&&layout.factor<=1);assert.deepEqual(pose.clearance.unresolved.filter(x=>x.a==='parasiteSeeds'||x.b==='parasiteSeeds'),[]);
  }
 }
});
