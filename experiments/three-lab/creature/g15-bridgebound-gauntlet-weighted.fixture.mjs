import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('natural weighted warrior motion retains contact keys, fixed arms and gameplay authority',()=>{
 const stats={frames:0,changed:0,contacts:0,first:0,second:0,fire:0,earth:0,maxWristDelta:0,baseClamped:0,weightedClamped:0};
 for(const [profile,policy] of [['baseline','technique'],['masteryTrial','technique'],['masteryTrial','mastery']])for(const element of ['fire','earth']){
  const id=profile+'-'+policy+'-'+element,run=new BridgeboundRun(id,0,profile),control=new BridgeboundRun(id,0,profile);
  let bstate=null,wstate=null,rstate=null,rx=null;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),order=policy==='mastery'?['ironGuard','resonantImpact']:['doubleStrike','ironGuard','resonantImpact'];
   const skill=order.map(id=>before.skills.find(s=>s.id===id)).find(s=>s?.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=reactions(rx,s,events);assert.equal(r.gap,false);rx=r.state;
   const args={snapshot:s,rules,joints,anchors,reactionState:rx};
   const b=sample(bstate,args),w=sample(wstate,{...args,weightedChoreography:true}),red=sample(rstate,{...args,weightedChoreography:true,reduced:true});
   if(s.status==='defeat'){assert.equal(w,null);break;}
   assert.ok(b&&w&&red);stats.frames++;
   bstate=b.state;wstate=w.state;rstate=red.state;
   const x=b.frame,y=w.frame,z=red.frame;
   for(const key of ['heading','attackId','windowId','phase','posePhase','poseProgress','element','reactionEventId','defenseWeight']){
    assert.equal(y[key],x[key]);if(key!=='defenseWeight')assert.equal(y[key],z[key]);
   }
   if(y.poseProgress===0||y.poseProgress===1||y.posePhase==='guard'){
    assert.deepEqual(y.body,x.body);assert.deepEqual(y.arms,x.arms);assert.deepEqual(y.legs,x.legs);
   }else if(JSON.stringify(y.arms)!==JSON.stringify(x.arms)){stats.changed++;if(y.element)stats[y.element]++;}
   for(const a of [...y.arms,...z.arms])assert.ok(a.stretch===1&&a.end.every(Number.isFinite));
   stats.baseClamped+=x.unreachable;stats.weightedClamped+=y.unreachable;
   for(let k=0;k<2;k++)stats.maxWristDelta=Math.max(stats.maxWristDelta,Math.hypot(...y.arms[k].end.map((v,j)=>v-x.arms[k].end[j])));
   for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){
    assert.equal(y.attackId,e.attackId);assert.equal(y.windowId,e.windowId);assert.equal(y.poseProgress,1);
    assert.deepEqual(y.arms,x.arms);stats.contacts++;stats[e.windowId===0?'first':'second']++;
   }
   if(i===0){assert.equal(sample(wstate,args),null);assert.deepEqual(sample(wstate,{...args,weightedChoreography:true}).frame,y);}
  }
 }
 console.log('G15_B_WEIGHTED_NATURAL '+JSON.stringify(stats));
 for(const key of ['frames','changed','contacts','first','second','fire','earth'])assert.ok(stats[key]>0,key);
 assert.ok(stats.weightedClamped<=stats.baseClamped,'no additional IK clamps in matched fixture');
});
