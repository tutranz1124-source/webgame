import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundWarrior,bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS} from './bridgebound-warrior-model.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
// Pure solved-pose fixture. Live A/B integration is a separate review fixture.
const row=(root,joint,end)=>({root,joint,end,target:end.slice(),stretch:1,clamped:false});
const frame=()=>({body:{y:16,pitch:0,roll:0,scale:[1,1,1]},arms:[1,-1].map(s=>row([s*10.5,48,0],[s*15,37,5],[s*11,39,16])),legs:[1,-1].map(s=>row([s*5.5,24,0],[s*7,14,5],[s*8,2.4,2.5]))});
const close=(a,b)=>assert.ok(a.distanceTo(b)<1e-5);
test('G15 standalone warrior applies solved wrist and boot anchors without moving host root',()=>{
 const scene=new THREE.Scene(),bank=createBridgeboundEquipmentBank(THREE,mergeGeometries),w=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank});scene.add(w.root);
 try{
  assert.equal(w.root.visible,false);w.root.position.set(600,0,620);w.root.rotation.y=.7;
  const f=frame(),before=JSON.stringify(f);assert.equal(w.update(f),true);w.root.updateMatrixWorld(true);
  for(const [i,n] of ['right','left'].entries()){
   const hand=w.root.getObjectByName('g15-gauntlet-'+n),expected=w.root.localToWorld(new THREE.Vector3(...f.arms[i].end));
   close(hand.getWorldPosition(new THREE.Vector3()),expected);
   const cuff=new THREE.Vector3(0,1,0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).normalize();
   const elbow=w.root.localToWorld(new THREE.Vector3(...f.arms[i].joint));close(cuff,elbow.sub(expected).normalize());
  }
  const boots=[];w.root.traverse(o=>{if(o.name==='g15-boot')boots.push(o);});assert.equal(boots.length,2);
  for(const b of boots)assert.ok(new THREE.Box3().setFromObject(b,true).min.y>=-1e-5);
  assert.deepEqual(w.root.position.toArray(),[600,0,620]);assert.equal(w.root.rotation.y,.7);assert.equal(JSON.stringify(f),before);
  assert.equal(w.update(null),false);assert.equal(w.root.visible,false);
  assert.equal(w.update(f),true);assert.equal(w.root.visible,true);
  assert.equal(bank.stats().leases,1);assert.equal(bridgeboundWarriorAnchors()[0].hip[0],BRIDGEBOUND_WARRIOR_JOINTS.hipX);
 }finally{w.dispose();w.dispose();bank.dispose();}
 assert.equal(scene.children.length,0);assert.throws(()=>w.update(frame()),/disposed/);
});
