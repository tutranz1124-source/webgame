import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {sampleStarterMotion} from './animation/starter-motion.mjs';
import {sampleSpineLifecycle} from './animation/spine-lifecycle.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands} from './animation/humanoid-combat-hands.mjs';
// Controlled core fixtures, not a full game tick or rendered host. Neutral
// C1 joint fixture and legacy neutral arm inputs isolate the new adapter.
const start=starterWeapon=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{pistonFist:true,returningSpine:true,starterWeapon,pauseOnLevelUp:false,cosmeticOnlyGold:true});s.setPause('start',false);return s;};
const enemy=(id,x=650,y=600,hp=100,extra={})=>({id,x,y,hp,...extra});
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const input=s=>({enabled:true,time:s.elapsed,heading:0,progression:s.progression,attacks:s.playerAttackSnapshots});
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-8);
function wrists(s,spineCatch=null){
 const mapped=mapHumanoidCombatHands({posture,visual,starterInput:{...input(s),spineCatch}});
 const k=sampleHumanoidKinematics(null,{...posture,x:s.position.x,z:s.position.y,heading:0,time:s.elapsed,world:1800,handTargets:mapped.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let i=0;i<2;i++)if(mapped.handTargets[i])close(k.pose.arms[i].end,mapped.handTargets[i]);
 return mapped;
}
test('real Piston releases drive directional wrist, including shield-only contact without invented impact',()=>{
 const s=start('pistonFist'),a=enemy(1),b=enemy(2,650,600,100,{shield:{sourceId:999,hp:100,expiresAt:10}});
 s.enemies=[a];s.updatePistonFist();
 const [cue]=s.drainPistonCues(),[hit]=s.drainImpacts();
 assert.equal(cue.target.impactId,hit.id);assert.equal(cue.target.hpDamage,32);assert.equal(a.hp,68);
 const hp=a.hp,m=wrists(s);assert.equal(m.starterMotion.piston.id,cue.attackId);assert.ok(m.handTargets[0][0]>posture.restHands[0][0]);
 assert.equal(a.hp,hp);assert.deepEqual(s.drainPistonCues(),[]);assert.deepEqual(s.drainImpacts(),[]);
 s.elapsed=.2;assert.ok(sampleStarterMotion(input(s)).piston.weight<1);wrists(s);
 s.elapsed=1;assert.equal(sampleStarterMotion(input(s)).piston,null);
 s.elapsed=2;s.enemies=[b];s.updatePistonFist();
 const [shield]=s.drainPistonCues();assert.equal(shield.target.hpDamage,0);assert.equal(shield.target.impactId,null);
 assert.equal(wrists(s).starterMotion.piston.id,shield.attackId);assert.equal(b.hp,100);assert.deepEqual(s.drainImpacts(),[]);assert.equal(s.gold,17);
});
test('real Spine once-drained lifecycle matches actual catch on moving player and locked rank',()=>{
 const s=start('returningSpine');s.enemies=[enemy(10),enemy(11,710,600,5),enemy(12,770,600,100,{shield:{sourceId:999,hp:100,expiresAt:10}})];
 s.updateReturningSpine(1/60);const initial=s.returningSpineSnapshot;assert.ok(initial);
 const launch=s.drainSpineCues();assert.equal(launch.length,1);assert.equal(launch[0].phase,'launch');
 let life=sampleSpineLifecycle(null,{...input(s),receipts:launch});assert.equal(life.pose,null);
 assert.equal(wrists(s).starterMotion.spine.id,initial.attackId);
 s.progression.returningSpine=5;
 let catchReceipt=null,turns=0,actualHits=0;
 for(let i=0;i<180&&s.returningSpineSnapshot;i++){
  if(i===55)s.position.y=630;
  s.elapsed+=1/60;s.updateReturningSpine(1/60);
  const receipts=s.drainSpineCues(),before=JSON.stringify(receipts),impacts=s.drainImpacts();
  for(const a of receipts){
   assert.equal(a.rank,initial.rank);assert.equal(a.attackId,initial.attackId);
   if(a.phase==='turn')turns++;
   if(a.phase==='hit'){actualHits++;if(a.target.hpDamage>0)assert.ok(impacts.some(h=>h.id===a.target.impactId));else assert.equal(a.target.impactId,null);}
   if(a.phase==='catch')catchReceipt=a;
  }
  life=sampleSpineLifecycle(life.state,{...input(s),receipts});
  assert.equal(JSON.stringify(receipts),before);
  if(!catchReceipt)assert.equal(life.pose,null);
  wrists(s,life.pose);
  assert.deepEqual(s.drainSpineCues(),[]);
 }
 assert.ok(catchReceipt&&life.pose);assert.equal(turns,1);assert.equal(actualHits,3);
 assert.equal(life.pose.id,catchReceipt.id);assert.equal(catchReceipt.y,630);assert.equal(s.returningSpineSnapshot,null);
 assert.equal(s.combatContributions.bySource.returningSpine.hpDamage,23);
 const held=sampleSpineLifecycle(life.state,{...input(s),paused:true,receipts:[catchReceipt]});assert.deepEqual(held.pose,life.pose);
 assert.equal(sampleSpineLifecycle(held.state,{...input(s),time:s.elapsed+.23,receipts:[catchReceipt]}).pose,null);
 assert.equal(s.gold,17);
});
test('actual expiry and missing launch history never synthesize a catch or extra damage',()=>{
 const s=start('returningSpine');s.enemies=[enemy(20)];s.updateReturningSpine(1/60);
 const launch=s.drainSpineCues(),a=sampleSpineLifecycle(null,{...input(s),receipts:launch});
 s.elapsed=3.1;s.updateReturningSpine(1/60);
 const receipts=s.drainSpineCues();assert.equal(receipts.length,1);assert.equal(receipts[0].phase,'expire');
 const b=sampleSpineLifecycle(a.state,{...input(s),receipts});assert.equal(b.pose,null);assert.equal(b.state.flight,null);assert.equal(s.returningSpineSnapshot,null);
 assert.equal(s.enemies[0].hp,100);assert.deepEqual(s.drainImpacts(),[]);
 assert.equal(sampleSpineLifecycle(null,{...input(s),receipts}).pose,null);
});
