import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IdleProgression} from './g16-pins/a/src/core/bridgebound-idle.ts';
import {IdleLoot,REFORGE_COST} from './g16-pins/a/src/core/bridgebound-loot.ts';
import {ExpeditionBounties} from './g16-pins/a/src/core/bridgebound-bounties.ts';
import {createG16Run} from './g16-diagnostic.mjs';
const camp={materials:20,attackRank:0,hpRank:0,goldRank:0},clone=x=>JSON.parse(JSON.stringify(x)),noop=()=>{};
test('adaptive recovery farms lower stage, waits for HP and persists deadline',()=>{
 const p=new IdleProgression(100,0,camp,true),events=[],emit=e=>events.push(e);let tick=0,id=0;
 while(p.frontierStage()<6){
  const stage=p.frontierStage();for(let i=0;i<p.quota();i++)p.onKill(++tick,++id,stage,false,0,n=>n,emit);
  if(stage%5===0)p.onKill(++tick,++id,stage,true,0,n=>n,emit);
 }
 p.command({runId:'r',adaptiveFarm:true},0,emit);p.retreat(tick,n=>n,emit);
 const s=p.snapshot(tick,0);assert.equal(s.stage,6);assert.equal(s.farmStage,4);assert.equal(s.push,false);
 assert.equal(s.adaptiveUntil,tick+2700);
 const q=new IdleProgression(100,0,camp,true);q.restore(clone(p.checkpoint()),tick);
 q.advance(s.adaptiveUntil,n=>n,emit,1);assert.equal(q.currentStage(),4);
 q.advance(s.adaptiveUntil+1,n=>n,emit,q.maxHp());assert.equal(q.currentStage(),6);assert.equal(q.snapshot(s.adaptiveUntil+1,0).push,true);
 q.retreat(s.adaptiveUntil+2,n=>n,emit);assert.equal(q.currentStage(),2);
 q.command({runId:'r',farmStage:3},0,emit);assert.equal(q.snapshot(0,0).adaptiveUntil,0);assert.equal(q.currentStage(),3);
 q.retreat(s.adaptiveUntil+3,n=>n,emit);assert.equal(q.currentStage(),3);
});
test('contracts credit real selected activity, retain progress and reject corrupt checkpoint',()=>{
 const p=new ExpeditionBounties(),events=[],rewards=[],emit=e=>events.push(e),reward=(g,m)=>rewards.push([g,m]);
 p.choose('hunt',emit);for(let i=0;i<10;i++)p.kill(4,false,emit,reward);
 p.choose('siege',emit);for(let i=0;i<20;i++)p.kill(4,false,emit,reward);
 assert.equal(p.snapshot().options.find(o=>o.id==='hunt').progress,10);
 for(let i=0;i<3;i++)p.kill(5,true,emit,reward);assert.deepEqual(rewards,[[135,12]]);
 p.choose('hunt',emit);for(let i=0;i<15;i++)p.kill(4,false,emit,reward);assert.deepEqual(rewards[1],[82,5]);
 p.choose('expedition',emit);for(let i=1;i<=5;i++)p.clear(i,emit,reward);assert.deepEqual(rewards[2],[115,8]);
 const q=new ExpeditionBounties();q.restore(clone(p.checkpoint()));assert.deepEqual(q.snapshot(),p.snapshot());
 const bad=clone(p.checkpoint());bad.tracks.hunt.progress=999;assert.throws(()=>q.restore(bad),/checkpoint/);
});
test('frontier contracts do not award repeated farming clears',()=>{
 const p=new IdleProgression(100,0,camp,true),events=[],emit=e=>events.push(e);let tick=0,id=0;
 p.command({runId:'r',bounty:'expedition'},0,emit);
 while(p.frontierStage()<6){const stage=p.frontierStage();for(let i=0;i<p.quota();i++)p.onKill(++tick,++id,stage,false,0,n=>n,emit);if(stage%5===0)p.onKill(++tick,++id,stage,true,0,n=>n,emit);}
 assert.equal(events.filter(e=>e.kind==='bountyCompleted').length,1);
 assert.equal(p.snapshot(tick,0).loot.materials>=28,true);
 p.command({runId:'r',farmStage:1},0,emit);for(let i=0;i<50;i++)p.onKill(++tick,++id,1,false,0,n=>n,emit);
 assert.equal(events.filter(e=>e.kind==='bountyCompleted').length,1);
});
test('protected gear cannot be salvaged or evicted even when inventory is full',()=>{
 const l=new IdleLoot(7,0,true),events=[],emit=e=>events.push(e);
 l.command({autoEquip:false,autoSalvage:false},40,emit);
 for(let i=1;i<=48;i++)l.onKill(i,40,true,emit);
 const ids=l.snapshot().items.map(i=>i.id);assert.equal(ids.length,48);
 for(const id of ids)l.command({lock:id},40,emit);
 l.command({salvage:ids[0]},40,emit);l.onKill(100,40,true,emit);
 assert.deepEqual(l.snapshot().items.map(i=>i.id),ids);assert.ok(events.some(e=>e.kind==='lootInventoryFull'));
 const restored=new IdleLoot(7,0,true);restored.restore(clone(l.checkpoint()),40);assert.deepEqual(restored.snapshot(),l.snapshot());
 restored.command({lock:ids[0]},40,emit);restored.command({salvage:ids[0]},40,emit);assert.equal(restored.snapshot().items.length,47);
});
test('explicit reforge spends once and three affixes grant actual set bonus',()=>{
 const l=new IdleLoot(7,0,true);
 const items=['weapon','head','body'].map((slot,i)=>({id:i+1,slot,rarity:4,stage:40,rank:0,affix:i===2?'stout':'fierce'}));
 const cp={nextId:4,materials:100,items,equipped:{weapon:1,head:2,body:3},autoEquip:false,autoSalvage:false,drops:3};
 l.restore(cp,40);const before=l.stat('attack'),events=[];
 l.command({reforge:{id:3,affix:'arcane'}},40,e=>events.push(e));
 assert.equal(l.snapshot().materials,100-REFORGE_COST);assert.equal(l.stat('attack'),before+12);
 assert.equal(l.snapshot().sets.find(s=>s.id==='assault').active,true);
 l.command({reforge:{id:3,affix:'arcane'}},40,noop);assert.equal(l.snapshot().materials,65);
 l.command({gearPolicy:'assault'},40,noop);
 const q=new IdleLoot(7,0,true);q.restore(clone(l.checkpoint()),40);assert.deepEqual(q.snapshot(),l.snapshot());
 const legacy=new IdleLoot(7,20);legacy.command({gearPolicy:'assault',lock:1},1,noop);assert.equal(legacy.snapshot().gearPolicy,undefined);
});
test('new controls use actual core commands and survive checkpoint',()=>{
 const opts={runId:'g34',seed:0,weaponId:'warGauntlets',profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true,camp,endless:true};
 const r=createG16Run(opts);r.step({autoEngage:true,idle:{runId:opts.runId,adaptiveFarm:true,bounty:'hunt',loot:{gearPolicy:'assault'}}});
 let kills=0;
 for(let i=0;i<5000;i++){for(const e of r.step({autoEngage:true}))if(e.kind==='kill')kills++;if(kills>=3)break;}
 assert.ok(kills>=3);const s=r.snapshot();assert.equal(s.idle.bounties.options.find(x=>x.id==='hunt').progress,kills);
 const cp=clone(r.checkpoint()),q=createG16Run({...opts,policy:cp.policy,loadout:cp.loadout,checkpoint:cp});
 assert.equal(q.snapshot().idle.adaptiveFarm,true);assert.equal(q.snapshot().idle.loot.gearPolicy,'assault');assert.deepEqual(q.checkpoint(),cp);
});
