import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {G16_COMBAT,G16_BLESSINGS} from '../src/core/bridgebound-g16.ts';
import {buildReforgedHostFrame as build} from '../src/core/g18-presentation-host.mjs';

const weapons=['warGauntlets','dualBlades','claws'];
const make=(weapon,runId='g18-a-terminal-'+weapon)=>{const g=weapon==='warGauntlets';return new BridgeboundRun(runId,5,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','manual');};

// The raw authoritative stream is the oracle, not the presentation cursor itself.
function accept(previous,run,control,input){
 const events=run.step(input),expected=control.step(input),snapshot=run.snapshot();
 assert.deepEqual(events,expected);
 assert.deepEqual(snapshot,control.snapshot());
 const frame=build(previous,snapshot,events);
 assert.equal(frame.tick,snapshot.tick);
 assert.equal(frame.cursor,previous.cursor+events.length);
 assert.deepEqual(frame.events,events);
 assert.deepEqual(frame.terminal,events.filter(e=>e.kind==='defeat'||e.kind==='victory'));
 assert.deepEqual(frame.interruptions,events.filter(e=>e.kind==='attackInterrupted'));
 assert.deepEqual(frame.receipts.map(({positiveImpact,...e})=>e),events.filter(e=>e.kind==='contact'));
 return {frame,events,snapshot};
}
function assertTerminal(previous,run,control){
 assert.notEqual(previous.status,'running');
 const cursor=previous.cursor,tick=previous.tick;
 for(let i=0;i<5;i++){
  run.setPaused(i%2===0);control.setPaused(i%2===0);
  const {frame,events}=accept(previous,run,control,{autoEngage:true,movement:{x:1,y:0}});
  assert.deepEqual(events,[]);assert.equal(frame.tick,tick);assert.equal(frame.cursor,cursor);
  assert.equal(frame.hero.speed,0);assert.deepEqual(frame.terminal,[]);assert.deepEqual(frame.receipts,[]);
  previous=frame;
 }
}

for(const weapon of weapons)test('G18 A legal manual inputs, blessing choice and terminal/restart: '+weapon,()=>{
 const run=make(weapon),control=make(weapon);
 let snapshot=run.snapshot(),frame=build(null,snapshot,[]),hits=0,blessings=0,interrupts=0;
 for(let i=0;i<18000&&snapshot.status==='running';i++){
  const offer=snapshot.g16.blessings.offer;
  const input={autoEngage:false,...(i<480?{movement:[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}][Math.floor(i/120)]}:{}),
   ...(offer?{blessing:{runId:snapshot.runId,sequence:offer.sequence,choice:'fury'}}:{})};
  const result=accept(frame,run,control,input);
  ({frame,snapshot}=result);
  hits+=frame.receipts.filter(e=>e.positiveImpact).length;
  blessings+=result.events.filter(e=>e.kind==='blessingChosen').length;
  interrupts+=frame.interruptions.length;
  if(i===900||i===3000){
   run.setPaused(true);control.setPaused(true);
   const paused=accept(frame,run,control,{autoEngage:true});
   assert.equal(paused.frame.tick,frame.tick);assert.equal(paused.frame.hero.speed,0);
   frame=paused.frame;run.setPaused(false);control.setPaused(false);
  }
 }
 assert.ok(hits>0);assert.ok(frame.cursor>0);
 if(snapshot.status==='running'){assert.equal(snapshot.tick,18000);assert.ok(blessings>0);}
 else assertTerminal(frame,run,control);
 console.log('G18_A_LEGAL_TERMINAL '+JSON.stringify({weapon,tick:frame.tick,status:frame.status,hp:frame.hero.hp,hits,blessings,interrupts,cursor:frame.cursor}));
 // Same run identifier is intentionally reused: reset is mandatory, not inferred from ID.
 const restarted=make(weapon),restartControl=make(weapon);
 assert.throws(()=>build(frame,restarted.snapshot(),[]),RangeError);
 const fresh=build(null,restarted.snapshot(),[]);
 assert.equal(fresh.tick,0);assert.equal(fresh.cursor,0);assert.equal(fresh.status,'running');
 const next=accept(fresh,restarted,restartControl,{autoEngage:true});
 assert.equal(next.frame.tick,1);
});

test('G18 A real core fatal receipt on blessing boundary is delivered once',()=>{
 const run=make('warGauntlets'),control=make('warGauntlets');
 // Controlled boundary follows the existing G16 fatal-before-blessing regression.
 // It exercises actual frozen core damage logic, not a fabricated terminal snapshot.
 for(const r of [run,control])r.nextSpawnTick=100000;
 let frame=build(null,run.snapshot(),[]);
 for(let i=1;i<G16_BLESSINGS.interval;i++)frame=accept(frame,run,control,{autoEngage:false}).frame;
 for(const r of [run,control]){
  r.hero.hp=1;
  const p=r.snapshot().player.position;
  r.actors.push({id:999,species:'abyssCrawler',hp:36,position:{x:p.x+28,y:p.y},state:'active',stageTick:0,queuedTick:0,anchor:null,attempts:1,
   attack:{id:999,definitionId:'crawlerBite',targetId:0,startTick:G16_BLESSINGS.interval-G16_COMBAT.ordinaryWindup,heading:{x:-1,y:0},hand:null,doubleStrike:false,element:null,resonant:false,counterOriginEventId:null,counterLeadTicks:0,g16Ordinary:true},
   staggerUntil:100000,staggerUsed:false,burn:null,preferredAnchor:null,siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null});
 }
 const result=accept(frame,run,control,{autoEngage:false});
 assert.equal(result.frame.status,'defeat');assert.equal(result.frame.hero.hp,0);
 assert.equal(result.frame.hero.speed,0);
 assert.equal(result.frame.terminal.length,1);assert.equal(result.events.at(-1).kind,'defeat');
 const fatal=result.frame.receipts.find(e=>e.targetId===0&&e.result==='fatal');
 assert.ok(fatal?.positiveImpact);assert.ok(fatal.eventId<result.frame.terminal[0].eventId);
 assert.ok(!result.events.some(e=>e.kind.startsWith('blessing')));
 assertTerminal(result.frame,run,control);
 console.log('G18_A_FATAL_BOUNDARY '+JSON.stringify({tick:result.frame.tick,cursor:result.frame.cursor,fatalEvent:fatal.eventId,terminalEvent:result.frame.terminal[0].eventId}));
});
