import test from 'node:test';
import assert from 'node:assert/strict';
import {kineticStep,kineticAttack,shieldCapacity,shieldStep,shieldHit} from '../src/core/passive-fusions.mjs';
test('movement charge is bounded, idle decays, teleport rejected',()=>{let c=0;for(let i=0;i<100;i++)c=kineticStep(c,3,4,1/60);assert.equal(c,1);assert.ok(kineticStep(c,0,4,.1)<1);assert.equal(kineticStep(0,500,4,.1),0);assert.equal(kineticAttack(1,1).radius,102);assert.equal(kineticAttack(5,1).damage,60);});
test('shield absorbs once, overflows, breaks once, and zero shield does not counterattack',()=>{const a=shieldHit({value:24,delay:0},1,10);assert.equal(a.absorbed,10);assert.equal(a.damage,0);assert.equal(a.burst,null);const b=shieldHit(a.state,1,20);assert.equal(b.damage,6);assert.equal(b.burst.damage,16);assert.equal(shieldHit(b.state,1,20).burst,null);});
test('shield recharge respects delay and cap; no shield without rank',()=>{let s={value:0,delay:5};for(let i=0;i<49;i++)s=shieldStep(s,1,.1);assert.equal(s.value,0);for(let i=0;i<100;i++)s=shieldStep(s,1,.1);assert.equal(s.value,24);assert.equal(shieldCapacity(5),48);assert.equal(shieldStep(s,0,.1).value,0);});
