import test from 'node:test';
import assert from 'node:assert/strict';
import {spinePracticeEnabled,spineCoreOptions,emptySpineEvidence,observeSpineReceipts,exactSpineYaw} from './spine-practice-host.mjs';
test('Returning Spine is independently gated and selected through the canonical starter contract',()=>{
 const p=new URLSearchParams('practice=1&spineReview=1'),g={g08:true,art:true,director:true,profile:true,available:['spit','returningSpine']};
 assert.equal(spinePracticeEnabled(p,g),true);
 for(const k of ['g08','art','director','profile'])assert.equal(spinePracticeEnabled(p,{...g,[k]:false}),false);
 assert.equal(spinePracticeEnabled(p,{...g,available:['spit']}),false);p.set('benchmark','1');assert.equal(spinePracticeEnabled(p,g),false);
 p.delete('benchmark');p.delete('practice');assert.equal(spinePracticeEnabled(p,g),false);
 assert.deepEqual(spineCoreOptions(true,'returning-spine'),{returningSpine:true,starterWeapon:'returningSpine',selectableStartersOnly:true});
 assert.deepEqual(spineCoreOptions(true,'piston-fist'),{});assert.deepEqual(spineCoreOptions(false,'returning-spine'),{});
});
test('single-drain receipt evidence is monotonic, bounded, resettable and nonmutating',()=>{
 const row=(id,phase)=>Object.freeze({id,phase,projectileId:1,born:id/10});
 const start=emptySpineEvidence(),a=observeSpineReceipts(start,[row(1,'launch'),row(2,'hit'),row(3,'turn')]);
 assert.equal(start.count,0);assert.equal(a.count,3);assert.equal(a.last.turn.id,3);
 const b=observeSpineReceipts(a,[row(2,'hit'),row(4,'catch'),row(5,'bogus')]);assert.equal(b.count,4);assert.equal(b.high,4);assert.equal(b.counts.hit,1);assert.equal(b.counts.catch,1);assert.equal(a.count,3);
 assert.deepEqual(observeSpineReceipts(b,Array(129).fill(row(6,'launch'))),b);
 assert.equal(emptySpineEvidence().high,0);
});

test('serialized zero yaw is equivalent without weakening exact finite angle matching',()=>{
 for(const yaw of [0,-0])for(const angle of [0,-0])assert.equal(exactSpineYaw(yaw,angle),true);
 for(const angle of [0.1,-0.1,Math.PI,-Math.PI,1e-12,-1e-12]){
  assert.equal(exactSpineYaw(-angle,angle),true);assert.equal(exactSpineYaw(angle,angle),false);
 }
 for(const invalid of [NaN,Infinity,-Infinity,null,undefined,'0']){
  assert.equal(exactSpineYaw(invalid,0),false);assert.equal(exactSpineYaw(0,invalid),false);
 }
 assert.equal(exactSpineYaw(0,1e-12),false);
});
