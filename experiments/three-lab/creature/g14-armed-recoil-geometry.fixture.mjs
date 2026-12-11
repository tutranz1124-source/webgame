// C40: actual Piston releases, approved B29 torso drive and B26 HP impacts, with diagnostic hand
// targets derived from approved starter-motion offsets. Not live attack IK.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleContactChoreography} from './animation/contact-choreography.mjs';
import {sampleVelocityPosture} from './animation/velocity-posture.mjs';
import {sampleWeaponChoreography} from './animation/weapon-choreography.mjs';
import {sampleStarterMotion} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from './hero-humanoid-study.mjs';
import {prepareHumanoidRenderFrame,pistonWristAlignment} from './hero-render-frame.mjs';
import {createStarterArtGeometry} from './starter-weapon-art.mjs';
const scale=4,zero={x:0,y:0},anchors=[1,-1].map(humanoidLimbAnchors);
const base={joints:HUMANOID_JOINTS,anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}};
const near=(a,b)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<1e-5,JSON.stringify({a,b}));
test('actual Piston receipt and incoming HP reaction preserve diagnostic weapon targets and cuff alignment',()=>{
 const sim=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
 sim.spawnTimer=1000;sim.setPause('start',false);
 sim.enemies=[{id:901,x:sim.position.x+20,y:sim.position.y,hp:10000}];
 const art=createStarterArtGeometry(THREE,'pistonFist',1,{pistonStyle:'siege'}),mat=new THREE.MeshStandardMaterial({vertexColors:true});
 const root=new THREE.Group(),body=new THREE.Group(),hand=new THREE.Mesh(art,mat);root.add(body);body.add(hand);root.scale.setScalar(scale);hand.scale.setScalar(5);
 let velocity=null,reacting=null,control=null,legacy=null,frames=0,armed=0,overlap=0,moving=0,receipts=0,minFloor=Infinity,maxWristDelta=0,driven=0,driveHit=0,driveMoving=0,maxShoulderDelta=0;
 const releases=new Set();
 try{for(let i=0;i<90;i++){
  sim.advance(STEP,i<4||i>=16?zero:{x:0,y:1});
  const packet=sim.drainArsenalPresentation(),m=sim.playerMotionSnapshot,impacts=sim.impactReceiptWindow().receipts,contacts=sim.enemyContactReceiptWindow().receipts;
  for(const q of packet.pistonReceipts){const e=impacts.find(e=>e.id===q.target.impactId);assert.ok(e&&e.target===q.target.id&&e.amount===q.target.hpDamage&&e.born===q.born);releases.add(q.attackId);receipts++;}
  const starterInput={enabled:true,time:packet.time,heading:0,progression:packet.progression,attacks:packet.attacks};
  const motion=sampleStarterMotion(starterInput);
  const reaction=sampleContactChoreography({enabled:true,directionalReaction:true,actorKind:'player',actorId:-1,time:packet.time,heading:0,ordinaryContacts:contacts,impacts}).reaction;
  if(reaction)assert.ok(contacts.some(c=>c.impactId===reaction.impactId&&c.hpDamage>0));
  velocity=sampleVelocityPosture(velocity?.state,{enabled:true,runId:'c37',actorId:-1,time:m.sampledAt,heading:0,snapshot:m});
  const common={...base,moving:m.speed>1e-5,velocityPostureEnabled:true,velocityPosture:velocity.pose};
  const clean=sampleHumanoidPosture(common),hitInput={...common,body:{...base.body,pitch:reaction?.pitch??0,roll:reaction?.roll??0}};
  const noDrive=sampleHumanoidPosture(hitInput),hit=sampleHumanoidPosture({...hitInput,weaponChoreography:true,starterInput});
  const drive=sampleWeaponChoreography({enabled:true,starterInput,moving:common.moving});
  near([hit.body.y-noDrive.body.y,hit.body.pitch-noDrive.body.pitch,hit.body.roll-noDrive.body.roll],[drive.bodyY,drive.pitch,drive.roll]);
  if(drive.clips.length){
   assert.ok(drive.clips.every(q=>q.weapon==='pistonFist'&&releases.has(q.attackId)));driven++;
   if(reaction)driveHit++;if(common.moving)driveMoving++;
   maxShoulderDelta=Math.max(maxShoulderDelta,...hit.shoulders.map((p,j)=>Math.hypot(...p.map((v,k)=>v-noDrive.shoulders[j][k]))));
  }else assert.deepEqual(hit,noDrive);
  // Same root-local target in both rigs; .35 diagnostic blend keeps it
  // within the neutral rig's reach. Does not replace B/D's live hand policy.
  const targets=clean.restHands.map((p,j)=>p.map((v,k)=>v+.35*motion.arms[j].weight*motion.arms[j].offset[k]));
  const input={x:m.x,z:m.y,heading:0,scale,time:m.sampledAt,world:1200,speed:Math.min(5,m.speed/60),handTargets:targets};
  const before=JSON.stringify([sim.hp,sim.position,packet,impacts,contacts,targets]);
  reacting=sampleHumanoidKinematics(reacting?.state,{...hit,...input});
  control=sampleHumanoidKinematics(control?.state,{...clean,...input});
  legacy=sampleHumanoidKinematics(legacy?.state,{...noDrive,...input});
  assert.deepEqual(reacting.state.feet,legacy.state.feet);assert.equal(legacy.pose.unreachable,0);
  assert.deepEqual(reacting.state.feet,control.state.feet);assert.equal(reacting.pose.unreachable,0);assert.equal(control.pose.unreachable,0);
  for(let j=0;j<2;j++){near(reacting.pose.arms[j].end,targets[j]);near(reacting.pose.legs[j].end,control.pose.legs[j].end);}
  const f=prepareHumanoidRenderFrame({body:hit.body,...reacting.pose}),w=f.arms[1],q=pistonWristAlignment(w.middle,w.end);assert.ok(q);
  root.position.set(m.x,0,m.y);body.position.set(...f.body.position);body.rotation.set(...f.body.rotation);body.scale.set(...f.body.scale);
  hand.position.set(...w.end);hand.quaternion.set(...q);root.updateMatrixWorld(true);
  const origin=hand.getWorldPosition(new THREE.Vector3()),expected=new THREE.Vector3(...reacting.pose.arms[0].end).multiplyScalar(scale).add(root.position);
  near(origin.toArray(),expected.toArray());
  maxWristDelta=Math.max(maxWristDelta,origin.distanceTo(expected));
  const elbow=new THREE.Vector3(...reacting.pose.arms[0].joint).multiplyScalar(scale).add(root.position);
  near(new THREE.Vector3(0,1,0).applyMatrix4(hand.matrixWorld).sub(origin).normalize().toArray(),elbow.sub(origin).normalize().toArray());
  const bottom=new THREE.Box3().setFromObject(hand,true).min.y;assert.ok(bottom>=0);minFloor=Math.min(minFloor,bottom);
  if(motion.piston){assert.ok(releases.has(motion.piston.id));armed++;if(reaction)overlap++;}
  if(m.speed>1e-5)moving++;
  if(!reaction&&!drive.clips.length)assert.deepEqual(reacting.pose,control.pose);
  if(!drive.clips.length)assert.deepEqual(reacting.pose,legacy.pose);
  assert.equal(JSON.stringify([sim.hp,sim.position,packet,sim.impactReceiptWindow().receipts,sim.enemyContactReceiptWindow().receipts,targets]),before);
  frames++;
 }
 assert.ok(armed>0&&overlap>0&&moving>0&&receipts>0,JSON.stringify({armed,overlap,moving,receipts}));
 assert.ok(driven>0&&driveHit>0&&maxShoulderDelta>0);
 console.log('G14_C40_MELEE_TORSO '+JSON.stringify({frames,armed,overlap,moving,receipts,minFloor,maxWristDelta,driven,driveHit,driveMoving,maxShoulderDelta}));
 }finally{art.dispose();mat.dispose();}
});
