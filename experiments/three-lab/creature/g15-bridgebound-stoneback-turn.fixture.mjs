import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance} from './animation/bridgebound-stoneback-presentation.mjs';
import {STONEBACK_MAX_TURN_STEP as cap} from './animation/bridgebound-stoneback-turn.mjs';
const opts={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,
 neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const committed=new Set(['contact','followThrough','recovery']);
test('A19 natural turn candidate reduces foot jumps without changing attack authority or receipts',()=>{
 const stats={frames:0,turning:0,contact:0,corrections:0,admissions:0,locked:0,lockDrift:0,baseYaw:0,visualYaw:0,baseFoot:0,visualFoot:0,captures:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const id='turn-'+seed+'-'+element,run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach');
  let base=null,visual=null,reduced=null;
  for(let i=0;i<24000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const b=advance(base,before,s,events,opts),v=advance(visual,before,s,events,{...opts,turnSmoothing:true}),r=advance(reduced,before,s,events,{...opts,turnSmoothing:true,reduced:true});
   assert.ok(b&&v&&r);assert.equal(v.gap,false);
   assert.deepEqual(v.accepted,b.accepted);assert.deepEqual(v.interruptions,b.interruptions);assert.deepEqual(v.accepted,r.accepted);
   assert.deepEqual(v.captured.map(c=>c.terminalEventId),b.captured.map(c=>c.terminalEventId));
   assert.deepEqual(v.captured.map(c=>c.terminalEventId),r.captured.map(c=>c.terminalEventId));
   assert.deepEqual(v.active.map(a=>a.actorId),b.active.map(a=>a.actorId));
   assert.deepEqual(v.ingress,b.ingress);
   for(const row of v.active){
    const a=s.creatures.find(a=>a.id===row.actorId),raw=b.active.find(q=>q.actorId===a.id),red=r.active.find(q=>q.actorId===a.id);
    assert.ok(red&&raw&&row.stance&&raw.stance);assert.deepEqual(row.pose.root,[a.position.x,0,a.position.y]);
    assert.equal(row.pose.phase,raw.pose.phase);assert.equal(row.pose.attackId,raw.pose.attackId);
    assert.equal(row.pose.yaw,row.stance.yaw);assert.equal(row.pose.yaw,row.gait.yaw);assert.equal(row.pose.yaw,red.pose.yaw);
    assert.ok(Math.abs(row.turn.angularStep)<=cap+1e-9||row.turn.deadlineCorrection);
    stats.frames++;stats.turning+=Number(row.turn.turning);stats.corrections+=Number(row.turn.deadlineCorrection);
    if(a.attack&&committed.has(row.pose.phase)){
     assert.ok(Math.abs(angle(row.pose.yaw-Math.atan2(a.attack.heading.x,a.attack.heading.y)))<1e-9);
     if(row.pose.phase==='contact')stats.contact++;
    }
    const prev=visual?.active.find(q=>q.actorId===a.id),prevRaw=base?.active.find(q=>q.actorId===a.id);
    if(prev&&prevRaw){
     stats.baseYaw=Math.max(stats.baseYaw,Math.abs(angle(raw.pose.yaw-prevRaw.pose.yaw)));
     stats.visualYaw=Math.max(stats.visualYaw,Math.abs(angle(row.pose.yaw-prev.pose.yaw)));
     for(let k=0;k<2;k++){
      const foot=row.stance.feet[k],old=prev.stance.feet[k];
      stats.baseFoot=Math.max(stats.baseFoot,dist(raw.stance.feet[k].world,prevRaw.stance.feet[k].world));
      stats.visualFoot=Math.max(stats.visualFoot,dist(foot.world,old.world));
      if(foot.locked&&old.locked){const drift=dist(foot.world,old.world);stats.lockDrift=Math.max(stats.lockDrift,drift);assert.ok(drift<1e-9);stats.locked++;}
     }
    }else{
     const entry=visual?.ingress.find(q=>q.actorId===a.id);
     if(entry){assert.ok(Math.abs(angle(row.pose.yaw-entry.yaw))<=cap+1e-9);stats.admissions++;}
    }
   }
   for(const c of v.captured){const prev=visual.active.find(q=>q.actorId===c.actorId);assert.ok(prev);assert.equal(c.pose.yaw,prev.pose.yaw);stats.captures++;}
   assert.deepEqual(advance(v.state,before,s,events,{...opts,turnSmoothing:true}).state,v.state);
   assert.equal(advance(v.state,before,s,events,opts),null);
   base=b.state;visual=v.state;reduced=r.state;if(s.status==='defeat')break;
  }
 }
 console.log('G15_B_TURN '+JSON.stringify(stats));
 for(const key of ['frames','turning','contact','admissions','locked','captures'])assert.ok(stats[key]>0,key);
 assert.equal(stats.corrections,0);assert.ok(stats.visualYaw<=cap+1e-9);assert.ok(stats.visualFoot<stats.baseFoot);
});
