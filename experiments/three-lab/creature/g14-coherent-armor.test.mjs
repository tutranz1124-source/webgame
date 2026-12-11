import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidCoherentArmorGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('matched coherent armor gallery renders same pose and budget with pigmented limbs and forged hand',()=>{
 const rows=humanoidCoherentArmorGalleryFixtures(),all=previewFixtures();assert.equal(rows.length,8);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 const scene=new THREE.Scene(),inspect=rig=>{const a=[];rig.root.traverseVisible(o=>{if(o.isMesh)a.push(o);});return a;};
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1],r=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(a)}),s=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(b)});
  try{
   for(const time of [0,.5,1]){
    const x=seekFixture(a,time,true),y=seekFixture(b,time,true);assert.deepEqual({...y,id:x.id},x);
    r.update(x,{reduced:true,accents:true});s.update(y,{reduced:true,accents:true});
    const p=inspect(r),q=inspect(s);assert.equal(p.length,q.length);
    const tris=z=>z.reduce((sum,o)=>sum+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0);assert.equal(tris(p),tris(q));
    const colored=q.filter((o,j)=>!p[j].geometry.attributes.color&&o.geometry.attributes.color);
    assert.equal(colored.length,4);assert.ok(colored.every(o=>o.material.vertexColors));
    assert.equal(new Set(colored.map(o=>o.material)).size,1);
    assert.ok(colored.every(o=>o.material.color.getHex()===0xffffff));
    for(let j=0;j<p.length;j++){
     assert.deepEqual(p[j].position.toArray(),q[j].position.toArray());assert.deepEqual(p[j].scale.toArray(),q[j].scale.toArray());
     if(p[j].geometry.index?.count===2160){assert.notDeepEqual(p[j].geometry.attributes.position.array,q[j].geometry.attributes.position.array);}
     else assert.deepEqual(p[j].geometry.attributes.position.array,q[j].geometry.attributes.position.array);
    }
   }
  }finally{r.dispose();s.dispose();}
 }
 assert.equal(scene.children.length,0);
});

test('coherent pigment survives repeated mutation sync, rewind and opt-out isolation',()=>{
 const base=humanoidCoherentArmorGalleryFixtures().find(f=>f.id==='g14-coherent-bioelectric-r1-coherent');
 const scene=new THREE.Scene(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(base)});
 const control=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions({...base,heroCoherentArmor:false})});
 try{
  let limbs=null,material=null;
  for(const [time,progression] of [[0,{}],[.5,{slappy:5}],[1,{slappy:5,acidTrail:3}],[.25,{}],[2,{wiring:3}]]){
   const f={...base,progression},sample=seekFixture(f,time,true);
   rig.update(sample,{reduced:true,accents:true});control.update(sample,{reduced:true,accents:true});
   if(!limbs){
    const a=[],b=[];rig.root.traverseVisible(o=>{if(o.isMesh)a.push(o)});control.root.traverseVisible(o=>{if(o.isMesh)b.push(o)});
    limbs=a.filter((o,i)=>o.geometry.attributes.color&&!b[i].geometry.attributes.color);
    assert.equal(limbs.length,4);material=limbs[0].material;
   }
   for(const mesh of limbs){assert.equal(mesh.material,material);assert.equal(mesh.material.vertexColors,true);assert.equal(mesh.material.color.getHex(),0xffffff);}
   const ordinary=[];control.root.traverseVisible(o=>{if(o.isMesh)ordinary.push(o)});
   assert.ok(ordinary.every(o=>o.material!==material));
  }
 }finally{rig.dispose();control.dispose();}
 assert.equal(scene.children.length,0);
});
