import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createEquipmentModel} from '../../../bridgebound/equipment-model.mjs';
test('actual C02 pair, shared material, bounded model and exactly-once disposal',()=>{
  const model=createEquipmentModel(THREE);
  const [left,right]=model.object.children;
  assert.equal(model.object.children.length,2);
  assert.equal(left.name,'left-gauntlet');assert.equal(right.name,'right-gauntlet');
  assert.ok(left.isMesh&&right.isMesh&&left.geometry!==right.geometry);
  assert.equal(left.material,right.material);
  assert.ok(left.geometry.getAttribute('color').count>0&&right.geometry.getAttribute('color').count>0);
  const l=new THREE.Box3().setFromObject(left),r=new THREE.Box3().setFromObject(right);
  assert.ok(l.max.x<r.min.x);
  let released=0;for(const resource of [left.geometry,right.geometry,left.material])resource.addEventListener('dispose',()=>released++);
  model.dispose();model.dispose();
  assert.equal(released,3);assert.equal(model.object.children.length,0);
});
