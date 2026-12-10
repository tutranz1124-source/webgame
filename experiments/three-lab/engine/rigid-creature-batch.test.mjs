import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRigidCreatureBatch,rigidBatchEnabled,rigidTransform} from './rigid-creature-batch.mjs';
test('batching is explicitly practice-only',()=>{assert.equal(rigidBatchEnabled(new URLSearchParams('rigidBatch=1')),false);assert.equal(rigidBatchEnabled(new URLSearchParams('practice=1&rigidBatch=1')),true);});
test('nonorthogonal, reflected and singular matrices cannot use instanced normals',()=>{assert.equal(rigidTransform(new THREE.Matrix4().makeScale(2,3,4)),true);assert.equal(rigidTransform(new THREE.Matrix4().makeScale(-1,1,1)),false);assert.equal(rigidTransform(new THREE.Matrix4().makeScale(0,1,1)),false);const m=new THREE.Matrix4();m.elements[4]=.4;assert.equal(rigidTransform(m),false);});
function fixture(capacity=4){
 const scene=new THREE.Scene(),geo=new THREE.SphereGeometry(1,8,6),mat=new THREE.MeshStandardMaterial(),camera=new THREE.PerspectiveCamera(60,1,.1,100);camera.position.z=20;camera.lookAt(0,0,0);
 const root=new THREE.Group(),body=new THREE.Group();scene.add(root);root.add(body);root.position.set(1,0,0);body.rotation.y=.3;
 const make=()=>{const mesh=new THREE.Mesh(geo,mat);body.add(mesh);return mesh;};
 const a=make(),b=make();b.position.x=3;b.scale.set(2,1,3);
 const actor={kind:'enemy',visualKind:'enemy',root,rigidParts:[a,b]};
 const batch=createRigidCreatureBatch({THREE,scene,geometry:geo,materials:[mat],capacity});
 return {scene,geo,mat,camera,root,body,a,b,actor,batch,make};
}
test('actual Three world matrices preserved, originals hidden only during submit, shared assets retained',()=>{const f=fixture();let disposed=0;f.geo.addEventListener('dispose',()=>disposed++);f.mat.addEventListener('dispose',()=>disposed++);assert.deepEqual(f.batch.prepare([f.actor],f.camera),{parts:2,draws:1});const mesh=f.scene.children.find(n=>n.isInstancedMesh),m=new THREE.Matrix4();mesh.getMatrixAt(1,m);assert.ok(m.elements.every((v,i)=>Math.abs(v-f.b.matrixWorld.elements[i])<1e-6));assert.equal(f.a.visible,false);assert.equal(f.b.visible,false);f.batch.finish();assert.equal(f.a.visible,true);assert.equal(f.b.visible,true);assert.equal(mesh.visible,false);f.batch.dispose();f.batch.dispose();assert.equal(disposed,0);assert.equal(f.scene.children.includes(mesh),false);f.geo.dispose();f.mat.dispose();});
test('overflow, hidden ancestors, offscreen, child meshes and unknown material retain legacy paths',()=>{const f=fixture(1);const child=f.make(),hidden=f.make(),off=f.make(),foreign=f.make();child.add(new THREE.Group());hidden.visible=false;off.position.x=1000;foreign.material=new THREE.MeshStandardMaterial({transparent:true});f.actor.rigidParts=[f.a,f.b,child,hidden,off,foreign];assert.deepEqual(f.batch.prepare([f.actor],f.camera),{parts:1,draws:1});assert.equal(f.b.visible,true);assert.equal(child.visible,true);assert.equal(hidden.visible,false);assert.equal(off.visible,true);assert.equal(foreign.visible,true);f.batch.finish();f.body.visible=false;assert.deepEqual(f.batch.prepare([f.actor],f.camera),{parts:0,draws:0});f.batch.finish();f.body.visible=true;f.actor.visualKind='professor';assert.equal(f.batch.prepare([f.actor],f.camera).parts,0);f.batch.dispose();foreign.material.dispose();f.geo.dispose();f.mat.dispose();});
