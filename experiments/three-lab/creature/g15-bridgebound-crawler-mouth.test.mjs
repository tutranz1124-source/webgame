import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
const row=x=>({root:[x,16,600],joint:[x,8,605],end:[x,0,610]});
const frame={root:[600,0,600],yaw:0,pitch:0,scale:.65,arms:[row(605),row(595)],legs:[row(607),row(593),row(604),row(596)]};
const name=(a,n)=>a.root.getObjectByName(n);
const center=(m)=>new THREE.Box3().setFromObject(m,true).getCenter(new THREE.Vector3());
test('C12 explicit mouth aperture is bounded, independent and resets to exact C08 neutral',()=>{
 const a=createBridgeboundCrawler(THREE,mergeGeometries),b=createBridgeboundCrawler(THREE,mergeGeometries);
 const scene=new THREE.Scene();scene.add(a.root,b.root);
 let disposal=0;
 try{
  assert.ok(a.update(frame));assert.ok(b.update(frame));scene.updateMatrixWorld(true);
  const jaw=name(a,'crawler-jaw'),neutral=name(a,'crawler-teeth'),basePos=jaw.position.toArray(),baseScale=jaw.scale.toArray();
  assert.equal(name(a,'crawler-articulated-mouth'),undefined);
  const before=JSON.stringify(frame),limb=name(a,'crawler-leg-0-end').getWorldPosition(new THREE.Vector3());
  const top=jaw.position.y+jaw.scale.y;
  assert.ok(a.update({...frame,jawOpen:.25}));scene.updateMatrixWorld(true);
  const rig=name(a,'crawler-articulated-mouth'),hinge=name(a,'crawler-lower-hinge'),upper=name(a,'crawler-upper-teeth'),lower=name(a,'crawler-lower-teeth');
  assert.equal(neutral.visible,false);assert.equal(rig.visible,true);
  const u=center(upper),l=center(lower);assert.ok(Math.abs(hinge.rotation.x-.1375)<1e-10);
  assert.ok(a.update({...frame,jawOpen:1}));scene.updateMatrixWorld(true);
  assert.ok(center(upper).distanceTo(u)<1e-8);
  assert.ok(center(lower).y<l.y);assert.ok(hinge.rotation.x<=.55);
  assert.ok(Math.abs(jaw.position.y+jaw.scale.y-top)<1e-8);
  assert.ok(name(a,'crawler-leg-0-end').getWorldPosition(new THREE.Vector3()).distanceTo(limb)<1e-8);
  for(const m of [upper,lower]){const p=m.geometry.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++)assert.ok(v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray().every(Number.isFinite));m.geometry.addEventListener('dispose',()=>disposal++);}
  assert.equal(name(b,'crawler-articulated-mouth'),undefined);assert.equal(name(b,'crawler-teeth').visible,true);
  for(const value of [0,undefined,NaN,Infinity,-1,2,'1']){
   assert.ok(a.update({...frame,jawOpen:value}));assert.equal(rig.visible,false);assert.equal(neutral.visible,true);
   assert.deepEqual(jaw.position.toArray(),basePos);assert.deepEqual(jaw.scale.toArray(),baseScale);
  }
  assert.ok(a.update({...frame,jawOpen:1}));assert.equal(name(a,'crawler-articulated-mouth'),rig);
  assert.equal(a.update(null),false);assert.equal(a.root.visible,false);
  assert.ok(a.update(frame));assert.equal(rig.visible,false);assert.equal(JSON.stringify(frame),before);
 }finally{a.dispose();a.dispose();b.dispose();}
 assert.equal(disposal,2);assert.equal(scene.children.length,0);
});
