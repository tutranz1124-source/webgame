import test from 'node:test';
import assert from 'node:assert/strict';
import {pistonPracticeEnabled,pistonCoreOptions,pistonHandClearance,PISTON_PROTECTED_RADIUS_FACTOR} from './piston-practice-host.mjs';
test('Piston practice is opt-in and available roster validated; only selected preset enables core',()=>{
 const p=new URLSearchParams('practice=1&pistonReview=1'),g={g08:true,art:true,director:true,profile:true,available:['spit','pistonFist']};
 assert.equal(pistonPracticeEnabled(p,g),true);
 for(const k of ['g08','art','director','profile'])assert.equal(pistonPracticeEnabled(p,{...g,[k]:false}),false);
 assert.equal(pistonPracticeEnabled(p,{...g,available:['spit']}),false);p.set('benchmark','1');assert.equal(pistonPracticeEnabled(p,g),false);
 p.delete('benchmark');p.delete('practice');assert.equal(pistonPracticeEnabled(p,g),false);
 assert.deepEqual(pistonCoreOptions(true,'piston-fist'),{pistonFist:true,starterWeapon:'pistonFist',selectableStartersOnly:true});
 assert.deepEqual(pistonCoreOptions(true,'base'),{});assert.deepEqual(pistonCoreOptions(false,'piston-fist'),{});
 assert.equal(PISTON_PROTECTED_RADIUS_FACTOR,1.6);
});
test('Piston art accepts only finite floor-safe identity-rotation hand',()=>{
 const geometry={boundingBox:{}},hand={visible:true,rotation:{x:0,y:0,z:0},position:{toArray:()=>[0,10,0]},scale:{toArray:()=>[2,2,2]}};
 const row={geometry,hand};assert.equal(pistonHandClearance(row,{},()=>1),true);
 assert.equal(pistonHandClearance(row,{},()=>-1),false);assert.equal(pistonHandClearance(row,{},()=>NaN),false);
 hand.rotation.z=.1;assert.equal(pistonHandClearance(row,{},()=>1),false);
});
