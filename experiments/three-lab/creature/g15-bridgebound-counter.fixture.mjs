import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_SKILLS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundCounter as advance,sampleBridgeboundCounter as sample} from './animation/bridgebound-counter.mjs';
const rules=BRIDGEBOUND_SKILLS.counterPunch;
test('earned counter receipts preserve provenance, pause, missed windows and expiry',()=>{
 const total={primed:0,consumed:0,misses:0,expired:0,bonus:0};
 for(const seed of [0,1,2])for(const retreat of [false,true]){
  const run=new BridgeboundRun('counter-cue-'+seed+'-'+retreat,seed,'breach'),control=new BridgeboundRun('counter-cue-'+seed+'-'+retreat,seed,'breach');
  let state=null,first=null,dir=0,expired=false,uses=0;
  for(let i=0;i<18000;i++){
   const p=run.snapshot(),skill=p.skills.find(k=>k.available&&k.id==='doubleStrike')??
    p.skills.find(k=>k.available&&k.id==='ironGuard')??p.skills.find(k=>k.available&&k.id==='counterPunch');
   let movement;
   if(retreat&&first&&p.tick<first.expiresTick){
    if(!dir)dir=p.player.position.x>600?-1:1;
    if(p.player.position.x>=815)dir=-1;if(p.player.position.x<=385)dir=1;
    movement={x:dir,y:0};
   }
   const input={purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
    attune:p.attunementAvailable?{runId:p.runId,element:retreat?'earth':'fire'}:undefined,movement,autoEngage:!movement};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=advance(state,s,events,rules);assert.ok(r);assert.equal(r.gap,false);state=r.state;
   assert.deepEqual(r.primed.map(q=>q.eventId),events.filter(e=>e.kind==='counterPrimed').map(e=>e.eventId));
   assert.deepEqual(r.consumed.map(q=>q.eventId),events.filter(e=>e.kind==='counterConsumed').map(e=>e.eventId));
   assert.equal(r.ready,s.counter.ready);total.primed+=r.primed.length;
   for(const q of r.consumed){const h=events.find(e=>e.eventId===q.contactEventId);assert.equal(q.bonusDamage,h.counterBonus);assert.equal(q.hand,h.hand);assert.equal(q.windowId,h.windowId);total.consumed++;total.bonus+=q.bonusDamage;uses++;if(retreat)assert.notEqual(q.originEventId,first.originEventId);}
   const cues=sample(state,{runId:s.runId,tick:s.tick});assert.ok(cues.impacts.length<=4);
   assert.equal(!!cues.charge,s.counter.ready);
   assert.equal(advance(state,s,events,rules).consumed.length,0);
   if(retreat&&r.primed.length&&!first){
    first=r.primed[0];run.setPaused(true);control.setPaused(true);
    for(let n=0;n<60;n++){assert.deepEqual(run.step(),[]);assert.deepEqual(control.step(),[]);}
    const paused=run.snapshot(),q=advance(state,paused,[],rules);assert.equal(q.ready,false);
    assert.deepEqual(sample(q.state,{runId:s.runId,tick:s.tick}),cues);state=q.state;
    run.setPaused(false);control.setPaused(false);assert.deepEqual(run.snapshot(),s);
   }
   if(retreat&&first){
    for(const e of events)if(e.kind==='contact'&&e.sourceId===0&&e.result==='miss'&&p.player.attack?.counterOriginEventId===first.originEventId)total.misses++;
    if(s.tick===first.expiresTick){assert.equal(cues.charge,null);expired=true;total.expired++;}
   }
   if(s.status==='defeat'||retreat&&uses)break;
  }
  assert.ok(uses>0);if(retreat)assert.ok(expired);
 }
 assert.ok(total.misses>0&&total.expired===3);
 console.log('G15_B15_COUNTER '+JSON.stringify(total));
});
