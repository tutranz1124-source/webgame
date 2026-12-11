import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleDirectionalReaction as reaction,DIRECTIONAL_REACTION_LIFE as life} from './animation/directional-reaction.mjs';
import {sampleContactChoreography as contact} from './animation/contact-choreography.mjs';
import {sampleImpactAngles} from '../impact.mjs';
const hit={id:1,target:-1,born:1,amount:25,dx:0,dy:-1,dead:false,kind:'slap'};
const zero={pitch:0,roll:0};
const mag=p=>Math.hypot(p.pitch,p.roll);
test('front, rear and lateral impacts have distinct directional weight, including rotated heading',()=>{
 const front=reaction(hit,1,0),rear=reaction({...hit,dy:1},1,0);
 const right=reaction({...hit,dx:1,dy:0},1,0),left=reaction({...hit,dx:-1,dy:0},1,0);
 assert.ok(front.pitch<0&&rear.pitch>0&&Math.abs(front.pitch)>rear.pitch);
 assert.equal(front.roll,0);assert.equal(right.pitch,0);assert.ok(right.roll>0&&left.roll<0);
 assert.equal(left.roll,-right.roll);
 const rotated=reaction({...hit,dx:-1,dy:0},1,Math.PI/2);
 assert.ok(Math.abs(rotated.pitch-front.pitch)<1e-12);
 assert.ok(Math.abs(rotated.roll)<1e-12);
 assert.ok(mag(reaction(hit,1,0,{actorKind:'boss'}))<mag(reaction(hit,1,0,{actorKind:'armored'})));
 assert.ok(mag(reaction(hit,1,0,{specialAction:true}))<mag(front));
});
test('bounded continuous directional recovery, exact neutral and no fabricated damage',()=>{
 for(let h=0;h<16;h++)for(let a=0;a<16;a++){
  const angle=a*Math.PI/8,e={...hit,dx:Math.sin(angle),dy:Math.cos(angle)};
  let previous=Infinity;
  for(let j=0;j<32;j++){
   const p=reaction(e,1+life*j/32,h*Math.PI/8),m=mag(p);
   assert.ok(m<=previous+1e-12);assert.ok(Math.abs(p.pitch)<=.15&&Math.abs(p.roll)<=.20);previous=m;
  }
 }
 for(const e of [null,{...hit,dead:true},{...hit,amount:0},{...hit,dx:0,dy:0},{...hit,dx:NaN}])assert.deepEqual(reaction(e,1,0),zero);
 assert.deepEqual(reaction(hit,.99,0),zero);assert.deepEqual(reaction(hit,1+life+.001,0),zero);
 assert.deepEqual(reaction(hit,1,0,{reduced:true}),zero);
});
test('contact sampler replaces existing angular reaction only when explicitly enabled',()=>{
 const base={enabled:true,actorId:-1,time:1,heading:0,impacts:[hit]};
 const before=JSON.stringify(base);
 assert.deepEqual(contact(base).reaction,{impactId:1,...sampleImpactAngles(hit,1,0)});
 assert.deepEqual(contact({...base,directionalReaction:true}).reaction,{impactId:1,...reaction(hit,1,0)});
 assert.equal(contact({...base,directionalReaction:true,impacts:[hit,hit]}).reaction,null);
 assert.equal(contact({...base,directionalReaction:true,reduced:true}).reaction,null);
 assert.equal(contact({...base,directionalReaction:true,impacts:[{...hit,dead:true}]}).reaction,null);
 assert.equal(contact({...base,directionalReaction:true,actorId:4}).reaction,null);
 assert.equal(JSON.stringify(base),before);
 const incoming={...hit,id:2,dy:1,born:1.01};
 assert.equal(contact({...base,time:1.01,impacts:[hit,incoming],directionalReaction:true}).reaction.impactId,2);
});
