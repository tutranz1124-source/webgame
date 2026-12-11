import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {pistonStats,PISTON_RULES,selectPistonTarget} from '../src/core/piston-fist.ts';
import {availableStarterWeapons} from '../src/core/xp-weapon-registry.ts';
import {openRunArchive} from '../src/core/run-archive.ts';
const start=(options={})=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{pauseOnLevelUp:false,cosmeticOnlyGold:true,...options});s.setPause('start',false);return s;};
const enemy=(id,x=650,hp=100,extra={})=>({id,x,y:600,hp,...extra});
test('fresh starter selection is gated and exactly one rank is installed, no synthetic XP receipt',()=>{
 const legacy=start();assert.equal(legacy.progression.spit,1);assert.equal(legacy.progression.pistonFistEnabled,false);
 assert.throws(()=>start({starterWeapon:'pistonFist'}),RangeError);
 assert.throws(()=>start({starterWeapon:'recover'}),RangeError);
 for(const starterWeapon of availableStarterWeapons({pistonFistEnabled:true})){
  const s=start({starterWeapon,pistonFist:true});assert.equal(s.progression[starterWeapon],1);assert.equal(s.progression.activeSlots,1);assert.equal(s.progression.level,1);assert.equal(s.progression.xp,0);assert.equal(s.mutationReceipts().latestId,0);assert.equal(s.gold,17);
 }
});
test('Piston selects one nearest active enemy, ties by ID, ignores emerging/dead/out-of-range',()=>{
 const origin={x:600,y:600},rows=[enemy(8,660),enemy(3,660),enemy(1,601,0),enemy(2,602,100,{emergesAt:10}),enemy(4,691)];
 assert.equal(selectPistonTarget(origin,rows,0,1).id,3);assert.equal(selectPistonTarget(origin,rows.slice(-1),0,1),undefined);assert.equal(selectPistonTarget(origin,rows,0,0),undefined);
 assert.deepEqual(pistonStats(5),{damage:72,range:102});
});
test('actual punch has exact hit identity, cooldown, shield absorption and kill credit',()=>{
 const s=start({pistonFist:true,starterWeapon:'pistonFist'}),a=enemy(2),b=enemy(3,650);
 s.enemies=[b,a];s.updatePistonFist();assert.equal(a.hp,68);assert.equal(b.hp,100);
 const cue=s.drainPistonCues()[0],impact=s.drainImpacts()[0];assert.equal(cue.target.id,2);assert.equal(cue.target.hpDamage,32);assert.equal(cue.target.impactId,impact.id);assert.equal(s.playerAttackSnapshots[0].id,cue.attackId);assert.equal(s.playerAttackSnapshots[0].phase,'active');assert.ok(Object.isFrozen(cue.target));
 s.updatePistonFist();assert.deepEqual(s.drainPistonCues(),[]);
 s.elapsed=.2;assert.equal(s.playerAttackSnapshots[0].phase,'follow-through');
 s.elapsed=2;s.enemies=[enemy(4,650,100,{shield:{sourceId:999,hp:100,expiresAt:10}})];s.updatePistonFist();assert.equal(s.drainPistonCues()[0].target.impactId,null);assert.deepEqual(s.drainImpacts(),[]);
 s.elapsed=4;s.enemies=[enemy(5,650,5)];s.updatePistonFist();assert.equal(s.drainPistonCues()[0].target.hpDamage,5);assert.equal(s.kills,1);assert.deepEqual(s.combatContributions.bySource.pistonFist,{hpDamage:37,hits:2,kills:1});
 assert.equal(s.xpEconomy.earned,1);assert.equal(s.gold,17);assert.equal(s.runStats.goldSpent,0);
 s.setPause('manual',true);s.elapsed=6;s.enemies=[enemy(6)];s.updatePistonFist();assert.equal(s.enemies[0].hp,100);
});
test('XP upgrades, four-slot cap and archive use canonical Piston rank; no Gold quote',()=>{
 const s=start({pistonFist:true});
 Object.assign(s.progression,{spit:5,slappy:5,bubble:5,wiring:0,attack:3,speed:3,health:3});
 s.progression.addXp(s.progression.threshold);const o=s.progression.offer;assert.ok(o.choices.some(q=>q.id==='pistonFist'));assert.equal(s.choose(o.id,'pistonFist'),true);
 assert.deepEqual(s.mutationReceipts().receipts[0].changes,[{id:'pistonFist',from:0,to:1}]);assert.equal(s.paused,false);assert.equal(s.progression.activeSlots,4);assert.deepEqual(s.shopOffers,[]);
 s.abandonRun();assert.equal(s.runReport.build.pistonFist,1);const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const a=openRunArchive(storage).session;assert.equal(a.recordRun(a.beginRun().id,s.runReport),'ok');assert.equal(openRunArchive(storage).session.snapshot.entries[0].build.pistonFist,1);
});
