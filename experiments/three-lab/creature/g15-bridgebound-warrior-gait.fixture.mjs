import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const strip=({gait,...f})=>f;
test('actual A22 guarded gait with manual movement, pause, contacts, reduced motion and retry',()=>{
 const stats={frames:0,active:0,changedArms:0,carry:0,contacts:0,pauses:0,retries:0,clamps:0,baseClamps:0};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']]){
  const id='gait-'+profile,run=new BridgeboundRun(id,0,'breach','riposte',profile),control=new BridgeboundRun(id,0,'breach','riposte',profile);
  let prior=null,base=null,red=null,redBase=null,rx=null;
  for(let i=0;i<12000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const movement=i<120?{x:0,y:i<60?-1:1}:undefined;
   const input={movement,autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill.id}}:b.attunementAvailable?{attune:{runId:id,element}}:{})};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=reactions(rx,s,events);assert.equal(r.gap,false);rx=r.state;
   const args={snapshot:s,rules,joints,anchors,reactionState:rx,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true};
   const x=sample(base,args),y=sample(prior,{...args,guardedGait:true}),z=sample(red,{...args,guardedGait:true,reduced:true}),rb=sample(redBase,{...args,reduced:true});
   if(s.status==='defeat'){assert.equal(y,null);break;}
   assert.ok(x&&y&&z&&rb);stats.frames++;
   assert.deepEqual(strip(z.frame),rb.frame);assert.deepEqual(y.frame.legs,x.frame.legs);assert.deepEqual(y.frame.body,x.frame.body);assert.equal(y.frame.heading,x.frame.heading);
   const a=s.player.attack,g=y.frame.gait;
   stats.active+=Number(g.active);stats.carry+=Number(g.carryingAttack);
   if(JSON.stringify(x.frame.arms)!==JSON.stringify(y.frame.arms))stats.changedArms++;
   stats.clamps+=y.frame.arms.filter(l=>l.clamped).length;stats.baseClamps+=x.frame.arms.filter(l=>l.clamped).length;
   if(a&&(a.phase!=='windup'||a.windowId!==0||s.tick-a.startTick>=4))assert.deepEqual(y.frame.arms,x.frame.arms);
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){
    assert.equal(y.frame.attackId,e.attackId);assert.equal(y.frame.windowId,e.windowId);assert.equal(y.frame.poseProgress,1);
    assert.deepEqual(y.frame.arms,x.frame.arms);stats.contacts++;
   }
   if(i===30||i===150||i===300){
    run.setPaused(true);control.setPaused(true);
    assert.deepEqual(run.step(input),[]);assert.deepEqual(control.step(input),[]);
    const paused=run.snapshot();assert.equal(paused.tick,s.tick);
    const q=sample(y.state,{...args,snapshot:paused,guardedGait:true});
    assert.deepEqual(q.frame,y.frame);stats.pauses++;
    run.setPaused(false);control.setPaused(false);assert.deepEqual(run.snapshot(),s);
   }
   assert.deepEqual(sample(y.state,{...args,guardedGait:true}).frame,y.frame);
   prior=y.state;base=x.state;red=z.state;redBase=rb.state;
  }
  const retry=new BridgeboundRun(id+'-retry',0,'breach','riposte',profile);
  const q=sample(prior,{snapshot:retry.snapshot(),rules,joints,anchors,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true});
  assert.ok(q);assert.equal(q.frame.gait.active,false);assert.equal(q.state.runId,id+'-retry');stats.retries++;
 }
 console.log('G15_B_GUARDED_GAIT '+JSON.stringify(stats));
 assert.ok(stats.active>0&&stats.changedArms>0&&stats.contacts>0&&stats.pauses>=4&&stats.retries===2);
 assert.equal(stats.clamps,stats.baseClamps);
});
