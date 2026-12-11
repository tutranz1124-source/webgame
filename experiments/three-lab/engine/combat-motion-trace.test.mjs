import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombatMotionTrace,motionTraceEnabled,TRACE_ACTOR_LIMIT} from './combat-motion-trace.mjs';
test('trace requires explicit bridge gate',()=>{const p=new URLSearchParams('combatMotionTrace=1');assert.equal(motionTraceEnabled(p,true),true);assert.equal(motionTraceEnabled(p,false),false);assert.equal(motionTraceEnabled(p,false,true),true);assert.equal(motionTraceEnabled(p,false,1),false);p.delete('combatMotionTrace');assert.equal(motionTraceEnabled(p,true),false);});
test('paired traces retain actual pre/contact/follow-through/recovery samples and reject unmatched receipts',()=>{
 const t=createCombatMotionTrace(),pose=(id,hitId=null)=>({id,hitId,body:[0,0,0]});
 const e={id:1,target:2,born:.1,amount:20,dead:false,kind:'slap',dx:1,dy:0},hurt={...e,id:2,target:-1,amount:5};
 const r={id:3,attackId:4,target:{id:2,impactId:1,hpDamage:20}};
 t.sample(0,[pose(-1),pose(2)],[],[]);t.sample(.1,[pose(-1,2),pose(2,1)],[e,hurt],[r]);
 assert.equal(t.snapshot().outgoing.receipt.attackId,4);assert.equal(t.snapshot().incoming.receipt,null);
 t.sample(.2,[pose(-1,2),pose(2,1)],[],[]);t.sample(.47,[pose(-1),pose(2)],[],[]);
 for(const track of Object.values(t.snapshot())){assert.equal(track.status,'sampled');assert.equal(track.frames.length,4);assert.deepEqual(track.frames.map(x=>x.time),[0,.1,.2,.47]);}
 t.reset();t.sample(0,[pose(-1),pose(2)],[],[]);t.sample(.1,[pose(-1),pose(2,1)],[e],[]);assert.equal(t.snapshot().outgoing,null);
 t.reset();assert.deepEqual(t.snapshot(),{outgoing:null,incoming:null});
});
test('duplicates, missing pose, dead targets and interrupted recovery remain explicit',()=>{
 const t=createCombatMotionTrace(),p=(hitId=null)=>({id:-1,hitId}),e={id:1,target:-1,born:.1,amount:5,dead:false,kind:'contact',dx:1,dy:0};
 t.sample(0,[p()],[],[]);t.sample(.1,[p(1)],[{...e,dead:true}],[]);assert.equal(t.snapshot().incoming,null);
 t.sample(.2,[p(2)],[{...e,id:2,born:.2}],[]);t.sample(.2,[p(9)],[],[]);
 t.sample(.3,[p(3)],[{...e,id:3,born:.3}],[]);assert.equal(t.snapshot().incoming.interrupted,true);
 t.sample(.9,[p()],[],[]);assert.equal(t.snapshot().incoming.status,'expired');assert.equal(TRACE_ACTOR_LIMIT,16);
});

test('lethal and missing samples are reported, not fabricated as living recovery',()=>{
 const t=createCombatMotionTrace(),p=(id,hp,hitId=null)=>({id,hp,hitId}),e={id:1,target:2,born:.1,amount:20,dead:true,kind:'slap',dx:1,dy:0};
 t.sample(0,[p(-1,100),p(2,20)],[],[]);t.sample(.1,[p(-1,100)],[e],[]);
 assert.equal(t.snapshot().outgoing,null);assert.equal(t.diagnostics().lethal,1);
 t.sample(.2,[p(-1,100),p(3,500,2)],[{...e,id:2,target:3,born:.2,dead:false}],[{id:1,attackId:1,target:{id:3,impactId:2,hpDamage:20}}]);
 assert.equal(t.diagnostics().missingPose,1);assert.equal(t.snapshot().outgoing,null);t.reset();assert.equal(t.diagnostics().events,0);
});
