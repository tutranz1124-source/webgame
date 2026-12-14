import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,g20PressureAt} from './g16-pins/a/src/core/bridgebound.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {evolvedContactVariant} from './g20-combat-cues.mjs';

const weapons=['warGauntlets','dualBlades','claws'];
const profile='g17OpenCrossing';
const options={runId:'matched',seed:0,profile,playtestFeel:true};

test('omitted and explicit disabled evolution preserve tuned G19 snapshots and receipts',()=>{
 for(const weaponId of weapons){
  const gauntlets=weaponId==='warGauntlets';
  const args=[options.runId,0,'breach','riposte','viabilityTrial','momentumTrial','none',weaponId,
   gauntlets?'none':'skillTrial',gauntlets?'baseline':'midgameTrial',gauntlets?'none':'specializationTrial',profile,'balanced',true];
  const omitted=new BridgeboundRun(...args),explicit=createG16Run({...options,weaponId,combatEvolution:false});
  for(let i=0;i<1800;i++){
   const s=omitted.snapshot();
   assert.equal(JSON.stringify(s),JSON.stringify(explicit.snapshot()));
   assert.equal('combatEvolution' in s,false);
   const input={autoEngage:true,...earnedStarterIntent(s)};
   assert.equal(JSON.stringify(omitted.step(input)),JSON.stringify(explicit.step(input)));
   if(s.status!=='running')break;
  }
 }
 assert.throws(()=>createG16Run({...options,weaponId:'claws',playtestFeel:false,combatEvolution:true}),/G20 requires/);
 assert.throws(()=>createG16Run({...options,weaponId:'claws',profile:'grandCrossing',combatEvolution:true}),/Open Crossing/);
});

test('G20 pressure boundaries and caps are delivered on the active-tick clock',()=>{
 const expected=[
  [1800,'opening',120,1],[1801,'ramp',72,2],[3600,'ramp',72,2],
  [3601,'assault',18,2],[6000,'assault',18,2],[6001,'respite',72,1],
  [6600,'respite',72,1],[6601,'assault',18,2],
 ];
 for(const [tick,stage,gap,cap] of expected)assert.deepEqual(g20PressureAt(tick),{stage,gap,cap});
 const run=createG16Run({...options,weaponId:'dualBlades',combatEvolution:true});
 const starts=[];
 for(let i=1;i<=7200&&run.snapshot().status==='running';i++){
  const previous=run.snapshot();
  const events=run.step({autoEngage:true,...earnedStarterIntent(previous)});
  const s=run.snapshot();
  assert.deepEqual(s.combatEvolution.pressure,g20PressureAt(s.tick));
  for(const e of events){
   if(e.kind!=='attackStarted'||e.attack.definitionId!=='crawlerBite')continue;
   const last=starts.at(-1);
   if(last!==undefined)assert.ok(e.tick-last>=g20PressureAt(last).gap,'new commitment ignored previous gap');
   const windups=s.creatures.filter(a=>a.attack?.definitionId==='crawlerBite'&&a.attack.phase==='windup');
   assert.ok(windups.length<=s.combatEvolution.pressure.cap,'new commitment exceeded cap');
   starts.push(e.tick);
  }
 }
 assert.ok(run.snapshot().tick>=6601&&starts.some(tick=>tick>3600));
});

function trace(weaponId,buy){
 const run=createG16Run({...options,weaponId,combatEvolution:true});
 let cursor=0,firstPoint=null;
 const learned=new Set(),attacks=new Map(),interruptions=new Set(),windows=new Set();
 const outcome={echo:0,echoHits:0,echoMisses:0,interrupts:0,earnedInterrupts:0,earnedAttacks:0,tick:0,hp:100,xp:0,kills:0};
 for(let i=0;i<7200;i++){
  const s=run.snapshot();
  if(s.status!=='running')break;
  const events=run.step({autoEngage:true,...(buy?earnedStarterIntent(s):{})});
  const next=run.snapshot(),byId=new Map(events.map(e=>[e.eventId,e]));
  if(firstPoint===null&&next.earnedSkillPoints>0)firstPoint=next.tick;
  for(const e of events){
   assert.equal(e.eventId,++cursor);
   assert.equal(e.tick,next.tick);
   if(e.kind==='weaponSkillPurchased')learned.add(e.skillId);
   if(e.kind==='attackStarted'&&e.sourceId===0){
    const a=e.attack;
    attacks.set(a.id,a);
    if(weaponId==='dualBlades'){
     assert.equal(a.windows.length,learned.has('crossCut')?2:1,'echo ownership mismatch');
     if(a.windows.length===2){
      assert.equal(a.windows[1].tick-a.startTick,32);
      assert.ok(a.endTick>a.windows[1].tick+10);
      outcome.earnedAttacks++;
     }
    }
   }
   if(e.kind==='contact'){
    const id=[e.attackId,e.windowId,e.targetId].join(':');
    assert.ok(!windows.has(id),'duplicate target/window receipt');windows.add(id);
    if(e.sourceId!==0)continue;
    const w=attacks.get(e.attackId).windows.find(w=>w.windowId===e.windowId);
    assert.equal(w.tick,e.tick);
    if(weaponId==='dualBlades'&&e.windowId===1){
     outcome.echo++;
     if(e.result==='miss'){outcome.echoMisses++;assert.equal(e.hpDamage,0);}
     else{outcome.echoHits++;assert.ok(e.hpDamage>0);}
    }
   }
   if(e.kind==='attackInterrupted'){
    assert.ok(!interruptions.has(e.actorId),'crawler interrupted twice');interruptions.add(e.actorId);
    const contact=byId.get(e.causedByEventId);
    assert.equal(contact?.result,'hit');
    assert.equal(contact.targetId,e.actorId);
    assert.equal((next.creatures.find(a=>a.id===e.actorId)??s.creatures.find(a=>a.id===e.actorId))?.species,'abyssCrawler');
    outcome.interrupts++;
    if(weaponId==='claws'&&e.tick>1800){assert.ok(learned.has('predatorStep'));outcome.earnedInterrupts++;}
   }
  }
 }
 const {tick,xp,player,kills}=run.snapshot();
 return {...outcome,tick,xp,hp:player.hp,kills,firstPoint,learned:[...learned]};
}

test('legal earned Cross Cut creates distinct hit and miss receipts with an earned window',()=>{
 const d0=trace('dualBlades',false),d1=trace('dualBlades',true);
 const c0=trace('claws',false),c1=trace('claws',true);
 console.log('G20_EARNED '+JSON.stringify({d0,d1,c0,c1}));
 assert.equal(d0.echo,0);
 assert.ok(d1.earnedAttacks>0&&d1.echoHits>0);
 assert.equal(c0.earnedInterrupts,0);
 assert.ok(c1.learned.includes('predatorStep'));
});

test('legal Claws sidestepping exposes an earned Predator Step interrupt after opening',()=>{
 // G20.7 changes spawn and attack cadence. Search a bounded, deterministic
 // set of legal movement traces rather than rely on a single G20.0 seed.
 let witness=null;
 for(const seed of [1,0,2,3,4,5])for(const period of [110,90,130,70,150]){
  if(witness)break;
  const opts={...options,seed,weaponId:'claws',combatEvolution:true};
  const earned=createG16Run(opts),control=createG16Run(opts);
  for(let i=0;i<10800;i++){
   const s=earned.snapshot();if(s.status!=='running')break;
   const hasPredator=s.weaponSkills.some(k=>k.id==='predatorStep'&&k.owned),p=s.player.position;
   const distance=a=>Math.hypot(a.position.x-p.x,a.position.y-p.y);
   const near=s.creatures.filter(a=>a.state==='active').sort((a,b)=>distance(a)-distance(b))[0];
   let movement;
   if(hasPredator&&near&&i%period<Math.floor(period*.45)){
    const d=distance(near);
    if(d>0&&d<44)movement={x:(p.y-near.position.y)/d,y:(near.position.x-p.x)/d};
   }
   const input={autoEngage:true,movement},events=earned.step({...input,...earnedStarterIntent(s)});
   const unearned=control.step(input);
   if(i>=1800)assert.ok(unearned.every(e=>e.kind!=='attackInterrupted'));
   const interrupt=i>=1800&&events.find(e=>e.kind==='attackInterrupted');
   if(!interrupt)continue;
   const cause=events.find(e=>e.eventId===interrupt.causedByEventId);
   assert.ok(hasPredator);
   assert.equal(cause.result,'hit');
   assert.equal(cause.targetId,interrupt.actorId);
   assert.equal(s.creatures.find(a=>a.id===interrupt.actorId)?.attack?.phase,'windup');
   witness={seed,period,tick:i+1,actorId:interrupt.actorId,eventId:interrupt.eventId};
   break;
  }
 }
 assert.ok(witness,'expected a real earned post-opening interruption');
 console.log('G20_PREDATOR '+JSON.stringify(witness));
});

test('derived G20 cue replaces the base contact and duplicate delivery cannot replay it',()=>{
 const scene=new THREE.Scene(),fx=createReforgedImpacts(THREE,scene,{deferDraw:true});
 const initial={runId:'fx',tick:0,status:'running',combatEvolution:{profile:'g20'}};
 const snap={...initial,tick:1};
 const contact={kind:'contact',runId:'fx',eventId:1,tick:1,attackId:3,windowId:1,definitionId:'bladeCrossCut',result:'hit',
  hpDamage:6,sourceId:0,targetId:10,direction:{x:0,y:1},targetPosition:{x:20,y:21}};
 try{
  assert.equal(evolvedContactVariant(initial,{...contact,result:'miss',hpDamage:0},[]),null);
  fx.update(initial,[]);fx.update(snap,[contact]);fx.flush();
  assert.deepEqual(fx.diagnostics().rows.map(r=>[r.style,r.eventId,r.windowId,r.targetId]),[['bladeEcho',1,1,10]]);
  assert.equal(fx.diagnostics().particles,8);
  fx.update(snap,[]);assert.equal(fx.diagnostics().accepted,1);
  assert.throws(()=>fx.update(snap,[{...contact,eventId:2}]),/replay gap/);
  fx.setQuality('light');fx.flush();assert.equal(fx.diagnostics().particles,0);
 }finally{fx.dispose();}
 assert.equal(scene.children.length,0);
});

test('the actual host and procedural fallback accept the earned Dual echo and release their scene',()=>{
 const scene=new THREE.Scene();
 const host=createThreeStarterReview(THREE,scene,{...options,weaponId:'dualBlades',combatEvolution:true});
 let echo=null;
 try{
  for(let i=0;i<3600;i++){
   const s=host.snapshot();
   const events=host.step({autoEngage:true,...earnedStarterIntent(s)});
   echo=events.find(e=>e.kind==='contact'&&e.definitionId==='bladeCrossCut'&&e.windowId===1);
   if(echo)break;
  }
  assert.ok(echo);
  assert.equal(host.diagnostics().visual.warrior.windowId,1);
  assert.ok(host.diagnostics().visual.warrior.secondWindows>0);
 }finally{host.dispose();}
 assert.equal(scene.children.length,0);
});
