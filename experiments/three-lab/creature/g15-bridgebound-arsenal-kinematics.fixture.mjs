import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {sampleArsenalKinematics as sample} from './animation/bridgebound-arsenal-kinematics.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('actual A29 five non-gauntlet weapons fixed-length arm solve and movement continuity',()=>{
 const rows=[];
 for(const id of Object.keys(roster).filter(id=>id!=='warGauntlets')){
  const runId='grips-'+id,run=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id),control=new BridgeboundRun(runId,0,'breach','classic','baseline','baseline','none',id);
  let prev=null,muted=null,reactions=null;const stats={id,frames:0,moving:0,contacts:0,reactions:0,corrected:0,maxCorrection:0,legClamps:0,pauses:0};
  for(let i=0;i<12000;i++){
   const input=i<36?{autoEngage:false,movement:{x:1,y:0}}:i<72?{autoEngage:false,movement:{x:-1,y:0}}:{autoEngage:true};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const reactionStep=advanceBridgeboundReactions(reactions,s,events);assert.ok(reactionStep);assert.equal(reactionStep.gap,false);reactions=reactionStep.state;
   if(s.status!=='running'){assert.equal(sample(prev,{snapshot:s,roster,rules,joints,anchors}),null);break;}
   const args={snapshot:s,roster,rules,joints,anchors,reactionState:reactions};
   const n=sample(prev,args),r=sample(muted,{...args,reduced:true});assert.ok(n&&r,JSON.stringify({id,tick:s.tick,attack:s.player.attack}));stats.frames++;
   for(const f of [n.frame,r.frame]){
    assert.deepEqual(f.root,[s.player.position.x,0,s.player.position.y]);
    for(const [i,a] of f.arms.entries()){
     assert.equal(a.stretch,1);assert.equal(a.clamped,false);assert.ok(Math.abs(dist(a.root,a.joint)-dist(anchors[i].arm.start,anchors[i].arm.middle))<1e-8);assert.ok(Math.abs(dist(a.joint,a.end)-dist(anchors[i].arm.middle,anchors[i].arm.end))<1e-8);assert.deepEqual(a.end,f.sockets[i?'left':'right'].position);
    }
    if(f.rigidGap)assert.ok(Math.abs(dist(f.sockets.right.position,f.sockets.left.position)-f.rigidGap)<1e-8);
    if(f.contact){assert.equal(f.heading,Math.atan2(s.player.attack.heading.x,s.player.attack.heading.y));assert.equal(f.reactionEventId,null);}
   }
   if(n.frame.locomotion.moving)stats.moving++;
   if(n.frame.contact)stats.contacts++;
   if(n.frame.reactionEventId)stats.reactions++;
   if(n.frame.gripCorrection>1e-6)stats.corrected++;
   stats.maxCorrection=Math.max(stats.maxCorrection,n.frame.gripCorrection);stats.legClamps+=n.frame.unreachable;
   if(i===40){run.setPaused(true);control.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(sample(n.state,{...args,snapshot:run.snapshot()}).frame,n.frame);run.setPaused(false);control.setPaused(false);stats.pauses++;}
   prev=n.state;muted=r.state;
  }
  assert.ok(stats.frames>0&&stats.moving>0&&stats.contacts>0&&stats.reactions>0&&stats.pauses===1,JSON.stringify(stats));rows.push(stats);
 }
 console.log('G15_B_ARSENAL_KINEMATICS '+JSON.stringify(rows));
});
