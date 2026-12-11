import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './morphology.mjs';
import {organPoint,ORGAN_SHAPES} from './organ-shapes.mjs';
import {hornGalleryFixtures} from './gallery-catalog.mjs';
import {createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
test('Bioelectric Horn ranks retain one identity and an independent socket',()=>{
 let old=creatureMorphology({});
 for(let rank=1;rank<=5;rank++){
  const plan=creatureMorphology({bioelectricHorn:rank}),o=plan.organs[0];
  assert.equal(o.id,'bioelectricHorn');assert.equal(o.socket,'hornShoulder');assert.equal(o.rank,rank);assert.equal(o.details.length,rank);assert.equal(o.material,'electric');assert.ok(ORGAN_SHAPES.includes(o.shape));assert.ok(o.scale[1]>2*o.scale[0]);
  const d=morphologyDelta(old,plan);assert.deepEqual(d.added,rank===1?['bioelectricHorn']:[]);assert.deepEqual(d.changed,rank===1?[]:['bioelectricHorn']);assert.deepEqual(d.removed,[]);old=plan;
 }
 for(const bad of [-1,6,1.5,'1',NaN])assert.throws(()=>creatureMorphology({bioelectricHorn:bad}));
 assert.equal(creatureMorphology({bioelectricHorn:0}).organs.length,0);
});
test('horn silhouettes have a tapered distal cross section and stay inside unit envelope',()=>{
 const shapes=[1,3,5].map(rank=>creatureMorphology({bioelectricHorn:rank}).organs[0].shape);assert.equal(new Set(shapes).size,3);
 let changed=0;for(let i=0;i<=24;i++)for(let j=0;j<=48;j++){
  const t=i*Math.PI/24,p=j*Math.PI/24,d=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)],v=shapes.map(s=>organPoint(s,...d));
  for(const x of v)assert.ok(x.every(Number.isFinite)&&Math.hypot(...x)<=1+1e-9);
  if(Math.hypot(...v[0].map((x,k)=>x-v[2][k]))>.01)changed++;
 }assert.ok(changed>300);
 for(const shape of shapes){const d=Math.sqrt(.75);assert.ok(Math.hypot(...[organPoint(shape,d,.5,0)[0],organPoint(shape,d,.5,0)[2]])<Math.abs(organPoint(shape,d,-.5,0)[0]));}
});
test('horn art fixtures include four independent weapons and no beam simulation',()=>{
 const rows=hornGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(rows.map(f=>f.id)).size,4);
 for(const f of rows){assert.ok(f.art&&f.hornArt);const p=creatureMorphology(f.progression);assert.equal(new Set(p.organs.map(o=>o.socket)).size,p.organs.length);assert.ok(p.organs.some(o=>o.id==='bioelectricHorn'));}
 assert.equal(Object.keys(rows.at(-1).progression).length,4);
});
test('horn release is isolated from Wiring and mixed build clearance stays bounded',()=>{
 const builds=[{bioelectricHorn:5},{bioelectricHorn:5,toxicGlands:5,parasiteSeeds:5,acidTrail:5},{bioelectricHorn:5,spit:5,slappy:5,tendril:5},{bioelectricHorn:5,fortress:5,neural:5,bone:5},{bioelectricHorn:5,bubble:5,wiring:5,acidTrail:5}];
 for(const progression of builds){
  const controller=createCreatureController({bodyDuration:.45});
  for(let i=0;i<=60;i++){
   const elapsed=i/60,release=(1+Math.sin(elapsed*5))/2;controller.sync(progression,elapsed);
   const pose=controller.pose({elapsed,coreScale:anatomyProfile('player').core,weapon:{bioelectricHornRelease:release,toxicGlandsRelease:.5,parasiteSeedsRelease:.5,acidTrailRelease:.5,spitCharge:.5,bubbleCharge:.5,electricCharge:.3,electricRelease:.1}});
   const layout=pose.clearance.layouts.find(x=>x.id==='bioelectricHorn'),horn=pose.organs.find(x=>x.id==='bioelectricHorn');
   assert.ok(layout&&layout.factor>=.72&&layout.factor<=1);assert.deepEqual(pose.clearance.unresolved.filter(x=>x.a==='bioelectricHorn'||x.b==='bioelectricHorn'),[]);
   assert.equal(horn.materialCues.charge,release);
   for(const w of pose.organs.filter(x=>x.id.startsWith('wiring-')))assert.equal(w.materialCues.charge,.3);
  }
  const neutral=controller.pose({elapsed:1,coreScale:anatomyProfile('player').core,weapon:{electricCharge:1,electricRelease:1}});assert.equal(neutral.organs.find(o=>o.id==='bioelectricHorn').materialCues.charge,0);
  const reduced=controller.pose({elapsed:1,coreScale:anatomyProfile('player').core,weapon:{bioelectricHornRelease:1},reduced:true});assert.equal(reduced.organs.find(o=>o.id==='bioelectricHorn').materialCues.charge,0);
 }
});
