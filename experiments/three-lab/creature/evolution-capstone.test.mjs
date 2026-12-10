import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleEvolutionResponse as sample} from './animation/evolution-response.mjs';
import {sampleTendrilAnchors,sampleSpinePose} from './animation/appendage-pose.mjs';
const base={time:2,heading:0,progression:{tendril:5,bone:5,membrane:3}};
const targets=n=>Array.from({length:n},(_,i)=>({id:i+1,x:620+i,y:610,hpDamage:i===0?0:10}));
const wide=(specialization,n=4)=>({id:1,born:2,x:600,y:600,weapon:'tendril',phase:'release',angle:.3,radius:specialization==='long-tendril'?160:specialization==='forked-tendril'?112:128,halfAngle:Math.PI/4,capstone:'wide-lash',...(specialization?{specialization}:{}),targets:targets(n)});
const ring=(specialization)=>{const innerRadius=specialization==='dense-spikes'?80:specialization==='expanding-spikes'?120:96;return {id:2,born:2,x:600,y:600,weapon:'bone',phase:'release',angle:0,radius:innerRadius*1.35,innerRadius,halfAngle:Math.PI,capstone:'spike-ring',...(specialization?{specialization}:{}),targets:targets(36)};};
const run=(receipts,extra={},state=null)=>sample(state,{...base,receipts,...extra});
test('Wide Lash accepts all three actual A5.1 target limits and exact sector',()=>{
 for(const [variant,n] of [[undefined,4],['long-tendril',3],['forked-tendril',6]]){
  const e=wide(variant,n),a=run([e]);assert.equal(a.pose.cues.tendrilRelease,1);
  assert.deepEqual(a.pose.tendrilGeometry,{radius:e.radius,halfAngle:Math.PI/4,angle:e.angle,capstone:'wide-lash',...(variant?{specialization:variant}:{})});
  assert.ok(Object.isFrozen(a.pose.tendrilGeometry));
  assert.equal(run([{...e,targets:targets(n+1)}]).pose.cues.tendrilRelease,0);
 }
});
test('Spike Ring preserves two radii and one release without creating a second hit',()=>{
 for(const variant of [undefined,'dense-spikes','expanding-spikes']){
  const e=ring(variant),a=run([e]);assert.equal(a.pose.cues.boneRelease,1);
  assert.equal(a.pose.boneGeometry.innerRadius,e.innerRadius);assert.equal(a.pose.boneGeometry.radius,e.radius);
  assert.equal(a.pose.boneGeometry.capstone,'spike-ring');assert.equal(a.pose.cues.tendrilRelease,0);
  assert.equal(a.pose.cues.membraneAbsorb,0);assert.equal(run([{...e,targets:targets(37)}]).pose.cues.boneRelease,0);
 }
});
test('capstone metadata is never inferred from rank and malformed tags or geometry are rejected',()=>{
 const e=wide(undefined),b=ring(undefined),legacy={...e,halfAngle:Math.PI/6,targets:targets(3)};delete legacy.capstone;
 const p=run([legacy]).pose;assert.equal(p.cues.tendrilRelease,1);assert.equal(p.tendrilGeometry.capstone,undefined);
 for(const bad of [{...e,capstone:undefined},{...e,capstone:'spike-ring'},{...e,capstone:'unknown'},{...e,halfAngle:Math.PI/6},{...e,innerRadius:1},{...e,targets:targets(0)}])assert.equal(run([bad]).pose.cues.tendrilRelease,0);
 for(const bad of [{...b,innerRadius:undefined},{...b,innerRadius:0},{...b,innerRadius:b.radius},{...b,innerRadius:Infinity},{...b,capstone:undefined},{...b,capstone:'wide-lash'}])assert.equal(run([bad]).pose.cues.boneRelease,0);
 assert.equal(run([e],{progression:{tendril:4}}).pose.cues.tendrilRelease,0);
 assert.equal(run([b],{progression:{bone:4}}).pose.cues.boneRelease,0);
 assert.equal(run([{...b,weapon:'membrane',phase:'absorb',absorbed:4}]).pose.cues.membraneAbsorb,0);
});
test('defensive-only capstones retain interception and existing lifecycle semantics',()=>{
 const intercepted={projectileId:19,x:640,y:600},a=run([{...wide('forked-tendril'),targets:[],intercepted},{...ring('dense-spikes'),targets:[],intercepted}]);
 assert.equal(a.pose.cues.tendrilRelease,1);assert.equal(a.pose.cues.boneRelease,1);
 assert.deepEqual(a.pose.tendrilGeometry.intercepted,intercepted);assert.deepEqual(a.pose.boneGeometry.intercepted,intercepted);
 assert.deepEqual(run([],{time:2},a.state).pose,a.pose);
 assert.equal(run([],{reduced:true},a.state).pose.cues.boneRelease,0);
 assert.equal(run([],{runPhase:'victory'},a.state).pose.boneGeometry,null);
 assert.equal(run([],{progression:{}},a.state).pose.tendrilGeometry,null);
 assert.equal(run([],{time:2.4},a.state).pose.boneGeometry,null);
});
test('capstone radius does not stretch anatomy or duplicate appendage slots',()=>{
 const a=run([wide('forked-tendril',6),ring('expanding-spikes')]).pose;
 const neutral=[[10,23,-2],[13,24,-2],[16,22,-3],[18,20,-1],[20,22,2]];
 const spines=[{id:'spine-0',root:[1,2,3],axis:[0,1,0],length:8,radius:2}];
 const t=sampleTendrilAnchors(neutral,a),b=sampleSpinePose(spines,a);
 assert.deepEqual(t[0],neutral[0]);assert.equal(t.length,5);assert.equal(b.length,1);
 assert.deepEqual(b[0].root,spines[0].root);assert.deepEqual(b[0].axis,spines[0].axis);
 for(let i=1;i<5;i++)assert.ok(Math.abs(Math.hypot(...t[i].map((v,j)=>v-t[i-1][j]))-Math.hypot(...neutral[i].map((v,j)=>v-neutral[i-1][j])))<1e-9);
 const other={...a,tendrilGeometry:{...a.tendrilGeometry,radius:999},boneGeometry:{...a.boneGeometry,radius:999,innerRadius:900}};
 assert.deepEqual(sampleTendrilAnchors(neutral,other),t);assert.deepEqual(sampleSpinePose(spines,other),b);
});
