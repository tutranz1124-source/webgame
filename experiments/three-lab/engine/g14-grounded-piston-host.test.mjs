import test from 'node:test';
import assert from 'node:assert/strict';
import {groundedPistonEnabled,groundedPistonAllowed} from './humanoid-joint-review.mjs';
test('grounded presentation requires explicit Piston and live biped gates',()=>{
 const p=new URLSearchParams('groundedPiston=1');assert.equal(groundedPistonEnabled(p,true,true),true);
 for(const [a,b] of [[false,true],[true,false],[1,true],[true,null]])assert.equal(groundedPistonEnabled(p,a,b),false);
 p.delete('groundedPiston');assert.equal(groundedPistonEnabled(p,true,true),false);
});
test('grounded body drive never remaps an active dominant-hand attachment',()=>{
 const input={groundedCombat:true,starterInput:{},visual:{attack:{gland:{visible:true,attachment:'dominant-hand'}}}};
 assert.equal(groundedPistonAllowed(input,true),false);input.visual.attack.gland.visible=false;assert.equal(groundedPistonAllowed(input,true),true);
 assert.equal(groundedPistonAllowed(input,false),false);assert.equal(groundedPistonAllowed({...input,starterInput:null},true),false);assert.equal(groundedPistonAllowed({...input,groundedCombat:false},true),false);
});
