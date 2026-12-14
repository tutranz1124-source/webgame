import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {replayGuardedRig} from './bridgebound-guarded-rig-replay.mjs';
const strip=({gait,...f})=>f;
test('actual A22 guarded gait: rendered wrist/socket parity, contact and body-clearance diagnostics',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'});
 const models=[0,1].map(()=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank,bootProfile:'compact'}));
 const fx=models.map(m=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root,{profile:'abyssForged'}));
 const nodes=models.map(m=>{const hands=[],obstacles=[],all=[];m.root.traverse(o=>{if(o.isMesh){all.push(o);if(['g15-gauntlet-left','g15-gauntlet-right'].includes(o.name))hands.push(o);if(['g15-chest','g15-helmet','g15-pelvis'].includes(o.name))obstacles.push(o);}});assert.equal(hands.length,2);assert.equal(obstacles.length,3);return {hands,obstacles,all};});
 const stats={normal:0,reduced:0,contacts:0,active:0,changed:0,carry:0,baseOverlap:0,gaitOverlap:0,baseClamps:0,gaitClamps:0,maxSocketError:0,maxWristDelta:0};
 try{
  for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']])for(const reduced of [false,true]){
   replayGuardedRig({profile,element,reduced},x=>{
    const {base,gait,snapshot,events}=x;assert.deepEqual(base.body,gait.body);assert.deepEqual(base.legs,gait.legs);assert.equal(base.heading,gait.heading);
    if(reduced)assert.deepEqual(base,strip(gait));
    const contact=events.some(e=>e.kind==='contact'&&e.sourceId===0),a=snapshot.player.attack;
    const protectedPose=a&&(a.phase!=='windup'||a.windowId!==0||snapshot.tick-a.startTick>=4);
    if(contact||protectedPose)assert.deepEqual(base.arms,gait.arms);
    const frames=[base,gait],positions=[];
    for(let i=0;i<2;i++){
     const m=models[i],f=frames[i],n=nodes[i];m.root.position.set(...x.root);m.root.rotation.y=f.heading;assert.ok(m.update(f));fx[i].setElement(f.element);m.root.updateMatrixWorld(true);
     const hands=n.hands.map((o,k)=>{const p=o.getWorldPosition(new THREE.Vector3()),target=m.root.localToWorld(new THREE.Vector3(...f.arms[1-k].end));const err=p.distanceTo(target);assert.ok(err<1e-5);stats.maxSocketError=Math.max(stats.maxSocketError,err);return p;});
     positions.push(hands);
     if(!reduced){let overlap=false;const obs=n.obstacles.map(o=>new THREE.Box3().setFromObject(o,true));for(const hand of n.hands){const h=new THREE.Box3().setFromObject(hand,true);if(obs.some(b=>h.intersectsBox(b)))overlap=true;}stats[i?'gaitOverlap':'baseOverlap']+=Number(overlap);}
     if(!reduced)stats[i?'gaitClamps':'baseClamps']+=f.arms.filter(a=>a.clamped).length;
    }
    if(contact||protectedPose||reduced){for(let k=0;k<2;k++)assert.ok(positions[0][k].distanceTo(positions[1][k])<1e-8);}
    if(!reduced){const d=Math.max(...positions[0].map((p,k)=>p.distanceTo(positions[1][k])));stats.maxWristDelta=Math.max(stats.maxWristDelta,d);stats.changed+=Number(d>1e-7);stats.active+=Number(gait.gait.active);stats.carry+=Number(gait.gait.carryingAttack);}
    stats[reduced?'reduced':'normal']++;stats.contacts+=Number(contact);
   });
  }
  assert.ok(stats.normal>0&&stats.reduced>0&&stats.contacts>0&&stats.changed>0&&stats.active>0);assert.equal(stats.gaitClamps,stats.baseClamps);
  console.log('G15_C_GUARDED_RIG '+JSON.stringify(stats));
 }finally{for(const f of fx)f.dispose();for(const m of models)m.dispose();bank.dispose();}
});
