import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBridgeboundImpactPairs as advance,sampleBridgeboundImpactPairs as sample} from './animation/bridgebound-impact-pairs.mjs';
const snapshot=(tick=1,hp=36,status='running')=>({mode:'bridgebound',version:1,runId:'r',tick,status,player:{hp:status==='running'?100:0},creatures:hp?[{id:1,state:'active',hp}]:[]});
const hit=(over={})=>({kind:'contact',runId:'r',eventId:1,tick:1,attackId:1,windowId:0,hand:'right',sourceId:0,targetId:1,definitionId:'gauntletStraight',element:null,sourcePosition:{x:600,y:600},targetPosition:{x:610,y:600},direction:{x:1,y:0},result:'hit',hpDamage:20,targetHp:16,mitigatedDamage:0,guardMitigation:0,earthMitigation:0,...over});
test('one receipt pairs source and target, with replay, gap, pause and expiry safety',()=>{
 const h=hit(),r=advance(null,snapshot(),[h]);assert.equal(r.accepted.length,1);
 const q=sample(r.state,{runId:'r',tick:1})[0];assert.equal(q.eventId,h.eventId);assert.equal(q.sourceWeight,.7);assert.equal(q.victimWeight,.85);
 assert.deepEqual(q.targetPosition,h.targetPosition);
 const low=sample(r.state,{runId:'r',tick:1,reduced:true})[0];assert.equal(low.sourceWeight,.7*.35);assert.equal(low.victimWeight,.85*.35);
 const replay=advance(r.state,snapshot(),[h]);assert.equal(replay.accepted.length,0);assert.deepEqual(replay.state,r.state);
 assert.deepEqual(sample(r.state,{runId:'other',tick:1}),[]);
 let state=r.state;for(let tick=2;tick<=13;tick++){const v=advance(state,snapshot(tick),[]);assert.equal(v.gap,false);state=v.state;}
 assert.deepEqual(sample(state,{runId:'r',tick:13}),[]);
 assert.equal(advance(r.state,snapshot(4),[]).gap,true);
 assert.equal(advance(null,snapshot(),[hit({eventId:2})]).gap,true);
 assert.equal(advance(r.state,snapshot(),[hit({eventId:2})]).gap,true);
 assert.equal(advance(r.state,{...snapshot(0),runId:'new'},[]).state.pairs.length,0);
});
test('receipt types and terminal priority never invent victim accents',()=>{
 for(const e of [hit({result:'miss',hpDamage:0}),hit({kind:'signatureDamage'}),hit({kind:'elementDamage'}),hit({mitigatedDamage:1}),hit({hand:null}),hit({direction:{x:0,y:0}})])
  assert.equal(advance(null,snapshot(),[e]).accepted.length,0);
 const follow=advance(null,snapshot(),[hit({windowId:1,hand:'left'})]);assert.equal(follow.accepted[0].style,'followup');assert.equal(sample(follow.state,{runId:'r',tick:1})[0].sourceWeight,1);
 const stagger=advance(null,snapshot(),[hit(),{kind:'attackInterrupted',runId:'r',tick:1,eventId:2,actorId:1,causedByEventId:1,untilTick:37}]);assert.equal(stagger.accepted[0].victimMode,'stagger');
 for(const result of ['hit','fatal']){
  const r=advance(null,snapshot(1,0),[hit({result,targetHp:result==='fatal'?0:16})]);assert.equal(r.accepted[0].victimMode,'terminal');assert.equal(sample(r.state,{runId:'r',tick:1})[0].victimWeight,0);
 }
 const bite=hit({sourceId:1,targetId:0,definitionId:'crawlerBite',hand:null,hpDamage:2,guardMitigation:3,earthMitigation:3,mitigatedDamage:6});
 const defended=advance(null,snapshot(),[bite]);assert.equal(defended.accepted[0].style,'guardWard');assert.equal(defended.accepted[0].victimMode,'defended');
 const fatal=advance(null,snapshot(1,36,'defeat'),[ {...bite,result:'fatal',targetHp:0} ]);assert.equal(fatal.accepted.length,1);assert.deepEqual(fatal.state.pairs,[]);
});
