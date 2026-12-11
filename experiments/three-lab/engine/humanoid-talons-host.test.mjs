import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidTalonsEnabled,extremityFloorBottom,createHumanoidTalonsHost} from './humanoid-talons-host.mjs';
test('talon gate and conservative affine floor support',()=>{
 assert.equal(humanoidTalonsEnabled(new URLSearchParams('humanoidTalons=1'),true),true);
 assert.equal(humanoidTalonsEnabled(new URLSearchParams('humanoidTalons=1'),false),false);
 assert.equal(humanoidTalonsEnabled(new URLSearchParams(),true),false);
 const box={min:{x:-1,y:-2,z:-3},max:{x:1,y:2,z:3}},matrix={elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,16,0,1]};
 assert.equal(extremityFloorBottom(box,[0,3,0],[2,2,2],matrix),15);
 matrix.elements[1]=-.5;assert.equal(extremityFloorBottom(box,[0,3,0],[2,2,2],matrix),14);
});
test('actual Three claws reuse hands and never replace mutated fist; exact ankle floor and disposal',()=>{
 const body=new THREE.Group(),unit=new THREE.SphereGeometry(1,12,8),mat=new THREE.MeshStandardMaterial(),mutation=unit.clone();
 const hands=[-1,1].map(side=>{const h=new THREE.Mesh(unit,mat);h.position.set(side*10,12,0);h.scale.setScalar(4);body.add(h);return h;});
 const actor={body,arms:hands.map(h=>[null,null,null,h])},host=createHumanoidTalonsHost({THREE,mergeGeometries,actor,unit});body.position.y=16;body.updateMatrix();
 const center=hands[0].position.toArray();hands[1].geometry=mutation;const q=host.applyHands({allowed:true,time:1});
 assert.deepEqual(q.hands.map(x=>x.mode),['talon','mutation']);assert.equal(hands[1].geometry,mutation);assert.deepEqual(hands[0].position.toArray(),center);assert.equal(hands[0].geometry.attributes.color.count,hands[0].geometry.attributes.position.count);
 const foot=host.footArt([8,2.4,2.5],2.4);assert.equal(foot.clear,true);assert.ok(Math.abs(foot.bottom)<1e-6);assert.equal(host.footArt([8,1,2.5],2.4).clear,false);assert.ok(host.handRadiusFactor(0,true)>=1);
 host.prepare();assert.equal(hands[0].geometry,unit);assert.equal(hands[1].geometry,mutation);
 hands[0].position.y=-30;assert.equal(host.applyHands({allowed:true,time:2}).hands[0].reason,'floor');assert.equal(hands[0].geometry,unit);
 hands[0].position.y=12;assert.equal(host.applyHands({allowed:false,time:3}).hands[0].mode,'legacy');
 host.applyHands({allowed:true,time:4});const g=hands[0].geometry,m=hands[0].material;let released=0,borrowed=0;
 for(const x of [g,m,foot.geometry])x.addEventListener('dispose',()=>released++);for(const x of [unit,mutation,mat])x.addEventListener('dispose',()=>borrowed++);
 host.dispose();host.dispose();assert.equal(released,3);assert.equal(borrowed,0);assert.equal(hands[0].geometry,unit);assert.equal(hands[1].geometry,mutation);assert.equal(body.children.length,2);
 unit.dispose();mutation.dispose();mat.dispose();
});
