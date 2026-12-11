import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createFocusedEnemyBank} from './focused-enemy-art.mjs';
import {createFocusedEnemyVisual} from './focused-enemy-visual.mjs';
const opts={enabled:true,critical:false,batchSafe:true};
function fixture(kind='biter'){
 const root=new THREE.Group(),body=new THREE.Group(),leg=new THREE.Group(),hidden=new THREE.Group(),shadow=new THREE.Group(),warning={root:new THREE.Group()};
 root.add(body,leg,hidden,shadow);hidden.visible=false;return {root,body,leg,hidden,shadow,warning,visualKind:kind};
}
test('native focused visual preserves root, accepted body pose, shadow, warning and exact legacy visibility',()=>{
 const a=fixture(),bank=createFocusedEnemyBank({THREE,mergeGeometries}),v=createFocusedEnemyVisual({THREE,actor:a,bank,legacyRoots:[a.body,a.leg,a.hidden]});
 a.root.position.set(300,0,600);a.root.rotation.y=.8;a.root.scale.setScalar(1.2);a.body.position.set(1,2,-1);a.body.rotation.set(.03,0,.02);a.body.scale.set(.95,1.1,1);
 try{
  a.body.updateMatrix();const before=a.body.matrix.toArray(),rootBefore=[...a.root.position.toArray(),...a.root.quaternion.toArray(),...a.root.scale.toArray()];
  assert.equal(v.apply({}).mode,'legacy');const row=v.apply(opts);assert.equal(row.mode,'focused');assert.ok(row.triangles<=200);
  const mesh=a.root.getObjectByName('focused-enemy-visual');assert.ok(mesh.visible);assert.equal(a.body.visible,false);assert.equal(a.leg.visible,false);assert.equal(a.hidden.visible,false);assert.equal(a.shadow.visible,true);assert.equal(a.warning.root.visible,true);
  assert.deepEqual(a.body.matrix.toArray(),before);assert.deepEqual(mesh.matrix.toArray(),before.map((x,i)=>i===13?x+row.localFloorLift:x));assert.deepEqual([...a.root.position.toArray(),...a.root.quaternion.toArray(),...a.root.scale.toArray()],rootBefore);
  v.prepare();assert.equal(mesh.visible,false);assert.equal(a.body.visible,true);assert.equal(a.leg.visible,true);assert.equal(a.hidden.visible,false);
  a.leg.visible=false;v.apply(opts);assert.equal(v.apply({...opts,critical:true}).mode,'legacy');assert.equal(a.leg.visible,false);assert.equal(a.body.visible,true);
  assert.equal(v.apply({...opts,batchSafe:false}).mode,'legacy');
  a.body.position.y=-100;assert.equal(v.apply(opts).reason,'floor');assert.equal(a.body.visible,true);
  a.body.position.y=2;assert.equal(v.apply(opts).mode,'focused');const g=mesh.geometry,m=mesh.material;let disposed=0;g.addEventListener('dispose',()=>disposed++);m.addEventListener('dispose',()=>disposed++);
  v.dispose();v.dispose();assert.equal(a.root.children.length,4);assert.equal(a.body.visible,true);assert.equal(disposed,0);bank.dispose();assert.equal(disposed,2);
 }finally{v.dispose();bank.dispose();}
});
test('native focused visual rejects protected nodes and unsupported bosses; reuse clears old flags',()=>{
 const a=fixture('professor'),bank=createFocusedEnemyBank({THREE,mergeGeometries});
 assert.throws(()=>createFocusedEnemyVisual({THREE,actor:a,bank,legacyRoots:[a.body,a.shadow]}));
 assert.throws(()=>createFocusedEnemyVisual({THREE,actor:a,bank,legacyRoots:[a.body,a.leg],protectedRoots:[a.leg]}));
 const v=createFocusedEnemyVisual({THREE,actor:a,bank,legacyRoots:[a.body,a.leg]});
 try{assert.equal(v.apply(opts).reason,'unsupported-kind');assert.equal(a.root.children.length,4);v.reset();assert.equal(a.body.visible,true);}finally{v.dispose();bank.dispose();}
});
