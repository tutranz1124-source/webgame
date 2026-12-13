import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as a from './bridgebound-warrior-art.mjs';
import * as b from './bridgebound-warrior-art-baseline.mjs';
test('C16 armor material refinement preserves every geometry attribute except pigment',()=>{
 for(const tier of ['initiate','adept','master']){
  const variants=[...['helmet','chest','pauldron','boot','greave','vambrace','cuisses'].map(part=>[a.createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier}),b.createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier})]),...[-1,1].map(side=>[a.createWarGauntletGeometry(THREE,mergeGeometries,{tier,side}),b.createWarGauntletGeometry(THREE,mergeGeometries,{tier,side})])];
  try{for(const [x,y] of variants){for(const k of ['position','normal','uv'])assert.deepEqual(x.attributes[k].array,y.attributes[k].array);assert.notDeepEqual(x.attributes.color.array,y.attributes.color.array);assert.ok(x.attributes.color.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.deepEqual(x.boundingBox.min.toArray(),y.boundingBox.min.toArray());assert.deepEqual(x.boundingBox.max.toArray(),y.boundingBox.max.toArray());}}
  finally{for(const [x,y] of variants){x.dispose();y.dispose();}}
 }
 const m=a.createBridgeboundEquipmentMaterial(THREE),n=b.createBridgeboundEquipmentMaterial(THREE);
 try{assert.equal(m.vertexColors,true);assert.equal(m.emissive.getHex(),0);assert.ok(m.metalness<n.metalness&&m.metalness>.4);assert.equal(m.transparent,false);}finally{m.dispose();n.dispose();}
});
