import test from 'node:test';
import assert from 'node:assert/strict';
import {bossPhaseDamageFactor,BOSS_ARMOR_EXPERIMENT,newBoss} from '../src/core/boss-director.ts';
import {newElite} from '../src/core/encounters.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {summarizeRun} from '../src/core/run-archive.ts';
const start=(opts={})=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{difficulty:'hard',advancedBoss:true,bossPhaseArmor:true,cosmeticOnlyGold:true,...opts});s.setPause('start',false);return s;};
const actor=(s,phase='approach',hp=100)=>({id:100,x:s.position.x+10,y:s.position.y,hp,elite:{...newElite(),phase},boss:newBoss()});
test('boss HP factors, canonical impact and contribution amounts, unchanged normal damage',()=>{
 for(const [phase,factor] of [['approach',.4],['windup',.75],['recovery',1]]){
  const s=start(),e=actor(s,phase);s.enemies=[e];
  assert.deepEqual(s.bossPhaseArmor,{enemyId:100,phase,damageFactor:factor});
  assert.ok(Object.isFrozen(s.bossPhaseArmor));
  for(const kind of ['spit','slap','electric','blast']){
   const before=e.hp;s.hit(e,20,s.position,kind,'spit');
   assert.equal(before-e.hp,20*factor);
   assert.equal(s.drainImpacts()[0].amount,20*factor);
  }
  assert.equal(s.combatContributions.bySource.spit.hpDamage,80*factor);
  const ordinary={id:101,x:e.x,y:e.y,hp:100};s.enemies.push(ordinary);
  s.hit(ordinary,20,s.position,'spit','spit');assert.equal(ordinary.hp,80);
 }
 for(const phase of [undefined,null,'invalid','constructor'])assert.equal(bossPhaseDamageFactor(phase),1);
});
test('shield absorption precedes phase armor; lethal accepted damage and XP credited once',()=>{
 const s=start(),e=actor(s,'approach',12);
 e.shield={sourceId:99,hp:10,expiresAt:10};s.enemies=[e];
 s.hit(e,10,s.position,'spit','spit');assert.equal(e.hp,12);assert.deepEqual(s.drainImpacts(),[]);
 s.hit(e,20,s.position,'spit','spit');assert.equal(e.hp,4);assert.equal(s.drainImpacts()[0].amount,8);
 s.hit(e,20,s.position,'spit','spit');assert.equal(s.kills,1);assert.equal(s.xpEconomy.earned,12);
 assert.equal(s.drainImpacts()[0].amount,4);assert.equal(s.combatContributions.bySource.spit.hpDamage,12);
 s.hit(e,20,s.position,'spit','spit');assert.equal(s.kills,1);assert.equal(s.xpEconomy.earned,12);assert.equal(s.bossPhaseArmor,null);
});
test('explicit Hard advanced gate; experiment identity and ordinary report parity',()=>{
 for(const opts of [{difficulty:'standard'},{difficulty:'chaos'},{advancedBoss:false},{bossPhaseArmor:false}]){
  const s=start(opts),e=actor(s);s.enemies=[e];assert.equal(s.bossPhaseArmor,null);
  s.hit(e,20,s.position,'spit','spit');assert.equal(e.hp,80);s.abandonRun();assert.ok(!Object.hasOwn(s.runReport,'bossArmorExperiment'));assert.ok(summarizeRun(1,s.runReport));
 }
 const s=start({bossCadence:true,lateHardPressure:true,starterOffer:true});s.abandonRun();
 assert.equal(s.runReport.bossArmorExperiment,BOSS_ARMOR_EXPERIMENT);
 assert.ok(s.runReport.bossExperiment&&s.runReport.difficultyExperiment&&s.runReport.experiment);
 assert.equal(summarizeRun(1,s.runReport),null);
});
