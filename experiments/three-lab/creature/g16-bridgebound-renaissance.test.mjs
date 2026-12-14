import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleRenaissanceMotion as sample,stepRenaissanceFeet as feet,sampleRenaissanceChain as chain} from './animation/bridgebound-renaissance-motion.mjs';
import {advanceRenaissanceImpacts as impact} from './animation/bridgebound-renaissance-impacts.mjs';
test('Grand Crossing rectangle fixture: grounded alternating footsteps, turning and replay',()=>{
 // Proposed geometry fixture only: actual G16 core not part of this review.
 const bounds={minX:360,maxX:840,minZ:500,maxZ:700};let m=null,f=null,x=600,z=600,modes=new Set();
 for(let tick=0;tick<250;tick++){
  const dx=tick<45?1.8:tick<90?0:tick<135?-1.8:0,dz=tick>=45&&tick<90?1.5:tick>=135&&tick<180?-1.5:0;
  x+=dx;z+=dz;
  const args={runId:'rect',tick,x,z,heading:0,focus:{id:1,heading:0}},q=sample(m,args);assert.ok(q);assert.deepEqual(sample(q.state,args),q);
  assert.ok(Math.abs(q.frame.angularStep)<=.18+1e-9);modes.add(q.frame.mode);
  const input={x,z,heading:q.frame.heading,scale:1,t:tick/60,count:2,speed:q.frame.speed,biped:{halfWidth:8,forward:2.5},stance:q.frame.stance},n=feet(f,input,bounds);
  for(const v of n.feet)assert.ok(v.x>=bounds.minX&&v.x<=bounds.maxX&&v.z>=bounds.minZ&&v.z<=bounds.maxZ&&v.y>=0);
  if(f&&!n.resetReason){const steps=n.feet.map((v,i)=>Math.hypot(v.x-f.feet[i].x,v.z-f.feet[i].z));assert.ok(steps.every(d=>d<=6+1e-8));assert.ok(steps.filter(d=>d>1e-8).length<=1);}
  assert.deepEqual(feet(n,input,bounds),n);f=n;m=q.state;
 }
 assert.ok(modes.has('strafe')&&modes.has('backstep')&&modes.has('stop')&&modes.has('idle'));
 const q=sample(m,{runId:'rect',tick:260,x:839,z:699,heading:0});assert.equal(q.frame.travel,0);
 const n=feet(f,{x:839,z:699,heading:0,scale:1,t:260/60,count:2,speed:0,biped:{halfWidth:8,forward:2.5}},bounds);assert.equal(n.resetReason,'discontinuity');assert.ok(n.feet.every(v=>v.x<=840&&v.z<=700));
});
test('chain lag preserves all twelve lengths and exact contact pose',()=>{
 const points=Array.from({length:13},(_,i)=>[0,5.65+3.1*i,0]);let prior=null;
 for(let tick=0;tick<20;tick++){const q=chain(prior,points,{motion:{localX:1,motionWeight:1},tick});assert.ok(q);for(let i=1;i<13;i++)assert.ok(Math.abs(Math.hypot(...q.points[i].map((v,k)=>v-q.points[i-1][k]))-3.1)<1e-9);prior=q.state;}
 assert.notEqual(prior.bend,0);assert.deepEqual(chain(prior,points,{tick:20,attack:{phase:'contact'}}).points,points);
 assert.deepEqual(chain(prior,points,{tick:20,reduced:true}).points,points);
});
test('paired contacts retain cleave identities and reject whiffs, duplicate and zero-HP cues',()=>{
 const s={mode:'bridgebound',version:1,status:'running',runId:'hit',tick:1,player:{hp:100},creatures:[{id:1,state:'active',hp:10},{id:2,state:'active',hp:10}]};
 const e={runId:'hit',tick:1,eventId:1,kind:'contact',definitionId:'bladeCrossCut',sourceId:0,targetId:1,attackId:5,windowId:0,hand:null,element:null,result:'hit',hpDamage:10,targetHp:10,guardMitigation:0,earthMitigation:0,mitigatedDamage:0,sourcePosition:{x:0,y:0},targetPosition:{x:1,y:0},direction:{x:1,y:0}};
 const a=impact(null,s,[e,{...e,eventId:2,targetId:2},{...e,eventId:3},{...e,eventId:4,result:'miss',hpDamage:0},{...e,eventId:5,hpDamage:0}]);
 assert.deepEqual(a.accepted.map(v=>v.eventId),[1,2]);assert.equal(a.state.cursor,5);assert.equal(impact(a.state,s,[e]).accepted.length,0);
});
