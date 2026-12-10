import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {ART_THEME_IDS,createBiomeDressing} from '../world/biome-dressing.mjs';

// Actual Three.js CPU scene graph and geometry; no WebGL context or FPS claim.
function trackResources(){
 const resources=new Map();
 const observe=r=>{
  if(!r||resources.has(r))return;
  const record={count:0};resources.set(r,record);
  r.addEventListener('dispose',()=>record.count++);
 };
 return {resources,inspect(root,label){
  root.updateMatrixWorld(true);
  root.traverse(node=>{
   assert.ok(node.matrixWorld.elements.every(Number.isFinite),label+' world transform');
   if(!node.isMesh)return;
   const geometry=node.geometry;
   observe(geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])observe(m);
   if(node.isInstancedMesh){observe(node);assert.ok(node.count<=node.instanceMatrix.count,label+' instance capacity');assert.ok(node.instanceMatrix.array.every(Number.isFinite),label+' instance transform');}
   for(const [key,a] of Object.entries(geometry.attributes))assert.ok(a.array.every(Number.isFinite),label+' '+key);
   if(geometry.index)assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count),label+' index bounds');
   if(node.visible){
    geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(geometry.boundingSphere.radius)&&geometry.boundingSphere.center.toArray().every(Number.isFinite),label+' sphere');
   }
  });
 },assertDisposed(label){assert.ok(resources.size>0,label+' resources observed');for(const record of resources.values())assert.equal(record.count,1,label+' resource disposed exactly once');}};
}
function options(f){return {adaptive:true,morphology:!!f.art&&!f.appendage,appendage:f.appendage,bossMetamorph:!!f.bossArt};}
const fixtures=previewFixtures().filter(f=>f.art||f.bossArt||['swarm','armored','toxic','support'].includes(f.kind));
test('actual Three.js gallery covers G08 anatomy, specializations and boss fixtures',()=>{
 assert.ok(fixtures.length>=78);
 for(const f of fixtures){
  const scene=new THREE.Scene(),track=trackResources(),rig=createPreviewRig(THREE,mergeGeometries,scene,f.kind,options(f));
  // Include a frozen repeated pose, reduced motion, and rewind, not merely a
  // legacy rig with ignored G08 options. New rank nodes may allocate on first pose.
  try{
   for(const [t,reduced,accents] of [[0,false,true],[1,false,true],[1,false,true],[3,true,true],[.3,false,false],[.3,false,true]]){
    const p=seekFixture(f,t,reduced);
    rig.update(p,{reduced,accents,allowLow:true,projectedPixels:40});
    track.inspect(rig.root,f.id+'@'+t);
   }
  }finally{rig.dispose();rig.dispose();}
  assert.equal(scene.children.length,0,f.id+' scene detached');
  track.assertDisposed(f.id);
 }
});
test('actual Three.js biome dressing retains four bounded instance batches and cleans up',()=>{
 for(const theme of ART_THEME_IDS)for(const depth of ['baseline','layered'])for(const quality of ['low','high']){
  const scene=new THREE.Scene(),track=trackResources(),art=createBiomeDressing(THREE,scene,theme,400,{quality,depth});
  try{assert.equal(art.group.children.length,4);assert.equal(art.drawBudget,4);track.inspect(art.group,theme);}
  finally{art.dispose();art.dispose();}
  assert.equal(scene.children.length,0);track.assertDisposed(theme);
 }
});
