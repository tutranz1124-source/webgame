import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology} from './morphology.mjs';
import {createBodySurface} from './asymmetry.mjs';
import {createCreatureController} from './controller.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {organicMaterialSpec} from './materials.mjs';
import {organPoint} from './organ-shapes.mjs';
const center=o=>o.frame.position.map((v,i)=>v+o.frame.x[i]*o.neck.tip[0]+o.frame.y[i]*o.neck.tip[1]+o.frame.z[i]*o.neck.tip[2]);
test('acid snapshots consume spit/bubble, preserve independent wiring/slappy, reject invalid combinations',()=>{
 for(let rank=1;rank<=5;rank++){
  const p={acid:rank,wiring:2,slappy:2},plan=creatureMorphology(p);
  assert.deepEqual(plan.organs.map(o=>o.id),['slappy','acid-gut','wiring-left','wiring-right']);
  assert.equal(plan.organs[1].material,'acid');assert.equal(plan.organs[1].rank,rank);
  assert.ok(createBodySurface(p).weights.acid>0);
 }
 for(const k of ['spit','bubble','shock','slobber']){
  assert.throws(()=>creatureMorphology({acid:1,[k]:1}),RangeError);
  assert.throws(()=>createBodySurface({acid:1,[k]:1}),RangeError);
 }
 assert.ok(Math.hypot(...organPoint('acid-sac',1,0,0))<=1);
 assert.notEqual(organicMaterialSpec('player','acid').key,organicMaterialSpec('player','bubble').key);
});
test('observed Acid fusion reuses bubble endpoint and geometry shape morph, leaves wiring independent',()=>{
 const c=createCreatureController({bodyDuration:.45}),p={spit:3,bubble:3,wiring:2,slappy:1};
 let v=samplePlayerPresentation(null,{progression:p,time:0});c.sync(p,0);
 const pose=(t,v)=>c.pose({elapsed:t,coreScale:[12,15,10],protectedBounds:[],attachment:v.attachment,fusion:v.fusion,acidMorph:v.acidMorph});
 const old=pose(0,v).organs.find(o=>o.id==='bubble'),start=center(old);
 const q={acid:1,wiring:2,slappy:1};
 v=samplePlayerPresentation(v.state,{progression:q,time:1});const sync=c.sync(q,1);assert.deepEqual(sync.delta.removed,['spit','bubble']);
 const a=pose(1,v).organs.find(o=>o.id==='acid-gut');assert.ok(center(a).every((x,i)=>Math.abs(x-start[i])<1e-5));assert.equal(a.shapeMorph.from,'lobed-sac');
 v=samplePlayerPresentation(v.state,{progression:q,time:2});c.sync(q,2);
 const done=pose(2,v).organs.find(o=>o.id==='acid-gut');assert.equal(done.shapeMorph,null);assert.equal(done.visible,true);
});
