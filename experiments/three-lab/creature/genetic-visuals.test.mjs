import test from 'node:test';
import assert from 'node:assert/strict';
import {geneticVisualProfile,applyGeneticEyes} from './genetic-visuals.mjs';
import {enemyPersonality} from './enemy-personality.mjs';
import {createNeck,poseNeck} from './growth.mjs';
test('genetic profiles are deterministic, bounded and exempt fixed heroes/bosses',()=>{
 const set=new Set();for(let id=0;id<512;id++){const p=geneticVisualProfile('enemy',id);assert.deepEqual(p,geneticVisualProfile('enemy',id));assert.ok([...p.eye,p.jaw,p.leg,p.arm].every(n=>n>=.94-1e-9&&n<=1.06+1e-9));set.add(JSON.stringify(p));}
 assert.ok(set.size>1);for(const k of ['player','professor','overseer'])assert.deepEqual(geneticVisualProfile(k,123),{eye:[1,1],jaw:1,leg:1,arm:1});
});
test('genetic eye socket dimensions track eye proportion while retaining blink',()=>{
 const vec=(x,y,z)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z});}});
 const rig={eyeRigs:[{scale:vec(1,.5,1)}],eyeSockets:[{scale:vec(1,1,1)}],eyePupils:[{radius:4}]};
 applyGeneticEyes(rig,{eye:[1.05,1]});assert.equal(rig.eyeRigs[0].scale.y,.525);assert.equal(rig.eyeSockets[0].scale.x,4*1.22*1.05);
});
test('ecosystem species have distinct bounded phase poses; reduced motion neutralizes',()=>{
 const poses=new Set();for(const k of ['swarm','armored','toxic','support']){
  const p=enemyPersonality(k,{phase:'windup',wind:1},{moving:true,swing:.8,lift:3});poses.add(JSON.stringify(p));assert.ok(p.core.every(v=>v>=.8&&v<=1.2));
  assert.deepEqual(enemyPersonality(k,{phase:'windup',wind:1},{moving:true,swing:.8,lift:3},true).core,[1,1,1]);
 }assert.equal(poses.size,4);
});
test('external tether strain changes middle radius, not endpoint rings or length',()=>{
 const a=poseNeck(createNeck(),'gland',{straightLength:5}),b=poseNeck(createNeck(),'gland',{straightLength:15});
 const ring=(n,r)=>Math.hypot(n.positions[(r*n.sides)*3],n.positions[(r*n.sides)*3+2]);
 assert.equal(ring(a,0),ring(b,0));assert.equal(ring(a,a.rings-1),ring(b,b.rings-1));assert.ok(ring(b,3)<ring(a,3));assert.equal(b.tip[1],15);assert.ok(b.positions.every(Number.isFinite));
});
