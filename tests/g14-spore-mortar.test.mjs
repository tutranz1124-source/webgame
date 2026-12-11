import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {MORTAR_RULES,mortarStats,selectMortarTarget,mortarContacts,launchMortar} from '../src/core/spore-mortar.ts';
import {availableStarterWeapons} from '../src/core/xp-weapon-registry.ts';
import {openRunArchive} from '../src/core/run-archive.ts';
const start=(options={})=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{sporeMortar:true,starterWeapon:'sporeMortar',pauseOnLevelUp:false,cosmeticOnlyGold:true,...options});s.setPause('start',false);return s;};
const enemy=(id,x=650,y=600,hp=100,extra={})=>({id,x,y,hp,...extra});
test('gated starter and deterministic fixed ground target',()=>{
 assert.throws(()=>start({sporeMortar:false}),RangeError);
 assert.ok(availableStarterWeapons({sporeMortarEnabled:true}).includes('sporeMortar'));
 const s=start();assert.equal(s.progression.activeSlots,1);assert.equal(s.progression.sporeMortar,1);assert.equal(s.progression.xp,0);assert.equal(s.gold,17);
 assert.deepEqual(mortarStats(5),{damage:52,range:242,radius:60});
 const rows=[enemy(9),enemy(3),enemy(1,601,600,0),enemy(2,602,600,100,{emergesAt:10})];
 assert.equal(selectMortarTarget(s.position,rows,0,1).id,3);
});
test('delayed blast locks rank and position; cap, spawn immunity, shield and actual impact attribution',()=>{
 const s=start(),a=enemy(1),b=enemy(2,655,600,5),c=enemy(3,660,600,100,{shield:{sourceId:999,hp:100,expiresAt:10}}),d=enemy(4,665),e=enemy(5,670),em=enemy(6,650,600,100,{emergesAt:10});
 s.enemies=[a,b,c,d,e,em];s.updateSporeMortar();const f=s.sporeMortarSnapshot;assert.equal(f.rank,1);assert.equal(f.x,650);assert.equal(f.progress,0);assert.equal(s.playerAttackSnapshots[0].id,f.attackId);
 s.progression.sporeMortar=5;s.elapsed=.64;s.updateSporeMortar();assert.equal(a.hp,100);assert.deepEqual(s.drainImpacts(),[]);
 s.elapsed=.65;s.updateSporeMortar();assert.equal(s.sporeMortarSnapshot,null);assert.equal(a.hp,76);assert.ok(b.hp<=0);assert.equal(c.hp,100);assert.equal(d.hp,76);assert.equal(e.hp,100);assert.equal(em.hp,100);
 const cues=s.drainMortarCues(),impacts=s.drainImpacts();assert.deepEqual(cues.map(q=>q.phase),['launch','detonate']);assert.ok(cues.every(q=>q.rank===1&&q.attackId===f.attackId&&q.projectileId===f.id));assert.deepEqual(cues[1].targets.map(q=>q.hpDamage),[24,5,0,24]);assert.deepEqual(cues[1].targets.map(q=>q.impactId),[impacts[0].id,impacts[1].id,null,impacts[2].id]);assert.deepEqual(s.combatContributions.bySource.sporeMortar,{hpDamage:53,hits:3,kills:1});assert.equal(s.xpEconomy.earned,1);
 s.updateSporeMortar();assert.deepEqual(s.drainMortarCues(),[]);assert.equal(s.gold,17);
});
test('moving target can leave fixed footprint; a missed shot still detonates once',()=>{
 const s=start(),a=enemy(10);s.enemies=[a];s.updateSporeMortar();a.x=900;s.position.y=650;
 s.elapsed=.65;s.updateSporeMortar();const q=s.drainMortarCues();assert.equal(q[1].x,650);assert.equal(q[1].y,600);assert.deepEqual(q[1].targets,[]);assert.equal(a.hp,100);assert.equal(s.sporeMortarStats.detonations,1);
});
test('paused/terminal update cannot detonate; pure collision deduplicates actor IDs',()=>{
 const s=start(),a=enemy(10);s.enemies=[a];s.updateSporeMortar();const f=s.sporeMortarSnapshot;
 s.setPause('manual',true);s.updateSporeMortar();assert.deepEqual(s.sporeMortarSnapshot,f);s.setPause('manual',false);
 const flight=launchMortar(1,1,1,0,s.position,a);
 assert.deepEqual(mortarContacts(flight,[a,a],.64),[]);assert.equal(mortarContacts(flight,[a,a],.65).length,1);
 s.abandonRun();s.elapsed=1;s.updateSporeMortar();assert.equal(s.sporeMortarSnapshot,null);assert.equal(a.hp,100);assert.equal(s.sporeMortarStats.detonations,0);
});
test('accepted XP adds Mortar and archive preserves rank without Gold power',()=>{
 const s=start({starterWeapon:'spit'});Object.assign(s.progression,{spit:5,slappy:5,bubble:5,attack:3,speed:3,health:3});
 s.progression.addXp(s.progression.threshold);const offer=s.progression.offer;assert.ok(offer.choices.some(q=>q.id==='sporeMortar'));assert.equal(s.choose(offer.id,'sporeMortar'),true);
 assert.deepEqual(s.mutationReceipts().receipts[0].changes,[{id:'sporeMortar',from:0,to:1}]);assert.equal(s.progression.activeSlots,4);assert.deepEqual(s.shopOffers,[]);
 s.abandonRun();const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},archive=openRunArchive(storage).session;
 assert.equal(archive.recordRun(archive.beginRun().id,s.runReport),'ok');assert.equal(openRunArchive(storage).session.snapshot.entries[0].build.sporeMortar,1);
});
