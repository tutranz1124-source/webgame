import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STARTER_COMPLEMENTS} from '../src/core/progression.ts';
import {DIVERSE_STARTER_OFFER_EXPERIMENT} from '../src/core/run-report.ts';
import {summarizeRun} from '../src/core/run-archive.ts';
const start=(starterWeapon,opts={})=>new VisualCombat(true,new GoldWallet(0),true,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,bioelectricHorn:true,starterWeapon,starterOffer:true,starterOfferDiverse:true,cosmeticOnlyGold:true,...opts},true,true,true);
const offer=p=>{p.addXp(p.threshold);return p.offer;};
test('eight first offers use eligible diverse complements, preserve own rank and health',()=>{
 const expected={spit:'wiring',slappy:'wiring',bubble:'bioelectricHorn',wiring:'spit',pistonFist:'returningSpine',returningSpine:'bone',sporeMortar:'wiring',reactiveCarapace:'spit'};
 assert.deepEqual(STARTER_COMPLEMENTS,expected);assert.ok(Object.isFrozen(STARTER_COMPLEMENTS));
 for(const [id,complement] of Object.entries(expected)){
  const p=start(id).progression;const o=offer(p);
  assert.deepEqual(o.choices.map(q=>q.id),[id,complement,'health']);assert.equal(p.activeSlots,1);
  assert.ok(p.accept(o.id,complement));assert.equal(p[complement],1);assert.equal(p[id],1);assert.equal(p.activeSlots,2);assert.equal(p.xp,0);
 }
});
test('disabled complementary gates fall back; v2 alone cannot change legacy offers',()=>{
 const p=start('bubble',{bioelectricHorn:false}).progression;
 assert.deepEqual(offer(p).choices.map(q=>q.id),['bubble','spit','health']);
 const a=start('pistonFist',{returningSpine:false}).progression;
 assert.deepEqual(offer(a).choices.map(q=>q.id),['pistonFist','spit','health']);
 const b=start('bubble',{starterOffer:false}).progression;
 assert.equal(b.starterOfferDiverseEnabled,false);assert.deepEqual(offer(b).choices.map(q=>q.id),['spit','slappy','speed']);
 const c=start('bubble',{starterOfferDiverse:false}).progression;
 assert.deepEqual(offer(c).choices.map(q=>q.id),['bubble','spit','health']);
});
test('v2 does not change later rotation after identical rank choice, and cannot enter durable archive',()=>{
 for(const id of Object.keys(STARTER_COMPLEMENTS)){
  const a=start(id),b=start(id,{starterOfferDiverse:false});
  for(const s of [a,b]){const p=s.progression;assert.ok(p.accept(offer(p).id,id));}
  assert.deepEqual(offer(a.progression),offer(b.progression));
  a.setPause('start',false);a.abandonRun();assert.equal(a.runReport.experiment,DIVERSE_STARTER_OFFER_EXPERIMENT);assert.equal(summarizeRun(1,a.runReport),null);
 }
});
