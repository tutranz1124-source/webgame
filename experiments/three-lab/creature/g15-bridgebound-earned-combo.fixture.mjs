import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as advance} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('actual earned A02 Double Strike windows and receipt pairing',()=>{
 const run=new BridgeboundRun('combo',0),control=new BridgeboundRun('combo',0);
 let prior=null,rx=null,purchased=false,frames=0,contacts=0,second=0,misses=0,positive=0;
 const paired=new Map();
 for(let i=0;i<3600;i++){
  const before=run.snapshot();
  const input=!purchased&&before.availableSkillPoints>0?{purchase:{runId:before.runId,skillId:'doubleStrike'}}:{};
  const events=run.step(input),s=run.snapshot();
  assert.deepEqual(events,control.step(input));
  if(events.some(e=>e.kind==='skillPurchased'&&e.skillId==='doubleStrike'))purchased=true;
  const r=advance(rx,s,events);rx=r.state;assert.equal(r.gap,false);
  const f=sample(prior,{snapshot:s,rules,joints,anchors,reactionState:rx,idleHeading:0,scale:1});
  if(s.status==='running'){assert.ok(f);prior=f.state;frames++;assert.ok(f.frame.arms.every(a=>a.stretch===1));}
  for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){
   contacts++;
   if(e.windowId===1)second++;
   if(e.hpDamage===0){misses++;assert.ok(!r.accepted.some(h=>h.eventId===e.eventId));}
   else{positive++;assert.ok(r.accepted.some(h=>h.eventId===e.eventId&&h.windowId===e.windowId));}
   if(f){assert.equal(f.frame.attackId,e.attackId);assert.equal(f.frame.windowId,e.windowId);assert.equal(f.frame.hand,e.hand);assert.equal(f.frame.poseProgress,1);}
   const windows=paired.get(e.attackId)??[];windows.push(e.windowId);paired.set(e.attackId,windows);
  }
  assert.deepEqual(s,control.snapshot());
  if(s.status==='defeat')break;
 }
 assert.ok(purchased&&second>0&&positive>0&&[...paired.values()].some(x=>x.length===2&&x[0]===0&&x[1]===1));
 console.log('G15_B04_EARNED '+JSON.stringify({frames,contacts,second,misses,positive,purchased}));
});
