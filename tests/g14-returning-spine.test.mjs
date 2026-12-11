import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {SPINE_RULES,spineStats,spineContacts,spineSegment,launchSpine} from '../src/core/returning-spine.ts';
import {availableStarterWeapons} from '../src/core/xp-weapon-registry.ts';
const start=(options={})=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{returningSpine:true,starterWeapon:'returningSpine',pauseOnLevelUp:false,cosmeticOnlyGold:true,...options});s.setPause('start',false);return s;};
const enemy=(id,x,y=600,hp=100,extra={})=>({id,x,y,hp,...extra});
const step=s=>{s.elapsed+=1/60;s.updateReturningSpine(1/60);};
test('starter gate and frozen rank-one stats',()=>{
 assert.throws(()=>start({returningSpine:false}),RangeError);
 assert.ok(availableStarterWeapons({returningSpineEnabled:true}).includes('returningSpine'));
 const s=start();assert.equal(s.progression.activeSlots,1);assert.equal(s.progression.spit,0);assert.equal(s.progression.returningSpine,1);assert.equal(s.progression.level,1);
 assert.deepEqual(spineStats(5),{damage:42,range:288});
});
test('swept contacts are ordered, distinct, capped and exclude emerging/dead actors',()=>{
 const rows=[enemy(8,650),enemy(3,650),enemy(4,680),enemy(9,690),enemy(1,605,600,100,{emergesAt:10}),enemy(2,610,600,0)];
 assert.deepEqual(spineContacts({x:600,y:600},{x:700,y:600},rows,0,new Set()).map(e=>e.id),[3,8,4]);
 assert.deepEqual(spineContacts({x:700,y:600},{x:600,y:600},rows,0,new Set([3,8])).map(e=>e.id),[9]);
 const f=launchSpine(1,1,1,0,{x:1790,y:600},0),end=spineSegment(f,{x:1790,y:600},1);
 assert.equal(end.x,1800);assert.equal(end.arrived,true);
});
test('real flight locks rank, hits once over both legs, links actual HP impacts and catches moving player',()=>{
 const s=start(),a=enemy(10,650),b=enemy(11,710,600,5),c=enemy(12,770,600,100,{shield:{sourceId:999,hp:100,expiresAt:10}}),d=enemy(13,810);
 s.enemies=[a,b,c,d];s.updateReturningSpine(1/60);const initial=s.returningSpineSnapshot;assert.equal(initial.rank,1);assert.equal(s.playerAttackSnapshots[0].id,initial.attackId);
 s.progression.returningSpine=5; // controlled rank change, existing flight keeps its original damage
 for(let i=0;i<180&&s.returningSpineSnapshot;i++){if(i===55)s.position.y=630;step(s);}
 assert.equal(s.returningSpineSnapshot,null);assert.equal(a.hp,82);assert.ok(b.hp<=0);assert.equal(c.hp,100);assert.equal(d.hp,100);
 const cues=s.drainSpineCues(),hits=cues.filter(q=>q.phase==='hit'),impacts=s.drainImpacts();
 assert.deepEqual(hits.map(q=>q.target.id),[10,11,12]);assert.deepEqual(hits.map(q=>q.target.hpDamage),[18,5,0]);assert.deepEqual(hits.map(q=>q.target.impactId),[impacts[0].id,impacts[1].id,null]);
 assert.ok(cues.every(q=>q.rank===1&&q.attackId===initial.attackId&&q.projectileId===initial.id));assert.equal(cues.at(-1).phase,'catch');assert.ok(cues.some(q=>q.phase==='turn'));assert.ok(Math.abs(cues.at(-1).y-630)<1e-9);
 assert.deepEqual(s.combatContributions.bySource.returningSpine,{hpDamage:23,hits:2,kills:1});assert.equal(s.gold,17);assert.deepEqual(s.drainSpineCues(),[]);
});
test('return can hit a new target but cannot re-hit outbound contacts; pause and terminal suppress movement',()=>{
 const s=start(),a=enemy(20,650),b=enemy(21,700,625);s.enemies=[a];
 s.updateReturningSpine(1/60);const before=s.returningSpineSnapshot;s.setPause('manual',true);s.updateReturningSpine(1/60);assert.deepEqual(s.returningSpineSnapshot,before);s.setPause('manual',false);
 while(s.returningSpineSnapshot?.phase==='outbound')step(s);
 s.position.y=650;s.enemies.push(b);
 for(let i=0;i<180&&s.returningSpineSnapshot;i++)step(s);
 assert.equal(a.hp,82);assert.equal(b.hp,82);
 assert.equal(s.drainSpineCues().filter(q=>q.phase==='hit'&&q.leg==='returning').length,1);
 s.abandonRun();s.updateReturningSpine(1/60);assert.equal(s.returningSpineSnapshot,null);
});
test('both legs through the same shielded or surviving target consume only one contact',()=>{
 const s=start(),a=enemy(30,650),b=enemy(31,700,600,100,{shield:{sourceId:999,hp:18,expiresAt:10}});
 s.enemies=[a,b];s.updateReturningSpine(1/60);
 for(let i=0;i<180&&s.returningSpineSnapshot;i++)step(s);
 assert.equal(s.returningSpineSnapshot,null);assert.equal(a.hp,82);assert.equal(b.hp,100);
 const hits=s.drainSpineCues().filter(q=>q.phase==='hit');assert.deepEqual(hits.map(q=>[q.target.id,q.target.hpDamage,q.leg]),[[30,18,'outbound'],[31,0,'outbound']]);
 assert.equal(s.drainImpacts().length,1);
});
