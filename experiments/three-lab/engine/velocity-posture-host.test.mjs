import test from 'node:test';
import assert from 'node:assert/strict';
import {velocityReviewEnabled,sampleLiveVelocity,resetLiveVelocity} from './velocity-posture-host.mjs';
test('velocity gate is explicit profiled bridge with articulated player',()=>{
 const p=new URLSearchParams('velocityPosture=1'),g={bridge:true,profile:true,biped:true,arms:true};
 assert.equal(velocityReviewEnabled(p,g),true);for(const k of Object.keys(g))assert.equal(velocityReviewEnabled(p,{...g,[k]:false}),false);
 assert.equal(velocityReviewEnabled(new URLSearchParams(),g),false);
});
test('live actor state follows fixed-step samples, combat suppression and reuse reset',()=>{
 const a={},b={},sample=(o,i,vx=180,patch={})=>sampleLiveVelocity(o,{enabled:true,runId:1,actorId:-1,time:i/60,heading:0,snapshot:{actorId:-1,x:600,y:600,vx,vy:0,speed:Math.abs(vx),sampledAt:i/60},...patch});
 sample(a,0);const move=sample(a,1);assert.ok(move.roll<0);assert.equal(a.velocityEvidence.moving,true);assert.equal(sample(b,1).roll,0);
 assert.equal(sample(a,1,180,{paused:true}).roll,move.roll);
 assert.equal(sample(a,2,180,{combatPriority:true}).roll,0);assert.equal(a.velocityEvidence.combatPriority,true);
 assert.equal(sample(a,3,180,{reduced:true}).roll,0);
 assert.equal(sample(a,4,180).moving,true);assert.equal(sample(a,5,0).settling,true);
 resetLiveVelocity(a);assert.equal(a.velocityState,null);assert.equal(a.velocityEvidence,null);assert.equal(sample(a,0).roll,0);
});
