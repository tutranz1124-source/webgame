import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {inspectTriangleCrossings,readPosedTriangles} from './carapace-clearance-diagnostic.mjs';
import {carapaceCutoutMask,carapaceCutoutIndex} from './carapace-cutout-study.mjs';
import {humanoidCarapaceArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {sampleFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('fixed cutout removes complete cells without crossing plate boundaries',()=>{
 const q=carapaceCutoutMask(288,[0,1,143,144]);assert.deepEqual(q.removed,[0,1,142,143,144,145]);assert.equal(q.kept.length,282);assert.ok(q.withinBudget);
 const p=carapaceCutoutMask(288,[143],{padding:1});assert.deepEqual(p.removed,[116,117,118,119,140,141,142,143]);
 const ix=Array.from({length:864},(_,i)=>i);assert.equal(carapaceCutoutIndex(ix,q).length,846);assert.equal(ix.length,864);assert.throws(()=>carapaceCutoutMask(288,[288]));assert.equal(carapaceCutoutMask(288,[0],{maxRemovedFraction:0}).withinBudget,false);
});
test('native instance reader includes both actual instance transforms',()=>{
 const root=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 const mat=new THREE.MeshBasicMaterial(),mesh=new THREE.InstancedMesh(g,mat,2);root.add(mesh);mesh.position.x=3;mesh.setMatrixAt(0,new THREE.Matrix4());mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(0,0,7));root.updateMatrixWorld(true);
 try{assert.deepEqual(readPosedTriangles(THREE,mesh,root.matrixWorld.clone().invert()),[[[3,0,0],[4,0,0],[3,1,0]],[[3,0,7],[4,0,7],[3,1,7]]]);}finally{mesh.dispose();g.dispose();mat.dispose();}
});
test('native fixed Carapace cutout matched train and held-out pose study',()=>{
 const scene=new THREE.Scene(),rows=humanoidCarapaceArtGalleryFixtures().filter(f=>[1,5].includes(f.starterWeaponArt.rank));
 // Correct canonical C morphology keys; separate previous passive-only control.
 const builds=[['base',{}],['direct',{bioelectricHorn:5,acidTrail:5,parasiteSeeds:5,toxicGlands:5}],['passive',{fortress:3,membrane:3}],['appendage',{tendril:5,bone:5,fortress:3,membrane:3}]];
 const training=[0,30,60],heldout=[15,45,90,120],evidence=[];
 for(const f of rows)for(const [build,progression] of builds){
  const fixture={...f,id:f.id+'-'+build,progression},rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(fixture)});
  try{let sample=null;const frames=[];for(let i=0;i<=120;i++){
   sample=sampleFixture(sample,fixture,i/60,false);rig.update(sample,{reduced:false,accents:true});if(!training.includes(i)&&!heldout.includes(i))continue;
   const root=rig.root,shell=root.getObjectByName('g14-carapace-study');root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),a=readPosedTriangles(THREE,shell,inverse),others=[];let instances=0;
   root.traverseVisible(o=>{if(o.isMesh&&o!==shell){others.push(readPosedTriangles(THREE,o,inverse));if(o.isInstancedMesh)instances+=o.count;}});
   if(build==='appendage')assert.ok(instances>0,'canonical Bone progression must actually render instances');
   const hits=[],pairs=others.reduce((n,b)=>{const q=inspectTriangleCrossings(a,b,{includeIndices:true});hits.push(...q.shellIndices);return n+q.crossingPairs;},0);
   frames.push({i,a,others,hits,pairs,instances});
  }
  const count=frames[0].a.length,train=frames.filter(x=>training.includes(x.i)),hold=frames.filter(x=>heldout.includes(x.i));
  for(const padding of [0,1]){
   const mask=carapaceCutoutMask(count,train.flatMap(x=>x.hits),{padding}),stats=[];
   for(const frame of frames){
    const a=mask.kept.map(i=>frame.a[i]),after=frame.others.reduce((n,b)=>n+inspectTriangleCrossings(a,b).crossingPairs,0);
    assert.ok(after<=frame.pairs);if(training.includes(frame.i))assert.equal(after,0);
    stats.push({frame:frame.i,before:frame.pairs,after,instances:frame.instances});
   }
   const shell=rig.root.getObjectByName('g14-carapace-study'),original=Array.from(shell.geometry.index.array),ix=carapaceCutoutIndex(original,mask);
   assert.equal(ix.length,mask.kept.length*3);assert.equal(shell.geometry.index.count,original.length);
   evidence.push({rank:f.starterWeaponArt.rank,build,padding,removedFraction:mask.removedFraction,withinBudget:mask.withinBudget,heldoutClear:stats.filter(x=>heldout.includes(x.frame)).every(x=>x.after===0),stats});
  }
  assert.equal(train.length,3);assert.equal(hold.length,4);
  }finally{rig.dispose();}
 }
 assert.equal(scene.children.length,0);assert.equal(evidence.length,16);
 console.log('G14C15_FIXED_CUTOUT '+JSON.stringify(evidence));
 // Candidate is review-only: topology budget and held-out crossings determine eligibility.
});
