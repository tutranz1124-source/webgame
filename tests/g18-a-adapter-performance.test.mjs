import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import * as candidate from '../src/core/g18-presentation-contract.mjs';

// Load the previously accepted implementation from its exact immutable commit.
// CI explicitly fetches this ref; no duplicate implementation is maintained.
const baselinePin='9d10abb3d0a53107a595ba00c832bb7a72527d95807640cff72fac2457ef29ef';
const source=execFileSync('git',['show',baselinePin+':src/core/g18-presentation-contract.mjs']);
const baseline=await import('data:text/javascript;base64,'+source.toString('base64'));
const make=(weapon)=>{const g=weapon==='warGauntlets';return new BridgeboundRun('g18-a-perf-'+weapon,0,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced');};
const weapons=['warGauntlets','dualBlades','claws'];
function intent(s,i){
 const g=s.weaponId==='warGauntlets',skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available)):s.weaponSkills?.find(k=>k.available)?.id;
 return {autoEngage:i>=240,...(i<240?{movement:[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}][Math.floor(i/60)]}:{}),
 ...(skill?(g?{purchase:{runId:s.runId,skillId:skill}}:{weaponPurchase:{runId:s.runId,skillId:skill}}):{}),
 ...(g&&s.attunementAvailable?{attune:{runId:s.runId,element:'fire'}}:{}),
 ...(s.weaponSpecialization?.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})};
}
function trace(weapon){
 const run=make(weapon),initial=run.snapshot(),frames=[];
 let s=initial;
 for(let i=0;i<3600;i++){
  const events=run.step(intent(s,i));s=run.snapshot();frames.push([s,events]);
 }
 return {initial,frames};
}
function deepFrozen(value){
 if(!value||typeof value!=='object')return;
 assert.ok(Object.isFrozen(value));
 for(const v of Object.values(value))deepFrozen(v);
}
function exercise(api,t){
 let f=api.createReforgedPresentation(t.initial);
 for(const [s,e] of t.frames)f=api.advanceReforgedPresentation(f,s,e);
 return f.cursor;
}
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
test('candidate matches immutable baseline at every frame, with isolated CPU microbenchmark',()=>{
 for(const weapon of weapons){
  const t=trace(weapon);
  let old=baseline.createReforgedPresentation(t.initial),next=candidate.createReforgedPresentation(t.initial);
  assert.deepEqual(next,old);
  for(const [s,e] of t.frames){
   old=baseline.advanceReforgedPresentation(old,s,e);
   next=candidate.advanceReforgedPresentation(next,s,e);
   assert.deepEqual(next,old);
  }
  deepFrozen(next);
  // Warm both implementations, then alternate order to reduce systematic bias.
  assert.equal(exercise(baseline,t),exercise(candidate,t));
  const times={baseline:[],candidate:[]};
  for(let i=0;i<5;i++)for(const name of i%2?['candidate','baseline']:['baseline','candidate']){
   const api=name==='baseline'?baseline:candidate;
   const start=performance.now(),cursor=exercise(api,t);
   times[name].push(performance.now()-start);assert.equal(cursor,next.cursor);
  }
  const before=median(times.baseline),after=median(times.candidate);
  console.log('G18_A_ADAPTER_CPU '+JSON.stringify({weapon,ticks:t.frames.length,baselineMs:before,candidateMs:after,ratio:after/before,baselineSamples:times.baseline,candidateSamples:times.candidate}));
 }
});
test('retained geometry is immutable, detects changed geometry and cannot alias input',()=>{
 const run=make('warGauntlets'),s=structuredClone(run.snapshot()),f=candidate.createReforgedPresentation(s);
 deepFrozen(f);
 const copy=structuredClone(s),next=candidate.advanceReforgedPresentation(f,copy,[]);
 assert.equal(next.bounds,f.bounds);assert.equal(next.anchors,f.anchors);
 copy.bounds.maxX+=1;copy.g16.anchors[0].landing.x+=1;
 const changed=candidate.advanceReforgedPresentation(next,copy,[]);
 assert.notEqual(changed.bounds,next.bounds);assert.notEqual(changed.anchors,next.anchors);
 assert.equal(changed.bounds.maxX,copy.bounds.maxX);
 copy.g16.anchors[0].landing.x+=1;
 assert.notEqual(changed.anchors[0].landing.x,copy.g16.anchors[0].landing.x);
 deepFrozen(changed);
});
