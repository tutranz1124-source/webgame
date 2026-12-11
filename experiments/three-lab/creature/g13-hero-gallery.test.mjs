import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {heroFormGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {createSkinTextureBank} from './skin-textures.mjs';

test('G13 gallery isolates four matched body forms at base and three installed ranks',()=>{
 const rows=heroFormGalleryFixtures(),all=previewFixtures();
 assert.equal(rows.length,16);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 for(const rank of ['base',1,3,5]){
  const group=rows.filter(f=>f.id.endsWith('-'+rank));
  assert.equal(group.length,4);
  const samples=group.map(f=>seekFixture(f,1,true));
  for(let i=0;i<group.length;i++){
   const f=group[i],s=samples[i];
   assert.ok(all.some(x=>x.id===f.id));assert.equal(f.mode,'idle');
   assert.deepEqual(heroStudyRigOptions(f),{heroDetail:true,heroForm:f.heroForm,heroMaterials:true});
   assert.deepEqual(s.progression,rank==='base'?{}:{chitinBlades:rank,bioelectricHorn:rank});
   assert.equal(s.artCues,null);assert.deepEqual(s.visual,samples[0].visual);
   assert.deepEqual(s.coreScale,samples[0].coreScale);
   assert.deepEqual(s.chitinBladeReview,samples[0].chitinBladeReview);
   if(rank!=='base')assert.equal(s.chitinBladeReview.length,rank===1?2:rank===3?3:4);
   assert.deepEqual(s,seekFixture(f,1,true));
  }
 }
 assert.deepEqual(heroStudyRigOptions(all[0]),{});
 assert.deepEqual(heroStudyRigOptions({kind:'enemy',heroStudy:true}),{});
});
test('native G13 gallery compares actual meshes at unchanged visible triangle budget',()=>{
 const scene=new THREE.Scene(),bank=createSkinTextureBank(THREE,256),maps=bank.materialParams();
 const rows=heroFormGalleryFixtures(),mapDisposals=new Map(Object.values(maps).map(m=>[m,0]));
 for(const m of mapDisposals.keys())m.addEventListener('dispose',()=>mapDisposals.set(m,mapDisposals.get(m)+1));
 const inspect=root=>{
  let count=0,triangles=0,core=null,mapped=0;
  root.traverseVisible(o=>{
   if(!o.isMesh)return;count++;
   const g=o.geometry,p=g.attributes.position;
   triangles+=(g.index?.count??p.count)/3;
   assert.ok(p.array.every(Number.isFinite));
   if(o.material.map){assert.equal(o.material.map,maps.map);mapped++;}
   if(p.count===1617&&g.index?.count/3===2976)core=p.array.slice();
  });
  assert.ok(core&&mapped>0);
  return {count,triangles,core};
 };
 try{
  for(const rank of ['base',1,3,5]){
   let baseline=null;
   for(const f of rows.filter(x=>x.id.endsWith('-'+rank))){
    const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f),chitinArt:!!f.chitinArt,skinTextures:bank,regionalTextures:true,limbTextures:true});
    try{
     rig.update(seekFixture(f,1,true),{reduced:true,accents:true});
     const a=inspect(rig.root);
     if(!baseline)baseline=a;
     else{assert.equal(a.count,baseline.count);assert.equal(a.triangles,baseline.triangles);assert.notDeepEqual(a.core,baseline.core);}
    }finally{rig.dispose();}
    assert.equal(scene.children.length,0);assert.ok([...mapDisposals.values()].every(v=>v===0));
   }
  }
 }finally{bank.dispose();}
 assert.ok([...mapDisposals.values()].every(v=>v===1));
});
