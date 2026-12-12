import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundReactions,sampleBridgeboundReaction} from './animation/bridgebound-reactions.mjs';
import {sampleBridgeboundGauntletFrame} from './animation/bridgebound-gauntlet-frame.mjs';
function naturalTest(runFactory,rules,advance,sample,frame,assert){
 const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const run=runFactory('natural',0),control=runFactory('natural',0);
 let reactions=null,pose=null,prior=null;
 const stats={frames:0,heroHits:0,creatureHits:0,fatal:0,misses:0,overlap:0,paired:0,paused:0};
 for(let i=0;i<3600;i++){
  const events=run.step(),other=control.step(),snapshot=run.snapshot();
  assert(JSON.stringify(events)===JSON.stringify(other),'event parity');
  const result=advance(reactions,snapshot,events);
  assert(!result.gap,'ordered stream');reactions=result.state;
  const duplicate=advance(reactions,snapshot,events);
  assert(duplicate.accepted.length===0&&duplicate.fatal.length===0&&JSON.stringify(duplicate.state)===JSON.stringify(reactions),'duplicate drain');
  const speed=prior?Math.hypot(snapshot.player.position.x-prior.x,snapshot.player.position.y-prior.y):0;
  const input={snapshot,rules,joints,anchors,reactionState:reactions,scale:1,speed:Math.min(5,speed),idleHeading:pose?.frame.heading??0};
  const current=frame(pose?.state,input);
  const hits=events.filter(e=>e.kind==='contact'&&e.hpDamage>0);
  assert(result.accepted.length===hits.length,'receipt cardinality');
  for(const e of events.filter(e=>e.kind==='contact')){
   if(e.result==='miss'){stats.misses++;assert(!result.accepted.some(h=>h.eventId===e.eventId),'miss no reaction');continue;}
   const accepted=result.accepted.find(h=>h.eventId===e.eventId);
   assert(accepted&&accepted.attackId===e.attackId&&accepted.windowId===e.windowId&&accepted.targetId===e.targetId,'receipt identity');
   if(e.result==='fatal'){stats.fatal++;assert(result.fatal.some(h=>h.eventId===e.eventId),'fatal cue');continue;}
   if(e.targetId===0)stats.heroHits++;else stats.creatureHits++;
   const victim=e.targetId===0?snapshot.player:snapshot.creatures.find(c=>c.id===e.targetId);
   if(!victim||snapshot.status!=='running'||hits.some(h=>h.targetId===e.targetId&&h.eventId>e.eventId))continue;
   const heading=victim.attack?Math.atan2(victim.attack.heading.x,victim.attack.heading.y):0;
   const r=sample(reactions,{runId:snapshot.runId,tick:snapshot.tick,actorId:e.targetId,heading});
   assert(r&&r.eventId===e.eventId&&r.weight>0,'victim reaction');
   if(e.sourceId===0&&current){assert(current.frame.attackId===e.attackId&&current.frame.phase==='contact'&&current.frame.poseProgress===1,'paired contact');stats.paired++;}
   if(e.targetId===0&&current&&snapshot.player.attack){assert(current.frame.attackId===snapshot.player.attack.id&&current.frame.reactionEventId===e.eventId,'retained attack');stats.overlap++;}
  }
  if(current){stats.frames++;assert(current.frame.arms.every(a=>a.stretch===1&&a.end.every(Number.isFinite)),'bounded arms');}
  assert(JSON.stringify(snapshot)===JSON.stringify(control.snapshot()),'simulation parity');
  assert(reactions.hits.length<=snapshot.creatures.length+1,'bounded memory');
  if(i===250&&current){
   run.setPaused(true);control.setPaused(true);
   const paused=run.snapshot(),r=advance(reactions,paused,run.step()),q=frame(current.state,{...input,snapshot:paused,reactionState:r.state});
   assert(JSON.stringify(r.state)===JSON.stringify(reactions)&&JSON.stringify(q.frame)===JSON.stringify(current.frame),'pause stability');stats.paused++;
   run.setPaused(false);control.setPaused(false);
  }
  pose=current;prior=snapshot.player.position;
  if(snapshot.status==='defeat'){assert(current===null&&reactions.hits.length===0,'terminal priority');break;}
 }
 assert(stats.heroHits>0&&stats.creatureHits>0&&stats.fatal>0&&stats.paired>0&&stats.overlap>0&&stats.paused===1,'reciprocal coverage');
 const reset=advance(reactions,runFactory('fresh',0).snapshot(),[]);
 assert(reset.state.cursor===0&&reset.state.hits.length===0,'run reset');
 return stats;
}
test('approved A01 natural reciprocal contacts and B03 reaction composition',()=>{const r=naturalTest((id,seed)=>new BridgeboundRun(id,seed),BRIDGEBOUND_V1,advanceBridgeboundReactions,sampleBridgeboundReaction,sampleBridgeboundGauntletFrame,(v,m)=>assert.ok(v,m));console.log('G15_B03_NATURAL '+JSON.stringify(r));});
