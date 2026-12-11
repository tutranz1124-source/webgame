import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {segmentRadius,sphereEnvelope,rootVertices,armEnvelope,inspectPosedArmPacket} from './humanoid-posed-clearance.mjs';
test('closed segment and sphere envelopes include every finite point',()=>{
 assert.equal(segmentRadius([[1,3,0],[-4,0,0]],[0,0,0],[2,0,0]),4);
 assert.equal(segmentRadius([[0,0,0]],[0,0,0],[0,0,0]),0);
 assert.equal(segmentRadius([[NaN,0,0]],[0,0,0],[0,0,0]),null);
 assert.deepEqual(sphereEnvelope([[-2,0,0],[2,0,0]]),{center:[0,0,0],radius:2});
 const arm={root:[0,0,0],joint:[2,0,0],end:[6,0,0],target:[6,0,0],clamped:false};
 const tube=Array.from({length:8},(_,i)=>Array.from({length:8},()=>[i<2?i:Math.min(6,i),1,0])).flat();
 assert.deepEqual(armEnvelope(tube,[[6,2,0]],arm),{upper:1,forearm:1,hand:2});
 assert.equal(armEnvelope(tube.slice(1),[[6,2,0]],arm),null);
});
test('posed vertices use root-local transforms and preserve matrix state',()=>{
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.position.set(300,20,50);body.position.set(3,4,5);body.scale.set(2,3,4);body.rotation.z=.3;
 const geometry=new THREE.BoxGeometry(2,2,2),material=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(geometry,material);body.add(mesh);mesh.position.set(1,2,3);
 const before=body.matrix.toArray(),points=rootVertices(THREE,root,mesh);assert.deepEqual(body.matrix.toArray(),before);root.updateMatrixWorld(true);
 const inverse=root.matrixWorld.clone().invert(),p=geometry.attributes.position;
 for(let i=0;i<p.count;i++){const expected=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);assert.ok(expected.distanceTo(new THREE.Vector3(...points[i]))<1e-8);}
 body.visible=false;assert.equal(rootVertices(THREE,root,mesh),null);
 assert.equal(inspectPosedArmPacket(THREE,{},null,{mode:'legacy',reason:'attachment'},[]).reason,'attachment');
 geometry.dispose();material.dispose();
});
