import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {chitinStats} from '../src/core/chitin-blades.ts';
import {hornStats} from '../src/core/bioelectric-horn.ts';

// Seed only the prior build; the next rank is an actual accepted XP transaction.
// Direct combat fixture calls isolate attribution and queue order from movement.
function exercise(weapon,rank,eager){
 // Expansion mutations require the parent evolution gate; keep fusion disabled.
 const s=new VisualCombat(false,new GoldWallet(17),false,false,{[weapon]:true,pauseOnLevelUp:false,cosmeticOnlyGold:true},false,true);
 assert.equal(s.progression.evolutionEnabled,true);
 assert.equal(s.progression[weapon+'Enabled'],true);
 s.setPause('start',false);
 Object.assign(s.progression,{spit:0,slappy:5,bubble:5,wiring:5,attack:3,speed:3,health:3,[weapon]:rank-1});
 const chitin=weapon==='chitinBlades',cues=[],impacts=[],expected=[];
 const drain=()=>{
  // Reverse reader order between the two schedules. Each queue has one consumer.
  if(eager)impacts.push(...s.drainImpacts());
  cues.push(...(chitin?s.drainChitinCues():s.drainHornCues()));
  if(!eager)impacts.push(...s.drainImpacts());
 };
 const strike=(r,base)=>{
  const blade=chitin?s.chitinBladeSnapshots[0]:null;
  const p=chitin?{x:blade.x,y:blade.y}:{x:s.position.x+50,y:s.position.y};
  const a={id:base,...p,hp:100};
  const b={id:base+1,x:p.x+(chitin?1:50),y:p.y,hp:5};
  const c={id:base+2,x:p.x+(chitin?2:100),y:p.y,hp:100,shield:{sourceId:999,hp:100,expiresAt:10}};
  s.enemies=[a,b,c];
  const damage=chitin?chitinStats(r).damage:hornStats(r).damage;
  if(chitin)s.updateChitinBlades(0);else s.updateBioelectricHorn();
  assert.equal(a.hp,100-damage);
  assert.ok(b.hp<=0);assert.equal(c.hp,100);
  expected.push({rank:r,base,damage,blade,attackId:chitin?null:s.playerAttackSnapshots.find(q=>q.weapon===weapon).id});
  if(eager)drain();
 };
 if(rank>1)strike(rank-1,100);
 const before=s.combatContributions;
 s.progression.addXp(s.progression.threshold);
 const offer=s.progression.offer;
 assert.ok(offer.choices.some(q=>q.id===weapon));
 assert.equal(s.mutationReceipts().latestId,0);
 assert.equal(s.choose(offer.id+100,weapon),false);
 assert.equal(s.choose(offer.id,weapon),true);
 assert.equal(s.choose(offer.id,weapon),false);
 assert.equal(s.progression[weapon],rank);assert.equal(s.paused,false);
 assert.deepEqual(s.combatContributions,before);
 const receipt=s.mutationReceipts().receipts[0];
 assert.equal(receipt.offerId,offer.id);
 assert.deepEqual(receipt.changes,[{id:weapon,from:rank-1,to:rank}]);
 assert.equal(s.mutationReceipts().latestId,1);
 s.elapsed=2;strike(rank,200);drain();
 assert.deepEqual(s.drainImpacts(),[]);
 assert.deepEqual(s.drainChitinCues(),[]);assert.deepEqual(s.drainHornCues(),[]);
 assert.equal(cues.length,expected.length*(chitin?3:1));
 assert.equal(impacts.length,expected.length*2);
 for(let i=0;i<expected.length;i++){
  const e=expected[i],batch=chitin?cues.slice(i*3,i*3+3):cues[i].targets;
  const actual=chitin?batch.map(q=>q.targetId):batch.map(q=>q.id);
  assert.deepEqual(actual,[e.base,e.base+1,e.base+2]);
  assert.deepEqual(batch.map(q=>q.hpDamage),[e.damage,5,0]);
  assert.deepEqual(batch.map(q=>q.impactId),[impacts[i*2].id,impacts[i*2+1].id,null]);
  assert.deepEqual(impacts.slice(i*2,i*2+2).map(q=>[q.target,q.amount,q.dead]),[[e.base,e.damage,false],[e.base+1,5,true]]);
  if(chitin)for(const q of batch){
   assert.equal(q.rank,e.rank);assert.equal(q.bladeId,e.blade.id);
   assert.equal(q.bladeX,e.blade.x);assert.equal(q.bladeY,e.blade.y);
  }else{
   assert.equal(cues[i].rank,e.rank);assert.equal(cues[i].attackId,e.attackId);
   assert.equal(cues[i].length,hornStats(e.rank).length);
  }
 }
 const summary={hpDamage:expected.reduce((n,e)=>n+e.damage+5,0),hits:expected.length*2,kills:expected.length};
 assert.deepEqual(s.combatContributions.bySource[weapon],summary);
 assert.deepEqual(s.combatContributions.total,summary);assert.equal(s.kills,summary.kills);
 assert.equal(s.gold,17);assert.deepEqual(s.shopOffers,[]);
 assert.deepEqual(s.mutationReceipts().receipts,[receipt]);
 return {cues,impacts,receipt,contributions:s.combatContributions,kills:s.kills,gold:s.gold};
}
for(const weapon of ['chitinBlades','bioelectricHorn'])for(const rank of [1,3,5]){
 test(`${weapon} rank ${rank}: accepted XP and queued hits agree under eager and deferred reads`,()=>{
  assert.deepEqual(exercise(weapon,rank,true),exercise(weapon,rank,false));
 });
}
