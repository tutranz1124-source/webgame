// Controlled actual gameplay; diagnostic arm/torso rig, not live mesh.
import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleArsenalFrame} from './animation/arsenal-frame.mjs';
import {sampleWeaponChoreography} from './animation/weapon-choreography.mjs';
import {sampleCombatLayering} from './animation/combat-layering.mjs';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as solve} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
const id=910,zero={x:0,y:0};
const weapons=['pistonFist','returningSpine','sporeMortar','reactiveCarapace'];
const start=starter=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon:starter,cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);s.spawnTimer=1000;s.setPause('start',false);s.enemies=[{id,x:starter==='reactiveCarapace'?620:650,y:600,hp:10000}];return s;};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const base={joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}};
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const observe=s=>JSON.stringify([s.elapsed,s.hp,s.position,s.enemies,s.enemyContactReceiptWindow(),s.impactReceiptWindow(),s.xpEconomy,s.gold]);
for(const starter of weapons)test('actual '+starter+' weapon choreography and receipt lifecycle',()=>{
 const s=start(starter),control=start(starter);
 const count={frames:0,release:0,hit:0,turn:0,catch:0,catchPose:0,detonate:0,retaliation:0,concurrentEnemy:0,torso:0,moving:0,movingTorso:0};
 let frame=null,a=null,b=null,enemyState=null;
 const flights=new Map(),releases=new Set();
 for(let n=0;n<180;n++){
  const input=n<120||n>=144?zero:n<132?{x:1,y:0}:{x:0,y:1};
  s.advance(STEP,input);control.advance(STEP,input);
  const packet=s.drainArsenalPresentation();assert.deepEqual(packet,control.drainArsenalPresentation());
  const before=observe(s),window=s.impactReceiptWindow(),contact=s.enemyContactReceiptWindow();
  assert.equal(window.gap,false);assert.equal(contact.gap,false);
  const hpLink=(target,born)=>{if(target.hpDamage>0){const e=window.receipts.find(e=>e.id===target.impactId);assert.ok(e&&e.target===target.id&&e.amount===target.hpDamage&&e.born===born);count.hit++;}else assert.equal(target.impactId,null);};
  const release=r=>{assert.ok(packet.attacks.some(a=>a.id===r.attackId&&a.weapon===starter&&a.releasedAt===r.born));assert.ok(!releases.has(r.attackId));releases.add(r.attackId);count.release++;};
  for(const r of packet.pistonReceipts){release(r);hpLink(r.target,r.born);}
  for(const r of packet.spineReceipts){
   if(r.phase==='launch'){release(r);flights.set(r.projectileId,{attackId:r.attackId,turned:false});}
   const f=flights.get(r.projectileId);assert.ok(f&&f.attackId===r.attackId);
   if(r.phase==='hit')hpLink(r.target,r.born);
   if(r.phase==='turn'){f.turned=true;count.turn++;}
   if(r.phase==='catch'){assert.ok(f.turned);count.catch++;flights.delete(r.projectileId);}
   if(r.phase==='expire')flights.delete(r.projectileId);
  }
  for(const r of packet.mortarReceipts){
   if(r.phase==='launch'){release(r);flights.set(r.projectileId,{attackId:r.attackId,impactAt:r.impactAt});}
   if(r.phase==='detonate'){const f=flights.get(r.projectileId);assert.ok(f&&f.attackId===r.attackId&&r.born+1e-9>=f.impactAt);for(const q of r.targets)hpLink(q,r.born);count.detonate++;flights.delete(r.projectileId);}
  }
  for(const r of packet.carapaceReceipts){
   release(r);hpLink(r.target,r.born);
   const incoming=window.receipts.find(e=>e.id===r.incomingImpactId);
   assert.ok(incoming&&incoming.target===-1&&incoming.amount===r.incomingHpDamage&&incoming.born===r.born);
   count.retaliation++;
  }
  frame=sampleArsenalFrame(frame?.state,{...packet,enabled:true,runId:'fixture',heading:0});
  const m=s.playerMotionSnapshot,moving=m.speed>1e-5,i=frame.starterInput;
  const accent=sampleWeaponChoreography({enabled:true,starterInput:i,moving});
  const p=posture({...base,starterInput:i,moving,weaponChoreography:true}),plain=posture({...base,moving});
  const rig=(old,p)=>{const hands=map({posture:p,visual,starterInput:i,clearanceStudy:true});const k=solve(old,{...p,x:m.x,z:m.y,heading:0,scale:4,time:m.sampledAt,world:1200,speed:Math.min(5,m.speed/60),handTargets:hands.handTargets});for(let j=0;j<2;j++)if(hands.handTargets[j])assert.ok(gap(k.pose.arms[j].end,hands.handTargets[j])<1e-7);return k;};
  a=rig(a?.state,p);b=rig(b?.state,plain);
  assert.deepEqual(a.state.feet,b.state.feet);
  for(const limb of [...a.pose.arms,...a.pose.legs])assert.ok([...limb.root,...limb.joint,...limb.end].every(Number.isFinite));
  for(const c of accent.clips){assert.equal(c.weapon,starter);assert.ok(releases.has(c.attackId));}
  if(accent.clips.length){count.torso++;if(moving)count.movingTorso++;}
  if(moving)count.moving++;
  if(i.spineCatch){assert.ok(releases.has(i.spineCatch.attackId));assert.ok(count.catch>0);count.catchPose++;}
  const enemy=sampleCombatLayering(enemyState,{enabled:true,runId:'fixture',actorId:id,time:s.elapsed,heading:0,snapshot:s.enemyMotionSnapshots.find(q=>q.actorId===id),ordinaryContacts:contact.receipts,impacts:window.receipts});enemyState=enemy.state;
  if(enemy.contactId!==null&&enemy.impactId!==null){const c=contact.receipts.find(q=>q.id===enemy.contactId),e=window.receipts.find(q=>q.id===enemy.impactId);assert.equal(c.actorId,id);assert.equal(e.target,id);assert.ok(enemy.accent.armLift>0);count.concurrentEnemy++;}
  assert.equal(observe(s),before);assert.equal(observe(s),observe(control));count.frames++;
 }
 for(const k of ['release','torso','moving'])assert.ok(count[k]>0,k+' '+JSON.stringify(count));
 if(starter==='returningSpine')assert.ok(count.turn>0&&count.catch>0&&count.catchPose>0);
 if(starter==='sporeMortar')assert.ok(count.detonate>0);
 if(starter==='reactiveCarapace')assert.ok(count.retaliation>0&&count.concurrentEnemy>0);
 console.log('G14_B31_ACTUAL_WEAPON '+JSON.stringify({starter,...count}));
});
