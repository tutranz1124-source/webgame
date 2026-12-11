import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {humanoidBipedEnabled,createHumanoidBipedHost} from './humanoid-biped-host.mjs';
test('biped review needs both practice torso and live joint gates',()=>{
 const p=new URLSearchParams('humanoidBiped=1');
 assert.equal(humanoidBipedEnabled(p,true,true),true);
 for(const pair of [[false,true],[true,false],[false,false]])assert.equal(humanoidBipedEnabled(p,...pair),false);
 assert.equal(humanoidBipedEnabled(new URLSearchParams(),true,true),false);
});
test('biped renderer uses two solved legs and ankle centers, owns only boot resources',()=>{
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);body.position.set(2,3,-3);
 const unit=new THREE.SphereGeometry(1,12,8),updates=[];
 const legs=Array.from({length:4},(_,i)=>({mesh:{visible:true},update(row,opts){this.mesh.visible=true;updates.push({i,row,opts});}}));
 const actor={root,body,limbRig:{legs}},h=createHumanoidBipedHost({THREE,actor,unit});
 const frame={time:1,paused:false,body:{y:19,pitch:.1,roll:.2,scale:[1,1,1]},legs:[{root:[7,27,0],joint:[8,15,5],end:[8,2.4,2.5],stretch:1,clamped:false},{root:[-7,27,0],joint:[-8,15,5],end:[-8,3.4,2.5],stretch:1.02,clamped:true}]};
 const before=JSON.stringify(frame);const rows=h.pose(frame,{type:'leg',kind:'player',floor:0});
 assert.equal(JSON.stringify(frame),before);assert.equal(rows.length,2);assert.deepEqual(updates.map(x=>x.i),[0,1]);assert.deepEqual(body.position.toArray(),[2,19,-3]);assert.equal(h.snapshot().bodyLift,16);
 assert.equal(h.snapshot().visibleLegs,2);assert.equal(h.snapshot().visibleBoots,2);assert.deepEqual(h.snapshot().bootCenters,[[8,2.4,3.9],[-8,3.4,3.9]]);assert.deepEqual(h.snapshot().floorBottoms,[0,1]);assert.equal(h.snapshot().clampedLegs,1);
 const boot=root.children[1],geo=boot.geometry,mat=boot.material;let released=0,borrowed=0;geo.addEventListener('dispose',()=>released++);mat.addEventListener('dispose',()=>released++);unit.addEventListener('dispose',()=>borrowed++);
 h.reset();assert.equal(boot.visible,false);assert.equal(h.snapshot(),null);h.dispose();h.dispose();assert.equal(root.children.length,1);assert.equal(released,2);assert.equal(borrowed,0);unit.dispose();
});
