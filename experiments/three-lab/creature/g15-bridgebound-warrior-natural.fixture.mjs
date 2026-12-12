import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {sampleBridgeboundGauntletFrame} from './animation/bridgebound-gauntlet-frame.mjs';
import {createBridgeboundWarrior,bridgeboundWarriorAnchors,BRIDGEBOUND_WARRIOR_JOINTS} from './bridgebound-warrior-model.mjs';
test('G15 actual A01 combat and B03 solved poses drive C05 warrior geometry',()=>{
 const scene=new THREE.Scene(),warrior=createBridgeboundWarrior(THREE,mergeGeometries),run=new BridgeboundRun('c05-natural',0),control=new BridgeboundRun('c05-natural',0);
 scene.add(warrior.root);
 const joints=BRIDGEBOUND_WARRIOR_JOINTS,anchors=bridgeboundWarriorAnchors(),v=new THREE.Vector3(),q=new THREE.Quaternion(),box=new THREE.Box3();
 const hands=['right','left'].map(n=>warrior.root.getObjectByName('g15-gauntlet-'+n)),boots=[];
 warrior.root.traverse(o=>{if(o.name==='g15-boot')boots.push(o);});
 let prior=null,pose=null,reactions=null;
 const stats={frames:0,outgoing:0,incoming:0,attackHitOverlap:0,moving:0,maxWristError:0,minBootFloor:Infinity,maxCuffError:0};
 try{
  for(let i=0;i<3600;i++){
   const events=run.step();assert.deepEqual(events,control.step());const snapshot=run.snapshot();assert.deepEqual(snapshot,control.snapshot());
   const r=advanceBridgeboundReactions(reactions,snapshot,events);assert.equal(r.gap,false);reactions=r.state;
   const speed=prior?Math.hypot(snapshot.player.position.x-prior.x,snapshot.player.position.y-prior.y):0;
   const current=sampleBridgeboundGauntletFrame(pose?.state,{snapshot,rules:BRIDGEBOUND_V1,joints,anchors,reactionState:reactions,scale:1,speed:Math.min(5,speed),idleHeading:pose?.frame.heading??0});
   if(!current){assert.equal(snapshot.status,'defeat');assert.equal(warrior.update(null),false);break;}
   const f=current.frame;
   warrior.root.position.set(snapshot.player.position.x,0,snapshot.player.position.y);warrior.root.rotation.y=f.heading;
   assert.equal(warrior.update(f),true);warrior.root.updateMatrixWorld(true);
   stats.frames++;if(speed>0)stats.moving++;
   for(let k=0;k<2;k++){
    const target=warrior.root.localToWorld(new THREE.Vector3(...f.arms[k].end));
    const err=hands[k].getWorldPosition(v).distanceTo(target);stats.maxWristError=Math.max(stats.maxWristError,err);assert.ok(err<1e-5);
    const elbow=warrior.root.localToWorld(new THREE.Vector3(...f.arms[k].joint));
    const cuff=v.set(0,1,0).applyQuaternion(hands[k].getWorldQuaternion(q)).normalize();
    const ce=cuff.distanceTo(elbow.sub(target).normalize());stats.maxCuffError=Math.max(stats.maxCuffError,ce);assert.ok(ce<1e-5);
    const floor=box.setFromObject(boots[k],true).min.y;stats.minBootFloor=Math.min(stats.minBootFloor,floor);assert.ok(floor>=-1e-5);
   }
   for(const e of events)if(e.kind==='contact'&&e.hpDamage>0){
    if(e.sourceId===0){stats.outgoing++;assert.equal(f.attackId,e.attackId);assert.equal(f.phase,'contact');}
    if(e.targetId===0){stats.incoming++;if(f.attackId!==null){stats.attackHitOverlap++;assert.equal(f.reactionEventId,e.eventId);}}
   }
   pose=current;prior=snapshot.player.position;
  }
  assert.ok(stats.frames>60&&stats.outgoing>0&&stats.incoming>0&&stats.attackHitOverlap>0&&stats.moving>0);
  console.log('G15_C05_NATURAL_GEOMETRY '+JSON.stringify(stats));
 }finally{warrior.dispose();}
 assert.equal(scene.children.length,0);
});
