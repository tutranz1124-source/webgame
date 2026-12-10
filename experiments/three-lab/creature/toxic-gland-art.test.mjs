import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './morphology.mjs';
import {organPoint,ORGAN_SHAPES} from './organ-shapes.mjs';
import {toxicGalleryFixtures} from './gallery-catalog.mjs';
import {createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {organicMaterialSpec} from './materials.mjs';
test('Toxic Glands has stable rank identity and independent dorsal vent cluster',()=>{
 let old=creatureMorphology({});
 for(let rank=1;rank<=5;rank++){
  const plan=creatureMorphology({toxicGlands:rank}),o=plan.organs[0];
  assert.equal(o.id,'toxicGlands');assert.equal(o.socket,'toxicDorsal');assert.equal(o.rank,rank);assert.equal(o.details.length,rank);assert.equal(o.material,'toxic');assert.ok(ORGAN_SHAPES.includes(o.shape));
  assert.ok(o.scale.every(v=>Number.isFinite(v)&&v>0&&v<=12));assert.equal(new Set(o.details.map(d=>d.id)).size,rank);
  const d=morphologyDelta(old,plan);assert.deepEqual(d.added,rank===1?['toxicGlands']:[]);assert.deepEqual(d.changed,rank===1?[]:['toxicGlands']);assert.deepEqual(d.removed,[]);old=plan;
 }
 for(const bad of [-1,6,1.5,'1',NaN])assert.throws(()=>creatureMorphology({toxicGlands:bad}));
 assert.equal(creatureMorphology({toxicGlands:0}).organs.length,0);
});
test('vent cluster profiles are distinct and sphere contained; palette is not Acid Trail or player skin',()=>{
 const shapes=[1,3,5].map(rank=>creatureMorphology({toxicGlands:rank}).organs[0].shape);assert.equal(new Set(shapes).size,3);
 let changed=0;for(let i=0;i<=24;i++)for(let j=0;j<=48;j++){
  const t=i*Math.PI/24,p=j*Math.PI/24,d=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)],v=shapes.map(s=>organPoint(s,...d));
  for(const x of v)assert.ok(x.every(Number.isFinite)&&Math.hypot(...x)<=1+1e-9);
  if(Math.hypot(...v[0].map((x,k)=>x-v[2][k]))>.01)changed++;
 }assert.ok(changed>500);
 const base=organicMaterialSpec('player','toxic');assert.equal(base.params.color,0xa67cba);assert.deepEqual(organicMaterialSpec('player','toxic',{},0xffffff),base);
 assert.ok(organicMaterialSpec('player','toxic',{charge:1}).params.emissiveIntensity>base.params.emissiveIntensity);
 assert.deepEqual(organicMaterialSpec('player','toxic',{charge:1,reduced:true}),base);
});
test('four art fixtures include all four new weapons without simulating exposure',()=>{
 const rows=toxicGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(rows.map(f=>f.id)).size,4);
 for(const f of rows){assert.ok(f.art&&f.toxicArt);const p=creatureMorphology(f.progression);assert.equal(new Set(p.organs.map(o=>o.socket)).size,p.organs.length);assert.ok(p.organs.some(o=>o.id==='toxicGlands'));}
 assert.equal(Object.keys(rows.at(-1).progression).length,4);assert.equal(rows.at(-1).chitinArt,true);
});
test('toxic core clearance is bounded in five mixed builds and release is isolated',()=>{
 const builds=[{toxicGlands:5},{toxicGlands:5,acidTrail:5,parasiteSeeds:5,chitinBlades:5},{toxicGlands:5,spit:5,slappy:5,tendril:5},{toxicGlands:5,fortress:5,neural:5,bone:5},{toxicGlands:5,bubble:5,wiring:5,acidTrail:5}];
 for(const progression of builds){
  const controller=createCreatureController({bodyDuration:.45});
  for(let i=0;i<=60;i++){
   const elapsed=i/60;controller.sync(progression,elapsed);
   const pose=controller.pose({elapsed,coreScale:anatomyProfile('player').core,weapon:{toxicGlandsRelease:(1+Math.sin(elapsed*5))/2,parasiteSeedsRelease:.5,acidTrailRelease:.5,spitCharge:.5,bubbleCharge:.5,electricCharge:.5}});
   const layout=pose.clearance.layouts.find(x=>x.id==='toxicGlands');
   assert.ok(layout&&layout.factor>=.72&&layout.factor<=1);assert.deepEqual(pose.clearance.unresolved.filter(x=>x.a==='toxicGlands'||x.b==='toxicGlands'),[]);
  }
 }
});
