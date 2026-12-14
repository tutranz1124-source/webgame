import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IdleLoot,lootRoll,lootPower,LOOT_SLOTS,LOOT_CONFIG} from './g16-pins/a/src/core/bridgebound-loot.ts';
import {normalizeCampLoadout} from './g16-pins/a/src/core/bridgebound-camp.ts';
import {IdleProgression} from './g16-pins/a/src/core/bridgebound-idle.ts';
import {createCampProfile,CAMP_KEY,offlineMaterials} from './g26-camp-profile.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
const noop=()=>{};
function disk(initial){const m=new Map(initial?[[CAMP_KEY,initial]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
test('loot is deterministic, boss drops guaranteed, slots and rarity are bounded',()=>{
 for(let id=1;id<=1000;id++){
  const a=lootRoll(42,id,1,false);assert.deepEqual(a,lootRoll(42,id,1,false));
  if(a){assert.ok(LOOT_SLOTS.includes(a.slot));assert.ok(a.rarity<=1);}
  const b=lootRoll(42,id,40,true);assert.ok(b);assert.ok(b.rarity<=5);
 }
});
test('craft, upgrade, equip and salvage use bounded inventory and actual material costs',()=>{
 const x=new IdleLoot(7,40),ev=[],emit=e=>ev.push(e);
 x.command({craft:'head'},1,emit);let s=x.snapshot();assert.equal(s.materials,20);assert.equal(s.items.length,1);assert.equal(s.items[0].equipped,true);
 const id=s.items[0].id;assert.equal(x.stat('hp'),20);
 x.command({salvage:id},1,emit);assert.equal(x.snapshot().items.length,1);
 x.command({upgrade:id},1,emit);assert.equal(x.stat('hp'),30);assert.equal(x.snapshot().materials,14);
 x.command({craft:'head'},1,emit);assert.equal(x.snapshot().items.length,1);
 x.command({autoEquip:false,autoSalvage:false},1,emit);
 for(let i=1;i<=200;i++)x.onKill(i,30,true,emit);
 s=x.snapshot();assert.ok(s.items.length<=LOOT_CONFIG.inventoryCap);assert.ok(s.materials>=0);assert.equal(s.items.filter(i=>i.equipped).length,1);
 const best=s.items.filter(i=>i.slot==='head').sort((a,b)=>lootPower(b)-lootPower(a))[0];
 x.command({autoEquip:true},30,emit);assert.equal(x.snapshot().slots.find(i=>i.slot==='head').id,best.id);
});
test('camp perks, next-run materials, offline cap and ascension idempotence',()=>{
 let now=1000000;const storage=disk(),p=createCampProfile(storage,()=>now);
 assert.equal(p.arrive(),0);
 const run={runId:'expedition-1',idle:{cleared:20,loot:{}}};
 p.checkpoint(run);now+=9*3600000;
 assert.equal(p.arrive(),144);assert.equal(p.arrive(),0);
 const q=createCampProfile(storage,()=>now);assert.equal(q.arrive(),0);
 assert.equal(q.read().materials,144);assert.equal(q.ascend({...run,idle:{cleared:9,loot:{}}}).accepted,false);
 assert.deepEqual(q.ascend(run),{accepted:true,reward:4});assert.equal(q.ascend(run).accepted,false);
 assert.ok(q.purchase('attackRank'));assert.equal(q.read().embers,1);assert.equal(q.purchase('attackRank'),false);
 assert.deepEqual(q.begin(),{materials:144,attackRank:1,hpRank:0,goldRank:0});assert.equal(q.begin().materials,0);
 assert.equal(q.read().ascensions,1);assert.equal(q.read().bestStage,20);
 now-=100000;assert.equal(q.arrive(),0);
 assert.equal(offlineMaterials({bestStage:50,lastSeen:1,materials:230},9*3600000),10);
});
test('invalid save is preserved and corrupt camp loadout cannot exceed bounds',()=>{
 const storage=disk('{bad'),p=createCampProfile(storage,()=>1000);p.arrive();assert.equal(p.read().persistent,false);assert.equal(storage.getItem(CAMP_KEY),'{bad');
 assert.deepEqual(normalizeCampLoadout({materials:99999,hpRank:999,attackRank:-1,goldRank:Infinity}),{materials:240,hpRank:10,attackRank:0,goldRank:0});
});
test('gear modifies real stats, legacy idle has no loot or camp',()=>{
 const a=new IdleProgression(100),b=new IdleProgression(100,1,{materials:40,hpRank:1,attackRank:1,goldRank:1});
 assert.equal(a.snapshot(0,0).loot,undefined);assert.equal(b.maxHp(),110);assert.equal(b.attackBonus(),2);
 b.command({runId:'x',loot:{craft:'weapon'}},0,noop);assert.equal(b.attackBonus(),6);
 b.command({runId:'x',loot:{craft:'head'}},0,noop);assert.equal(b.maxHp(),130);
});
test('real run earns drops, equips and applies core bonuses without duplicate receipts',()=>{
 const opts={runId:'gear-test',seed:0,profile:'g17OpenCrossing',weaponId:'warGauntlets',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true};
 const legacy=createG16Run(opts);assert.equal(legacy.snapshot().idle.loot,undefined);
 const run=createG16Run({...opts,camp:{materials:20,attackRank:1,hpRank:1,goldRank:0}});
 assert.equal(run.snapshot().player.hp,110);
 let cursor=0,craft=false,drop=false,bonus=false;
 for(let i=0;i<18000;i++){
  const s=run.snapshot();if(s.status!=='running')break;
  const events=run.step({autoEngage:true,...(i===0?{idle:{runId:s.runId,loot:{craft:'weapon'}}}:{})});
  for(const e of events){assert.equal(e.eventId,++cursor);if(e.kind==='lootCrafted')craft=true;if(e.kind==='lootDropped')drop=true;if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0&&e.idleDamageBonus>=6)bonus=true;}
  const n=run.snapshot();assert.ok(n.player.hp>0&&n.player.hp<=n.player.maxHp);assert.ok(n.idle.loot.items.length<=48);
  if(craft&&drop&&bonus)break;
 }
 assert.ok(craft&&drop&&bonus);
});
