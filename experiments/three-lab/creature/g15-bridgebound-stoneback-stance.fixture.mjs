import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_ELITE as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as intent} from './animation/bridgebound-stoneback.mjs';
import {sampleBridgeboundStonebackGait as gait} from './animation/bridgebound-stoneback-gait.mjs';
import {sampleBridgeboundStonebackStance as sample} from './animation/bridgebound-stoneback-stance.mjs';
test('actual A09 gait stance anchors with C21 neutral target and leg-length envelope',()=>{
 const counts={frames:0,locks:0,continual:0,releases:0,maxDrift:0,maxReach:0,turnLocks:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('stance-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('stance-'+seed+'-'+element,seed,'breach');
  let aState=null,gState=null,sState=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const input={purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined};
   const es=run.step(input),s=run.snapshot();assert.deepEqual(es,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.creatures.find(a=>a.species==='stoneback'),q=a?intent(aState,{snapshot:s,actorId:a.id,rules}):null;
   if(!q){aState=gState=sState=null;}else{
    aState=q.state;const g=gait(gState,q.frame);gState=g.state;
    const f=q.frame,neutral=[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}));
    const r=sample(sState,g.frame,neutral);assert.ok(r);counts.frames++;
    assert.deepEqual(r.frame.root,f.root);assert.equal(r.frame.yaw,f.yaw);assert.deepEqual(sample(r.state,g.frame,neutral),r);
    const y=22-3*f.brace-3*f.slamDrive-1.5*f.stagger,z=2*f.slamDrive+1.2*f.step-2*f.stagger;
    for(let j=0;j<2;j++){
     const foot=r.frame.feet[j],prior=sState?.frame.feet[j],hip=[foot.side*6,y-8,z-4];
     const reach=Math.hypot(...foot.target.map((v,k)=>v-hip[k]));counts.maxReach=Math.max(counts.maxReach,reach);
     assert.ok(reach>2&&reach<22);assert.ok(foot.target[1]>=2.4-1e-6);
     assert.ok(Math.hypot(foot.offset[0],foot.offset[2])<=4.5+1e-9);
     if(foot.locked){counts.locks++;if(prior?.locked){const drift=Math.hypot(...foot.world.map((v,k)=>v-prior.world[k]));counts.maxDrift=Math.max(counts.maxDrift,drift);assert.ok(drift<1e-9);counts.continual++;if(sState.frame.yaw!==f.yaw)counts.turnLocks++;}}
     if(foot.released)counts.releases++;
    }
    sState=r.state;
   }
   if(s.status==='defeat')break;
  }
 }
 assert.ok(counts.frames>0&&counts.locks>0&&counts.continual>0);
 console.log('G15_B18_STANCE '+JSON.stringify(counts));
});
