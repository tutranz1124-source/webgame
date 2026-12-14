import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
import {captureGuardianVictory as capture,sampleGuardianVictory as salute} from './animation/bridgebound-guardian-victory.mjs';
const opts={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
test('actual A26 practice and earned Guardian use ingress, Stoneback pose, death and receipt-joined victory',()=>{
 const stats={frames:0,ingress:0,active:0,windup:0,contact:0,recovery:0,damage:0,guardianCaptures:0,victories:0,lateVictories:0,terminalReplays:0};
 for(const [seed,profile] of [[0,'guardianPractice'],[1,'guardianPractice'],[2,'guardianPractice'],[0,'guardianTrial']]){
  const id='b-guardian-'+seed+'-'+profile,run=new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial',profile),control=new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial',profile);
  let normal=null,reduced=null;let final=null;
  for(let i=0;i<(profile==='guardianPractice'?12000:60000);i++){
   const b=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>b.skills.some(s=>s.id===id&&s.available));
   const input={autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill}}:b.attunementAvailable?{attune:{runId:id,element:'fire'}}:{})};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const n=advance(normal,b,s,events,opts),r=advance(reduced,b,s,events,{...opts,reduced:true});assert.ok(n&&r);assert.equal(n.gap,false);assert.equal(r.gap,false);
   assert.deepEqual(n.accepted,r.accepted);assert.deepEqual(n.captured.map(c=>c.eventId),r.captured.map(c=>c.eventId));
   stats.frames++;
   const g=s.creatures.find(a=>a.guardian===true);
   if(g&&['climb','crest','land','retract'].includes(g.state)){
    const row=n.ingress.find(p=>p.actorId===g.id);assert.ok(row);assert.equal(g.targetable,false);assert.equal(g.attack,null);assert.deepEqual(row.reservedLanding,[g.position.x,0,g.position.y]);stats.ingress++;
   }
   if(g&&g.state==='active'){
    const row=n.active.find(p=>p.actorId===g.id);assert.ok(row);assert.deepEqual(row.pose.root,[g.position.x,0,g.position.y]);stats.active++;
    if(g.attack){assert.equal(row.pose.attackId,g.attack.id);assert.equal(row.pose.phase,g.attack.phase);assert.equal(row.pose.yaw,Math.atan2(g.attack.heading.x,g.attack.heading.y));if(g.attack.phase==='windup')stats.windup++;if(g.attack.phase==='contact')stats.contact++;if(g.attack.phase==='recovery')stats.recovery++;}
   }
   for(const e of n.accepted)if(e.actorId===(g?.id??b.finale.actorId))stats.damage++;
   const v=capture(b,s,events,n.captured);
   if(s.status==='victory'){
    assert.ok(v);const rv=capture(b,s,events,r.captured);assert.deepEqual(v,rv);
    const d=n.captured.find(c=>c.actorId===v.actorId);assert.ok(d);assert.equal(death(d,84).finished,true);assert.equal(death(d,0).visible,true);
    assert.equal(salute(v,46).salute,1);assert.equal(salute(v,46,{reduced:true}).salute,0);assert.equal(salute(v,88).finished,true);
    assert.equal(n.active.length,0);assert.equal(n.ingress.length,0);stats.guardianCaptures++;stats.victories++;stats.lateVictories+=Number(profile==='guardianTrial');final=v;
    for(let j=0;j<3;j++){assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);const q=advance(n.state,s,s,[],opts);assert.ok(q);assert.equal(q.captured.length,0);assert.deepEqual(q.state,n.state);assert.equal(capture(s,s,[],q.captured),null);stats.terminalReplays++;}
   }else assert.equal(v,null);
   normal=n.state;reduced=r.state;
   if(s.status!=='running')break;
  }
  assert.ok(final,profile+' seed '+seed);
 }
 console.log('G15_B_GUARDIAN_FINALE '+JSON.stringify(stats));
 for(const k of ['ingress','active','windup','contact','recovery','damage'])assert.ok(stats[k]>0,k);
 assert.equal(stats.guardianCaptures,4);assert.equal(stats.victories,4);assert.equal(stats.lateVictories,1);assert.equal(stats.terminalReplays,12);
});
