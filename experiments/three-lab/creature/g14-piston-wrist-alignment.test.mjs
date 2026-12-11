import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pistonWristAlignment} from './hero-render-frame.mjs';
import {humanoidSiegePistonGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const near=(a,b,tol=1e-6)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<tol,JSON.stringify({a,b}));
test('wrist swing aligns +Y to elbow without altering inputs and handles poles/collapse',()=>{
 for(let i=0;i<=180;i+=3)for(let j=0;j<72;j++){
  const t=i*Math.PI/180,p=j*Math.PI/36,d=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)],e=d.slice(),w=[0,0,0],q=pistonWristAlignment(e,w);
  assert.ok(q.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);
  near(new THREE.Vector3(0,1,0).applyQuaternion(new THREE.Quaternion(...q)).toArray(),d,1e-10);
  assert.deepEqual(e,d);assert.deepEqual(w,[0,0,0]);
 }
 assert.deepEqual(pistonWristAlignment([0,1,0],[0,0,0]),[0,0,0,1]);
 assert.deepEqual(pistonWristAlignment([0,-1,0],[0,0,0]),[1,0,0,0]);
 assert.equal(pistonWristAlignment([0,0,0],[0,0,0]),null);
 assert.equal(pistonWristAlignment([Infinity,0,0],[0,0,0]),null);
});
const row=(root,joint,end)=>({root,joint,end,target:end.slice(),stretch:1,clamped:false});
const frame=(k)=>({body:{y:16+k,pitch:k*.14,roll:k*.09,scale:[1,1-k*.04,1+k*.04]},legs:[row([6,24,0],[8,12,4],[8,2.4,2.5]),row([-6,24,0],[-8,12,4],[-8,2.4,2.5])],arms:[row([11,46,1],[17,36,3+k*8],[15,27+k*9,5+k*17]),row([-11,46,1],[-17,36,3],[-15,27,5])]});
const meshes=rig=>{const a=[];rig.root.traverseVisible(o=>{if(o.isMesh)a.push(o)});return a;};
test('opt-in preview aligns only the gauntlet cuff across strike/recoil and restores baseline on opt-out',()=>{
 const scene=new THREE.Scene();
 for(const f of humanoidSiegePistonGalleryFixtures()){
  const r=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)}),s=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
  try{for(const reduced of [false,true])for(const [k,time] of [[0,0],[1,.2],[-1,.4],[0,.1]]){
   const x=frame(k),before=JSON.stringify(x),sample=seekFixture(f,time,reduced),opts={reduced,accents:true,solvedHumanoidFrame:x,humanoidBodyOffset:[2,-1]};
   r.update(sample,opts);s.update(sample,{...opts,alignPistonWrist:true});
   r.root.updateMatrixWorld(true);s.root.updateMatrixWorld(true);
   const p=meshes(r),q=meshes(s),hand=s.root.children[0].children.find(o=>o.isMesh&&o.geometry.index?.count===2160);
   assert.ok(hand);assert.equal(p.length,q.length);assert.equal(JSON.stringify(x),before);
   for(let i=0;i<p.length;i++){
    assert.deepEqual(p[i].geometry.attributes.position.array,q[i].geometry.attributes.position.array);
    assert.equal(p[i].geometry.index?.count,q[i].geometry.index?.count);
    if(q[i]!==hand)near(p[i].matrixWorld.elements,q[i].matrixWorld.elements);
   }
   const origin=hand.getWorldPosition(new THREE.Vector3()),cuff=new THREE.Vector3(0,1,0).applyMatrix4(hand.matrixWorld).sub(origin).normalize(),toward=new THREE.Vector3(...x.arms[0].joint).sub(origin).normalize();
   near(origin.toArray(),x.arms[0].end);near(cuff.toArray(),toward.toArray());
   s.update(sample,opts);s.root.updateMatrixWorld(true);
   const reset=meshes(s);for(let i=0;i<p.length;i++)near(p[i].matrixWorld.elements,reset[i].matrixWorld.elements);
  }}finally{r.dispose();s.dispose();}
 }
 assert.equal(scene.children.length,0);
});
