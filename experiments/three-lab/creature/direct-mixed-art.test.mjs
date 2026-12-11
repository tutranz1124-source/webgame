import test from 'node:test';
import assert from 'node:assert/strict';
import {DIRECT_ART_IDS,directMixedGalleryFixtures,directStudyProgression} from './gallery-catalog.mjs';
import {creatureMorphology} from './morphology.mjs';
import {createCreatureController} from './controller.mjs';
import {anatomyProfile} from '../anatomy.mjs';
const castIds=DIRECT_ART_IDS.filter(id=>id!=='chitinBlades');
const flags={acidTrail:'secretionArt',parasiteSeeds:'seedArt',chitinBlades:'chitinArt',toxicGlands:'toxicArt',bioelectricHorn:'hornArt'};
test('all five legal four-direct-weapon art studies have exact unique membership and rank timeline',()=>{
 const rows=directMixedGalleryFixtures();assert.equal(rows.length,5);assert.equal(new Set(rows.map(f=>f.id)).size,5);
 for(const [i,f] of rows.entries()){
  const active=DIRECT_ART_IDS.filter(id=>id!==DIRECT_ART_IDS[i]);assert.deepEqual(Object.keys(f.progression),active);assert.ok(f.art&&f.directRankStudy);
  for(const id of DIRECT_ART_IDS)assert.equal(!!f[flags[id]],active.includes(id));
  for(const [t,rank] of [[0,1],[.599,1],[.6,3],[1.399,3],[1.4,5],[3,5]]){
   const p=directStudyProgression(f.progression,t);assert.deepEqual(p,Object.fromEntries(active.map(id=>[id,rank])));assert.equal(creatureMorphology(p).organs.length,active.filter(id=>id!=='chitinBlades').length);
  }
  assert.ok(Object.values(f.progression).every(rank=>rank===5));
 }
});
test('405 representative rank builds preserve all direct organ scales and details in 1620 controller poses',()=>{
 let count=0;
 for(const f of directMixedGalleryFixtures()){
  const active=Object.keys(f.progression);
  for(let i=0;i<81;i++){
   const progression=Object.fromEntries(active.map((id,k)=>[id,[1,3,5][Math.floor(i/3**k)%3]]));
   const controller=createCreatureController({bodyDuration:.45});
   for(const elapsed of [0,.25,.65,1]){
    controller.sync(progression,elapsed);const release=elapsed===.65?1:.35;
    const pose=controller.pose({elapsed,coreScale:anatomyProfile('player').core,weapon:Object.fromEntries(castIds.map(id=>[id+'Release',release]))});
    assert.deepEqual(pose.clearance.unresolved,[]);assert.equal(pose.organs.length,active.filter(id=>id!=='chitinBlades').length);
    for(const o of pose.organs){assert.ok(active.includes(o.id));assert.equal(o.materialCues.charge,release);const l=pose.clearance.layouts.find(x=>x.id===o.id);assert.equal(l.factor,1);assert.deepEqual(l.hiddenDetails,[]);assert.equal(l.visibleDetailIds.length,o.descriptor.details.length);}
    count++;
   }
  }
 }assert.equal(count,1620);
});
test('mixed rank upgrades retain socket identities and no cross-channel cue activation',()=>{
 for(const f of directMixedGalleryFixtures()){
  const ctr=createCreatureController({bodyDuration:.45}),active=Object.keys(f.progression),coreScale=anatomyProfile('player').core;
  const first=ctr.sync(directStudyProgression(f.progression,0),0);const expected=active.filter(id=>id!=='chitinBlades').sort();
  assert.deepEqual(first.plan.organs.map(o=>o.id).sort(),expected);
  for(let i=0;i<=120;i++){
   const elapsed=i/60,rank=elapsed<.6?1:elapsed<1.4?3:5,selected=castIds[i%castIds.length];
   const next=ctr.sync(directStudyProgression(f.progression,elapsed),elapsed);
   if(next.delta){assert.deepEqual(next.delta.added,[]);assert.deepEqual(next.delta.removed,[]);}
   const pose=ctr.pose({elapsed,coreScale,weapon:{[selected+'Release']:1},reduced:i===120});
   for(const o of pose.organs){assert.equal(o.descriptor.rank,rank);assert.equal(o.materialCues.charge,i!==120&&o.id===selected?1:0);assert.ok(o.neck.positions.every(Number.isFinite));}
   assert.deepEqual(pose.clearance.unresolved,[]);assert.ok(pose.clearance.layouts.every(l=>l.factor===1));
  }
 }
});
