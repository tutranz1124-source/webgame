import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCombatLayering as sample,applyCombatLayering as apply} from './animation/combat-layering.mjs';
import {sampleDirectionalReaction} from './animation/directional-reaction.mjs';
const hit={id:3,target:9,born:1,amount:20,dx:0,dy:-1,dead:false,kind:'slap'};
const incoming={...hit,id:4,target:-1,amount:8,dx:0,dy:1,kind:'contact'};
const receipt={id:1,actorId:9,targetId:-1,born:1,x:0,y:0,target:{x:0,y:1},heading:0,hpDamage:8,impactId:4,fatal:false};
const snap=(time)=>({actorId:9,x:0,y:0,vx:180,vy:0,speed:180,sampledAt:time});
const frame=(old,time,patch={})=>sample(old,{enabled:true,runId:'run',actorId:9,time,heading:0,snapshot:snap(time),...patch});
const base={y:2,pitch:.03,roll:.01,scale:[1,1,1]};
test('accepted contact and incoming HP recoil coexist without losing strike arm trajectory',()=>{
 let f=frame(null,.95);f=frame(f.state,1);
 const strike=frame(f.state,1,{ordinaryContacts:[receipt],impacts:[incoming]});
 const both=frame(f.state,1,{ordinaryContacts:[receipt],impacts:[hit,incoming]});
 assert.equal(both.contactId,1);assert.equal(both.impactId,3);assert.equal(both.angularMode,'replace');
 assert.equal(both.accent.armForward,strike.accent.armForward);
 assert.equal(both.accent.armLift,strike.accent.armLift);
 assert.ok(both.accent.pitch<strike.accent.pitch);
 assert.ok(Math.abs(both.accent.pitch)<=.22&&Math.abs(both.accent.roll)<=.24);
 assert.equal(apply(base,both),base);assert.equal(apply(base,both,{enabled:true}),base);
 const body=apply(base,both,{enabled:true,baseExcludesImpact:true});
 assert.equal(body.pitch,base.pitch+both.accent.pitch);assert.equal(body.scale,base.scale);
 assert.deepEqual(base,{y:2,pitch:.03,roll:.01,scale:[1,1,1]});
});
test('special attack retains pose ownership and attenuates only genuine incoming angular recoil',()=>{
 let f=frame(null,.95);f=frame(f.state,1);
 const special=frame(f.state,1,{specialAction:true,ordinaryContacts:[receipt],impacts:[hit,incoming]});
 const r=sampleDirectionalReaction(hit,1,0,{specialAction:true});
 assert.equal(special.contactId,null);assert.equal(special.impactId,3);
 assert.equal(special.accent.pitch,r.pitch);assert.equal(special.accent.roll,r.roll);
 assert.equal(special.accent.bodyY,0);assert.equal(special.accent.armForward,0);
 const attack=frame(f.state,1,{acceptedAttack:true,ordinaryContacts:[receipt],impacts:[hit,incoming]});
 assert.equal(attack.accent.armForward,0);assert.equal(attack.accent.armLift,0);
 assert.equal(attack.impactId,3);
});
test('muted, invalid, duplicate and expired records never generate a new attack or impact',()=>{
 const f=frame(null,1,{ordinaryContacts:[receipt],impacts:[hit,incoming]});
 for(const patch of [{enabled:false},{terminal:true},{emerging:true},{quiet:true},{reduced:true}]){
  const q=frame(f.state,1,{ordinaryContacts:[receipt],impacts:[hit,incoming],...patch});
  assert.equal(q.impactId,null);assert.equal(q.contactId,null);assert.equal(q.state,null);
  assert.deepEqual(q.accent,{pitch:0,roll:0,bodyY:0,armForward:0,armSide:0,armLift:0});
 }
 const duplicate=frame(null,1,{ordinaryContacts:[receipt,receipt],impacts:[hit,hit,incoming]});
 assert.equal(duplicate.impactId,null);assert.equal(duplicate.contactId,null);
 const expired=frame(null,1.25,{ordinaryContacts:[receipt],impacts:[hit,incoming]});
 assert.equal(expired.impactId,null);assert.equal(expired.contactId,null);assert.equal(expired.angularMode,'legacy');
 assert.deepEqual(frame(f.state,1,{paused:true,ordinaryContacts:[receipt],impacts:[hit,incoming]}),f);
});
