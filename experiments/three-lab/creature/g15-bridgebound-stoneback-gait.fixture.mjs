import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_ELITE as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as intent} from './animation/bridgebound-stoneback.mjs';
import {sampleBridgeboundStonebackGait as sample} from './animation/bridgebound-stoneback-gait.mjs';
test('actual A09 movement yields bounded gait without changing phase, root or receipts',()=>{
 const counts={frames:0,moving:0,lifted:0,fullWeight:0,attacks:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('gait-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('gait-'+seed+'-'+element,seed,'breach');
  let prev=null,state=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const input={purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined};
   const es=run.step(input),s=run.snapshot();assert.deepEqual(es,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.creatures.find(a=>a.species==='stoneback');
   const q=a?intent(prev,{snapshot:s,actorId:a.id,rules}):null;
   if(!q){prev=null;state=null;}else{
    prev=q.state;const r=sample(state,q.frame);assert.ok(r);state=r.state;counts.frames++;
    assert.deepEqual(r.frame.root,q.frame.root);assert.equal(r.frame.yaw,q.frame.yaw);assert.equal(r.frame.phase,q.frame.phase);
    assert.deepEqual(sample(state,q.frame),r);
    if(q.frame.phase==='move')counts.moving++;
    if(q.frame.attackId!==null)counts.attacks++;
    if(r.frame.weight===1)counts.fullWeight++;
    for(const f of r.frame.feet){assert.ok(f.offset[1]>=0&&f.offset[1]<=2.2&&Math.abs(f.offset[2])<=3);if(f.offset[1]>0)counts.lifted++;}
   }
   if(s.status==='defeat')break;
  }
 }
 assert.ok(counts.frames>0&&counts.moving>0&&counts.lifted>0&&counts.attacks>0);
 console.log('G15_B17_GAIT '+JSON.stringify(counts));
});
