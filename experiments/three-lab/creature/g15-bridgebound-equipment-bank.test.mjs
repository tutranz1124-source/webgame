import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {bridgeboundWarriorGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('G15 equipment bank shares bounded geometry, keeps leases alive and disposes exactly once',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries);
 assert.deepEqual(bank.stats(),{tiers:0,geometries:0,materials:0,leases:0,disposed:false});
 assert.throws(()=>bank.acquire('invalid'),RangeError);
 const a=bank.acquire(),b=bank.acquire('initiate'),c=bank.acquire('master');
 assert.equal(a.bundle,b.bundle);assert.notEqual(a.bundle,c.bundle);
 assert.equal(a.bundle.material,c.bundle.material);assert.equal(a.bundle.lining,c.bundle.lining);
 assert.equal(Object.keys(a.bundle.geometries).length,9);
 assert.notEqual(a.bundle.geometries.leftGauntlet,a.bundle.geometries.rightGauntlet);
 let disposed=0;
 for(const g of [...Object.values(a.bundle.geometries),...Object.values(c.bundle.geometries),a.bundle.material,a.bundle.lining])g.addEventListener('dispose',()=>disposed++);
 assert.throws(()=>bank.dispose(),/leases/);assert.equal(disposed,0);
 a.release();a.release();assert.equal(bank.stats().leases,2);assert.throws(()=>bank.dispose(),/leases/);
 b.release();c.release();
 const d=bank.acquire('master');assert.equal(d.bundle,c.bundle);d.release();
 assert.deepEqual(bank.stats(),{tiers:2,geometries:18,materials:2,leases:0,disposed:false});
 bank.dispose();bank.dispose();assert.equal(disposed,20);
 assert.deepEqual(bank.stats(),{tiers:0,geometries:0,materials:0,leases:0,disposed:true});
 assert.throws(()=>bank.acquire(),/disposed/);
});
test('G15 two real preview warriors borrow one tier without premature disposal',()=>{
 const scene=new THREE.Scene(),bank=createBridgeboundEquipmentBank(THREE,mergeGeometries),row=bridgeboundWarriorGalleryFixtures()[0];
 const make=()=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(row),bridgeboundEquipmentBank:bank});
 const a=make(),b=make();let disposed=0;
 try{
  const sample=seekFixture(row,.5,true);a.update(sample,{reduced:true});b.update(sample,{reduced:true});
  const x=a.root.getObjectByName('g15-gauntlet-left'),y=b.root.getObjectByName('g15-gauntlet-left');
  assert.notEqual(x,y);assert.equal(x.geometry,y.geometry);assert.equal(x.material,y.material);
  x.geometry.addEventListener('dispose',()=>disposed++);
  assert.equal(bank.stats().leases,2);assert.equal(bank.stats().geometries,9);
  a.dispose();assert.equal(scene.children.length,1);assert.equal(disposed,0);assert.equal(bank.stats().leases,1);
  b.update(seekFixture(row,1,true),{reduced:true});assert.equal(y.geometry,x.geometry);
 }finally{a.dispose();b.dispose();bank.dispose();}
 assert.equal(scene.children.length,0);assert.equal(disposed,1);
});
