import test from 'node:test';
import assert from 'node:assert/strict';
import {createBodySurface,blendBodySurfaces} from './asymmetry.mjs';
import {createCreatureController} from './controller.mjs';
import {socketFrame} from './sockets.mjs';
const near=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-8));
test('surface morph is bounded, flat and preserves exact endpoints',()=>{
 const a=createBodySurface({spit:5}),b=createBodySurface({slobber:3,health:3});
 assert.equal(blendBodySurfaces(a,b,0),a);assert.equal(blendBodySurfaces(a,b,1),b);
 const c=blendBodySurfaces(a,b,.5);assert.equal(c.weights.spit,.5);assert.equal(c.weights.slobber,.3);
 for(let i=0;i<128;i++){const y=1-2*i/127,r=Math.sqrt(1-y*y),p=[r*Math.cos(i),y,r*Math.sin(i)];
  assert.ok(c.sculpt(...p,'player').every(Number.isFinite));}
 assert.throws(()=>blendBodySurfaces(a,b,NaN));assert.ok(Object.isFrozen(c.weights));
});
test('same render surface drives sockets and health/leg scale throughout transition',()=>{
 const c=createCreatureController({bodyDuration:1});const a=c.sync({spit:1},0);
 c.sync({spit:5,health:3,speed:3},1);const b=c.sync({spit:5,health:3,speed:3},1.5);
 assert.equal(b.surface.weights.health,.5);near(b.bodyVisual.scale,[1.09,1.0525,1.09]);assert.equal(b.bodyVisual.legTaper,.91);
 const p=c.pose({elapsed:1.5,coreScale:[12,15,10],protectedBounds:[]});
 assert.deepEqual(p.organs[0].frame,socketFrame('player','gland',[12,15,10],{sculpt:b.surface.sculpt}));
 assert.equal(c.sync({spit:5,health:3,speed:3},1.5).surface,b.surface);
 const end=c.sync({spit:5,health:3,speed:3},2);assert.equal(end.surface.weights.spit,1);
 assert.equal(c.sync({spit:5,health:3,speed:3},3).surface,end.surface);
});
test('interrupted transition starts from actual interpolated weights; reduced motion settles',()=>{
 const c=createCreatureController({bodyDuration:1});c.sync({},0);c.sync({spit:5},1);
 const before=c.sync({spit:5},1.25);const next=c.sync({spit:5,bubble:5},1.25);assert.equal(before.surface,next.surface);
 const halfway=c.sync({spit:5,bubble:5},1.75);assert.equal(halfway.surface.weights.bubble,.5);
 const done=c.sync({spit:5,bubble:5},1.8,{reduced:true});assert.equal(done.surface.weights.bubble,1);
 assert.equal(c.sync({spit:5,bubble:5},1.9).surface,done.surface);c.reset();assert.equal(c.sync({},0).surface.weights.spit,0);
});
