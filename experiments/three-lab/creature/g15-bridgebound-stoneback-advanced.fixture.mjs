// Lane B compatibility gate: exact A19 simulation, unchanged B20 lifecycle.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
const opts={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,
 neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
test('A19 both-side Stoneback full lifecycle preserves authority and reduced-motion parity',()=>{
 const stats={north:0,south:0,admittedNorth:0,admittedSouth:0,active:0,damage:0,interruptions:0,fatal:0,disposed:0,terminal:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const id='advanced-b-'+seed+'-'+element,run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach');
  let normal=null,reduced=null;const reservations=new Map(),corpses=new Map();
  for(let i=0;i<24000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();
   assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const n=advance(normal,before,s,events,opts),r=advance(reduced,before,s,events,{...opts,reduced:true});
   assert.ok(n&&r);assert.equal(n.gap,false);assert.equal(r.gap,false);
   assert.deepEqual(n.accepted,r.accepted);assert.deepEqual(n.interruptions,r.interruptions);
   assert.deepEqual(n.captured.map(c=>c.terminalEventId),r.captured.map(c=>c.terminalEventId));
   const ids=new Set([...before.creatures,...s.creatures].filter(a=>a.species==='stoneback').map(a=>a.id));
   const damage=events.filter(e=>e.hpDamage>0&&(e.kind==='contact'?e.sourceId===0&&ids.has(e.targetId):['elementDamage','signatureDamage'].includes(e.kind)&&ids.has(e.actorId)));
   assert.deepEqual(n.accepted.map(e=>e.eventId),damage.map(e=>e.eventId));
   assert.deepEqual(n.captured.map(c=>c.terminalEventId),events.filter(e=>e.kind==='kill'&&ids.has(e.actorId)).map(e=>e.eventId));
   assert.deepEqual(n.interruptions.map(e=>e.eventId),events.filter(e=>e.kind==='attackInterrupted'&&ids.has(e.actorId)).map(e=>e.eventId));
   stats.damage+=damage.length;stats.interruptions+=n.interruptions.length;
   for(const p of n.ingress){
    const a=s.creatures.find(a=>a.id===p.actorId),q=r.ingress.find(q=>q.actorId===p.actorId),anchor=BRIDGEBOUND_ANCHORS[a.anchor];
    assert.ok(q&&anchor);assert.equal(a.targetable,false);assert.equal(a.attack,null);
    assert.deepEqual(p.root,q.root);assert.deepEqual(p.reservedLanding,[a.position.x,0,a.position.y]);
    assert.equal(p.anchor,a.anchor);assert.equal(p.state,a.state);assert.equal(p.yaw,anchor.side==='north'?0:Math.PI);
    reservations.set(a.id,anchor.side);stats[anchor.side]++;
    assert.ok(!n.active.some(v=>v.actorId===a.id));assert.ok(!damage.some(e=>(e.kind==='contact'?e.targetId:e.actorId)===a.id));
   }
   for(const row of n.active){
    const a=s.creatures.find(a=>a.id===row.actorId),q=r.active.find(v=>v.actorId===row.actorId);
    assert.ok(q);assert.deepEqual(row.pose.root,[a.position.x,0,a.position.y]);assert.deepEqual(row.pose.root,q.pose.root);
    assert.equal(row.pose.phase,q.pose.phase);assert.equal(row.pose.attackId,q.pose.attackId);
    if(a.attack){assert.equal(row.pose.attackId,a.attack.id);assert.equal(row.pose.phase,a.attack.phase);}
    if(reservations.has(a.id)){stats[reservations.get(a.id)==='north'?'admittedNorth':'admittedSouth']++;reservations.delete(a.id);}
    stats.active++;
   }
   for(const c of n.captured){
    const q=r.captured.find(q=>q.actorId===c.actorId);
    assert.ok(q);assert.deepEqual(c.position,q.position);
    assert.deepEqual(death(c,0).pose.root,[c.position.x,0,c.position.y]);assert.equal(death(c,84).finished,true);
    corpses.set(c.actorId,c.tick);stats.fatal++;
   }
   for(const [actorId,tick] of corpses)if(s.tick-tick>=84){assert.ok(!n.deaths.some(c=>c.actorId===actorId));corpses.delete(actorId);stats.disposed++;}
   assert.ok(n.deaths.length<=4&&r.deaths.length<=4);
   assert.deepEqual(advance(n.state,before,s,events,opts).captured,[]);
   normal=n.state;reduced=r.state;
   if(s.status==='defeat'){stats.terminal++;break;}
  }
 }
 for(const k of ['north','south','admittedNorth','admittedSouth','active','damage','fatal'])assert.ok(stats[k]>0,k);
 console.log('G15_B_ADVANCED '+JSON.stringify(stats));
});
