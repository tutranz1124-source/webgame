import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {newCharger} from '../../../src/core/encounters.ts';
import {sampleCombatLayering as sample,applyCombatLayering as apply} from './animation/combat-layering.mjs';
import {sampleHumanoidPosture as posture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics as solve} from './animation/humanoid-kinematics.mjs';
const zero={x:0,y:0},id=910;
const start=starter=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,returningSpine:true,starterWeapon:starter,cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);s.spawnTimer=1000;s.setPause('start',false);return s;};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const body={y:0,pitch:0,roll:0,scale:[1,1,1]},base={joints:{bodyLift:16,legUpper:15,legLower:16},anchors};
const pose=(old,m,b)=>solve(old,{...posture({...base,body:b}),x:m.x,z:m.y,heading:0,scale:4,time:m.sampledAt,world:1200,speed:Math.min(5,m.speed/60)});
const active=a=>['active','follow-through','recovery'].includes(a.phase)&&Number.isFinite(a.releasedAt);
function capture(s,actorId,state,packet,extra={}){
 const snapshot=actorId===-1?s.playerMotionSnapshot:s.enemyMotionSnapshots.find(m=>m.actorId===actorId);
 const c=s.enemyContactReceiptWindow(),i=s.impactReceiptWindow();
 assert.equal(c.gap,false);assert.equal(i.gap,false);
 const acceptedAttack=actorId===-1&&packet.attacks.some(active);
 const specialAction=actorId>=0&&s.enemyAttackSnapshots.some(a=>a.actorId===actorId);
 const args={enabled:true,runId:'fixture',actorId,time:s.elapsed,heading:0,snapshot,ordinaryContacts:c.receipts,impacts:i.receipts,acceptedAttack,specialAction,...extra};
 const q=sample(state,args);
 if(q.impactId!==null){const hit=i.receipts.find(e=>e.id===q.impactId);assert.ok(hit&&hit.target===actorId&&hit.amount>0&&!hit.dead);assert.equal(q.angularMode,'replace');}
 if(q.contactId!==null){const hit=c.receipts.find(e=>e.id===q.contactId);assert.ok(hit&&hit.actorId===actorId);if(hit.hpDamage>0)assert.ok(i.receipts.some(e=>e.id===hit.impactId&&e.target===-1&&e.amount===hit.hpDamage&&e.born===hit.born));}
 assert.ok(Math.abs(q.accent.pitch)<=.22&&Math.abs(q.accent.roll)<=.24);
 if(acceptedAttack||specialAction){assert.equal(q.accent.armForward,0);assert.equal(q.accent.armLift,0);assert.equal(q.accent.armSide,0);}
 return {q,snapshot,args};
}
for(const starter of ['pistonFist','returningSpine'])test('actual '+starter+' paired combat, movement and layering preserve gameplay and foot scheduling',()=>{
 const s=start(starter),control=start(starter);s.enemies=[{id,x:650,y:600,hp:10000}];control.enemies=[{id,x:650,y:600,hp:10000}];
 let player=null,enemy=null,a=null,b=null;
 const count={frames:0,playerHits:0,enemyHits:0,strikes:0,acceptedAttack:0,moving:0,movingAttack:0,movingHit:0,concurrentEnemy:0,outgoing:0};
 const observed=(s)=>JSON.stringify([s.elapsed,s.hp,s.position,s.enemies,s.enemyContactReceiptWindow(),s.impactReceiptWindow(),s.xpEconomy,s.gold]);
 for(let n=0;n<180;n++){
  const input=n<120||n>=144?zero:n<132?{x:1,y:0}:{x:0,y:1};
  s.advance(STEP,input);control.advance(STEP,input);
  const packet=s.drainArsenalPresentation(),other=control.drainArsenalPresentation();assert.deepEqual(packet,other);
  const shots=starter==='pistonFist'?packet.pistonReceipts:packet.spineReceipts.filter(r=>r.phase==='hit');
  const impacts=s.impactReceiptWindow().receipts;
  for(const r of shots){assert.ok(impacts.some(e=>e.id===r.target.impactId&&e.target===id&&e.amount===r.target.hpDamage&&e.born===r.born));count.outgoing++;}
  const before=observed(s),p=capture(s,-1,player,packet),e=capture(s,id,enemy,packet);player=p.q.state;enemy=e.q.state;
  const clean=apply(body,p.q,{enabled:true,baseExcludesImpact:true});
  a=pose(a?.state,p.snapshot,clean);b=pose(b?.state,p.snapshot,body);
  assert.deepEqual(a.state.feet,b.state.feet);
  for(const limb of [...a.pose.legs,...a.pose.arms])assert.ok([...limb.root,...limb.joint,...limb.end].every(Number.isFinite));
  for(let j=0;j<2;j++)assert.deepEqual(a.pose.legs[j].target,b.pose.legs[j].target);
  if(p.q.impactId!==null)count.playerHits++;
  if(e.q.impactId!==null)count.enemyHits++;
  if(e.q.contactId!==null)count.strikes++;
  if(p.args.acceptedAttack)count.acceptedAttack++;
  if(p.q.moving)count.moving++;
  if(p.q.moving&&p.args.acceptedAttack)count.movingAttack++;
  if(p.q.moving&&p.q.impactId!==null)count.movingHit++;
  if(e.q.contactId!==null&&e.q.impactId!==null)count.concurrentEnemy++;
  if(n===0||n===121){const muted=sample(player,{...p.args,reduced:true});assert.equal(muted.impactId,null);assert.equal(muted.contactId,null);assert.equal(muted.accent.pitch,0);}
  assert.equal(observed(s),before);assert.equal(observed(s),observed(control));count.frames++;
 }
 for(const k of ['playerHits','enemyHits','strikes','acceptedAttack','moving','outgoing'])assert.ok(count[k]>0,k+' '+JSON.stringify(count));
 console.log('G14_B28_COMBAT_LAYER '+JSON.stringify({starter,...count}));
});
test('actual charger special attribution preserves locked action and selects player HP impact',()=>{
 const s=start('pistonFist');s.enemies=[{id,x:700,y:600,hp:10000,charger:newCharger()}];
 let player=null,enemy=null,locked=0,hit=false;
 for(let n=0;n<240&&!hit;n++){
  s.advance(STEP,zero);const packet=s.drainArsenalPresentation();
  const p=capture(s,-1,player,packet);player=p.q.state;
  const special=s.enemyAttackSnapshots.find(a=>a.actorId===id);
  const e=capture(s,id,enemy,packet,{specialAction:!!special});enemy=e.q.state;
  if(special){locked++;assert.equal(e.q.contactId,null);assert.equal(e.q.accent.bodyY,0);assert.equal(e.q.accent.armForward,0);}
  const [receipt]=s.enemyAttackDamageReceiptWindow().receipts;
  if(receipt){assert.equal(receipt.actorId,id);assert.equal(receipt.attackKind,'charger');assert.equal(p.q.impactId,receipt.impactId);assert.equal(p.q.angularMode,'replace');hit=true;}
 }
 assert.ok(locked>0&&hit);
});
