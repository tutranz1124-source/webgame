import test from 'node:test';
import assert from 'node:assert/strict';
import {BOSS_RULES,BOSS_CADENCE_EXPERIMENT,BOSS_RECOVERY_FACTORS,newBoss,beginAdvancedBossAttack,bossPatternHits,bossPatternWarning} from '../src/core/boss-director.ts';
import {newElite} from '../src/core/encounters.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {summarizeRun} from '../src/core/run-archive.ts';
const start=(opts={})=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{difficulty:'hard',advancedBoss:true,bossCadence:true,cosmeticOnlyGold:true,...opts});s.setPause('start',false);return s;};
test('cadence locks only recovery; all tiers and patterns retain warning geometry and damage',()=>{
 for(const hp of [420,294,147,1])for(let attacks=0;attacks<12;attacks++){
  const state={...newBoss(),attacks},origin={x:600,y:600},target={x:650,y:610};
  const a=beginAdvancedBossAttack(state,hp,origin,target),b=beginAdvancedBossAttack(state,hp,origin,target,true);
  const {recovery:ar,...ap}=a.pattern,{recovery:br,...bp}=b.pattern;
  assert.deepEqual(ap,bp);assert.equal(br,ar*BOSS_RECOVERY_FACTORS[b.tier]);
  assert.equal(b.recoveryDuration,br);assert.ok(br>=1.1);assert.ok(Object.isFrozen(b.pattern));
  assert.deepEqual(bossPatternWarning(7,a.pattern,a.pattern.windup/2),bossPatternWarning(7,b.pattern,b.pattern.windup/2));
  for(const p of [origin,target,{x:700,y:700}])assert.equal(bossPatternHits(a.pattern,p),bossPatternHits(b.pattern,p));
  assert.equal(state.attacks,attacks);
 }
});
test('actual elite update locks cadence through windup and uses it after release',()=>{
 const s=start(),e={id:100,x:s.position.x+10,y:s.position.y,hp:BOSS_RULES.hp*1.4*.3,elite:newElite(),boss:newBoss()};
 s.enemies=[e];s.updateElite(e,e.elite,1/60,[]);
 assert.equal(e.elite.phase,'windup');assert.equal(e.boss.tier,3);
 const pattern=e.boss.pattern;assert.equal(e.elite.remaining,pattern.windup);
 e.hp=BOSS_RULES.hp*1.4*.8;
 s.updateElite(e,e.elite,pattern.windup,[]);
 assert.equal(e.elite.phase,'recovery');assert.equal(e.elite.remaining,pattern.recovery);assert.equal(e.boss.pattern,pattern);
});
test('Hard advanced-only opt-in, independent terminal identity and archive rejection',()=>{
 const s=start({lateHardPressure:true,starterOffer:true});s.abandonRun();assert.equal(s.runReport.bossExperiment,BOSS_CADENCE_EXPERIMENT);assert.ok(s.runReport.difficultyExperiment);assert.ok(s.runReport.experiment);assert.equal(summarizeRun(1,s.runReport),null);
 for(const opts of [{difficulty:'standard'},{difficulty:'chaos'},{advancedBoss:false},{bossCadence:false}]){
  const a=start(opts);assert.equal(a.bossCadenceEnabled,false);a.abandonRun();assert.ok(!Object.hasOwn(a.runReport,'bossExperiment'));assert.ok(summarizeRun(1,a.runReport));
 }
});
