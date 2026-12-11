import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {inspectTriangleCrossings,readPosedTriangles} from './carapace-clearance-diagnostic.mjs';
import {humanoidCarapaceArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {sampleFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const flat=[[0,0,0],[4,0,0],[0,4,0]],cross=[[1,1,-1],[1,1,1],[2,1,1]];
test('strict triangle crossing diagnostic distinguishes transverse crossing from coplanar/contact',()=>{
 const a=inspectTriangleCrossings([flat],[cross]);assert.equal(a.crossingPairs,1);assert.equal(a.shellCrossingTriangles,1);assert.deepEqual(a.first,{shell:0,other:0});
 assert.equal(inspectTriangleCrossings([cross],[flat]).crossingPairs,1);
 for(const b of [flat,[[1,1,0],[1,1,1],[2,1,1]],cross.map(p=>p.map((x,i)=>i===0?x+10:x))])assert.equal(inspectTriangleCrossings([flat],[b]).crossingPairs,0);
 assert.throws(()=>inspectTriangleCrossings([[[NaN,0,0],[0,0,0],[0,0,0]]],[flat]));
});
test('native posed triangle reader preserves transforms and borrowed geometry',()=>{
 const root=new THREE.Group(),group=new THREE.Group(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(flat.flat(),3));
 const mat=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(g,mat);root.add(group);group.add(mesh);root.position.set(10,20,30);group.position.set(1,2,3);mesh.scale.set(2,3,4);root.updateMatrixWorld(true);
 try{assert.deepEqual(readPosedTriangles(THREE,mesh,root.matrixWorld.clone().invert()),[[[1,2,3],[9,2,3],[1,14,3]]]);assert.deepEqual(Array.from(g.attributes.position.array),flat.flat());}finally{g.dispose();mat.dispose();}
});
test('native mixed Carapace mesh crossing study reports actual preview mesh pairs',()=>{
 const scene=new THREE.Scene(),rows=humanoidCarapaceArtGalleryFixtures().filter(f=>[1,5].includes(f.starterWeaponArt.rank));
 const builds=[['base',{}],['direct',{bioelectricHorn:5,acidTrail:5,parasiteSeeds:5,toxicGlands:5}],['appendage',{tendrilLash:5,boneSpikes:5,fortress:3,membrane:3}]];
 const evidence=[];
 function path(o,root){const p=[];while(o!==root){p.unshift(o.parent.children.indexOf(o));o=o.parent;}return p.join('/');}
 for(const f of rows)for(const [build,progression] of builds){
  const fixture={...f,id:f.id+'-'+build,progression},rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(fixture)});
  try{let sample=null;for(let i=0;i<=60;i++){
   sample=sampleFixture(sample,fixture,i/60,false);rig.update(sample,{reduced:false,accents:true});if(![0,30,60].includes(i))continue;
   const root=rig.root,shell=root.getObjectByName('g14-carapace-study');assert.ok(shell?.visible);root.updateMatrixWorld(true);
   const inverse=root.matrixWorld.clone().invert(),a=readPosedTriangles(THREE,shell,inverse),hits=[];let compared=0;
   root.traverseVisible(o=>{if(!o.isMesh||o===shell)return;const b=readPosedTriangles(THREE,o,inverse),q=inspectTriangleCrossings(a,b);compared++;
    if(q.crossingPairs)hits.push({path:path(o,root),role:o===shell.parent.children[0]?'torso':'other',geometry:o.geometry.type,...q});
   });
   assert.ok(compared>=10);assert.equal(a.length,144*(f.starterWeaponArt.rank===1?2:4));
   evidence.push({rank:f.starterWeaponArt.rank,build,time:i/60,compared,hits});
  }}finally{rig.dispose();}
 }
 assert.equal(scene.children.length,0);assert.equal(evidence.length,18);
 console.log('G14C14_TRANSVERSE_CROSSINGS '+JSON.stringify(evidence));
 // No zero-crossing assertion: intentional contacts and missed coplanar/contained cases require review.
});
