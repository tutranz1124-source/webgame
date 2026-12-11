import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
const start=(opts={},wallet=new GoldWallet())=>{const s=new VisualCombat(true,wallet,true,false,opts,true,true);s.setPause('start',false);return s;};
test('actual accepted Chitin and Horn XP selections produce one receipt each; no pending or rejected animation',()=>{
 for(const id of ['chitinBlades','bioelectricHorn']){
  const s=start({[id]:true,pauseOnLevelUp:false,cosmeticOnlyGold:true});
  for(let i=0;i<3;i++){
   s.progression.addXp(s.progression.threshold);const offer=s.progression.offer,cursor=s.mutationReceipts().latestId;
   assert.deepEqual(s.mutationReceipts(cursor).receipts,[]);
   assert.equal(s.choose(offer.id+100,'spit'),false);assert.equal(s.mutationReceipts().latestId,cursor);
   const result=s.autoUpgrade({...DEFAULT_AUTO_UPGRADE,xp:true,gold:true,mutationFocus:id});
   assert.equal(result.kind,'xp');const r=s.mutationReceipts(cursor).receipts;
   assert.equal(r.length,1);assert.equal(r[0].choice,result.id);assert.equal(r[0].level,s.progression.level);
   assert.equal(r[0].offerId,offer.id);assert.equal(s.choose(offer.id,result.id),false);
  }
  const r=s.mutationReceipts().receipts.find(x=>x.choice===id);assert.ok(r);
  assert.deepEqual(r.changes,[{id,from:0,to:1}]);assert.equal(s.progression[id],1);assert.equal(s.gold,0);assert.equal(s.paused,false);
 }
});
test('actual XP fusion reports consumed passive/weapon and installed result, without invented attack',()=>{
 const s=start();Object.assign(s.progression,{spit:0,bubble:3,health:3});s.progression.addXp(4);
 const o=s.progression.offer;assert.equal(s.choose(o.id,'fusion',false),false);assert.equal(s.mutationReceipts().latestId,0);
 assert.equal(s.choose(o.id,'fusion',true,'living-fortress'),true);const r=s.mutationReceipts().receipts[0];
 assert.equal(r.recipe,'living-fortress');assert.deepEqual(r.changes,[{id:'bubble',from:3,to:0},{id:'fortress',from:0,to:1},{id:'health',from:3,to:0}]);
 assert.deepEqual(s.drainFusionCues(),[]);
});
test('fixture writes, legacy Gold shop and terminal rejected XP do not emit XP receipts',()=>{
 const s=start({},new GoldWallet(100));s.progression.spit=2;
 assert.equal(s.mutationReceipts().latestId,0);assert.equal(s.openShop(),true);
 const q=s.shopOffers.find(x=>x.id==='spit');assert.ok(q);assert.equal(s.buyShopUpgrade(q),true);s.closeShop();
 assert.equal(s.mutationReceipts().latestId,0);s.progression.addXp(s.progression.threshold);const o=s.progression.offer;
 s.abandonRun();assert.equal(s.choose(o.id,o.choices[0].id),false);assert.equal(s.mutationReceipts().latestId,0);
});
