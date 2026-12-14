import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
test('actual A22 classic/riposte, technique/mastery and elemental warrior presentation',()=>{
 const stats={frames:0,contacts:0,second:0,miss:0,acceleratedStarts:0,acceleratedFrames:0,acceleratedContacts:0,acceleratedSecond:0,earthSingle:0,earthCombo:0,guard6:0,counters:0,eliteAdmissions:0,eliteHits:0,reactions:0,deadlineCorrections:0,windupTurns:0,maxYaw:0,clamps:0,closeFeet:0,reversedFootOrder:0,minFootSeparation:Infinity,maxFootStep:0};
 for(const profile of ['baseline','masteryTrial'])for(const style of ['classic','riposte'])for(const element of ['fire','earth'])for(const policy of ['technique','mastery']){
  const id=[profile,style,element,policy].join('-'),run=new BridgeboundRun(id,0,'breach',style,profile),control=new BridgeboundRun(id,0,'breach',style,profile);
  let prev=null,base=null,red=null,rx=null,heading=null;
  for(let i=0;i<36000;i++){
   const b=run.snapshot(),order=policy==='technique'?['doubleStrike','ironGuard','resonantImpact','counterPunch']:['ironGuard','counterPunch','resonantImpact'];
   const next=order.find(id=>!b.skills.find(k=>k.id===id).owned),skill=b.skills.find(k=>k.id===next&&k.available);
   const input={autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill.id}}:b.attunementAvailable?{attune:{runId:id,element}}:{})};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=reactions(rx,s,events);assert.equal(r.gap,false);rx=r.state;
   const args={snapshot:s,rules,joints,anchors,reactionState:rx,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true};
   const x=sample(base,args),y=sample(prev,{...args,smoothAttackTurn:true}),z=sample(red,{...args,smoothAttackTurn:true,reduced:true});
   if(s.status==='defeat'){assert.equal(y,null);break;}
   assert.ok(x&&y&&z,JSON.stringify({id,tick:s.tick,attack:s.player.attack}));stats.frames++;
   const q=y.frame,m=q.locomotion,a=s.player.attack;
   for(const k of ['attackId','windowId','phase','poseProgress','element']){assert.equal(q[k],x.frame[k]);assert.equal(q[k],z.frame[k]);}
   assert.equal(q.heading,z.frame.heading);
   assert.equal(y.state.kinematics.feet.x,s.player.position.x);assert.equal(y.state.kinematics.feet.z,s.player.position.y);
   for(const arm of q.arms)assert.ok(arm.stretch===1&&arm.end.every(Number.isFinite));
   if(a){
    assert.equal(m.authoritativeHeading,Math.atan2(a.heading.x,a.heading.y));
    const extra=a.element==='earth'?(a.doubleStrike||profile==='baseline'?11:0):0;
    assert.equal(a.endTick-a.startTick,(a.doubleStrike?84:60)+extra-a.counterLeadTicks);
    assert.equal(a.windows[0].tick-a.startTick,18-a.counterLeadTicks);
    if(a.doubleStrike)assert.equal(a.windows[1].tick-a.startTick,42-a.counterLeadTicks);
    if(a.counterLeadTicks)stats.acceleratedFrames++;
    if(a.element==='earth')stats[a.doubleStrike?'earthCombo':'earthSingle']++;
    if(a.phase!=='windup'){assert.equal(q.heading,x.frame.heading);assert.deepEqual(q.arms,x.frame.arms);assert.deepEqual(q.body,x.frame.body);}
   }
   if(heading!==null){const d=Math.abs(angle(q.heading-heading));stats.maxYaw=Math.max(stats.maxYaw,d);assert.ok(d<=m.turnBudget+1e-8||m.deadlineCorrection);}
   stats.deadlineCorrections+=Number(m.deadlineCorrection);stats.windupTurns+=Number(m.turningWindup);
   if(q.reactionEventId!==null)stats.reactions++;
   const [f,g]=q.legs.map(l=>l.end),separation=Math.hypot(f[0]-g[0],f[2]-g[2]);
   stats.minFootSeparation=Math.min(stats.minFootSeparation,separation);stats.closeFeet+=Number(separation<4);stats.reversedFootOrder+=Number(f[0]<g[0]);
   stats.clamps+=q.legs.filter(l=>l.clamped).length;
   if(prev&&!y.state.kinematics.feet.resetReason)for(let k=0;k<2;k++){const old=prev.kinematics.feet.feet[k],now=y.state.kinematics.feet.feet[k],d=Math.hypot(now.x-old.x,now.z-old.z);stats.maxFootStep=Math.max(stats.maxFootStep,d);assert.ok(d<=6+1e-8);}
   for(const e of events){
    if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterLeadTicks)stats.acceleratedStarts++;
    if(e.kind==='contact'&&e.sourceId===0){assert.equal(q.attackId,e.attackId);assert.equal(q.windowId,e.windowId);assert.equal(q.poseProgress,1);assert.equal(q.heading,x.frame.heading);stats.contacts++;stats.second+=Number(e.windowId===1);stats.miss+=Number(e.result==='miss');if(a?.counterLeadTicks){stats.acceleratedContacts++;stats.acceleratedSecond+=Number(e.windowId===1);}}
    if(e.kind==='contact'&&e.guardMitigation===6)stats.guard6++;
    if(e.kind==='contact'&&e.definitionId==='stonebackSlam'&&e.hpDamage>0)stats.eliteHits++;
    if(e.kind==='counterConsumed')stats.counters++;
    if(e.kind==='ingress'&&e.state==='active'&&s.creatures.some(c=>c.id===e.actorId&&c.species==='stoneback'))stats.eliteAdmissions++;
   }
   prev=y.state;base=x.state;red=z.state;heading=q.heading;
  }
 }
 console.log('G15_B_ADVANCED_WARRIOR '+JSON.stringify(stats));
 for(const k of ['frames','contacts','second','acceleratedStarts','acceleratedFrames','acceleratedContacts','acceleratedSecond','earthSingle','earthCombo','guard6','counters','eliteAdmissions','eliteHits','reactions','windupTurns'])assert.ok(stats[k]>0,k);
 assert.equal(stats.deadlineCorrections,0);
 // Foot proximity/order and leg clamps are diagnostic; actual rig geometry is C-owned.
});
