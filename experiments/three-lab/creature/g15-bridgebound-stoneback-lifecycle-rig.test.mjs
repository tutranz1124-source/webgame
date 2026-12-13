import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
const frame={runId:'synthetic-rig-only',actorId:1,tick:100,root:[600,0,550],yaw:.7,phase:'idle',attackId:null,brace:0,armRaise:0,slamDrive:0,recoveryExposure:0,stagger:0,step:0};
const box=new THREE.Box3(),vector=new THREE.Vector3();
const get=(m,n)=>m.root.getObjectByName('stoneback-'+n);
function checkFloor(m){m.root.updateMatrixWorld(true);assert.ok(Math.abs(box.setFromObject(m.root,true).min.y)<1e-5);m.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){vector.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert.ok(vector.toArray().every(Number.isFinite));assert.ok(vector.y>=-1e-5);}});}
function lengths(m){for(const s of [-1,1])for(const [k,a,b] of [['arm',14,14],['leg',10,12]]){assert.ok(Math.abs(get(m,k+'-'+s+'-upper').scale.y-a)<1e-6);assert.ok(Math.abs(get(m,k+'-'+s+'-lower').scale.y-b)<1e-6);}}
const serialize=m=>m.root.children.map(o=>[o.name,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]);
const feet=[{side:-1,target:[-8,2.4,-7]},{side:1,target:[8,2.4,-7]}],stance={runId:frame.runId,actorId:1,tick:100,root:frame.root,yaw:frame.yaw,feet};
test('C synthetic bounded upper-body reaction preserves root, legs, sockets and reset',()=>{
 const m=createBridgeboundStoneback(THREE);let checked=0,applied=0;
 try{assert.ok(m.update(frame,stance));const baseline=serialize(m),legs=baseline.filter(o=>o[0].startsWith('stoneback-leg-'));
 for(const phase of ['idle','windup','contact','followThrough','recovery'])for(const sign of [-1,1])for(const weight of [.1,.45,1]){
  const p={...frame,phase,armRaise:phase==='windup'?1:0,slamDrive:phase==='contact'?1:0};
  assert.ok(m.update(p,stance));const before=serialize(m);
  const r={eventId:1,attackId:1,style:'armor',weight,pitch:.08*weight*sign,roll:.06*weight,bodyY:-.55*weight};
  const frozen=JSON.stringify(r);assert.ok(m.updateReaction(p,stance,r));assert.equal(JSON.stringify(r),frozen);assert.deepEqual(m.root.position.toArray(),frame.root);
  assert.deepEqual(serialize(m).filter(o=>o[0].startsWith('stoneback-leg-')),before.filter(o=>o[0].startsWith('stoneback-leg-')));
  if(JSON.stringify(serialize(m))!==JSON.stringify(before))applied++;
  const head=get(m,'head'),eye=get(m,'eye-1');assert.ok(eye.position.clone().sub(head.position).applyQuaternion(head.quaternion.clone().invert()).distanceTo(new THREE.Vector3(2.4,.7,5))<1e-6);
  checkFloor(m);lengths(m);checked++;
 }
 assert.ok(applied>0,'at least one nonzero accent must apply');assert.ok(m.update(frame,stance));assert.deepEqual(serialize(m),baseline);assert.deepEqual(serialize(m).filter(o=>o[0].startsWith('stoneback-leg-')),legs);
 assert.equal(m.updateReaction(frame,stance,{eventId:1,attackId:1,style:'armor',weight:1,pitch:2,roll:0,bodyY:0}),false);
 assert.equal(m.root.visible,false);assert.ok(m.update(frame,stance));
 }finally{m.dispose();m.dispose();}console.log('G15_C_SYNTHETIC_REACTION '+JSON.stringify({checked,applied}));
});
test('C synthetic explicit death geometry aligns every vertex and isolates fade',()=>{
 const m=createBridgeboundStoneback(THREE),other=createBridgeboundStoneback(THREE);let checked=0;
 try{assert.ok(other.update(frame));const baseline=serialize(other);
 for(const cause of ['contact','elementDamage','signatureDamage'])for(const yaw of [0,.7,Math.PI])for(const reduced of [false,true])for(let age=0;age<=84;age++){
  const t=Math.min(1,age/54),u=t*t*(3-2*t),f=Math.max(0,Math.min(1,(age-54)/30)),fade=f*f*(3-2*f),a=1.35*u*(reduced?.7:1),p={...frame,yaw};
  const row={runId:p.runId,actorId:1,eventId:1,terminalEventId:2,cause,position:{x:600,y:550},yaw,pose:p,feet,tilt:{pitch:-.8*a,roll:.6*a},deathFade:fade,groundAlign:true,visible:age<84,finished:age===84};
  const frozen=JSON.stringify(row);assert.ok(m.updateDeath(row));assert.equal(JSON.stringify(row),frozen);assert.equal(m.root.visible,age<84);
  if(age<84){checkFloor(m);lengths(m);assert.equal(m.root.position.x,600);assert.equal(m.root.position.z,550);m.root.traverse(o=>{if(o.isMesh){assert.equal(o.material.opacity,1-fade);assert.equal(o.material.depthWrite,fade===0);}});checked++;}
  other.root.traverse(o=>{if(o.isMesh)assert.equal(o.material.opacity,1);});
 }
 assert.ok(m.update(frame));assert.deepEqual(serialize(m),baseline);m.root.traverse(o=>{if(o.isMesh){assert.equal(o.material.opacity,1);assert.equal(o.material.transparent,false);assert.equal(o.material.depthWrite,true);}});
 assert.equal(m.updateDeath(null),false);assert.equal(m.root.visible,false);
 }finally{m.dispose();other.dispose();}console.log('G15_C_SYNTHETIC_DEATH '+checked);
});
