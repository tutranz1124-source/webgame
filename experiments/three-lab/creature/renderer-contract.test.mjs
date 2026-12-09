import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureRenderIdentity,indexWarningSnapshots,normalizeCreatureWarning,createPresentationLifecycle} from './renderer-contract.mjs';
test('official species identities preserve finite pool keys and separate gait',()=>{
 const expected={normal:'enemy',charger:'biter',shooter:'intern',elite:'reject',exploder:'enemy','splitter-parent':'gloopParent','splitter-child':'gloopChild',blunder:'professor',overseer:'overseer'};
 for(const [species,visualKind] of Object.entries(expected)){const i=creatureRenderIdentity(species);assert.equal(i.species,species);assert.equal(i.poolKey,visualKind);assert.equal(i.visualKind,visualKind);assert.ok(Object.isFrozen(i));}
 assert.equal(creatureRenderIdentity('overseer').gaitKind,'reject');assert.equal(creatureRenderIdentity('splitter-child').gaitKind,'enemy');assert.equal(creatureRenderIdentity('exploder').personalityKind,'exploder');
 assert.equal(creatureRenderIdentity('unknown').species,'normal');assert.equal(creatureRenderIdentity('__proto__').poolKey,'enemy');
});
test('warning index rejects duplicate ids instead of picking a stale snapshot',()=>{const a={id:1},b={id:2},c={id:1};const m=indexWarningSnapshots([a,b,c,a,{id:NaN},{id:-1},null]);assert.equal(m.has(1),false);assert.equal(m.get(2),b);assert.equal(m.size,1);});
test('legacy warnings preserve original circle and lane geometry',()=>{
 const actor={x:10,y:20};
 assert.deepEqual(normalizeCreatureWarning(actor,{kind:'spawn',radius:26,progress:.4}),{kind:'circle',style:'spawn',x:10,z:20,radius:26,progress:.4});
 const w=normalizeCreatureWarning(actor,{kind:'lane',radius:8,length:100,heading:Math.PI/2,progress:.7});assert.ok(Math.abs(w.endX-110)<1e-9&&Math.abs(w.endZ-20)<1e-9);assert.equal(w.length,100);
});
test('locked boss and exploder warnings remain independent of actor position',()=>{
 const actor={x:999,y:999},w={kind:'lane',attackKind:'inspection',x:10,z:20,endX:10,endZ:120,radius:24,progress:1};
 const p=normalizeCreatureWarning(actor,w);assert.equal(p.x,10);assert.equal(p.z,20);assert.equal(p.length,100);assert.equal(p.heading,0);
 assert.equal(normalizeCreatureWarning(actor,{kind:'circle',attackKind:'reactor',x:0,z:0,radius:62}).x,0);
 assert.equal(normalizeCreatureWarning(actor,{kind:'circle',attackKind:'exploder',radius:78}),null);
});
test('malformed explicit coordinates and incomplete inspection fail closed',()=>{
 const actor={x:1,y:2},base={kind:'lane',attackKind:'inspection',x:4,z:5,radius:24,length:100,heading:0};
 for(const w of [base,{...base,endX:1},{...base,endX:1,endZ:NaN},{...base,x:NaN,endX:1,endZ:2},{...base,radius:0,endX:1,endZ:2}])assert.equal(normalizeCreatureWarning(actor,w),null);
 assert.equal(normalizeCreatureWarning(actor,{kind:'lane',length:-1,heading:0,radius:8}),null);
});
test('lifecycle resets transient state without changing visual identity or shared resources',()=>{
 const shared={dispose(){throw Error('shared material must not be disposed')}},actor={visualKind:'overseer',material:shared,gait:{},feet:{},presentationState:{},enemyTransitionState:{},detailGrowthState:{},detailLevel:'low',warning:{root:{visible:true}}};
 const rig={resets:0,disposals:0,reset(){this.resets++;},dispose(){this.disposals++;}};
 const life=createPresentationLifecycle(actor,[rig,rig]);assert.equal(life.reset(),true);assert.equal(rig.resets,1);assert.equal(actor.visualKind,'overseer');assert.equal(actor.material,shared);assert.equal(actor.presentationState,null);assert.equal(actor.enemyTransitionState,null);assert.equal(actor.detailGrowthState,null);assert.equal(actor.detailLevel,'high');assert.equal(actor.warning.root.visible,false);assert.equal(life.dispose(),true);assert.equal(life.dispose(),false);assert.equal(life.reset(),false);assert.equal(rig.disposals,1);
});
test('cleanup attempts every owned adapter even when another throws',()=>{
 const calls=[],a={reset(){calls.push('ar');throw Error('reset');},dispose(){calls.push('ad');throw Error('dispose');}},b={reset(){calls.push('br');},dispose(){calls.push('bd');}};
 const life=createPresentationLifecycle({},[a,b]);assert.throws(()=>life.reset(),AggregateError);assert.deepEqual(calls,['ar','br']);assert.throws(()=>life.dispose(),AggregateError);assert.deepEqual(calls,['ar','br','bd','ad']);assert.equal(life.disposed,true);assert.equal(life.dispose(),false);
});

test('wrong shape for locked attack identity is rejected',()=>{
 const actor={x:0,y:0};
 for(const attackKind of ['reactor','exploder'])assert.equal(normalizeCreatureWarning(actor,{kind:'lane',attackKind,x:1,z:2,endX:3,endZ:4,radius:5}),null);
 assert.equal(normalizeCreatureWarning(actor,{kind:'circle',attackKind:'inspection',x:1,z:2,radius:5}),null);
});
