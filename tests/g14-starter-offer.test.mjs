import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {availableStarterWeapons} from '../src/core/xp-weapon-registry.ts';

const gates={pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true};
const ids=availableStarterWeapons({pistonFistEnabled:true,returningSpineEnabled:true,sporeMortarEnabled:true,reactiveCarapaceEnabled:true});
const start=(starterWeapon,starterOffer)=>new VisualCombat(true,new GoldWallet(0),true,false,{...gates,starterWeapon,starterOffer,cosmeticOnlyGold:true,pauseOnLevelUp:false},true,true,true);
const offer=p=>{p.addXp(p.threshold);return p.offer;};
test('opt-in first earned offer includes own rank, complementary weapon and HP across eight starters',()=>{
 assert.equal(ids.length,8);
 for(const id of ids){
  const p=start(id,true).progression;
  assert.equal(p.offer,null);assert.equal(p.xp,0);assert.equal(p.activeSlots,1);
  p.addXp(p.threshold-1);assert.equal(p.offer,null);
  p.addXp(1);const o=p.offer;
  assert.deepEqual(o.choices.map(q=>q.id),[id,id==='spit'?'wiring':'spit','health']);
  assert.ok(Object.isFrozen(o.choices));assert.equal(p[id],1);
  assert.equal(p.accept(o.id,'speed'),false);assert.equal(p.xp,4);
  assert.equal(p.accept(o.id,id),true);assert.equal(p[id],2);assert.equal(p.activeSlots,1);
  assert.equal(p.xp,0);assert.equal(p.level,2);assert.equal(p.accept(o.id,id),false);
 }
});
test('disabled or absent gate retains legacy first offer, and later offers match after identical choices',()=>{
 for(const id of ids){
  const a=start(id,false).progression,b=start(id,undefined).progression,c=start(id,true).progression;
  assert.deepEqual(offer(a).choices.map(q=>q.id),['spit','slappy','speed']);
  assert.deepEqual(offer(b),a.offer);
  offer(c);
  assert.ok(a.accept(a.offer.id,'spit'));assert.ok(c.accept(c.offer.id,'spit')||id==='spit'&&c.spit===2);
  assert.deepEqual(offer(a),offer(c));
 }
});
test('full slots and rank cap remain authoritative; gate cannot grant unavailable choices',()=>{
 const p=start('pistonFist',true).progression;
 Object.assign(p,{pistonFist:5,bubble:1,wiring:1,slappy:1});
 const o=offer(p);
 assert.equal(p.activeSlots,4);assert.ok(!o.choices.some(q=>q.id==='spit'||q.id==='pistonFist'));
 assert.ok(o.choices.some(q=>q.id==='health'));assert.equal(new Set(o.choices.map(q=>q.id)).size,o.choices.length);
 assert.equal(p.accept(o.id,'spit'),false);assert.equal(p.xp,4);
});
