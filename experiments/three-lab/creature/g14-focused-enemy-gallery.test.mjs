import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {focusedEnemyLimbGalleryFixtures,previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const all=rig=>{const a=[];rig.root.traverse(o=>{if(o.isMesh)a.push(o)});return a;};
test('matched enemy gallery keeps actual sampled body, face and hand poses with one lightweight limb mesh',()=>{
 const rows=focusedEnemyLimbGalleryFixtures(),fixtures=previewFixtures(),scene=new THREE.Scene();
 assert.equal(rows.length,6);assert.equal(new Set(fixtures.map(f=>f.id)).size,fixtures.length);
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1],r=createPreviewRig(THREE,mergeGeometries,scene,'enemy'),s=createPreviewRig(THREE,mergeGeometries,scene,'enemy',{focusedEnemyLimbStudy:true});
  try{
   let geometry=null,position=null;
   for(const reduced of [false,true])for(const t of [0,.25,.75,1,.1]){
    const x=seekFixture(a,t,reduced),y=seekFixture(b,t,reduced);assert.deepEqual({...y,id:x.id},x);
    r.update(x,{reduced,accents:true});s.update(y,{reduced,accents:true});r.root.updateMatrixWorld(true);s.root.updateMatrixWorld(true);
    const p=all(r),q=all(s).filter(o=>o.name!=='focused-enemy-limbs'),m=s.root.getObjectByName('focused-enemy-limbs');
    assert.ok(m.visible);assert.equal(p.length,q.length);assert.equal(m.geometry.index.count/3,144);
    if(!geometry){geometry=m.geometry;position=m.geometry.attributes.position;}
    assert.equal(m.geometry,geometry);assert.equal(m.geometry.attributes.position,position);assert.ok(position.array.every(Number.isFinite));
    assert.ok(m.geometry.boundingBox.min.y>=0);
    let replaced=0;
    for(let j=0;j<p.length;j++){
     assert.deepEqual(p[j].matrixWorld.elements,q[j].matrixWorld.elements);
     assert.deepEqual(p[j].geometry.attributes.position.array,q[j].geometry.attributes.position.array);
     if(p[j].visible&&!q[j].visible)replaced++;else assert.equal(p[j].visible,q[j].visible);
    }
    assert.equal(replaced,6);
   }
  }finally{r.dispose();s.dispose();}
 }
 assert.equal(scene.children.length,0);
});
