import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {WARRIOR_TURN_STEP as cap} from './animation/bridgebound-warrior-locomotion.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const diagnostic=(frame,stats)=>{
 const [a,b]=frame.legs.map(l=>l.end),separation=Math.hypot(a[0]-b[0],a[2]-b[2]);
 stats.minFootSeparation=Math.min(stats.minFootSeparation,separation);
 if(separation<4)stats.closeFeet++;
 if(a[0]<b[0])stats.reversedFootOrder++;
 for(const leg of frame.legs){stats.clamps+=Number(leg.clamped);stats.stretch=Math.max(stats.stretch,leg.stretch);}
};
test('natural full warrior turn maintains exact contact, measures pivot foot order and separation',()=>{
 const make=()=>({maxYaw:0,corrections:0,closeFeet:0,reversedFootOrder:0,minFootSeparation:Infinity,clamps:0,stretch:1});
 const stats={frames:0,contacts:0,windupTurns:0,base:make(),smooth:make()};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']]){
  const id='attack-turn-'+profile,run=new BridgeboundRun(id,0,profile),control=new BridgeboundRun(id,0,profile);
  let base=null,visual=null,reduced=null,baseHeading=null,visualHeading=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const input={movement:i<120?{x:0,y:i<60?-1:1}:undefined,purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const args={snapshot:s,rules,joints,anchors,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true};
   const x=sample(base,args),y=sample(visual,{...args,smoothAttackTurn:true}),r=sample(reduced,{...args,smoothAttackTurn:true,reduced:true});
   if(s.status==='defeat'){assert.equal(y,null);break;}
   assert.ok(x&&y&&r);stats.frames++;
   assert.equal(y.frame.heading,r.frame.heading);
   for(const k of ['attackId','windowId','poseProgress','phase','element'])assert.equal(y.frame[k],x.frame[k]);
   assert.deepEqual(y.frame.arms,x.frame.arms);assert.deepEqual(y.frame.body,x.frame.body);
   assert.equal(y.state.kinematics.feet.x,s.player.position.x);assert.equal(y.state.kinematics.feet.z,s.player.position.y);
   const a=s.player.attack,m=y.frame.locomotion;
   if(a){assert.equal(m.authoritativeHeading,Math.atan2(a.heading.x,a.heading.y));if(a.phase!=='windup')assert.equal(y.frame.heading,m.authoritativeHeading);}
   if(m.turningWindup)stats.windupTurns++;
   stats.base.corrections+=Number(x.frame.locomotion.attackAlignment);stats.smooth.corrections+=Number(m.deadlineCorrection);
   if(baseHeading!==null){const db=Math.abs(angle(x.frame.heading-baseHeading)),dy=Math.abs(angle(y.frame.heading-visualHeading));
    stats.base.maxYaw=Math.max(stats.base.maxYaw,db);stats.smooth.maxYaw=Math.max(stats.smooth.maxYaw,dy);assert.ok(dy<=cap+1e-9||m.deadlineCorrection);}
   diagnostic(x.frame,stats.base);diagnostic(y.frame,stats.smooth);
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){assert.equal(y.frame.attackId,e.attackId);assert.equal(y.frame.windowId,e.windowId);assert.equal(y.frame.poseProgress,1);assert.equal(y.frame.heading,x.frame.heading);stats.contacts++;}
   if(i===0){assert.equal(sample(y.state,args),null);assert.deepEqual(sample(y.state,{...args,smoothAttackTurn:true}).frame,y.frame);}
   base=x.state;visual=y.state;reduced=r.state;baseHeading=x.frame.heading;visualHeading=y.frame.heading;
  }
 }
 console.log('G15_B_ATTACK_TURN '+JSON.stringify(stats));
 assert.ok(stats.frames>0&&stats.contacts>0&&stats.windupTurns>0&&stats.base.corrections>0);
 assert.equal(stats.smooth.corrections,0);assert.ok(stats.smooth.maxYaw<stats.base.maxYaw);
 assert.ok(stats.smooth.clamps<=stats.base.clamps);
 // Proximity and reversed lateral order are diagnostics, not mesh collision certification.
});
