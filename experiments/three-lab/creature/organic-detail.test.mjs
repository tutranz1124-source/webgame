import test from 'node:test';
import assert from 'node:assert/strict';
import {ORGAN_SHAPES,organPoint} from './organ-shapes.mjs';
import {passiveLayout} from './passive-visuals.mjs';
import {creatureMorphology} from './morphology.mjs';
import {createBodySurface} from './asymmetry.mjs';
import {createCreatureController} from './controller.mjs';
test('every morphology shape is supported and unit-contained',()=>{
 for(const p of [{spit:5,slappy:5,bubble:5,wiring:5},{shock:5}]){
  const plan=creatureMorphology(p);
  for(const o of plan.organs)for(const v of [o,...o.details])assert.ok(ORGAN_SHAPES.includes(v.shape));
 }
 for(const shape of ORGAN_SHAPES)for(let i=0;i<128;i++){
  const y=1-2*i/127,r=Math.sqrt(1-y*y),a=i*2.399963;
  const p=organPoint(shape,r*Math.cos(a),y,r*Math.sin(a));
  assert.ok(p.every(Number.isFinite));assert.ok(Math.hypot(...p)<=1+1e-9);
 }
 assert.notEqual(organPoint('gland',1,0,0)[0],organPoint('lobed-gland',1,0,0)[0]);
 assert.throws(()=>organPoint('missing',1,0,0),RangeError);
});
test('passive details use correct parent and rank count; zero ranks allocate none',()=>{
 const legs=Array.from({length:4},()=>[[0,8,0],[0,4,1],[0,0,2]]);
 const p=creatureMorphology({health:3,attack:3,speed:3}),s=createBodySurface(p.ranks);
 const a=passiveLayout(p.body,s,[12,15,10],[0,24,0],legs);
 assert.equal(a.length,18);assert.equal(a.filter(d=>d.parent==='root').length,12);assert.equal(new Set(a.map(d=>d.id)).size,18);
 for(const d of a){assert.ok(d.position.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...d.axis)-1)<1e-8);}
 assert.deepEqual(passiveLayout(creatureMorphology({}).body,s,[12,15,10],[0,24,0],legs),[]);
});
test('authoritative Shock fusion presentation clock drives new shock growth only',()=>{
 const c=createCreatureController();c.sync({spit:1,bubble:3,wiring:3},0);c.pose({elapsed:0,coreScale:[12,15,10]});
 c.sync({spit:1,shock:1},1);const p=c.pose({elapsed:1.1,coreScale:[12,15,10],shockProgress:.5});
 assert.equal(p.organs.find(o=>o.id==='shock-gut').growth,.5);
 assert.equal(p.organs.find(o=>o.id==='spit').growth,1);
 const q=c.pose({elapsed:1.2,coreScale:[12,15,10],shockProgress:1});assert.equal(q.organs.find(o=>o.id==='shock-gut').growth,1);
});
