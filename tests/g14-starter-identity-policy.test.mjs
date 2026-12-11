import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_AUTO_UPGRADE,validPolicy,starterIdentityBonus,xpUpgradeScore,chooseAutoXp,chooseAutoGold} from '../src/core/auto-upgrade.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
const base={...DEFAULT_AUTO_UPGRADE,xp:true,gold:true,stationaryAware:true,buildAware:true};
const policy={...base,starterIdentityAware:true};
const sim=id=>new VisualCombat(true,new GoldWallet(100),true,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon:id,starterOffer:true,cosmeticOnlyGold:true},true,true,true);
const context=(s,hp=100)=>({progression:s.progression,hp,nearbyEnemies:2});
test('bounded installed starter preference, no low-HP or ungated bonus',()=>{
 for(const id of ['spit','bubble','wiring','returningSpine']){
  const s=sim(id),p=s.progression;
  for(let rank=1;rank<=5;rank++){
   p[id]=rank;const c=context(s);
   assert.equal(starterIdentityBonus(id,c,policy),[36,24,12,0,0][rank-1]);
   assert.equal(starterIdentityBonus(id,c,base),0);
   assert.equal(starterIdentityBonus(id,context(s,64),policy),0);
   assert.equal(starterIdentityBonus(id,c,{...policy,stationaryAware:false}),0);
   assert.equal(starterIdentityBonus(id,c,{...policy,style:'fusion-prep'}),0);
   assert.equal(starterIdentityBonus('health',c,policy),0);
  }
 }
 assert.equal(validPolicy({...base,starterIdentityAware:'yes'}),false);
 assert.equal(validPolicy(policy),true);
});
test('melee and delayed starters retain ranged acquisition priority until independent coverage',()=>{
 for(const id of ['slappy','pistonFist','sporeMortar','reactiveCarapace']){
  const s=sim(id),p=s.progression;
  assert.equal(starterIdentityBonus(id,context(s),policy),0);
  p.spit=1;assert.equal(starterIdentityBonus(id,context(s),policy),0);
  p.spit=2;assert.equal(starterIdentityBonus(id,context(s),policy),id==='reactiveCarapace'?0:36);
 }
});
test('actual earned offer scoring changes only XP preference; manual fusion and Gold unaffected',()=>{
 const s=sim('wiring'),p=s.progression,c=context(s);
 p.addXp(p.threshold);const o=p.offer;
 assert.deepEqual(o.choices.map(q=>q.id),['wiring','spit','health']);
 assert.equal(chooseAutoXp(o,c,base),'spit');assert.equal(chooseAutoXp(o,c,policy),'wiring');
 assert.equal(xpUpgradeScore('health',c,base),xpUpgradeScore('health',c,policy));
 assert.equal(chooseAutoXp({...o,choices:[...o.choices,{id:'fusion'}]},c,policy),null);
 assert.equal(chooseAutoXp({...o,choices:[{id:'wiring',specializationOptions:[{}]}]},c,policy),null);
 const quotes=[{id:'wiring',cost:20},{id:'spit',cost:20}];
 assert.deepEqual(chooseAutoGold(quotes,c,base,100,0),chooseAutoGold(quotes,c,policy,100,0));
 assert.equal(p.wiring,1);assert.equal(p.xp,p.threshold);
});
