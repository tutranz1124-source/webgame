import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {G21Progression,g21VariantAt} from './g16-pins/a/src/core/bridgebound-g21.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG21Markers} from './g21-content-view.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';

const bounds={minX:330,maxX:870,minZ:460,maxZ:740},center={x:600,y:600};
const weapons=['warGauntlets','dualBlades','claws'];
const opts={runId:'g21-test',seed:0,profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true};

test('opening draft is deterministic, gated, exclusive, and separate from weapon points',()=>{
 const state=new G21Progression(0,'warGauntlets'),events=[],heals=[],emit=e=>events.push(e);
 state.advance(1,19,1,center,bounds,emit,n=>heals.push(n));assert.equal(state.snapshot(1,true).offer,null);
 state.advance(2,20,2,center,bounds,emit,n=>heals.push(n));const o=state.snapshot(2,true).offer;
 assert.deepEqual(o.options.map(x=>x.id),['keenEdge','fleetfoot','fieldMedicine']);
 assert.equal(state.choose({runId:'x',sequence:9,id:'keenEdge'},emit,n=>heals.push(n)),false);
 assert.equal(state.choose({runId:'x',sequence:o.sequence,id:'executioner'},emit,n=>heals.push(n)),false);
 assert.equal(state.choose({runId:'x',sequence:o.sequence,id:'keenEdge'},emit,n=>heals.push(n)),true);
 assert.equal(state.choose({runId:'x',sequence:o.sequence,id:'fleetfoot'},emit,n=>heals.push(n)),false);
 assert.equal(state.commit(3).edge,2);assert.equal(state.snapshot(3,true).offer,null);
 assert.deepEqual(events.map(e=>e.kind),['g21TalentOffered','g21TalentChosen']);
});

test('abilities have active-tick cooldowns, one brace charge and locked weapon arts',()=>{
 const events=[],emit=e=>events.push(e);
 for(const [weapon,first,second,heal] of [['warGauntlets',10,0,0],['dualBlades',5,3,0],['claws',6,0,4]]){
  const state=new G21Progression(0,weapon);state.observeDirection({x:0,y:-1});
  assert.ok(state.use(1,'dash',emit));assert.equal(state.use(2,'dash',emit),false);
  assert.deepEqual(state.dash(1),{direction:{x:0,y:-1},speed:2.5});assert.equal(state.dash(11),null);
  assert.ok(state.use(241,'dash',emit));
  assert.ok(state.use(1,'brace',emit));assert.equal(state.brace(2,5),5);assert.equal(state.brace(3,9),0);
  assert.ok(state.use(1,'weaponArt',emit));const a=state.commit(2);assert.deepEqual([a.art,a.firstBonus,a.secondBonus,a.healOnKill],[true,first,second,heal]);
  assert.equal(state.commit(3).art,false);assert.equal(state.use(900,'weaponArt',emit),false);assert.ok(state.use(901,'weaponArt',emit));assert.equal(state.commit(1141).art,false);
  const h=[];state.onKill(1,7,a,(n,s)=>h.push([n,s]));state.onKill(2,7,a,(n,s)=>h.push([n,s]));assert.deepEqual(h,heal?[[heal,'art']]:[]);
 }
});

test('supply, rune and hunt require actual position or kills; relics grant bounded rewards',()=>{
 const state=new G21Progression(0,'claws'),events=[],heals=[],emit=e=>events.push(e),advance=(tick,kills,p)=>state.advance(tick,0,kills,p,bounds,emit,n=>heals.push(n));
 advance(719,0,center);assert.equal(state.snapshot(719,true).objective,null);
 advance(720,0,center);const supply=state.snapshot(720,true).objective;assert.equal(supply.kind,'supply');
 advance(721,0,center);assert.equal(state.snapshot(721,true).relics.supply,0);
 advance(722,0,supply.position);assert.equal(state.snapshot(722,true).relics.supply,1);assert.equal(state.recoveryBonus(),2);assert.deepEqual(heals,[14]);
 advance(2700,0,center);const rune=state.snapshot(2700,true).objective;assert.equal(rune.kind,'rune');
 for(let i=2701;i<=2790;i++)advance(i,0,rune.position);
 assert.equal(state.snapshot(2790,true).objective.progress,90);advance(2791,0,center);assert.equal(state.snapshot(2791,true).objective.progress,0);
 for(let i=2792;i<2972;i++)advance(i,0,rune.position);
 assert.equal(state.snapshot(2971,true).relics.rune,1);
 advance(5400,5,center);advance(5401,9,center);assert.equal(state.snapshot(5401,true).objective.progress,4);
 advance(5402,10,center);assert.equal(state.snapshot(5402,true).relics.hunt,1);
 state.use(5403,'weaponArt',emit);assert.equal(state.commit(5404).firstBonus,8);
 advance(9000,10,center);advance(10200,10,center);assert.equal(state.snapshot(10200,true).lastObjective.success,false);
 assert.equal(state.snapshot(10200,true).relics.supply,1);
 assert.equal(events.filter(e=>e.kind==='g21ObjectiveEnded').length,4);
 assert.equal(g21VariantAt(2700,3),null);assert.equal(g21VariantAt(2701,3),'stalker');assert.equal(g21VariantAt(7201,15),'ironbound');
});

test('G21 requires G20; disabled mode preserves G20 receipts and snapshots',()=>{
 assert.throws(()=>createG16Run({...opts,combatEvolution:false,contentProgression:true}),/G21 requires/);
 const a=createG16Run(opts),b=createG16Run({...opts,contentProgression:false});
 for(let i=0;i<900;i++){
  const s=a.snapshot(),input={autoEngage:true,...earnedStarterIntent(s)};
  assert.deepEqual(s,b.snapshot());assert.ok(!('contentProgression' in s));assert.deepEqual(a.step(input),b.step(input));
 }
});

test('actual run rejects stale choices, preserves pause and commits dash movement',()=>{
 const run=createG16Run({...opts,contentProgression:true});const initial=run.snapshot();
 assert.equal(initial.contentProgression.abilities.every(a=>a.ready),true);
 run.setPaused(true);assert.deepEqual(run.step({ability:{runId:opts.runId,id:'dash'},movement:{x:1,y:0}}),[]);assert.equal(run.snapshot().tick,0);
 run.setPaused(false);
 assert.ok(!run.step({ability:{runId:'stale',id:'dash'}}).some(e=>e.kind==='g21AbilityUsed'));
 const p=run.snapshot().player.position,events=run.step({movement:{x:1,y:0},ability:{runId:opts.runId,id:'dash'}});
 assert.ok(events.some(e=>e.kind==='g21AbilityUsed'&&e.ability==='dash'));
 assert.ok(run.snapshot().player.position.x-p.x>2.5);
 assert.ok(!run.step({ability:{runId:opts.runId,id:'dash'}}).some(e=>e.kind==='g21AbilityUsed'));
});

test('G21 host renders real talents and arts for each starter, with monotonic receipts and bounded markers',()=>{
 for(const weaponId of weapons){
  const scene=new THREE.Scene(),host=createThreeStarterReview(THREE,scene,{...opts,weaponId,contentProgression:true}),markers=createG21Markers(THREE,scene);
  let cursor=0,chosen=0,artHits=0,objective=false;const seen=new Set();
  try{
   for(let i=0;i<4200;i++){
    const s=host.snapshot();if(s.status!=='running')break;
    const c=s.contentProgression,commands=earnedStarterIntent(s);
    if(c.offer)commands.talent={runId:s.runId,sequence:c.offer.sequence,id:c.offer.options[0].id};
    if(c.abilities.find(a=>a.id==='weaponArt').ready&&s.creatures.some(a=>a.state==='active'))commands.ability={runId:s.runId,id:'weaponArt'};
    const events=host.step({autoEngage:true,...commands});const next=host.snapshot();
    if(i%30===0)markers.update(next);
    for(const e of events){
     assert.equal(e.eventId,++cursor);
     if(e.kind==='g21TalentChosen')chosen++;
     if(e.kind==='g21ObjectiveStarted')objective=true;
     if(e.kind==='contact'&&e.sourceId===0){
      const id=[e.attackId,e.windowId,e.targetId].join(':');assert.ok(!seen.has(id));seen.add(id);
      if(e.g21Art&&e.hpDamage>0&&e.g21DamageBonus>0)artHits++;
     }
    }
   }
   assert.ok(chosen>=1,weaponId+' no talent chosen');assert.ok(artHits>0,weaponId+' no art hit');assert.ok(objective);
   assert.equal(host.diagnostics().faulted,false);
   console.log('G21_HOST '+JSON.stringify({weaponId,tick:host.snapshot().tick,chosen,artHits,objective}));
  }finally{markers.dispose();host.dispose();}
  assert.equal(scene.children.length,0);
 }
});

test('art effect is receipt-derived and never triggers on a miss',()=>{
 const s={combatEvolution:{profile:'g20'},contentProgression:{profile:'g21'}},e={kind:'contact',sourceId:0,targetId:1,definitionId:'gauntletStraight',result:'hit',hpDamage:10,g21Art:true,g21DamageBonus:10};
 assert.equal(evolvedContactVariant(s,e,[]),'titanStrike');
 assert.equal(evolvedContactVariant(s,{...e,hpDamage:0,result:'miss'},[]),null);
});
