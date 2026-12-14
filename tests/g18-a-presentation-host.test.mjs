import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {buildReforgedHostFrame as build} from '../src/core/g18-presentation-host.mjs';

const make=(weapon,seed=0)=>{const g=weapon==='warGauntlets';return new BridgeboundRun('g18-host-'+weapon+'-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced');};

for(const weapon of ['warGauntlets','dualBlades','claws'])test('host frame survives visual unavailability: '+weapon,()=>{
 const run=make(weapon),control=make(weapon);
 let frame=build(null,run.snapshot(),[]),lastVisualFrame=frame,positive=0,hiddenReceipts=0;
 for(let i=1;i<=720;i++){
  const intent={autoEngage:true};
  const events=run.step(intent),expected=control.step(intent),snapshot=run.snapshot();
  assert.deepEqual(events,expected);assert.deepEqual(snapshot,control.snapshot());
  frame=build(frame,snapshot,events);
  assert.equal(frame.tick,i);assert.deepEqual(frame.events,events);
  positive+=frame.receipts.filter(e=>e.positiveImpact).length;
  // Simulate a temporarily absent mesh, not a real WebGL test. Keep ingesting A frames.
  if(i<=120||i>600)lastVisualFrame=frame;else hiddenReceipts+=events.length;
  if(i===600)assert.throws(()=>build(lastVisualFrame,snapshot,events),RangeError);
  if(i===360){
   run.setPaused(true);control.setPaused(true);
   assert.deepEqual(run.step(),[]);assert.deepEqual(control.step(),[]);
   const paused=build(frame,run.snapshot(),[]);
   assert.equal(paused.tick,frame.tick);assert.equal(paused.cursor,frame.cursor);
   assert.equal(paused.hero.speed,0);assert.deepEqual(paused.receipts,[]);
   run.setPaused(false);control.setPaused(false);
   frame=build(paused,run.snapshot(),[]);
  }
 }
 assert.equal(lastVisualFrame.tick,720);assert.ok(positive>0&&hiddenReceipts>0);
 console.log('G18_A_HOST '+JSON.stringify({weapon,tick:frame.tick,cursor:frame.cursor,positive,hiddenReceipts}));
});

test('host callback rejects missing, late, and duplicate initialization',()=>{
 const run=make('warGauntlets'),s=run.snapshot(),f=build(null,s,[]);
 assert.throws(()=>build(null,s,undefined),TypeError);
 assert.throws(()=>build(null,s,[{}]),RangeError);
 const e=run.step({autoEngage:true}),next=run.snapshot(),n=build(f,next,e);
 assert.throws(()=>build(null,next,[]),RangeError);
 assert.throws(()=>build(n,next,[{runId:next.runId,tick:next.tick,eventId:n.cursor+1}]),RangeError);
 const reset=make('warGauntlets',5).snapshot();
 assert.throws(()=>build(n,reset,[]),RangeError);
 assert.equal(build(null,reset,[]).cursor,0);
});

test('terminal frame remains ingestible regardless of visible mesh',()=>{
 const run=make('claws'),initial=run.snapshot(),f=build(null,initial,[]);
 // Synthetic terminal boundary only: no claim of a natural defeat trace.
 const s={...initial,status:'defeat',tick:1,player:{...initial.player,hp:0}};
 const events=[{kind:'defeat',eventId:1,runId:s.runId,tick:1}];
 const n=build(f,s,events);
 assert.equal(n.status,'defeat');assert.equal(n.hero.hp,0);assert.equal(n.hero.speed,0);
 assert.deepEqual(n.terminal,events);assert.equal(n.cursor,1);
 assert.deepEqual(build(n,s,[]).terminal,[]);
});
