import assert from 'node:assert/strict';
import test from 'node:test';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS,bridgeboundCrowdStep} from '../src/core/bridgebound.ts';
import {OPEN_CROSSING_BOUNDS,GRAND_CROSSING_BOUNDS,G16_COMBAT,G17_OPENING_PACING,G16_BLESSINGS,G16_PROFILES,g16WeaponSkillRules} from '../src/core/bridgebound-g16.ts';

const make=(profile,seed=0)=>new BridgeboundRun('g17-boundary',seed,'breach','riposte','viabilityTrial','momentumTrial','none','warGauntlets','none','baseline','none',profile,'balanced');

test('G17 opt-in geometry preserves legacy and calibrated combat configuration',()=>{
 const legacy=make(null).snapshot(),control=make('grandCrossingHammerTrial').snapshot(),open=make('g17OpenCrossing').snapshot();
 assert.deepEqual(legacy.bounds,BRIDGEBOUND_V1.bounds);assert.equal(legacy.g16,undefined);
 assert.deepEqual(control.bounds,{minX:360,maxX:840,minZ:500,maxZ:700});
 assert.deepEqual(open.bounds,{minX:330,maxX:870,minZ:460,maxZ:740});
 assert.equal(open.bounds,OPEN_CROSSING_BOUNDS);assert.equal(control.bounds,GRAND_CROSSING_BOUNDS);
 assert.equal(open.g16.contractVersion,control.g16.contractVersion);
 assert.deepEqual(open.g16.flags,control.g16.flags);
 for(const key of ['combat','reach','acquireRange','blessings'])assert.deepEqual(open.g16[key],control.g16[key]);
 assert.deepEqual(open.player.position,control.player.position);
 for(const id of ['dualBlades','claws','warhammer','chainWhip','spear'])for(const opening of ['baseline','starterTrial','midgameTrial']){
  assert.deepEqual(g16WeaponSkillRules(id,new Set(),opening,null,'g17OpenCrossing'),g16WeaponSkillRules(id,new Set(),opening,null,'grandCrossingHammerTrial'));
 }
 assert.throws(()=>make('g17Unknown'),RangeError);
 assert.equal(Object.isFrozen(OPEN_CROSSING_BOUNDS),true);
 assert.equal(Object.isFrozen(G16_PROFILES.g17OpenCrossing),true);
});

test('G17 six anchors match real deck edges, inward normals and radius clearance',()=>{
 const s=make('g17OpenCrossing').snapshot(),b=s.bounds;
 assert.equal(s.g16.anchors.length,6);
 for(const [i,a] of s.g16.anchors.entries()){
  const north=i<3;
  assert.equal(a.index,i);assert.equal(a.side,north?'north':'south');
  assert.equal(a.landing.x,b.minX+(b.maxX-b.minX)*(1+i%3)/4);
  assert.equal(a.edgeZ,north?b.minZ:b.maxZ);
  assert.equal(a.landing.y,a.edgeZ+(north?1:-1)*G16_COMBAT.landingInset);
  assert.deepEqual(a.normal,{x:0,y:north?1:-1});assert.deepEqual(a.tangent,{x:1,y:0});assert.equal(a.floorY,0);
  assert.ok(a.landing.x-b.minX>=18&&b.maxX-a.landing.x>=18);
 }
 assert.equal(new Set(s.g16.anchors.map(a=>a.landing.x+','+a.landing.y)).size,6);
 assert.equal(BRIDGEBOUND_ANCHORS[0].edgeZ,BRIDGEBOUND_V1.bounds.minZ);
});

test('manual movement reaches additional width and respects outward clamp without sideways drift',()=>{
 for(const sign of [-1,1]){
  const open=make('g17OpenCrossing'),control=make('grandCrossingHammerTrial');
  const start=open.snapshot().player.position;
  for(let i=0;i<65;i++)for(const r of [open,control])r.step({autoEngage:false,movement:{x:0,y:sign}});
  const a=open.snapshot(),b=control.snapshot(),radius=BRIDGEBOUND_V1.player.radius;
  assert.equal(a.player.position.y,sign>0?a.bounds.maxZ-radius:a.bounds.minZ+radius);
  assert.equal(b.player.position.y,sign>0?b.bounds.maxZ-radius:b.bounds.minZ+radius);
  assert.equal(sign*(a.player.position.y-b.player.position.y),40);
  assert.equal(a.player.position.x,start.x);assert.equal(b.player.position.x,start.x);
  const prior=a.player.position;
  open.step({autoEngage:false,movement:{x:0,y:sign}});
  assert.deepEqual(open.snapshot().player.position,prior);
 }
});

test('corner and obstacle-aware step retain G16 collision and boundary semantics',()=>{
 const b=OPEN_CROSSING_BOUNDS,r=12,corner={x:b.maxX-r,y:b.maxZ-r};
 assert.deepEqual(bridgeboundCrowdStep(corner,{x:1,y:1},2.5,r,[],1,b,true),corner);
 const from={x:600,y:600},obstacle={position:{x:622,y:600},radius:10};
 const next=bridgeboundCrowdStep(from,{x:1,y:0},2.5,r,[obstacle],1,b,true);
 assert.ok(Math.hypot(next.x-obstacle.position.x,next.y-obstacle.position.y)>=22-1e-8);
 assert.ok(Math.hypot(next.x-from.x,next.y-from.y)<=2.5+1e-8);
 assert.ok(next.y!==from.y);
});

test('G17 first blessing stays at 1500 active ticks and pause advances nothing',()=>{
 const run=make('g17OpenCrossing');const events=[];
 for(let i=0;i<1499;i++)events.push(...run.step({autoEngage:true}));
 assert.equal(run.snapshot().tick,1499);assert.equal(events.filter(e=>e.kind==='blessingOffered').length,0);
 run.setPaused(true);assert.deepEqual(run.step(),[]);assert.equal(run.snapshot().tick,1499);
 run.setPaused(false);
 const next=run.step({autoEngage:true});const offer=next.find(e=>e.kind==='blessingOffered');
 assert.ok(offer);assert.equal(offer.tick,G16_BLESSINGS.interval);assert.equal(offer.offer.sequence,1);
});


test('G17 opening commitments have full two-second recovery gate, without altering attack windows',()=>{
 const run=make('g17OpenCrossing',5);let last=null,early=0,late=0;
 for(let i=0;i<4500;i++){
  const p=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>p.skills.some(s=>s.id===id&&s.available));
  const events=run.step({autoEngage:true,...(skill?{purchase:{runId:p.runId,skillId:skill}}:{}),...(p.attunementAvailable?{attune:{runId:p.runId,element:'fire'}}:{})});
  for(const e of events.filter(e=>e.kind==='attackStarted'&&e.sourceId!==0)){
   if(last!==null)assert.ok(e.tick-last>=(last<=G16_COMBAT.earlyUntil?G17_OPENING_PACING.minEnemyStartGap:18));
   assert.equal(e.attack.windows[0].tick,e.tick+G16_COMBAT.ordinaryWindup);
   assert.equal(e.attack.endTick,e.tick+G16_COMBAT.ordinaryDuration);
   last=e.tick;if(last<=G16_COMBAT.earlyUntil)early++;else late++;
  }
  assert.equal(run.snapshot().attackPressure.nextStartTick,last===null?0:last+(last<=G16_COMBAT.earlyUntil?G17_OPENING_PACING.minEnemyStartGap:18));
 }
 assert.ok(early>=2);assert.ok(late>=1);assert.equal(run.snapshot().tick,4500);
});


// Exact C/B handoff trajectory: a two-target authoritative window is not
// two separate swings. Preserve this accepted gameplay when aligning art.
test('G17 Dual Blades historical off-axis secondary hit shares one committed window',()=>{
 const id='dualBlades',runId='c-g16-dualBlades-0-earned';
 const run=new BridgeboundRun(runId,0,'breach','riposte','viabilityTrial','momentumTrial','none',id,'skillTrial','midgameTrial','specializationTrial','g17OpenCrossing','balanced');
 const starts=new Map(),seen=new Set(),contacts=[];
 let sampled=null;
 for(let i=0;i<315;i++){
  const prior=run.snapshot(),skill=prior.weaponSkills?.find(s=>s.available)?.id;
  const input={autoEngage:true,...(skill?{weaponPurchase:{runId,skillId:skill}}:{}),...(prior.weaponSpecialization?.available?{specialize:{runId,specialization:'resolve'}}:{})};
  if(i<240){const angle=[0,Math.PI/2,Math.PI,Math.PI*1.5][Math.floor(i/60)];input.autoEngage=false;input.movement={x:Math.cos(angle),y:Math.sin(angle)};}
  const events=run.step(input),snapshot=run.snapshot();
  for(const e of events){
   if(e.kind==='attackStarted'&&e.sourceId===0)starts.set(e.attack.id,e.attack);
   if(e.kind!=='contact'||e.sourceId!==0)continue;
   const key=[e.attackId,e.windowId,e.targetId].join('/');
   assert.ok(!seen.has(key),'one receipt per attack/window/target');seen.add(key);
   const a=starts.get(e.attackId);assert.ok(a);assert.equal(a.windows.find(w=>w.windowId===e.windowId)?.tick,e.tick);
   if(e.attackId===3)contacts.push(e);
  }
  if(snapshot.tick===303)sampled=snapshot.player.attack;
 }
 const a=starts.get(3);assert.ok(a&&sampled);
 assert.equal(a.targetId,1);assert.equal(a.definitionId,'bladeCrossCut');
 assert.equal(sampled.id,a.id);assert.equal(sampled.targetId,a.targetId);assert.deepEqual(sampled.heading,a.heading);
 assert.equal(contacts.length,2);
 assert.deepEqual(contacts.map(e=>[e.eventId,e.tick,e.attackId,e.windowId,e.targetId,e.hpDamage,e.g16.reach]),[[19,303,3,0,1,18,57],[21,303,3,0,2,18,57]]);
 const secondary=contacts[1],dx=secondary.targetPosition.x-secondary.sourcePosition.x,dy=secondary.targetPosition.y-secondary.sourcePosition.y,distance=Math.hypot(dx,dy);
 const dot=(dx*a.heading.x+dy*a.heading.y)/distance;
 const angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
 // Position integration uses floating point; exact IDs and damage remain strict.
 assert.ok(Math.hypot(secondary.sourcePosition.x-600,secondary.sourcePosition.y-578)<1e-8);
 assert.ok(Math.hypot(secondary.targetPosition.x-600,secondary.targetPosition.y-527.5)<1e-8);
 assert.ok(Math.abs(distance-50.5)<1e-8);assert.ok(distance<=secondary.g16.reach);
 assert.ok(dot>0&&angle>82&&angle<84,'actual secondary near side of accepted arc');
 assert.ok(a.weaponSkills.maxTargets>=2&&dot>=a.weaponSkills.arcCos);
 console.log('G17_A_DUAL_RECEIPT '+JSON.stringify({attackId:a.id,primaryTarget:a.targetId,heading:a.heading,arcCos:a.weaponSkills.arcCos,maxTargets:a.weaponSkills.maxTargets,angle,distance,contacts:contacts.map(e=>({eventId:e.eventId,tick:e.tick,windowId:e.windowId,targetId:e.targetId,hpDamage:e.hpDamage,sourcePosition:e.sourcePosition,targetPosition:e.targetPosition}))}));
});
