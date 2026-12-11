import test from 'node:test';
import assert from 'node:assert/strict';
import {createContactTraceReader} from './contact-trace-host.mjs';
const motion=(actorId=-1)=>({actorId,x:600,y:600,sampledAt:1,vx:3,vy:4,speed:5});
const receipt=(patch={})=>({id:1,actorId:7,targetId:-1,born:1,x:590,y:600,target:{x:600,y:600},heading:Math.PI/2,hpDamage:3,impactId:10,fatal:false,...patch});
const impact={id:10,target:-1,born:1,amount:3,dead:false};
const sim=(rows)=>({playerMotionSnapshot:motion(),enemyMotionSnapshots:[motion(7)],enemyContactReceipts:cursor=>rows.filter(r=>r.id>cursor)});
test('disabled and unsupported readers never invent contact or velocity',()=>{
 const r=createContactTraceReader(false);assert.equal(r.read({get playerMotionSnapshot(){throw Error('read');}},1,[]).status,'disabled');
 const u=createContactTraceReader(true).read({},1,[impact]);assert.equal(u.status,'unsupported');assert.deepEqual(u.contacts,[]);assert.equal(u.player,null);
});
test('accepted contact links only exact HP impact and copies fixed-step motion',()=>{
 const r=createContactTraceReader(true),s=sim([receipt()]),a=r.read(s,1,[impact]);
 assert.equal(a.status,'available');assert.equal(a.contacts.length,1);assert.equal(a.contacts[0].linked,true);assert.equal(a.contacts[0].actorId,7);assert.equal(a.contacts[0].impactId,10);assert.equal(a.player.speed,5);assert.equal(a.enemies.get(7).vy,4);assert.equal(a.gap,false);
 assert.deepEqual(r.read(s,1,[impact]).contacts,[]);r.reset();assert.equal(r.read(s,1,[impact]).contacts.length,1);
});
test('no proximity inference, wrong amount/time/target and duplicate impact rejected',()=>{
 for(const e of [{...impact,amount:2},{...impact,born:.9},{...impact,target:7},{...impact,dead:true}]){
  assert.deepEqual(createContactTraceReader(true).read(sim([receipt()]),1,[e]).contacts,[]);
 }
 const a=createContactTraceReader(true).read(sim([receipt(),receipt({id:2,actorId:8})]),1,[impact]);assert.equal(a.contacts.length,1);
});
test('shield-only contact does not become a victim reaction; gap and invalid motion visible',()=>{
 const s=sim([receipt({id:4,hpDamage:0,impactId:null})]);s.enemyMotionSnapshots=[{...motion(7),speed:99}];
 const a=createContactTraceReader(true).read(s,1,[]);assert.equal(a.contacts[0].absorbed,true);assert.equal(a.contacts[0].linked,false);assert.equal(a.gap,true);assert.equal(a.enemies.size,0);
 s.playerMotionSnapshot={...motion(),sampledAt:2};assert.equal(createContactTraceReader(true).read(s,1,[]).status,'invalid-contract');
});
