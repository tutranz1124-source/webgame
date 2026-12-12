import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createWarGauntletGeometry,createWarriorArmorGeometry,createBridgeboundEquipmentMaterial,WAR_GAUNTLET_ART} from './bridgebound-warrior-art.mjs';
import {bridgeboundWarriorGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const tiers=['initiate','adept','master'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,JSON.stringify({a,b}));
const check=g=>{
 assert.ok(g.boundingBox&&!g.boundingBox.isEmpty());assert.ok(g.boundingSphere.radius>0);
 for(const key of ['position','normal','color','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite),key);
 assert.ok(g.attributes.color.array.every(v=>v>=0&&v<=1));
 assert.ok(g.attributes.position.count/3<2200);
};
test('G15 forged gauntlets mirror each other, stay within wrist envelope and refine without altering attachment',()=>{
 let last=0;
 for(const tier of tiers){
  const a=createWarGauntletGeometry(THREE,mergeGeometries,{side:-1,tier}),b=createWarGauntletGeometry(THREE,mergeGeometries,{side:1,tier});
  try{
   check(a);check(b);assert.equal(a.attributes.position.count,b.attributes.position.count);
   assert.ok(a.attributes.position.count>last);last=a.attributes.position.count;
   near(a.boundingBox.min.x,-b.boundingBox.max.x);near(a.boundingBox.max.x,-b.boundingBox.min.x);
   near(a.boundingBox.min.y,b.boundingBox.min.y);near(a.boundingBox.max.y,b.boundingBox.max.y);
   assert.ok(a.boundingBox.min.y<-.9&&a.boundingBox.max.y>.6);
   const p=a.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=WAR_GAUNTLET_ART.maxRadius+1e-6);
  }finally{a.dispose();b.dispose();}
 }
 assert.throws(()=>createWarGauntletGeometry(THREE,mergeGeometries,{side:0}),RangeError);
 assert.throws(()=>createWarGauntletGeometry(THREE,mergeGeometries,{tier:'rank99'}),RangeError);
});
test('G15 armor uses finite forged panels and grounded normalized boot soles',()=>{
 for(const tier of tiers)for(const part of ['helmet','chest','pauldron','boot','greave','vambrace','cuisses']){
  const g=createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier});
  try{check(g);if(part==='boot')near(g.boundingBox.min.y,-1);}finally{g.dispose();}
 }
 const mat=createBridgeboundEquipmentMaterial(THREE);try{assert.equal(mat.vertexColors,true);assert.equal(mat.emissive.getHex(),0);assert.ok(mat.metalness>.4);}finally{mat.dispose();}
});
test('G15 equipment gallery attaches actual bilateral weapons and armor on the existing humanoid rig only',()=>{
 const rows=bridgeboundWarriorGalleryFixtures(),all=previewFixtures();assert.equal(rows.length,3);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 const scene=new THREE.Scene();
 for(const row of rows){
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(row)});
  try{
   for(const time of [0,.5,1]){
    rig.update(seekFixture(row,time,true),{reduced:true});rig.root.updateMatrixWorld(true);
    const named=n=>rig.root.getObjectByName(n);for(const n of ['g15-gauntlet-left','g15-gauntlet-right','g15-helmet','g15-breastplate'])assert.ok(named(n)?.visible,n);
    for(const part of ['greave','vambrace','cuisses']){
     const meshes=[];rig.root.traverse(o=>{if(o.name==='g15-'+part)meshes.push(o);});assert.equal(meshes.length,2);
     for(const m of meshes){assert.ok(m.visible);assert.ok(m.matrixWorld.elements.every(Number.isFinite));assert.ok(new THREE.Box3().setFromObject(m,true).min.y>=-1e-5);}
    }
    const boots=[];rig.root.traverse(o=>{if(o.name==='g15-boot')boots.push(o);});
    assert.equal(boots.length,2);
    for(const boot of boots){const box=new THREE.Box3().setFromObject(boot,true);assert.ok(box.min.y>=-1e-5);}
    const l=named('g15-gauntlet-left'),r=named('g15-gauntlet-right');assert.notEqual(l.geometry,r.geometry);assert.ok(l.position.x<r.position.x);
    for(const hand of [l,r]){assert.equal(hand.scale.x,5);assert.ok(hand.quaternion.toArray().every(Number.isFinite));}
   }
  }finally{rig.dispose();}
 }
 assert.equal(scene.children.length,0);
});

test('G15 master rear armor has real extra geometry, not only a recolor',()=>{
 const a=createWarriorArmorGeometry(THREE,mergeGeometries,'chest',{tier:'adept'}),b=createWarriorArmorGeometry(THREE,mergeGeometries,'chest',{tier:'master'});
 try{assert.ok(b.attributes.position.count>a.attributes.position.count);assert.ok(b.boundingBox.min.z<a.boundingBox.min.z);}finally{a.dispose();b.dispose();}
});
