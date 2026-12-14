import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ARSENAL_ART_IDS} from './bridgebound-arsenal-art.mjs';
import {createArsenalAttachment} from './bridgebound-arsenal-attachment.mjs';
import {arsenalReviewFrame} from './bridgebound-arsenal-review-frames.mjs';
const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-8);
test('six attachments consume exact explicit socket transforms, reject invalid inputs and reset without resource leaks',()=>{
 let accepted=0,rejected=0,maxError=0;
 for(const id of ARSENAL_ART_IDS){
  const rig=createArsenalAttachment(THREE,mergeGeometries,id),scene=new THREE.Scene();scene.add(rig.root);
  rig.root.position.set(10,2,-8);rig.root.rotation.y=.7;
  assert.equal(rig.root.visible,false);
  for(let i=0;i<3;i++){
   const f=arsenalReviewFrame(THREE,id,i),copy=JSON.stringify(f),r=rig.update(f);
   assert.equal(r.ok,true);assert.equal(JSON.stringify(f),copy);accepted++;maxError=Math.max(maxError,r.secondaryError);
   rig.root.updateWorldMatrix(true,true);
   for(const g of rig.grips){
    const part=rig.parts.length===2?rig.parts[g.hand==='left'?0:1]:rig.parts[0];
    near(part.localToWorld(new THREE.Vector3(...g.point)),rig.root.localToWorld(new THREE.Vector3(...f.sockets[g.hand].position)));
   }
   const obstacle=new THREE.Box3(new THREE.Vector3(-100,-100,-100),new THREE.Vector3(100,100,100));
   const c=rig.clearance([obstacle]);assert.equal(c.meshes,c.overlaps);
   if(id==='chainWhip'){
    const links=rig.parts[0].children.filter(x=>x.geometry?.type==='TorusGeometry');
    assert.equal(links.length,12);for(let j=0;j<12;j++)near(links[j].position,new THREE.Vector3(...f.chainPoints[j]).lerp(new THREE.Vector3(...f.chainPoints[j+1]),.5));
   }
   const bad=structuredClone(f);bad.sockets.right.quaternion=[0,0,0,0];assert.equal(rig.update(bad).ok,false);rejected++;assert.equal(rig.root.visible,false);assert.equal(rig.clearance([]),null);
   assert.equal(rig.update(f).ok,true);accepted++;
   if(['warhammer','spear'].includes(id)){bad.sockets.right=f.sockets.right;bad.sockets.left.position[0]+=5;assert.equal(rig.update(bad).reason,'secondary-grip-mismatch');rejected++;}
   if(id==='chainWhip'){bad.sockets.right=f.sockets.right;bad.chainPoints[2][0]+=5;assert.equal(rig.update(bad).reason,'chain-length-mismatch');rejected++;}
  }
  const disposed=new Map();rig.root.traverse(o=>{if(o.isMesh)for(const r of [o.geometry,o.material])if(!disposed.has(r)){disposed.set(r,0);r.addEventListener('dispose',()=>disposed.set(r,disposed.get(r)+1));}});
  rig.dispose();rig.dispose();assert.equal(rig.root.parent,null);assert.ok([...disposed.values()].every(v=>v===1));assert.throws(()=>rig.update(null));
 }
 assert.equal(accepted,36);assert.equal(rejected,27);
 console.log('G15_C_ARSENAL_ATTACHMENT '+JSON.stringify({accepted,rejected,maxError}));
});
