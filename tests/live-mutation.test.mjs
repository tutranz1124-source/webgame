import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
const start=(pauseOnLevelUp=false)=>{const s=new VisualCombat(true,new GoldWallet(),false,false,{pauseOnLevelUp});s.spawnTimer=1000;s.setPause('start',false);return s;};
const pickup=(s,value,id=901)=>{s.pickups.push({id,x:s.position.x,y:s.position.y,value});s.advance(1/60,{x:0,y:0});};
const policy={...DEFAULT_AUTO_UPGRADE,xp:true};
test('live pending offer retains identity while movement, clock, XP and hostile damage continue',()=>{
 const s=start();pickup(s,s.progression.threshold);const offer=s.progression.offer;assert.ok(offer);assert.equal(s.paused,false);
 const x=s.position.x,t=s.elapsed;s.advance(.1,{x:1,y:0});assert.ok(s.position.x>x&&s.elapsed>t);
 const hp=s.hp;s.hostileShots.push({id:904,x:s.position.x+1,y:s.position.y,vx:-60,vy:0,life:1,damage:7});s.advance(1/60,{x:0,y:0});assert.ok(s.hp<hp);
 const xp=s.progression.xp;pickup(s,100,902);assert.equal(s.progression.xp,xp+100);assert.equal(s.progression.offer,offer);
 assert.equal(s.canOpenShop,false);assert.equal(s.choose(offer.id,offer.choices[0].id),true);assert.notEqual(s.progression.offer,offer);assert.equal(s.choose(offer.id,offer.choices[0].id),false);assert.equal(s.paused,false);
});
test('live auto XP uses existing transaction and respects independent pause reasons',()=>{
 const s=start();pickup(s,s.progression.threshold);const o=s.progression.offer;s.setPause('manual',true);
 assert.equal(s.autoUpgrade(policy).kind,'blocked');assert.equal(s.progression.offer,o);
 s.setPauseOnLevelUp(true);s.setPauseOnLevelUp(false);assert.equal(s.paused,true);
 s.setPause('manual',false);assert.equal(s.autoUpgrade(policy).kind,'xp');assert.equal(s.progression.level,2);assert.equal(s.progression.offer,null);
});
test('optional legacy level-up pause resumes only its own reason and never overrides host pause',()=>{
 const s=start(true);pickup(s,s.progression.threshold);assert.equal(s.paused,true);s.setPause('host-save',true);s.setPauseOnLevelUp(false);assert.equal(s.paused,true);s.setPause('host-save',false);assert.equal(s.paused,false);s.setPauseOnLevelUp(true);assert.equal(s.paused,true);assert.equal(s.autoUpgrade(policy).kind,'xp');assert.equal(s.paused,false);
});
test('live mode still rejects stale terminal mutations and automatic choice after defeat',()=>{
 const s=start();pickup(s,s.progression.threshold);const o=s.progression.offer;s.hp=1;s.enemies.push({id:100,x:s.position.x,y:s.position.y,hp:20});s.advance(1/60,{x:0,y:0});assert.equal(s.runResult?.outcome,'defeat');assert.equal(s.choose(o.id,o.choices[0].id),false);assert.equal(s.autoUpgrade(policy).kind,'blocked');
});

test('cosmetic-only Gold rejects mutation shop and direct quotes while preserving wallet and XP',()=>{
 const wallet=new GoldWallet(500),s=new VisualCombat(true,wallet,true,false,{pauseOnLevelUp:false,cosmeticOnlyGold:true,adaptiveMembrane:true},true,true);
 s.spawnTimer=1000;s.setPause('start',false);s.elapsed=10;
 const legacy=new VisualCombat(true,new GoldWallet(500),true,false,{},true,true);
 const quote=legacy.progression.shopQuotes().find(q=>q.id==='spit');assert.ok(quote);
 assert.equal(s.cosmeticOnlyGold,true);assert.equal(s.progression.cosmeticOnlyGold,true);assert.deepEqual(s.progression.shopQuotes(),[]);
 assert.equal(s.canOpenShop,false);assert.equal(s.openShop(),false);assert.equal(s.buyShopUpgrade(quote),false);
 assert.equal(s.progression.purchaseGold(wallet,quote),false);assert.equal(s.autoUpgrade({...policy,xp:false,gold:true}).kind,'idle');
 assert.equal(wallet.balance,500);assert.equal(s.runStats.goldSpent,0);assert.equal(s.autoGoldSpent,0);
 pickup(s,s.progression.threshold);assert.ok(s.progression.offer);assert.equal(s.paused,false);
 assert.equal(s.autoUpgrade({...policy,gold:true}).kind,'xp');assert.equal(s.progression.level,2);assert.equal(wallet.balance,500);
});
test('cosmetic-only policy does not disable earned XP fusions; legacy shop remains compatible',()=>{
 const wallet=new GoldWallet(500),s=new VisualCombat(true,wallet,true,false,{cosmeticOnlyGold:true,pauseOnLevelUp:false},true,true);
 s.setPause('start',false);s.spawnTimer=1000;Object.assign(s.progression,{spit:3,slappy:3});
 pickup(s,s.progression.threshold);const offer=s.progression.offer;const fusion=offer.choices.find(q=>q.id==='fusion');
 assert.ok(fusion);assert.equal(s.choose(offer.id,'fusion',false,fusion.fusion.recipe),false);
 assert.equal(s.choose(offer.id,'fusion',true,fusion.fusion.recipe),true);assert.equal(s.progression.fusionHistory.length,1);assert.equal(wallet.balance,500);assert.equal(s.paused,false);
 const legacy=start();assert.equal(legacy.cosmeticOnlyGold,false);assert.ok(legacy.progression.shopQuotes().length>0);
});

test('pending live XP offer blocks unstable machine entry until mutation accepted',()=>{
 const s=start();s.machinePhase='available';s.machineSite=Object.freeze({...s.position});
 assert.equal(s.canOpenMachine,true);
 pickup(s,s.progression.threshold);const offer=s.progression.offer;assert.ok(offer);
 assert.equal(s.paused,false);assert.equal(s.canOpenMachine,false);assert.equal(s.openMachine(),false);
 assert.equal(s.machineOpen,false);assert.equal(s.progression.offer,offer);
 const t=s.elapsed;s.advance(1/60,{x:0,y:0});assert.ok(s.elapsed>t);
 assert.equal(s.choose(offer.id,offer.choices[0].id),true);assert.equal(s.progression.offer,null);
 assert.equal(s.canOpenMachine,true);assert.equal(s.openMachine(),true);assert.equal(s.machineOpen,true);
 assert.equal(s.chooseUnstable('decline'),true);assert.equal(s.paused,false);
});
test('open unstable machine rejects XP mutations and automation without changing pending offer',()=>{
 const s=start();s.machinePhase='available';s.machineSite=Object.freeze({...s.position});
 assert.equal(s.openMachine(),true);assert.equal(s.paused,true);
 // Inject an outstanding offer through the existing progression API to exercise stale host calls.
 s.progression.addXp(s.progression.threshold);const o=s.progression.offer;assert.ok(o);
 const level=s.progression.level,hp=s.hp,wallet=s.gold;
 assert.equal(s.choose(o.id,o.choices[0].id),false);assert.equal(s.autoUpgrade(policy).kind,'blocked');
 assert.equal(s.progression.offer,o);assert.equal(s.progression.level,level);assert.equal(s.hp,hp);assert.equal(s.gold,wallet);
 assert.equal(s.machineOpen,true);assert.equal(s.paused,true);
 assert.equal(s.chooseUnstable('decline'),true);assert.equal(s.paused,false);
 assert.equal(s.choose(o.id,o.choices[0].id),true);assert.equal(s.progression.level,level+1);
});
