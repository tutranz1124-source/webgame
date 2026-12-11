import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {CARAPACE_RULES,carapaceDamage} from '../src/core/reactive-carapace.ts';
import {availableStarterWeapons} from '../src/core/xp-weapon-registry.ts';
import {openRunArchive} from '../src/core/run-archive.ts';
const start=(options={})=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{reactiveCarapace:true,starterWeapon:'reactiveCarapace',pauseOnLevelUp:false,cosmeticOnlyGold:true,...options});s.setPause('start',false);return s;};
const enemy=(id,x=615,hp=100,extra={})=>({id,x,y:600,hp,...extra});
const contact=(s,e,damage=8)=>s.hurtPlayer(damage,e,'contact','contact',e);
test('rank-one starter gate and XP-only identity',()=>{
 assert.throws(()=>start({reactiveCarapace:false}),RangeError);
 assert.ok(availableStarterWeapons({reactiveCarapaceEnabled:true}).includes('reactiveCarapace'));
 const s=start();assert.equal(s.progression.activeSlots,1);assert.equal(s.progression.reactiveCarapace,1);assert.equal(s.progression.xp,0);assert.equal(s.gold,17);assert.equal(carapaceDamage(5),70);assert.equal(carapaceDamage(0),0);
});
test('actual accepted contact creates one retaliation with linked incoming and outgoing impacts',()=>{
 const s=start(),a=enemy(100),b=enemy(101);s.enemies=[a,b];const hp=s.hp;contact(s,a);
 assert.equal(s.hp,hp-8);assert.equal(a.hp,66);assert.equal(b.hp,100);
 const q=s.drainCarapaceCues()[0],impacts=s.drainImpacts();assert.equal(q.incomingImpactId,impacts[0].id);assert.equal(q.target.impactId,impacts[1].id);assert.equal(q.incomingHpDamage,8);assert.equal(q.target.hpDamage,34);assert.equal(q.attackId,s.playerAttackSnapshots[0].id);assert.ok(Object.isFrozen(q.target));
 contact(s,b);assert.equal(b.hp,100);assert.deepEqual(s.drainCarapaceCues(),[]);
 s.elapsed=1;s.hurtTimer=0;contact(s,b);assert.equal(b.hp,100);assert.deepEqual(s.drainCarapaceCues(),[]);
 s.elapsed=2;s.hurtTimer=0;contact(s,b);assert.equal(b.hp,66);assert.equal(s.reactiveCarapaceStats.strikes,2);
});
test('no retaliation from projectile, blast, spoofed actor, or lethal incoming attack',()=>{
 for(const source of ['shooter','toxic','elite','exploder','boss','unknown']){
  const s=start(),a=enemy(1);s.enemies=[a];s.hurtPlayer(8,a,'blast',source,a);assert.equal(a.hp,100);assert.deepEqual(s.drainCarapaceCues(),[]);
 }
 const s=start(),a=enemy(1);s.enemies=[a];contact(s,{...a});assert.equal(a.hp,100);assert.deepEqual(s.drainCarapaceCues(),[]);
 s.hurtTimer=0;s.hp=1;contact(s,a);assert.equal(a.hp,100);assert.equal(s.defeated,true);assert.deepEqual(s.drainCarapaceCues(),[]);
});
test('shield-only outgoing contact consumes cooldown; later kill credits XP and exact contribution',()=>{
 const s=start(),a=enemy(1,615,100,{shield:{sourceId:999,hp:100,expiresAt:10}});s.enemies=[a];contact(s,a);assert.equal(a.hp,100);assert.equal(s.drainCarapaceCues()[0].target.impactId,null);
 s.elapsed=2;s.hurtTimer=0;const b=enemy(2,615,5);s.enemies=[b];contact(s,b);
 assert.equal(s.kills,1);assert.equal(s.xpEconomy.earned,1);assert.deepEqual(s.combatContributions.bySource.reactiveCarapace,{hpDamage:5,hits:1,kills:1});assert.equal(s.gold,17);
});
test('real normal-enemy tick triggers retaliation; no autonomous attack without contact',()=>{
 const s=start();s.spawnTimer=1000;const a=enemy(100,650,100);s.enemies=[a];s.advance(1/60,{x:0,y:0});assert.equal(a.hp,100);
 a.x=s.position.x+10;a.y=s.position.y;s.advance(1/60,{x:0,y:0});assert.equal(a.hp,66);assert.equal(s.drainCarapaceCues().length,1);
});
test('accepted XP adds Carapace and archive preserves rank',()=>{
 const s=start({starterWeapon:'spit'});Object.assign(s.progression,{spit:5,slappy:5,bubble:5,attack:3,speed:3,health:3});
 s.progression.addXp(s.progression.threshold);const o=s.progression.offer;assert.ok(o.choices.some(q=>q.id==='reactiveCarapace'));assert.equal(s.choose(o.id,'reactiveCarapace'),true);assert.equal(s.progression.activeSlots,4);assert.deepEqual(s.mutationReceipts().receipts[0].changes,[{id:'reactiveCarapace',from:0,to:1}]);assert.deepEqual(s.shopOffers,[]);
 s.abandonRun();const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},archive=openRunArchive(storage).session;assert.equal(archive.recordRun(archive.beginRun().id,s.runReport),'ok');assert.equal(openRunArchive(storage).session.snapshot.entries[0].build.reactiveCarapace,1);
});
