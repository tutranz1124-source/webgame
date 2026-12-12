import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fitPreviewCamera} from '../../../bridgebound/preview-stage.mjs';
test('preview framing contains full model across portrait, landscape and orbit',()=>{
  const box=new THREE.Box3(new THREE.Vector3(-2,0,-1),new THREE.Vector3(2,7,1));
  const camera=new THREE.PerspectiveCamera();
  for(const aspect of [.4,.65,1,1.8,3]){
    for(const yaw of [0,.8,1.6,3.14,4.7]){
      const distance=fitPreviewCamera(camera,box,aspect,yaw);
      assert.ok(distance>0&&camera.near>0&&camera.far>camera.near);
      for(const x of [-2,2])for(const y of [0,7])for(const z of [-1,1]){
        const p=new THREE.Vector3(x,y,z).project(camera);
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,JSON.stringify({aspect,yaw,p}));
      }
    }
  }
});
test('invalid framing inputs fail instead of corrupting the camera',()=>{
  const camera=new THREE.PerspectiveCamera();
  const box=new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1));
  for(const aspect of [0,-1,NaN,Infinity])assert.throws(()=>fitPreviewCamera(camera,box,aspect),RangeError);
  assert.throws(()=>fitPreviewCamera(camera,new THREE.Box3(),1),RangeError);
  assert.throws(()=>fitPreviewCamera(camera,box,1,NaN),RangeError);
  assert.throws(()=>fitPreviewCamera(camera,new THREE.Box3(new THREE.Vector3(),new THREE.Vector3()),1),RangeError);
});
