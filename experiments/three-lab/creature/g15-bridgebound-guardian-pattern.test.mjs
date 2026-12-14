import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundStoneback as sample} from './animation/bridgebound-stoneback.mjs';
const base={id:'stoneback',attackId:'stonebackSlam',windup:48,followThrough:18,duration:144,interruptRecovery:18,damage:16};
const patterns={heavy:{...base,windup:60,followThrough:24,duration:180,damage:20},quick:{...base,windup:30,followThrough:12,duration:108,damage:12}};
const make=(pattern,age,extra={})=>{
 const p=patterns[pattern],phase=age<p.windup?'windup':age===p.windup?'contact':age<=p.windup+p.followThrough?'followThrough':'recovery';
 const attack={id:5,definitionId:'stonebackSlam',targetId:0,hand:null,startTick:100,contactTick:100+p.windup,endTick:100+p.duration,heading:{x:0,y:1},guardianPattern:pattern,windowId:0,windows:[{windowId:0,tick:100+p.windup,damage:p.damage}],phase,phaseStartTick:phase==='windup'?100:phase==='contact'?100+p.windup:phase==='followThrough'?101+p.windup:101+p.windup+p.followThrough,...extra};
 return {mode:'bridgebound',version:1,runId:'pattern',tick:100+age,status:'running',finale:{profile:'guardianPatternPractice',actorId:4},bounds:{minX:0,maxX:1000,minZ:0,maxZ:1000},creatures:[{id:4,species:'stoneback',guardian:true,state:'active',targetable:true,hp:120,position:{x:500,y:500},staggerUntil:0,attack}]};
};
const run=(s,prev=null,extra={})=>sample(prev,{snapshot:s,actorId:4,rules:base,guardianPatterns:patterns,...extra});
test('patterned guardian has distinct committed heavy/quick envelopes and exact contact',()=>{
 let peaks={};
 for(const key of ['heavy','quick']){
  let prev=null,peak=0,p=patterns[key];
  for(let i=0;i<p.duration;i++){const s=make(key,i),q=run(s,prev);assert.ok(q);assert.equal(q.frame.phase,s.creatures[0].attack.phase);assert.equal(q.frame.guardianPattern,key);peak=Math.max(peak,q.frame.armRaise);if(i===p.windup)assert.equal(q.frame.slamDrive,1);prev=q.state;}
  peaks[key]=peak;
 }
 assert.ok(peaks.heavy>peaks.quick);
});
test('pattern adapter rejects missing, changed or non-guardian commitments',()=>{
 const s=make('heavy',0),q=run(s);assert.ok(q);
 assert.equal(run(make('quick',1),q.state),null);
 assert.equal(run(make('heavy',1,{guardianPattern:'unknown'})),null);
 assert.equal(run(make('heavy',1,{contactTick:161})),null);
 assert.equal(run(make('heavy',1,{phaseStartTick:101})),null);
 assert.equal(run(make('heavy',1),null,{guardianPatterns:null}),null);
 assert.equal(run({...s,creatures:[{...s.creatures[0],guardian:false}]}),null);
 const changed=make('heavy',1);changed.creatures[0].hp=1;assert.ok(run(changed,q.state));
});
