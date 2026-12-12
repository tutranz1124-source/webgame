import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
test('C13 active sole preserves solved contact while ingress retains original grip',()=>{
 const m=createBridgeboundCrawler(THREE,mergeGeometries),v=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
 try{
  for(const scale of [.55,.65,.8])for(const yaw of [0,Math.PI/3,Math.PI])for(const lift of [0,.4,2]){
   const row=x=>({root:[x,16,600],joint:[x+10,2+lift,605],end:[x,lift,610]});
   const frame={root:[600,0,600],yaw,pitch:.2,scale,arms:[row(605),row(595)],legs:[row(607),row(593),row(604),row(596)]};
   assert.ok(m.update({...frame,state:'land'}));m.root.updateMatrixWorld(true);
   const foot=m.root.getObjectByName('crawler-leg-0-end'),hand=m.root.getObjectByName('crawler-arm-0-end');
   const original=foot.geometry,originalQ=foot.quaternion.clone(),handQ=hand.quaternion.clone();
   const endpoint=foot.getWorldPosition(new THREE.Vector3());
   assert.ok(m.update({...frame,phase:'move'}));m.root.updateMatrixWorld(true);
   assert.notEqual(foot.geometry,original);assert.equal(hand.geometry,original);assert.ok(hand.quaternion.angleTo(handQ)<1e-7);
   assert.ok(foot.getWorldPosition(v).distanceTo(endpoint)<1e-8);
   assert.ok(v.distanceTo(new THREE.Vector3(...frame.legs[0].end))<1e-8);
   assert.ok(up.clone().applyQuaternion(foot.getWorldQuaternion(new THREE.Quaternion())).distanceTo(up)<1e-8);
   const pos=foot.geometry.attributes.position;
   let min=Infinity,max=-Infinity;
   for(let j=0;j<pos.count;j++){v.fromBufferAttribute(pos,j).applyMatrix4(foot.matrixWorld);min=Math.min(min,v.y);max=Math.max(max,v.y);}
   assert.ok(Math.abs(min-lift)<1e-7);assert.ok(max>min);
   assert.ok(m.update({...frame,state:'land',phase:'move'}));assert.equal(foot.geometry,original);assert.ok(foot.quaternion.angleTo(originalQ)<1e-7);
   assert.ok(m.update(frame));assert.equal(foot.geometry,original);
  }
 }finally{m.dispose();}
});
