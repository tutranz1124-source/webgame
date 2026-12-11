import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureArtHost,corpsePresentation} from './creature-art-host.mjs';
const params=new URLSearchParams('practice=1&creatureArt=1');
test('practice-only art gate and unavailable bank retain legacy geometry',()=>{
 const fallback={};let created=0;
 for(const input of [{params,g08:false},{params:new URLSearchParams('creatureArt=1'),g08:true},{params:new URLSearchParams('practice=1&creatureArt=1&benchmark=1'),g08:true}]){
  const h=createCreatureArtHost({...input,faceFactory:()=>{created++;return {};},spineSampler:()=>{}});
  assert.equal(h.geometry('player','eye',fallback),fallback);assert.equal(h.faceEnabled,false);assert.equal(h.spineEnabled,false);h.dispose();
 }
 assert.equal(created,0);
 const h=createCreatureArtHost({params,g08:true});assert.equal(h.geometry('player','eye',fallback),fallback);
});
test('shared face resources tracked by identity and disposed exactly once',()=>{
 const face={},fallback={};let disposed=0;
 const h=createCreatureArtHost({params,g08:true,faceFactory:()=>({get:()=>face,dispose:()=>disposed++})});
 assert.equal(h.geometry('player','eye',fallback),face);assert.equal(h.geometry('player','lip',fallback),face);assert.equal(h.owns(face),true);assert.equal(h.owns(fallback),false);assert.equal(h.snapshot().faceGeometries,1);
 h.reset();assert.equal(h.owns(face),true);h.dispose();h.dispose();assert.equal(disposed,1);assert.equal(h.owns(face),false);assert.equal(h.geometry('player','eye',fallback),fallback);
});
test('spine sampler passes accepted response without altering neutral or adding gameplay',()=>{
 const neutral=[{id:1,length:10,radius:2}],response={cues:{boneRelease:.5}};
 const h=createCreatureArtHost({params,g08:true,spineSampler:(n,r,reduced)=>{assert.equal(n,neutral);assert.equal(r,response);return reduced?n:n.map(s=>({...s,length:s.length*1.1}));}});
 assert.equal(h.sampleSpine(neutral,response,false)[0].length,11);assert.equal(h.snapshot().spineSamples,1);
 assert.equal(h.sampleSpine(neutral,response,true),neutral);assert.equal(h.snapshot().spineSamples,1);assert.equal(neutral[0].length,10);h.reset();assert.equal(h.snapshot().spineSamples,0);
});
test('species collapse requires known live rig and captured finite heading',()=>{
 const actor={visualKind:'professor',root:{rotation:{y:.7}}},p=corpsePresentation(true,actor);
 actor.root.rotation.y=2;assert.deepEqual(p,{visualKind:'professor',heading:.7});assert.equal(Object.isFrozen(p),true);
 assert.equal(corpsePresentation(true,null),undefined);assert.equal(corpsePresentation(false,actor),undefined);assert.equal(corpsePresentation(true,{visualKind:'reject',root:{rotation:{y:NaN}}}),undefined);
});

test('paired player face bank gates baseline and premium without touching enemy geometry or spine',()=>{
 const fallback={};let disposals=0;
 for(const premium of [false,true]){
  const created=[];const h=createCreatureArtHost({params:new URLSearchParams('practice=1&benchmark=1&heroFace='+Number(premium)),g08:true,faceFactory:(T,options)=>{
   assert.deepEqual(options,{heroDetail:premium});const map=new Map();return {get(kind,part){assert.equal(kind,'player');if(!map.has(part)){const g={attributes:{position:{count:premium?825:221}},index:{count:(premium?1472:352)*3}};map.set(part,g);created.push(g);}return map.get(part);},dispose(){disposals++;}};
  }});
  for(const part of ['socket','eye','pupil','lip']){const a=h.geometry('player',part,fallback);assert.equal(h.geometry('player',part,fallback),a);assert.equal(h.owns(a),true);}
  assert.equal(h.geometry('armored','eye',fallback),fallback);assert.equal(h.spineEnabled,false);assert.equal(created.length,4);
  assert.deepEqual(h.heroFaceSnapshot(),{mode:premium?'premium':'baseline',geometries:4,vertices:4*(premium?825:221),triangles:4*(premium?1472:352)});
  h.reset();assert.equal(h.heroFaceSnapshot().geometries,4);h.dispose();h.dispose();assert.equal(h.heroFaceSnapshot().mode,'off');assert.equal(h.owns(created[0]),false);
 }
 assert.equal(disposals,2);
});
test('hero face request ignored outside explicit practice G08 or with malformed value',()=>{
 for(const [q,g08] of [['heroFace=1',true],['practice=1&heroFace=1',false],['practice=1&heroFace=2',true],['practice=1',true]]){
  const h=createCreatureArtHost({params:new URLSearchParams(q),g08,faceFactory:()=>{throw Error('unexpected bank');}});
  assert.deepEqual(h.heroFaceSnapshot(),{mode:'off',geometries:0,vertices:0,triangles:0});
 }
});
