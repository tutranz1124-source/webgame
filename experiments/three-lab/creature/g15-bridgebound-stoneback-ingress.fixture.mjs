import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStonebackIngress as sample} from './animation/bridgebound-stoneback-ingress.mjs';
test('actual A09 Stoneback reservation, ingress stages and admission remain authoritative',()=>{
 const counts={climb:0,crest:0,land:0,retract:0,admitted:0,breaches:0};const sides=new Set();
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('ingress-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('ingress-'+seed+'-'+element,seed,'breach');
  let prior=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available);
   const input={purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined};
   const es=run.step(input),s=run.snapshot();assert.deepEqual(es,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.creatures.find(a=>a.species==='stoneback');
   for(const e of es){if(e.kind==='eliteBreach')counts.breaches++;if(e.kind==='ingress'&&e.actorId===a?.id&&e.state==='active'){counts.admitted++;assert.equal(prior?.state,'land');}}
   if(a){
    const entry=BRIDGEBOUND_ANCHORS[a.anchor],f=sample(s,a.id,entry,BRIDGEBOUND_V1.ingress);
    if(a.state==='queued'||a.state==='active'||s.status==='defeat')assert.equal(f,null);
    else{
     assert.ok(f);counts[a.state]++;sides.add(entry.side);
     assert.equal(f.progress,(s.tick-a.stageTick)/a.stageDuration);assert.deepEqual(f.reservedLanding,[a.position.x,0,a.position.y]);
     assert.equal(a.targetable,false);assert.equal(a.attack,null);assert.deepEqual(sample(s,a.id,entry,BRIDGEBOUND_V1.ingress),f);
     const low=sample(s,a.id,entry,BRIDGEBOUND_V1.ingress,{reduced:true});assert.deepEqual(low.root,f.root);
     assert.equal(sample(s,a.id,{...entry,index:(entry.index+1)%6},BRIDGEBOUND_V1.ingress),null);
     for(const e of es)if(e.kind==='contact')assert.ok(e.sourceId!==a.id&&e.targetId!==a.id);
     if(prior&&prior.actorId===a.id&&prior.anchor===a.anchor&&prior.tick===s.tick-1)assert.ok(Math.hypot(...f.root.map((v,k)=>v-prior.root[k]))<7);
    }
    prior=f;
   }else prior=null;
   if(s.status==='defeat')break;
  }
 }
 assert.ok(counts.climb>0&&counts.crest>0&&counts.land>0&&counts.admitted>0&&counts.breaches>0);
 console.log('G15_B19_INGRESS '+JSON.stringify({...counts,sides:[...sides]}));
});
