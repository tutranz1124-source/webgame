import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseBossPattern,bossPatternHits,bossPatternWarning} from '../src/core/boss-patterns.mjs';
const origin={x:0,y:0},target={x:100,y:0};
test('tier one retains base circle, tier two locks a lane, tier three alternates wide circle',()=>{assert.equal(chooseBossPattern(1,2,origin,target).radius,84);const lane=chooseBossPattern(2,2,origin,target);assert.equal(lane.kind,'lane');assert.equal(lane.dx,1);assert.ok(Object.isFrozen(lane));assert.equal(chooseBossPattern(3,3,origin,target).radius,104);});
test('lane hit uses capsule including endpoints and exact warning radius',()=>{const p=chooseBossPattern(2,2,origin,target),w=bossPatternWarning(p,.5);assert.equal(w.heading,Math.PI/2);assert.equal(w.length,150);assert.equal(w.radius,25);for(const q of [{x:0,y:25},{x:75,y:25},{x:175,y:0}])assert.equal(bossPatternHits(p,origin,q),true);for(const q of [{x:75,y:25.01},{x:175.01,y:0},{x:-26,y:0}])assert.equal(bossPatternHits(p,origin,q),false);});
test('moving player never changes the locked lane and coincident aim falls back to circle',()=>{const p=chooseBossPattern(2,2,origin,target);assert.equal(bossPatternHits(p,origin,{x:0,y:100}),false);assert.equal(chooseBossPattern(2,2,origin,origin).kind,'circle');assert.equal(bossPatternHits(p,origin,{x:NaN,y:0}),false);});
