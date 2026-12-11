import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {humanoidLiveHeadEnabled,liveMaskPose,createHumanoidLiveHeadHost} from './humanoid-live-head.mjs';
test('head gate and mask coordinates preserve actual jaw and blink input',()=>{
 const p=new URLSearchParams('humanoidLiveHead=1');
 assert.equal(humanoidLiveHeadEnabled(p,true,true),true);assert.equal(humanoidLiveHeadEnabled(p,false,true),false);assert.equal(humanoidLiveHeadEnabled(p,true,false),false);assert.equal(humanoidLiveHeadEnabled(new URLSearchParams(),true,true),false);
 const a=liveMaskPose([7,3,3],1),b=liveMaskPose([7,3,3],.2);
 assert.deepEqual(a.jaw.position,[.12,42.35,5.8]);assert.deepEqual(a.eyes[0].socket,[-3.25,48.5,5]);
 assert.equal(b.eyes[0].scale[1],a.eyes[0].scale[1]*.2);assert.deepEqual(b.jaw,a.jaw);assert.deepEqual(b.eyes[0].position,a.eyes[0].position);
});
test('actual Three head uses borrowed face nodes, armor follows selected arm anchors, resources release once',()=>{
 const body=new THREE.Group(),part=()=>{const o=new THREE.Object3D();body.add(o);return o;};
 const actor={body,jaw:part(),lip:part(),eyeSockets:[part(),part()],eyeRigs:[part(),part()]},unit=new THREE.SphereGeometry(1,12,8);
 const count=body.children.length,host=createHumanoidLiveHeadHost({THREE,actor,unit});host.poseFace([7,3,3],.5);host.poseShoulder(0,[-11,32,2]);host.poseShoulder(1,[12,31,-1]);host.record(1,{unresolved:[]});
 const s=host.snapshot();assert.equal(s.visibleParts,5);assert.deepEqual(s.head,[0,46,0]);assert.deepEqual(s.shoulders,[[-11,32,2],[12,31,-1]]);assert.equal(s.maskVertices,s.maskColorCount);assert.equal(host.protectedBounds().length,3);assert.deepEqual(host.protectedBounds()[1].center,s.shoulders[0]);assert.equal(body.children.length,count+5);
 const added=body.children.slice(count),owned=new Set(added.flatMap(o=>[o.geometry,o.material]).filter(x=>x!==unit));let released=0,borrowed=0;for(const x of owned)x.addEventListener('dispose',()=>released++);unit.addEventListener('dispose',()=>borrowed++);
 host.reset();assert.equal(host.snapshot(),null);assert.ok(added.every(o=>!o.visible));host.dispose();host.dispose();assert.equal(released,owned.size);assert.equal(borrowed,0);assert.equal(body.children.length,count);unit.dispose();
});
