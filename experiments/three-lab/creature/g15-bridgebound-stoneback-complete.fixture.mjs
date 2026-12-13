import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
const options={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,
 neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
test('complete natural heavy lifecycle preserves real ingress, attack, reaction and fatal receipts',()=>{
 const stats={ingress:0,active:0,stance:0,reactions:0,interruptions:0,captures:0,direct:0,burn:0,signature:0,disposed:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const id='complete-'+seed+'-'+element,run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach');
  let state=null,last=null;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=advance(state,before,s,events,options);assert.ok(r);assert.equal(r.gap,false);
   const ids=new Set([...before.creatures,...s.creatures].filter(a=>a.species==='stoneback').map(a=>a.id));
   const damage=events.filter(e=>e.hpDamage>0&&(e.kind==='contact'?e.sourceId===0&&ids.has(e.targetId):['elementDamage','signatureDamage'].includes(e.kind)&&ids.has(e.actorId)));
   assert.deepEqual(r.accepted.map(e=>e.eventId),damage.map(e=>e.eventId));
   assert.deepEqual(r.captured.map(e=>e.terminalEventId),events.filter(e=>e.kind==='kill'&&ids.has(e.actorId)).map(e=>e.eventId));
   assert.deepEqual(r.interruptions.map(e=>e.eventId),events.filter(e=>e.kind==='attackInterrupted'&&ids.has(e.actorId)).map(e=>e.eventId));
   for(const row of r.active){
    const a=s.creatures.find(a=>a.id===row.actorId);assert.equal(a.state,'active');
    assert.deepEqual(row.pose.root,[a.position.x,0,a.position.y]);stats.active++;
    assert.ok(row.stance);stats.stance+=row.stance.feet.filter(f=>f.locked).length;
    if(a.attack){assert.equal(row.pose.attackId,a.attack.id);assert.equal(row.pose.phase,a.attack.phase);}
    if(row.reaction){stats.reactions++;assert.notEqual(row.pose.phase,'stagger');assert.ok(row.reaction.weight>=0&&row.reaction.weight<=1);}
   }
   stats.ingress+=r.ingress.length;stats.interruptions+=r.interruptions.length;
   for(const c of r.captured){
    stats.captures++;stats[c.cause==='contact'?'direct':c.cause==='elementDamage'?'burn':'signature']++;
    assert.ok(!r.active.some(a=>a.actorId===c.actorId));assert.equal(c.pose.attackId,null);assert.equal(c.pose.phase,'idle');
    const start=death(c,0),mid=death(c,54),end=death(c,84);
    assert.equal(start.deathFade,0);assert.equal(start.visible,true);assert.ok(mid.visible);assert.equal(end.visible,false);assert.equal(end.deathFade,1);
    assert.deepEqual(start.pose.root,[c.position.x,0,c.position.y]);assert.ok(start.groundAlign);
    last=c;
   }
   if(last&&s.tick-last.tick>=84&&!r.deaths.some(c=>c.actorId===last.actorId)){stats.disposed++;last=null;}
   assert.ok(r.deaths.length<=4);
   const replay=advance(r.state,before,s,events,options);assert.deepEqual(replay.state,r.state);assert.deepEqual(replay.captured,[]);assert.deepEqual(replay.accepted,[]);
   state=r.state;
   if(s.status==='defeat')break;
  }
 }
 for(const key of ['ingress','active','stance','reactions','captures'])assert.ok(stats[key]>0,key);
 assert.equal(stats.captures,stats.direct+stats.burn+stats.signature);
 console.log('G15_B20_COMPLETE '+JSON.stringify(stats));
});
