import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as a from './bridgebound-warrior-art.mjs';
import * as b from './bridgebound-warrior-art-baseline.mjs';
test('C17 shaped armor is finite, bounded and keeps hands and lower limbs unchanged',()=>{
 const shaped=['helmet','chest','pauldron'];
 for(const tier of ['initiate','adept','master']){
  const cases=[...['helmet','chest','pauldron','boot','greave','vambrace','cuisses'].map(part=>({part,make:m=>m.createWarriorArmorGeometry(THREE,mergeGeometries,part,{tier})})),...[-1,1].map(side=>({part:'gauntlet',make:m=>m.createWarGauntletGeometry(THREE,mergeGeometries,{side,tier})}))];
  for(const {part,make} of cases){
   const x=make(a),y=make(b);
   try{
    for(const k of ['position','normal','uv','color'])assert.ok(x.attributes[k].array.every(Number.isFinite));
    assert.ok(x.attributes.color.array.every(v=>v>=0&&v<=1));
    if(shaped.includes(part)){
     assert.notDeepEqual(x.attributes.position.array,y.attributes.position.array);
     assert.ok(x.attributes.position.count<=y.attributes.position.count*1.7);
     for(const axis of ['x','y','z']){
      assert.ok(x.boundingBox.min[axis]>=y.boundingBox.min[axis]-.015,part+' '+axis+' min');
      assert.ok(x.boundingBox.max[axis]<=y.boundingBox.max[axis]+.015,part+' '+axis+' max');
     }
    }else for(const k of ['position','normal','uv','color'])assert.deepEqual(x.attributes[k].array,y.attributes[k].array);
   }finally{x.dispose();y.dispose();}
  }
 }
 const m=a.createBridgeboundEquipmentMaterial(THREE),n=b.createBridgeboundEquipmentMaterial(THREE);
 try{for(const key of ['metalness','roughness','vertexColors','opacity','transparent'])assert.equal(m[key],n[key]);}
 finally{m.dispose();n.dispose();}
});
