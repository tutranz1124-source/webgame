import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1} from '../src/core/bridgebound.ts';
import {createReforgedPresentation,advanceReforgedPresentation} from '../src/core/g18-presentation-contract.mjs';
const make=(weapon,seed)=>{const g=weapon==='warGauntlets';return new BridgeboundRun('g18-a-'+weapon+'-'+seed,seed,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced');};
function intent(s,i){
 const g=s.weaponId==='warGauntlets',skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available)):s.weaponSkills?.find(k=>k.available)?.id;
 return {autoEngage:i>=240,...(i<240?{movement:[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}][Math.floor(i/60)]}:{}),
 ...(skill?(g?{purchase:{runId:s.runId,skillId:skill}}:{weaponPurchase:{runId:s.runId,skillId:skill}}):{}),
 ...(g&&s.attunementAvailable?{attune:{runId:s.runId,element:'fire'}}:{}),
 ...(s.weaponSpecialization?.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})};
}
for(const weapon of ['warGauntlets','dualBlades','claws'])for(const seed of [0,5,17])test('G18 paired frozen core and presentation '+weapon+' seed '+seed,()=>{
 const run=make(weapon,seed),control=make(weapon,seed);
 let s=run.snapshot(),frame=createReforgedPresentation(s),hits=0,misses=0,earned=0,blessings=0,secondary=0,windows=new Set(),phases=new Set();
 assert.equal(frame.bounds.maxX-frame.bounds.minX,540);assert.equal(frame.bounds.maxZ-frame.bounds.minZ,280);assert.equal(frame.anchors.length,6);
 for(let i=0;i<18000;i++){
  if(i===3600){run.setPaused(true);control.setPaused(true);const p=run.snapshot();assert.deepEqual(run.step(),[]);assert.deepEqual(control.step(),[]);frame=advanceReforgedPresentation(frame,p,[]);assert.equal(frame.tick,s.tick);assert.equal(frame.hero.speed,0);assert.equal(frame.receipts.length,0);run.setPaused(false);control.setPaused(false);}
  const input=intent(s,i),events=run.step(input),expected=control.step(input);s=run.snapshot();
  assert.deepEqual(events,expected);assert.deepEqual(s,control.snapshot());
  frame=advanceReforgedPresentation(frame,s,events);
  assert.deepEqual(frame.hero.position,s.player.position);assert.deepEqual(frame.events,events);assert.equal(frame.tick,s.tick);
  assert.deepEqual(frame.anchors,s.g16.anchors);
  assert.ok(Object.isFrozen(frame)&&Object.isFrozen(frame.hero.position));
  const a=s.player.attack;if(a){const v=frame.hero.attack;assert.equal(v.id,a.id);assert.equal(v.windowId,a.windowId);assert.equal(v.phase,a.phase);assert.equal(v.contactTick,a.contactTick);assert.deepEqual(v.windows,a.windows);assert.deepEqual(v.heading,a.heading);assert.ok(v.attackProgress>=0&&v.attackProgress<=1);windows.add(a.windowId);phases.add(a.phase);}
  else assert.equal(frame.hero.attack,null);
  const contacts=events.filter(e=>e.kind==='contact');assert.equal(frame.receipts.length,contacts.length);
  for(const [j,e] of contacts.entries()){const {positiveImpact,...receipt}=frame.receipts[j];assert.deepEqual(receipt,e);assert.equal(positiveImpact,e.hpDamage>0&&(e.result==='hit'||e.result==='fatal'));if(e.sourceId===0){if(positiveImpact)hits++;else misses++;}}
  const groups=new Map();for(const e of contacts.filter(e=>e.sourceId===0&&e.hpDamage>0)){const k=e.attackId+':'+e.windowId;groups.set(k,(groups.get(k)??0)+1);}for(const n of groups.values())secondary+=Math.max(0,n-1);
  earned+=events.filter(e=>e.kind==='skillPurchased'||e.kind==='weaponSkillPurchased').length;
  blessings+=events.filter(e=>e.kind==='blessingChosen').length;
  if([3600,7200,18000].includes(s.tick))console.log('G18_A_PARITY '+JSON.stringify({weapon,seed,tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,hits,misses,earned,blessings,secondary,windows:[...windows],phases:[...phases],cursor:frame.cursor}));
  if(s.status!=='running')break;
 }
 assert.equal(s.tick,18000);assert.ok(hits>0&&earned>0&&s.xp>0);assert.equal(blessings,12);assert.ok(phases.has('contact')&&phases.has('windup'));
 if(weapon==='dualBlades'&&seed===0)assert.ok(secondary>0);
});
test('presentation restart, receipt continuity, and same tick rendering',()=>{
 const r=make('warGauntlets',0),initial=r.snapshot(),f=createReforgedPresentation(initial);
 assert.throws(()=>advanceReforgedPresentation(f,{...initial,runId:'foreign'},[]),RangeError);
 assert.throws(()=>advanceReforgedPresentation(f,{...initial,tick:2},[]),RangeError);
 const events=r.step({autoEngage:true}),s=r.snapshot(),next=advanceReforgedPresentation(f,s,events);
 assert.throws(()=>advanceReforgedPresentation(next,s,[{runId:s.runId,tick:s.tick,eventId:next.cursor+1}]),RangeError);
 assert.throws(()=>advanceReforgedPresentation(f,s,[{runId:s.runId,tick:s.tick,eventId:2}]),RangeError);
 const repeat=advanceReforgedPresentation(next,s,[]);assert.equal(repeat.cursor,next.cursor);assert.deepEqual(repeat.receipts,[]);
 assert.throws(()=>createReforgedPresentation(s),RangeError);
 assert.equal(createReforgedPresentation(make('claws',5).snapshot()).cursor,0);
});
