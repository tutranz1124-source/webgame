import {test} from 'node:test';
import assert from 'node:assert/strict';
import {G21Encounters,G21_ENCOUNTER_CONFIG as C,segmentDistance} from './g16-pins/a/src/core/bridgebound-g21-encounters.ts';
import {g21VariantAt} from './g16-pins/a/src/core/bridgebound-g21.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
import {createG21Markers} from './g21-content-view.mjs';
import {createDamageReadout} from './g19-damage-readout.mjs';
import * as THREE from 'three';
const bounds={minX:330,maxX:870,minZ:460,maxZ:740},origin={x:550,y:600},aim={x:625,y:600};
function trace(kind,dodge=false){
 const x=new G21Encounters(),events=[],hits=[],emit=e=>events.push(e);
 assert.ok(x.cast(1,7,kind,origin,aim,bounds,25,emit));
 const h=x.snapshot()[0];assert.equal(h.phase,'warning');assert.equal(h.damage,kind==='hexBolt'?11:20);
 assert.equal(x.cast(2,7,kind,origin,aim,bounds,0,emit),false);
 for(let t=2;t<=h.expiresTick;t++)x.advance(t,dodge?{x:625,y:670}:aim,12,()=>true,h=>{hits.push(h);return false;},emit);
 assert.equal(x.snapshot().length,0);
 assert.equal(events.filter(e=>e.kind==='g21HazardReleased').length,1);
 assert.equal(events.filter(e=>e.kind==='g21HazardEnded').length,1);
 assert.equal(events.at(-1).reason,dodge?'miss':'hit');
 assert.equal(hits.length,dodge?0:1);
}
test('locked hex ray and guardian pulse have real dodge windows and single hits',()=>{
 trace('hexBolt');trace('hexBolt',true);trace('guardianPulse');trace('guardianPulse',true);
 assert.equal(segmentDistance({x:2,y:3},{x:0,y:0},{x:4,y:0}),3);
});
test('cast bounds, capacity, cooldown, prelaunch source death and launched bolt lifetime',()=>{
 const x=new G21Encounters(),events=[],emit=e=>events.push(e);
 assert.equal(x.cast(1,1,'hexBolt',origin,origin,bounds,0,emit),false);
 assert.equal(x.cast(1,1,'hexBolt',origin,{x:800,y:600},bounds,0,emit),false);
 assert.ok(x.cast(1,1,'hexBolt',origin,aim,bounds,0,emit));assert.equal(x.warning(1),true);
 x.removeSource(1,emit);assert.equal(x.snapshot().length,0);assert.equal(events.at(-1).reason,'cancelled');
 assert.ok(x.cast(61,2,'hexBolt',origin,aim,bounds,0,emit));
 x.advance(103,aim,12,()=>true,()=>false,emit);assert.equal(x.warning(2),false);
 x.removeSource(2,emit);assert.equal(x.snapshot().length,1);
 let hit=0;for(let t=104;t<=135;t++)x.advance(t,aim,12,()=>false,()=>{hit++;return false;},emit);
 assert.equal(hit,1);
 assert.ok(x.cast(200,3,'guardianPulse',origin,aim,bounds,0,emit));
 assert.ok(x.cast(260,4,'guardianPulse',origin,aim,bounds,0,emit));
 assert.equal(x.cast(320,5,'guardianPulse',origin,aim,bounds,0,emit),false);
 assert.equal(x.snapshot().length,C.maxHazards);x.clear();assert.equal(x.snapshot().length,0);
});
test('encounter archetype begins at its own milestone; existing profiles retain no finale',()=>{
 assert.equal(g21VariantAt(5400,7),null);assert.equal(g21VariantAt(5401,7),'hexcaster');
 const opts={runId:'encounter-test',seed:0,profile:'g17OpenCrossing',weaponId:'warGauntlets',playtestFeel:true,combatEvolution:true};
 assert.equal(createG16Run(opts).snapshot().finale,undefined);
 const s=createG16Run({...opts,contentProgression:true}).snapshot();
 assert.equal(s.finale.profile,'guardianPatternTrial');assert.equal(s.finale.eligibleTick,32401);
 assert.deepEqual(s.contentProgression.hazards,[]);
});
test('live encounter trace produces real ranged casts and bounded receipts',()=>{
 let casts=0,releases=0,damageReceipts=0;
 for(const seed of [0,1,2]){
  const run=createG16Run({runId:'hex-'+seed,seed,profile:'g17OpenCrossing',weaponId:'warGauntlets',playtestFeel:true,combatEvolution:true,contentProgression:true});
  let cursor=0;const started=new Set(),ended=new Set();
  for(let i=0;i<14400;i++){
   const s=run.snapshot();if(s.status!=='running')break;
   const c=s.contentProgression,commands=earnedStarterIntent(s);
   if(c.offer)commands.talent={runId:s.runId,sequence:c.offer.sequence,id:c.offer.options[0].id};
   if(c.evolutionOffer)commands.evolve={runId:s.runId,id:'flameMonk'};
   if(c.abilities.find(a=>a.id==='weaponArt').ready&&s.creatures.some(a=>a.state==='active'))commands.ability={runId:s.runId,id:'weaponArt'};
   const events=run.step({autoEngage:true,...commands}),next=run.snapshot();
   assert.ok(next.contentProgression.hazards.length<=C.maxHazards);
   for(const e of events){
    assert.equal(e.eventId,++cursor);
    if(e.kind==='g21HazardStarted'){casts++;assert.ok(!started.has(e.hazard.id));started.add(e.hazard.id);}
    if(e.kind==='g21HazardReleased'){releases++;assert.ok(started.has(e.hazard.id));}
    if(e.kind==='g21HazardEnded'){assert.ok(started.has(e.hazardId));assert.ok(!ended.has(e.hazardId));ended.add(e.hazardId);}
    if(e.kind==='g21HazardDamage'){damageReceipts++;assert.ok(ended.has(e.hazardId));assert.ok(e.hpDamage>0);assert.ok(e.targetHp>=0);}
   }
  }
  if(casts&&releases)break;
 }
 assert.ok(casts>0,'expected a real ranged cast');assert.ok(releases>0,'expected a real projectile release');
 console.log('G21_ENCOUNTERS '+JSON.stringify({casts,releases,damageReceipts}));
});
test('hazard markers remain pooled and readout accepts authoritative hazard damage',()=>{
 const scene=new THREE.Scene(),m=createG21Markers(THREE,scene),x=new G21Encounters();
 x.cast(1,7,'hexBolt',origin,aim,bounds,0,()=>{});
 const s={runId:'r',tick:1,status:'running',player:{position:aim},creatures:[],contentProgression:{abilities:[],hazards:x.snapshot()}};
 m.update(s);const n=scene.children[0].children.length;
 for(let i=0;i<10;i++)m.update(s);assert.equal(scene.children[0].children.length,n);m.dispose();assert.equal(scene.children.length,0);
 const readout=createDamageReadout();readout.reset({...s,tick:0});
 readout.consume(s,[{kind:'g21HazardDamage',runId:'r',tick:1,eventId:1,sourceId:7,targetId:0,targetPosition:aim,hpDamage:9,result:'hit'}]);
 assert.equal(readout.read().rows[0].amount,9);assert.equal(readout.read().rows[0].incoming,true);
});
