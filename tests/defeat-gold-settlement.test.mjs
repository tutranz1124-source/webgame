import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {RunLifecycle} from '../src/core/run-lifecycle.ts';
const start=(w=new GoldWallet(),opts={})=>{const s=new VisualCombat(true,w,false,false,{cosmeticOnlyGold:true,settleDefeatGold:true,...opts});s.setPause('start',false);return s;};
const earn=s=>{s.hit({id:100,x:900,y:600,hp:1},2);};
const die=s=>{s.hp=1;s.hurtPlayer(8,{x:620,y:600},'contact','contact');};
test('defeat pending outcome freezes run and credits only earned pending loot',()=>{
 const s=start(new GoldWallet(20));earn(s);die(s);
 assert.equal(s.runPhase,'settlement');assert.equal(s.settlementOutcome,'defeat');assert.equal(s.runResult,null);assert.equal(s.runReport,null);
 assert.equal(s.runStats.goldPending,2);assert.equal(s.gold,20);assert.equal(s.settleVictory(),false);assert.equal(s.abandonRun(),false);
 const elapsed=s.elapsed;s.advance(.1,{x:1,y:0});assert.equal(s.elapsed,elapsed);
 assert.equal(s.settleRun(),true);assert.equal(s.runResult.outcome,'defeat');assert.equal(s.runResult.goldCollected,2);assert.equal(s.runResult.goldPending,0);
 assert.equal(s.runResult.walletBalance,22);assert.equal(s.runReport.result,s.runResult);assert.equal(s.settlementOutcome,null);
 assert.equal(s.settleRun(),false);assert.equal(s.abandonRun(),false);assert.equal(s.gold,22);
});
test('failed defeat settlement retains drops; retry cannot be reentered or abandoned',()=>{
 let allow=false,writes=0,s;
 const w=new GoldWallet(0,()=>{assert.equal(s.settleRun(),false);assert.equal(s.abandonRun(),false);assert.equal(s.runResult,null);if(!allow)return false;writes++;return true;});
 s=start(w);earn(s);die(s);assert.equal(s.settleRun(),false);assert.equal(s.runStats.goldPending,2);assert.equal(w.balance,0);assert.equal(s.runReport,null);
 allow=true;assert.equal(s.settleRun(),true);assert.equal(writes,1);assert.equal(w.balance,2);assert.equal(s.settleRun(),false);
});
test('legacy default, noncosmetic Gold and abandonment preserve forfeiture',()=>{
 for(const opts of [{settleDefeatGold:false},{cosmeticOnlyGold:false}]){
  const s=start(new GoldWallet(),opts);earn(s);die(s);assert.equal(s.runResult.outcome,'defeat');assert.equal(s.runResult.goldPending,2);assert.equal(s.gold,0);
 }
 const s=start();earn(s);assert.equal(s.abandonRun(),true);assert.equal(s.runResult.outcome,'abandoned');assert.equal(s.runResult.goldPending,2);assert.equal(s.settleRun(),false);
});
test('no pending Gold on defeat finishes without wallet write or recovery screen',()=>{
 let writes=0;const s=start(new GoldWallet(0,()=>{writes++;return true;}));die(s);
 assert.equal(s.runPhase,'defeat');assert.equal(s.runResult.goldPending,0);assert.equal(writes,0);
});
test('lifecycle cannot replace prepared defeat or finish before Gold settlement',()=>{
 const l=new RunLifecycle(),stats={elapsed:1,kills:1,level:1,xpCollected:0,goldCollected:0,goldSpent:0,autoGoldSpent:0,goldPending:2,xpPending:1,walletBalance:0,bossCleared:false};
 assert.equal(l.prepareDefeat(false),false);assert.equal(l.prepareDefeat(true),true);assert.equal(l.phase(false),'settlement');
 assert.equal(l.finish('abandoned',stats),false);assert.equal(l.finish('defeat',stats),false);
 assert.equal(l.prepare({bossCleared:true,liveEnemies:0,hostileShots:0,pendingOffer:false,defeated:false}),false);
 assert.equal(l.finish('defeat',{...stats,goldPending:0,goldCollected:2,walletBalance:2}),true);assert.equal(l.settlementOutcome,null);
});
