import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS,BRIDGEBOUND_GUARDIAN_PATTERNS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
import {captureGuardianVictory as capture,sampleGuardianVictory as salute} from './animation/bridgebound-guardian-victory.mjs';
const opts={eliteRules:BRIDGEBOUND_ELITE,guardianPatterns:BRIDGEBOUND_GUARDIAN_PATTERNS,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
test('actual A27 patterned Guardian locks heavy/quick animation and terminal receipts',()=>{
 const stats={frames:0,ingress:0,active:0,windup:0,contact:0,recovery:0,damage:0,guardianCaptures:0,victories:0,lateVictories:0,terminalReplays:0,defeats:0,heavyFrames:0,quickFrames:0,heavyContacts:0,quickContacts:0};
 for(const [seed,profile] of [0,1,2].flatMap(seed=>[[seed,'guardianPatternPractice'],[seed,'guardianPatternTrial']])){
  const id='b-guardian-'+seed+'-'+profile,run=new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial',profile),control=new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial',profile);
  let normal=null,reduced=null;let final=null;const commitments=new Map();
  for(let i=0;i<(profile==='guardianPatternPractice'?12000:60000);i++){
   const b=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>b.skills.some(s=>s.id===id&&s.available));
   const input={autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill}}:b.attunementAvailable?{attune:{runId:id,element:'fire'}}:{})};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const n=advance(normal,b,s,events,opts),r=advance(reduced,b,s,events,{...opts,reduced:true});assert.ok(n&&r);assert.equal(n.gap,false);assert.equal(r.gap,false);
   assert.deepEqual(n.accepted,r.accepted);assert.deepEqual(n.captured.map(c=>c.eventId),r.captured.map(c=>c.eventId));
   stats.frames++;
   const g=s.creatures.find(a=>a.guardian===true);
   for(const e of events){
    if(e.kind==='attackStarted'&&e.sourceId===s.finale.actorId){assert.ok(['heavy','quick'].includes(e.attack.guardianPattern));commitments.set(e.attack.id,e.attack);}
    if(e.kind==='contact'&&e.sourceId===s.finale.actorId){const a=commitments.get(e.attackId);assert.ok(a);assert.equal(s.tick,a.contactTick);stats[a.guardianPattern+'Contacts']++;}
   }
   if(s.status==='running'&&g&&['climb','crest','land','retract'].includes(g.state)){
    const row=n.ingress.find(p=>p.actorId===g.id);assert.ok(row);assert.equal(g.targetable,false);assert.equal(g.attack,null);assert.deepEqual(row.reservedLanding,[g.position.x,0,g.position.y]);stats.ingress++;
   }
   if(s.status==='running'&&g&&g.state==='active'){
    const row=n.active.find(p=>p.actorId===g.id);assert.ok(row,JSON.stringify({tick:s.tick,status:s.status,attack:g.attack}));assert.deepEqual(row.pose.root,[g.position.x,0,g.position.y]);stats.active++;
    if(g.attack){const locked=commitments.get(g.attack.id);assert.ok(locked);assert.equal(row.pose.guardianPattern,locked.guardianPattern);assert.equal(g.attack.contactTick,locked.contactTick);assert.equal(g.attack.endTick,locked.endTick);stats[locked.guardianPattern+'Frames']++;assert.equal(row.pose.attackId,g.attack.id);assert.equal(row.pose.phase,g.attack.phase);assert.equal(row.pose.yaw,Math.atan2(g.attack.heading.x,g.attack.heading.y));if(g.attack.phase==='windup')stats.windup++;if(g.attack.phase==='contact')stats.contact++;if(g.attack.phase==='recovery')stats.recovery++;}
   }
   for(const e of n.accepted)if(e.actorId===(g?.id??b.finale.actorId))stats.damage++;
   const v=capture(b,s,events,n.captured);
   if(s.status==='victory'){
    assert.ok(v);const rv=capture(b,s,events,r.captured);assert.deepEqual(v,rv);
    const d=n.captured.find(c=>c.actorId===v.actorId);assert.ok(d);assert.equal(death(d,84).finished,true);assert.equal(death(d,0).visible,true);
    assert.equal(salute(v,46).salute,1);assert.equal(salute(v,46,{reduced:true}).salute,0);assert.equal(salute(v,88).finished,true);
    assert.equal(n.active.length,0);assert.equal(n.ingress.length,0);stats.guardianCaptures++;stats.victories++;stats.lateVictories+=Number(profile==='guardianPatternTrial');final=v;
    for(let j=0;j<3;j++){assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);const q=advance(n.state,s,s,[],opts);assert.ok(q);assert.equal(q.captured.length,0);assert.deepEqual(q.state,n.state);assert.equal(capture(s,s,[],q.captured),null);stats.terminalReplays++;}
   }else {assert.equal(v,null);if(s.status==='defeat'){assert.equal(n.active.length,0);assert.equal(n.ingress.length,0);assert.ok(g&&g.hp>0);assert.ok(!n.captured.some(c=>c.actorId===g.id));assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);stats.defeats++;final='defeat';}}
   normal=n.state;reduced=r.state;
   if(s.status!=='running')break;
  }
  assert.ok(final,profile+' seed '+seed);
 }
 console.log('G15_B_GUARDIAN_PATTERNS '+JSON.stringify(stats));
 for(const k of ['ingress','active','windup','contact','recovery','damage'])assert.ok(stats[k]>0,k);
 assert.equal(stats.guardianCaptures,stats.victories);assert.equal(stats.victories+stats.defeats,6);assert.ok(stats.victories>=3&&stats.lateVictories>0&&stats.defeats>0);assert.equal(stats.terminalReplays,stats.victories*3);
 for(const k of ['heavyFrames','quickFrames','heavyContacts','quickContacts'])assert.ok(stats[k]>0,k);
});
