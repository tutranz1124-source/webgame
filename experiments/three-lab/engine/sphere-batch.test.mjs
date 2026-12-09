import test from 'node:test';
import assert from 'node:assert/strict';
import {createSphereBatch} from './sphere-batch.mjs';

function harness(initialCapacity = 2) {
  const meshes = [], active = new Set();
  class Matrix4 {
    makeScale(...scale) { this.scale = scale; return this; }
    setPosition(...position) { this.position = position; return this; }
  }
  class InstancedMesh {
    constructor(geometry, material, capacity) {
      Object.assign(this, {geometry, material, capacity, count:capacity, matrices:[], disposed:0});
      this.instanceMatrix = {setUsage: usage => { this.usage = usage; }};
      meshes.push(this);
    }
    setMatrixAt(index, matrix) {
      assert.ok(index < this.capacity);
      this.matrices[index] = {scale:[...matrix.scale], position:[...matrix.position]};
    }
    dispose() { this.disposed++; }
  }
  const geometry = {}, material = {};
  const scene = {add: m => active.add(m), remove: m => active.delete(m)};
  const batch = createSphereBatch({THREE:{Matrix4,InstancedMesh,DynamicDrawUsage:42},scene,geometry,material,height:12,size:2.8,initialCapacity});
  return {batch,meshes,active,geometry,material};
}
const items = n => Object.freeze(Array.from({length:n},(_,id)=>Object.freeze({id,x:id+1,y:id+2})));
test('empty sync is lazy, nonempty preserves scale, world coordinates and material',()=>{
  const h=harness(); h.batch.sync([]); assert.equal(h.meshes.length,0);
  h.batch.sync(items(2)); const m=h.meshes[0];
  assert.equal(m.count,2); assert.equal(m.visible,true); assert.equal(m.frustumCulled,false); assert.equal(m.usage,42);
  assert.equal(m.geometry,h.geometry); assert.equal(m.material,h.material); assert.equal(m.instanceMatrix.needsUpdate,true);
  assert.deepEqual(m.matrices,[{scale:[2.8,2.8,2.8],position:[1,12,2]},{scale:[2.8,2.8,2.8],position:[2,12,3]}]);
});
test('growth never truncates and disposes only replaced instance mesh',()=>{
  const h=harness(); h.batch.sync(items(2)); h.batch.sync(items(9));
  assert.equal(h.meshes.length,2); assert.equal(h.meshes[0].disposed,1); assert.equal(h.active.size,1);
  const m=h.meshes[1]; assert.equal(m.capacity,16); assert.equal(m.count,9); assert.deepEqual(m.matrices[8].position,[9,12,10]);
  assert.equal(m.geometry,h.geometry); assert.equal(m.material,h.material);
});
test('shrink, reorder and ID reuse only render current input',()=>{
  const h=harness(); h.batch.sync(items(2)); h.batch.sync([{id:0,x:100,y:200}]);
  assert.equal(h.meshes.length,1); assert.equal(h.meshes[0].count,1); assert.deepEqual(h.meshes[0].matrices[0].position,[100,12,200]);
});
test('clear and empty sync hide instances; restart reuses allocation',()=>{
  const h=harness(); h.batch.sync(items(2)); h.batch.clear(); assert.equal(h.meshes[0].count,0); assert.equal(h.meshes[0].visible,false);
  h.batch.sync(items(1)); assert.equal(h.meshes.length,1); assert.equal(h.meshes[0].visible,true);
  h.batch.sync([]); assert.equal(h.meshes[0].count,0); assert.equal(h.meshes[0].visible,false);
});
test('dispose is idempotent and supports rebuilding',()=>{
  const h=harness(); h.batch.sync(items(1)); h.batch.dispose(); h.batch.dispose(); assert.equal(h.active.size,0); assert.equal(h.meshes[0].disposed,1);
  h.batch.sync(items(1)); assert.equal(h.active.size,1); assert.equal(h.meshes.length,2);
});
test('invalid initial capacity is rejected',()=>{assert.throws(()=>harness(0),RangeError); assert.throws(()=>harness(1.5),RangeError);});
test('filter compacts frozen input in order and forwards world sphere bounds',()=>{
  const h=harness(),input=items(5),seen=[];
  const count=h.batch.sync(input,(x,y,z,r)=>{seen.push([x,y,z,r]);return x%2===1;});
  assert.equal(count,3);assert.equal(h.meshes[0].count,3);assert.equal(h.meshes[0].capacity,4);
  assert.deepEqual(seen,input.map(i=>[i.x,12,i.y,2.8]));
  assert.deepEqual(h.meshes[0].matrices.slice(0,3).map(m=>m.position),[[1,12,2],[3,12,4],[5,12,6]]);
  assert.equal(input.length,5);
});
test('all culled is lazy or hidden, reentry reuses and rewrites buffer',()=>{
  const h=harness(),input=items(8);assert.equal(h.batch.sync(input,()=>false),0);assert.equal(h.meshes.length,0);
  assert.equal(h.batch.sync(input,x=>x===8),1);const m=h.meshes[0];assert.equal(m.capacity,2);
  assert.equal(h.batch.sync(input,()=>false),0);assert.equal(m.visible,false);assert.equal(m.count,0);
  assert.equal(h.batch.sync(input,x=>x===2),1);assert.equal(h.meshes.length,1);assert.equal(m.visible,true);assert.deepEqual(m.matrices[0].position,[2,12,3]);
});
test('unfiltered mode restores every instance after filtering and grows as needed',()=>{
  const h=harness(),input=items(9);h.batch.sync(input,x=>x===1);
  assert.equal(h.batch.sync(input),9);assert.equal(h.meshes[0].disposed,1);assert.equal(h.meshes[1].count,9);assert.deepEqual(h.meshes[1].matrices[8].position,[9,12,10]);
});
