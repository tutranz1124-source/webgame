import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {availableStarterWeapons,availableSelectableStarterWeapons,enabledXpWeaponIds} from '../src/core/xp-weapon-registry.ts';

const start=(starterWeapon,opts={})=>{
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon,selectableStartersOnly:true,cosmeticOnlyGold:true,pauseOnLevelUp:false,...opts});
 s.setPause('start',false);return s;
};
test('selectable candidate roster excludes Carapace without changing diagnostic or XP gates',()=>{
 const flags=['pistonFist','returningSpine','sporeMortar','reactiveCarapace'];
 for(let mask=0;mask<16;mask++){
  const gates=Object.fromEntries(flags.map((id,i)=>[id+'Enabled',!!(mask&(1<<i))]));
  const selectable=availableSelectableStarterWeapons(gates),diagnostic=availableStarterWeapons(gates);
  assert.deepEqual(selectable,diagnostic.filter(id=>id!=='reactiveCarapace'));
  assert.equal(enabledXpWeaponIds(gates).includes('reactiveCarapace'),gates.reactiveCarapaceEnabled);
  assert.ok(Object.isFrozen(selectable));
 }
 assert.throws(()=>start('reactiveCarapace'),RangeError);
 assert.equal(start('reactiveCarapace',{selectableStartersOnly:false}).progression.reactiveCarapace,1);
 assert.throws(()=>start('reactiveCarapace',{selectableStartersOnly:false,reactiveCarapace:false}),RangeError);
});
test('all seven candidate starters preserve initial build and deterministic simulation',()=>{
 const gates={pistonFistEnabled:true,returningSpineEnabled:true,sporeMortarEnabled:true,reactiveCarapaceEnabled:true};
 const ids=availableSelectableStarterWeapons(gates);assert.equal(ids.length,7);
 for(const id of ids){
  const a=start(id),b=start(id,{selectableStartersOnly:false});
  assert.equal(a.progression[id],1);assert.equal(a.progression.activeSlots,1);assert.equal(a.progression.reactiveCarapace,0);
  for(let i=0;i<120;i++){
   a.advance(1/60,{x:0,y:0});b.advance(1/60,{x:0,y:0});
  }
  assert.deepEqual(a.runStats,b.runStats);assert.deepEqual(a.position,b.position);
  assert.deepEqual(a.progression.offer,b.progression.offer);assert.deepEqual(a.combatContributions,b.combatContributions);
  assert.deepEqual(a.drainImpacts(),b.drainImpacts());
 }
});
test('Carapace remains a legal earned supplementary weapon and emits existing linked retaliation receipt',()=>{
 // Keep the original Carapace-only eligibility fixture deterministic by
 // disabling the other experimental XP weapons at construction.
 const a=start('spit',{pistonFist:false,returningSpine:false,sporeMortar:false});
 Object.assign(a.progression,{spit:5,slappy:5,bubble:5,attack:3,speed:3,health:3});
 a.progression.addXp(a.progression.threshold);const o=a.progression.offer;
 assert.ok(o.choices.some(q=>q.id==='reactiveCarapace'));
 assert.ok(a.choose(o.id,'reactiveCarapace'));assert.equal(a.progression.reactiveCarapace,1);assert.equal(a.progression.activeSlots,4);
 assert.deepEqual(a.shopOffers,[]);
 const enemy={id:100,x:a.position.x+10,y:a.position.y,hp:100};a.enemies=[enemy];
 a.hurtPlayer(8,enemy,'contact','contact',enemy);
 const cue=a.drainCarapaceCues()[0];assert.equal(cue.incomingHpDamage,8);assert.equal(cue.target.hpDamage,34);assert.equal(enemy.hp,66);
 const impacts=a.drainImpacts();assert.equal(cue.incomingImpactId,impacts[0].id);assert.equal(cue.target.impactId,impacts[1].id);
});
