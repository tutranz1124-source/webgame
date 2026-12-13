import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
const rules={id:'stoneback',attackId:'stonebackSlam',windup:48,followThrough:18,duration:156,interruptRecovery:48};
const options={eliteRules:rules,ingressRules:{climb:60,crest:18,land:18,retract:36},anchors:[]};
const attack={id:2,definitionId:'stonebackSlam',targetId:0,hand:null,startTick:0,contactTick:48,endTick:156,heading:{x:0,y:1},phase:'windup'};
const actor=(over={})=>({id:1,species:'stoneback',state:'active',targetable:true,hp:72,position:{x:600,y:600},attack:null,staggerUntil:0,readySince:null,...over});
const snap=(tick,creatures,runId='r')=>({mode:'bridgebound',version:1,runId,tick,status:'running',creatures,bounds:{minX:300,maxX:900,minZ:500,maxZ:700}});
const event=(eventId,kind,over={})=>({runId:'r',tick:1,eventId,kind,...over});
const punch=(over={})=>event(1,'contact',{sourceId:0,targetId:1,attackId:1,definitionId:'gauntletStraight',windowId:0,hand:'right',direction:{x:0,y:1},targetPosition:{x:600,y:600},result:'hit',targetHp:50,hpDamage:22,recoveryBonus:0,...over});
test('heavy armor reacts without canceling windup; only joined seismic interruption is accepted',()=>{
 const b=snap(0,[actor({attack})]),init=advance(null,null,b,[],options);
 const s=snap(1,[actor({attack,hp:50})]),r=advance(init.state,b,s,[punch()],options);
 assert.equal(r.active[0].pose.phase,'windup');assert.equal(r.active[0].reaction.style,'armor');
 assert.equal(r.interruptions.length,0);
 const interrupted=snap(1,[actor({hp:34,staggerUntil:49})]);
 const release=event(2,'signatureReleased',{attackId:1,originEventId:1,element:'earth',signature:'seismicFist',targetIds:[1]});
 const seismic=event(3,'signatureDamage',{sourceId:0,actorId:1,attackId:1,originEventId:1,releaseEventId:2,element:'earth',signature:'seismicFist',result:'hit',targetHp:34,hpDamage:16,targetPosition:{x:600,y:600}});
 const stop=event(4,'attackInterrupted',{actorId:1,attackId:2,causedByEventId:3,untilTick:49});
 const q=advance(init.state,b,interrupted,[punch(),release,seismic,stop],options);
 assert.equal(q.interruptions.length,1);assert.equal(q.active[0].pose.phase,'stagger');assert.equal(q.active[0].reaction,null);
 assert.equal(advance(init.state,b,interrupted,[punch(),event(2,'attackInterrupted',{actorId:1,attackId:2,causedByEventId:1,untilTick:49})],options).interruptions.length,0);
});
test('death causes, dedup, gap and fresh run isolation',()=>{
 const b=snap(0,[actor()]),init=advance(null,null,b,[],options),s=snap(1,[]);
 for(const e of [punch({result:'fatal',targetHp:0,hpDamage:72}),event(1,'elementDamage',{actorId:1,sourceId:0,element:'fire',attackId:1,result:'fatal',targetHp:0,hpDamage:2})]){
  const es=[e,event(2,'kill',{actorId:1,attackId:1,causeEventId:1})],r=advance(init.state,b,s,es,options);
  assert.equal(r.captured.length,1);assert.equal(r.deaths.length,1);
  assert.deepEqual(advance(r.state,b,s,es,options).captured,[]);
  assert.equal(death(r.captured[0],84).finished,true);
  assert.equal(advance(init.state,b,s,[es[1]],options).gap,true);
  assert.equal(advance(init.state,b,s,[e,{...es[1],causeEventId:99}],options).captured.length,0);
  const fresh=advance(r.state,null,snap(0,[],'new'),[],options);assert.deepEqual(fresh.deaths,[]);
 }
 const origin=punch({targetId:3}),release=event(2,'signatureReleased',{attackId:1,originEventId:1,element:'earth',signature:'seismicFist',targetIds:[1]});
 const damage=event(3,'signatureDamage',{sourceId:0,actorId:1,attackId:1,originEventId:1,releaseEventId:2,element:'earth',signature:'seismicFist',result:'fatal',targetHp:0,hpDamage:16,targetPosition:{x:600,y:600}});
 const kill=event(4,'kill',{actorId:1,attackId:1,causeEventId:3});
 const r=advance(init.state,b,s,[origin,release,damage,kill],options);assert.equal(r.captured.length,1);assert.equal(r.captured[0].direction,null);
 assert.equal(advance(init.state,b,s,[origin,{...release,targetIds:[3]},damage,kill],options).captured.length,0);
});
