import test from 'node:test';
import assert from 'node:assert/strict';
import {LAB_RULES,labHazardAt,crossedLabPulse} from '../src/core/lab-hazards.mjs';
test('hazards have deterministic sites and a full warning window',()=>{assert.equal(labHazardAt(44.99),null);const a=labHazardAt(45),b=labHazardAt(46);assert.equal(a.id,b.id);assert.equal(a.progress,0);assert.equal(b.progress,.5);assert.equal(labHazardAt(47),null);assert.equal(labHazardAt(63).id,1);});
test('one fixed-step crossing emits the locked footprint, not a repeated pulse',()=>{const hit=crossedLabPulse(47-1/60,47);assert.equal(hit.radius,LAB_RULES.radius);assert.equal(hit.damage,LAB_RULES.damage);assert.equal(crossedLabPulse(47,47+1/60),null);assert.equal(crossedLabPulse(46,47),null);assert.equal(crossedLabPulse(46.8,46.9),null);});
test('invalid inputs and synthetic clock jumps cannot cause a retroactive pulse',()=>{assert.equal(labHazardAt(NaN),null);assert.equal(labHazardAt(45,10),null);assert.equal(crossedLabPulse(0,480),null);assert.equal(crossedLabPulse(47,46.99),null);});
test('near-boundary floating-point value cannot resolve twice',()=>{assert.equal(crossedLabPulse(46.98,47-1e-12),null);assert.ok(crossedLabPulse(47-1e-12,47.01));assert.equal(crossedLabPulse(47.01,47.02),null);});
