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
