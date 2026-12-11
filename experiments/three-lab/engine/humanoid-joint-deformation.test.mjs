import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOrganicLimb} from '../creature/organic-limb.mjs';
import {humanoidJointDeformationEnabled,inspectVertexFloor,jointRingError} from './humanoid-joint-deformation.mjs';
test('joint deformation is explicitly gated',()=>{
 const p=new URLSearchParams('humanoidJointDeformation=1');assert.equal(humanoidJointDeformationEnabled(p,true,true),true);assert.equal(humanoidJointDeformationEnabled(p,false,true),false);assert.equal(humanoidJointDeformationEnabled(p,true,false),false);assert.equal(humanoidJointDeformationEnabled(new URLSearchParams(),true,true),false);
});
test('actual tube ring follows authored joint and floor inspector composes body-local matrix without mutation',()=>{
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);body.position.set(3,16,-2);body.rotation.set(.1,0,.2);body.scale.set(1.1,.9,1.05);
 const material=new THREE.MeshStandardMaterial(),limb=createOrganicLimb(THREE,body,material,4,8);
 const points=[[10,32,0],[17,22,1],[16,16,2],[15,10,4]];
 limb.update(points,{type:'arm',kind:'player'});const old=jointRingError(limb.mesh,points[1],8);assert.ok(old>.01);
 limb.update(points,{type:'arm',kind:'player',preserveJointCenters:true});assert.ok(jointRingError(limb.mesh,points[1],8)<1e-5);
 const before=body.matrix.toArray(),q=inspectVertexFloor(THREE,root,limb.mesh);assert.deepEqual(body.matrix.toArray(),before);
 root.updateMatrixWorld(true);const p=limb.mesh.geometry.attributes.position,v=new THREE.Vector3();let expected=Infinity;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(limb.mesh.matrixWorld);expected=Math.min(expected,v.y);}
 assert.ok(Math.abs(q.minY-expected)<1e-8);assert.equal(q.vertices,p.count);limb.mesh.visible=false;assert.equal(inspectVertexFloor(THREE,root,limb.mesh),null);
 limb.dispose();material.dispose();
});
