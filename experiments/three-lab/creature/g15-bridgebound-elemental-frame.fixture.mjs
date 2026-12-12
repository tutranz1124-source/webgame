import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as advance} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('actual earned A04 elemental frame and mitigation receipt separation',()=>{
 for(const element of ['fire','earth']){
  const run=new BridgeboundRun(element,element==='fire'?0:1),control=new BridgeboundRun(element,element==='fire'?0:1);
  let prev=null,rx=null,frames=0,contacts=0,extended=0,guard=0,ward=0,secondary=0,selected=false;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(s=>s.available&&!s.owned);
   const input={attune:before.attunementAvailable?{runId:before.runId,element}:undefined,purchase:skill?{runId:before.runId,skillId:skill.id}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));
   const r=advance(rx,s,events);rx=r.state;assert.equal(r.gap,false);
   const q=sample(prev,{snapshot:s,rules,joints,anchors,reactionState:rx});
   if(s.status==='running'){assert.ok(q);prev=q.state;frames++;assert.ok(q.frame.arms.every(a=>a.stretch===1));}
   const a=s.player.attack;
   if(a&&q){assert.equal(q.frame.element,a.element);if(a.element==='earth'&&s.tick>=a.endTick-11){extended++;assert.equal(q.frame.phase,'recovery');}}
   for(const e of events){
    if(e.kind==='elementSelected')selected=true;
    if(e.kind==='elementDamage'){secondary++;assert.ok(!r.accepted.some(h=>h.eventId===e.eventId));}
    if(e.kind==='contact'){if(e.guardMitigation>0)guard++;if(e.earthMitigation>0)ward++;
     if(e.sourceId===0&&q){contacts++;assert.equal(q.frame.attackId,e.attackId);assert.equal(q.frame.windowId,e.windowId);assert.equal(q.frame.element,e.element);assert.equal(q.frame.poseProgress,1);}
    }
   }
   assert.deepEqual(s,control.snapshot());if(s.status==='defeat')break;
  }
  assert.ok(selected&&contacts>0,JSON.stringify({element,frames,contacts,guard,ward,secondary,selected}));if(element==='earth')assert.ok(extended>0&&ward>0);else assert.ok(secondary>0);
  console.log('G15_B08_NATURAL '+JSON.stringify({element,frames,contacts,extended,guard,ward,secondary}));
 }
});

test('actual stationary earned Iron Guard consumes charge only on genuine receipt',()=>{
 const run=new BridgeboundRun('guard',0),control=new BridgeboundRun('guard',0);
 let prior=null,rx=null,mitigations=0,ready=0,defense=0;
 for(let i=0;i<18000;i++){
  const b=run.snapshot(),skill=b.skills.find(k=>k.id==='ironGuard'&&k.available);
  const input={autoEngage:false,purchase:skill?{runId:b.runId,skillId:skill.id}:undefined};
  const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));
  const r=advance(rx,s,events);rx=r.state;
  const q=sample(prior,{snapshot:s,rules,joints,anchors,reactionState:rx});
  if(q){prior=q.state;if(q.frame.guardReady)ready++;if(q.frame.defenseWeight>0)defense++;assert.equal(q.frame.guardReady,s.player.guardUntil>s.tick);}
  for(const e of events)if(e.kind==='contact'&&e.guardMitigation>0){mitigations++;assert.equal(e.targetId,0);assert.equal(e.guardMitigation,3);assert.ok(e.hpDamage>0);assert.equal(s.player.guardUntil,0);}
  assert.deepEqual(s,control.snapshot());if(s.status==='defeat')break;
 }
 assert.ok(mitigations>0&&ready>0&&defense>0,JSON.stringify({mitigations,ready,defense}));
 console.log('G15_B09_GUARD '+JSON.stringify({mitigations,ready,defense}));
});
