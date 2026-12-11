import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mutationArtPartIdentity,tagMutationArtPart,readMutationArtPart} from './mutation-art-identity.mjs';
import {inspectTriangleCrossings,readPosedTriangles} from './carapace-clearance-diagnostic.mjs';
import {humanoidCarapaceArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {sampleFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('semantic identity stays on object, not shared resources, and does not authorize contact',()=>{
 const geometry={},material={},a={geometry,material},b={geometry,material};
 tagMutationArtPart(a,'organ','toxicGlands','neck');assert.equal(readMutationArtPart(a).key,'organ:toxicGlands:neck');assert.equal(readMutationArtPart(b),null);assert.deepEqual(geometry,{});assert.deepEqual(material,{});
 const p=mutationArtPartIdentity('organ','toxicGlands','detail','pore-1');assert.ok(Object.isFrozen(p));assert.equal(p.key,'organ:toxicGlands:detail:pore-1');assert.equal(p.allowedContact,undefined);
 assert.throws(()=>mutationArtPartIdentity('__proto__','x','core'));assert.throws(()=>mutationArtPartIdentity('organ','bad:key','core'));assert.throws(()=>mutationArtPartIdentity('organ','x','detail'));
 a.userData.mutationArtPart={...p,key:'spoof'};assert.equal(readMutationArtPart(a),null);
});
test('actual mixed posed organ meshes expose stable semantic crossing identities',()=>{
 const scene=new THREE.Scene(),base=humanoidCarapaceArtGalleryFixtures().find(f=>f.starterWeaponArt.rank===5);
 const builds=[['direct',{bioelectricHorn:5,acidTrail:5,parasiteSeeds:5,toxicGlands:5}],['appendage',{tendril:5,bone:5,fortress:3,membrane:3}],['fist',{slobber:5}]];
 const evidence=[];
 for(const [build,progression] of builds){
  const f={...base,id:base.id+'-'+build,progression},rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
  try{let sample=null;for(let i=0;i<=60;i++){
   sample=sampleFixture(sample,f,i/60,false);rig.update(sample,{reduced:false,accents:true});if(i!==0&&i!==60)continue;
   const root=rig.root,shell=root.getObjectByName('g14-carapace-study');root.updateMatrixWorld(true);
   const inv=root.matrixWorld.clone().invert(),a=readPosedTriangles(THREE,shell,inv),keys=[],hits=[];
   root.traverseVisible(o=>{if(!o.isMesh||o===shell)return;const p=readMutationArtPart(o);if(p)keys.push(p.key);
    const q=inspectTriangleCrossings(a,readPosedTriangles(THREE,o,inv));if(q.crossingPairs)hits.push({key:p?.key??null,geometry:o.geometry.type,crossingPairs:q.crossingPairs,shellCrossingTriangles:q.shellCrossingTriangles});
   });
   assert.equal(new Set(keys).size,keys.length);
   if(build==='direct')for(const id of Object.keys(progression))assert.ok(keys.some(k=>k.startsWith('organ:'+id+':')),id);
   if(build==='appendage'){assert.ok(keys.includes('appendage:bone:instances'));assert.ok(keys.includes('appendage:tendril:main'));assert.ok(keys.some(k=>k.startsWith('passive:membrane-')));}
   if(build==='fist')assert.ok(keys.some(k=>k.endsWith(':fist')));
   evidence.push({build,time:i/60,keys:keys.sort(),hits});
  }
  // A removed fused hand must not retain the former organ identity.
  sample=sampleFixture(null,{...f,progression:{}},0,true);rig.update(sample,{reduced:true,accents:true});
  const left=[];rig.root.traverseVisible(o=>{if(o.isMesh&&readMutationArtPart(o))left.push(readMutationArtPart(o).key);});assert.deepEqual(left,[]);
  }finally{rig.dispose();}
 }
 assert.equal(scene.children.length,0);console.log('G14C16_SEMANTIC_CROSSINGS '+JSON.stringify(evidence));
});
