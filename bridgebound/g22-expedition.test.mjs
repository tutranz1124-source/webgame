import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {G22Expedition,g22ModifierAt,G22_REGIONS} from './g16-pins/a/src/core/bridgebound-g22.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
import {createG22Markers} from './g22-expedition-view.mjs';
const bounds={minX:330,maxX:870,minZ:460,maxZ:740},p={x:600,y:600};
test('merchant purchase requires earned coins, proximity, active sequence and finite stock',()=>{
 const x=new G22Expedition(0),events=[],heals=[],emit=e=>events.push(e);
 for(let i=0;i<5;i++)x.onKill(i+1,false,false,emit);
 x.advance(1800,p,bounds,12,emit,()=>false);
 const m=x.snapshot(1800,p,true).merchant;assert.equal(m.options.length,3);assert.equal(m.inRange,false);
 const buy={runId:'r',sequence:m.sequence,id:'mend'};
 assert.equal(x.purchase(1801,buy,p,emit,n=>heals.push(n)),false);
 assert.equal(x.purchase(1801,{...buy,sequence:9},m.position,emit,n=>heals.push(n)),false);
 assert.equal(x.purchase(1801,{...buy,id:'edge'},m.position,emit,n=>heals.push(n)),false);
 assert.ok(x.purchase(1801,buy,m.position,emit,n=>heals.push(n)));
 assert.deepEqual(heals,[18]);assert.equal(x.snapshot(1801,p,true).coins,1);
 assert.equal(x.purchase(1802,buy,m.position,emit,()=>{}),false);
 x.advance(3300,p,bounds,12,emit,()=>false);assert.equal(x.snapshot(3300,p,true).merchant,null);
 x.onKill(10,true,true,emit);assert.equal(x.snapshot(3300,p,true).championKills,1);assert.equal(x.snapshot(3300,p,true).coins,6);
});
test('region changes, finite vent warning and real dodge geometry',()=>{
 const x=new G22Expedition(0),events=[],emit=e=>events.push(e);let hits=0;
 x.advance(5400,p,bounds,12,emit,()=>false);assert.equal(x.snapshot(5400,p,true).region.id,'forge');
 x.advance(5700,p,bounds,12,emit,()=>false);const v=x.snapshot(5700,p,true).vent;assert.equal(v.releaseTick,5790);
 x.advance(5789,p,bounds,12,emit,()=>{hits++;return false;});assert.equal(hits,0);
 x.advance(5790,{x:700,y:600},bounds,12,emit,()=>{hits++;return false;});assert.equal(hits,0);assert.equal(x.snapshot(5790,p,true).vent,null);
 x.advance(6600,p,bounds,12,emit,()=>false);x.advance(6690,p,bounds,12,emit,()=>{hits++;return false;});assert.equal(hits,1);
 x.advance(12600,p,bounds,12,emit,()=>false);assert.equal(x.snapshot(12600,p,true).region.id,'sanctum');
 x.advance(21600,p,bounds,12,emit,()=>false);assert.equal(x.snapshot(21600,p,true).region.id,'breach');
 assert.equal(G22_REGIONS.length,4);assert.equal(g22ModifierAt(5399,6,false),null);assert.equal(g22ModifierAt(5400,6,false),'frenzied');assert.equal(g22ModifierAt(12600,8,false),'armored');assert.equal(g22ModifierAt(5400,1,true),'champion');
});
test('G22 is opt-in and live core generates earned coins, trader and regional warning',()=>{
 const opts={runId:'g22',seed:0,profile:'g17OpenCrossing',weaponId:'warGauntlets',playtestFeel:true,combatEvolution:true,contentProgression:true};
 const legacy=createG16Run(opts);assert.equal(legacy.snapshot().expedition,undefined);
 assert.throws(()=>createG16Run({...opts,contentProgression:false,expeditionContent:true}),/G22 requires/);
 const run=createG16Run({...opts,expeditionContent:true});assert.equal(run.snapshot().elite.nextEligibleTick,5400);
 let cursor=0,coins=0,merchant=false,vent=false;
 for(let i=0;i<7200;i++){
  const s=run.snapshot();if(s.status!=='running')break;
  const c=s.contentProgression,cmd=earnedStarterIntent(s);
  if(c.offer)cmd.talent={runId:s.runId,sequence:c.offer.sequence,id:c.offer.options[0].id};
  if(c.evolutionOffer)cmd.evolve={runId:s.runId,id:'flameMonk'};
  if(c.abilities.find(a=>a.id==='weaponArt').ready&&s.creatures.some(a=>a.state==='active'))cmd.ability={runId:s.runId,id:'weaponArt'};
  for(const e of run.step({autoEngage:true,...cmd})){
   assert.equal(e.eventId,++cursor);
   if(e.kind==='g22CoinsEarned'){coins+=e.amount;assert.equal(e.balance,coins);}
   if(e.kind==='g22MerchantOpened')merchant=true;
   if(e.kind==='g22VentWarning')vent=true;
  }
  if(vent&&merchant)break;
 }
 assert.ok(coins>0);assert.ok(merchant);assert.ok(vent);assert.equal(run.snapshot().expedition.coins,coins);
});
test('regional scenery and hazard markers reuse bounded meshes and dispose',()=>{
 const scene=new THREE.Scene(),markers=createG22Markers(THREE,scene),x=new G22Expedition(0);
 x.advance(5700,p,bounds,12,()=>{},()=>false);
 const s={status:'running',tick:5700,bounds,creatures:[{state:'active',g22Modifier:'champion',species:'stoneback',position:p}],expedition:x.snapshot(5700,p,true)};
 markers.update(s);const n=scene.children[0].children.length;
 for(let i=0;i<30;i++)markers.update(s);
 assert.equal(scene.children[0].children.length,n);markers.dispose();assert.equal(scene.children.length,0);
});
