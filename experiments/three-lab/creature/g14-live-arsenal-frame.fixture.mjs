import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {sampleArsenalFrame as step} from './animation/arsenal-frame.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands as map} from './animation/humanoid-combat-hands.mjs';
// Actual A15 receipt streams. Controlled core clock, rank and enemies;
// no synthetic event rows, no renderer or completed run claims.
const start=(starterWeapon='returningSpine')=>{
 const s=new VisualCombat(false,new GoldWallet(17),false,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon,selectableStartersOnly:true,pauseOnLevelUp:false,cosmeticOnlyGold:true});s.setPause('start',false);return s;
};
const enemy=(id,x=650,y=600,hp=100,extra={})=>({id,x,y,hp,...extra});
const input=(s,runId,patch={})=>({runId,enabled:true,time:s.elapsed,heading:0,progression:s.progression,attacks:s.playerAttackSnapshots,paused:s.paused,terminal:!!s.defeated||!!s.runResult,carapaceGuardStudy:true,...patch});
const drain=s=>({spineReceipts:s.drainSpineCues(),carapaceReceipts:s.drainCarapaceCues()});
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
function wrists(s,out){
 const m=map({posture,visual,starterInput:out.starterInput,clearanceStudy:true});
 assert.deepEqual(m.starterMotion,out.motion);
 const k=sampleHumanoidKinematics(null,{...posture,x:s.position.x,z:s.position.y,heading:0,time:s.elapsed,world:1800,handTargets:m.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let i=0;i<2;i++)if(m.handTargets[i])assert.ok(Math.hypot(...k.pose.arms[i].end.map((v,j)=>v-m.handTargets[i][j]))<1e-8);
}
test('actual moving Spine launch, hit, turn and catch share one immutable arsenal packet',()=>{
 const s=start();s.enemies=[enemy(10),enemy(11,710,600,5),enemy(12,770,600,100,{shield:{sourceId:999,hp:100,expiresAt:10}})];
 s.updateReturningSpine(1/60);const initial=s.returningSpineSnapshot,launch=drain(s);
 assert.equal(launch.spineReceipts[0].phase,'launch');
 let out=step(null,input(s,'spine',launch));assert.equal(out.motion.spine.id,initial.attackId);assert.equal(out.starterInput.spineCatch,null);wrists(s,out);
 s.progression.returningSpine=5;
 let catchReceipt=null,turns=0,hits=0,frames=1;
 for(let i=0;i<180&&s.returningSpineSnapshot;i++){
  if(i===55)s.position.y=630;
  s.elapsed+=1/60;s.updateReturningSpine(1/60);
  const receipts=drain(s),before=JSON.stringify(receipts),impacts=s.drainImpacts();
  for(const a of receipts.spineReceipts){
   assert.equal(a.rank,initial.rank);assert.equal(a.attackId,initial.attackId);
   if(a.phase==='turn')turns++;
   if(a.phase==='hit'){hits++;if(a.target.hpDamage>0)assert.ok(impacts.some(h=>h.id===a.target.impactId));else assert.equal(a.target.impactId,null);}
   if(a.phase==='catch')catchReceipt=a;
  }
  out=step(out.state,input(s,'spine',receipts));frames++;
  assert.equal(JSON.stringify(receipts),before);
  if(!catchReceipt)assert.equal(out.starterInput.spineCatch,null);
  wrists(s,out);assert.deepEqual(drain(s),{spineReceipts:[],carapaceReceipts:[]});
 }
 assert.ok(catchReceipt);assert.equal(turns,1);assert.equal(hits,3);
 assert.equal(out.starterInput.spineCatch.id,catchReceipt.id);assert.equal(catchReceipt.y,630);assert.equal(s.returningSpineSnapshot,null);
 assert.equal(s.combatContributions.bySource.returningSpine.hpDamage,23);
 s.setPause('manual',true);const t=s.elapsed;s.advance(1/60,{x:0,y:0});assert.equal(s.elapsed,t);
 const held=step(out.state,input(s,'spine',{spineReceipts:[catchReceipt]}));assert.deepEqual(held.motion,out.motion);
 s.setPause('manual',false);s.elapsed+=.23;
 const expired=step(held.state,input(s,'spine',{spineReceipts:[catchReceipt]}));assert.equal(expired.starterInput.spineCatch,null);
 assert.equal(s.gold,17);console.log('G14_B19_SPINE '+JSON.stringify({frames,turns,hits,catchId:catchReceipt.id}));
});
test('actual Mortar launch and Carapace contact coexist with a genuine Spine catch',()=>{
 const s=start();Object.assign(s.progression,{sporeMortar:1,reactiveCarapace:1,pistonFist:1});s.enemies=[enemy(10,650,600,1000)];
 s.updateReturningSpine(1/60);let out=step(null,input(s,'mixed',drain(s))),caught=null;
 for(let j=0;j<180&&s.returningSpineSnapshot;j++){
  s.elapsed+=1/60;s.updateReturningSpine(1/60);
  const receipts=drain(s);caught=receipts.spineReceipts.find(x=>x.phase==='catch')??caught;
  out=step(out.state,input(s,'mixed',receipts));
 }
 assert.ok(caught&&out.starterInput.spineCatch);
 const target=enemy(30,600,615,500);s.enemies=[target];
 s.updateSporeMortar();const launch=s.drainMortarCues()[0];assert.equal(launch.phase,'launch');assert.equal(target.hp,500);
 s.hurtPlayer(8,target,'contact','contact',target);
 const receipts=drain(s),c=receipts.carapaceReceipts[0];assert.ok(c);assert.equal(c.target.hpDamage,34);
 out=step(out.state,input(s,'mixed',receipts));
 assert.equal(out.starterInput.spineCatch.id,caught.id);assert.equal(out.motion.mortar.id,launch.attackId);assert.equal(out.motion.carapace.id,c.attackId);wrists(s,out);
 // Mortar/Carapace are still separate accepted phases, never a synthetic hit.
 const hp=target.hp,at=s.elapsed;
 for(const age of [.1,.21,.29,.31]){
  s.elapsed=at+age;out=step(out.state,input(s,'mixed',drain(s)));wrists(s,out);
  if(age===.21)assert.ok(out.starterInput.spineCatch);
  if(age>.22)assert.equal(out.starterInput.spineCatch,null);
  if(age>.28)assert.equal(out.motion.carapace,undefined);
  if(age>.30)assert.equal(out.motion.mortar,undefined);
  assert.equal(target.hp,hp);
 }
 s.elapsed=at+.65;s.updateSporeMortar();const det=s.drainMortarCues()[0];
 assert.equal(det.phase,'detonate');assert.equal(det.attackId,launch.attackId);assert.equal(target.hp,hp-24);
 out=step(out.state,input(s,'mixed',drain(s)));assert.equal(out.motion.mortar,undefined);assert.equal(out.motion.carapace,undefined);
 assert.equal(s.reactiveCarapaceStats.strikes,1);assert.equal(s.gold,17);
});
test('actual expiry and terminal/restart isolate both weapon receipt sequences',()=>{
 const a=start();a.enemies=[enemy(20)];a.updateReturningSpine(1/60);const launch=drain(a);
 let out=step(null,input(a,'old',launch));a.elapsed=3.1;a.updateReturningSpine(1/60);
 const expire=drain(a);assert.equal(expire.spineReceipts[0].phase,'expire');
 out=step(out.state,input(a,'old',expire));assert.equal(out.starterInput.spineCatch,null);assert.equal(out.state.spine.flight,null);assert.equal(a.enemies[0].hp,100);
 a.progression.reactiveCarapace=1;const e=enemy(21,615);a.enemies=[e];a.hurtPlayer(8,e,'contact','contact',e);const hit=drain(a);
 out=step(out.state,input(a,'old',hit));assert.ok(out.motion.carapace);
 a.abandonRun();out=step(out.state,input(a,'old',drain(a)));assert.equal(out.state.terminal,true);assert.equal(out.motion.carapace,undefined);
 const b=start();b.progression.reactiveCarapace=1;const target=enemy(21,615);b.enemies=[target];b.updateReturningSpine(1/60);b.hurtPlayer(8,target,'contact','contact',target);
 const next=drain(b);assert.equal(next.spineReceipts[0].id,launch.spineReceipts[0].id);assert.equal(next.carapaceReceipts[0].id,hit.carapaceReceipts[0].id);
 const blocked=step(out.state,input(b,'old',next));assert.equal(blocked.motion.spine,null);assert.equal(blocked.motion.carapace,undefined);
 const fresh=step(blocked.state,input(b,'new',next));assert.equal(fresh.motion.spine.id,next.spineReceipts[0].attackId);assert.equal(fresh.motion.carapace.id,next.carapaceReceipts[0].attackId);assert.equal(fresh.starterInput.spineCatch,null);
});
