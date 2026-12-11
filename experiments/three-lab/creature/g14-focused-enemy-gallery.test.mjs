import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {focusedEnemyLimbGalleryFixtures,previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const all=rig=>{const a=[];rig.root.traverse(o=>{if(o.isMesh)a.push(o)});return a;};
test('matched enemy gallery keeps actual sampled body, face and hand poses with one lightweight limb mesh',()=>{
 const rows=focusedEnemyLimbGalleryFixtures(),fixtures=previewFixtures(),scene=new THREE.Scene();
 assert.equal(rows.length,10);assert.equal(new Set(fixtures.map(f=>f.id)).size,fixtures.length);
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1],r=createPreviewRig(THREE,mergeGeometries,scene,a.kind),s=createPreviewRig(THREE,mergeGeometries,scene,b.kind,{focusedEnemyLimbStudy:true});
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

test('gallery phase evidence requires distinct charger poses and no invented ordinary windup',()=>{
 const rows=focusedEnemyLimbGalleryFixtures().filter(f=>!f.focusedEnemyLimbStudy);
 assert.deepEqual(rows.filter(f=>f.kind==='enemy').map(f=>f.mode),['idle']);
 const charger=rows.filter(f=>f.kind==='biter');
 assert.deepEqual(charger.map(f=>f.mode),['idle','windup','charge','recovery']);
 for(const t of [.25,1]){
  const normal=charger.map(f=>seekFixture(f,t,false).visual.pose);
  assert.equal(new Set(normal.map(p=>JSON.stringify(p))).size,4);
  assert.ok(normal[1].pitch<normal[0].pitch);
  assert.ok(normal[2].armForward>normal[0].armForward);
  assert.ok(normal[3].pitch>normal[0].pitch);
  // Reduced motion deliberately collapses these exaggerated phase poses.
  assert.equal(new Set(charger.map(f=>JSON.stringify(seekFixture(f,t,true).visual.pose))).size,1);
 }
});
