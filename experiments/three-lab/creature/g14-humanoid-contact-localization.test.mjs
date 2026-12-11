import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectHumanoidArmClearance as inspect} from './animation/humanoid-arm-clearance.mjs';
import {localizeHumanoidContacts as localize} from './animation/humanoid-contact-localization.mjs';
const row=(root,joint,end)=>({root,joint,end,target:end,clamped:false});
const arms=[row([10,30,0],[10,20,0],[10,10,0]),row([-10,30,0],[-10,20,0],[-10,10,0])];
const radii=arms.map(()=>({upper:1,forearm:1,hand:2}));
const packet=organs=>({arms,radii,organs});
const organ=(id,center,radius)=>({id,center,radius});
test('own shoulder proximal hint never clears the original proxy overlap',()=>{
 const p=packet([organ('shoulder-1',[10,30,0],1),organ('shoulder-0',[-10,30,0],1)]);
 const x=localize(p);assert.deepEqual(x.raw,inspect(p));assert.equal(x.status,'proxy-blocked');
 assert.equal(x.counts.proximal,2);assert.equal(x.overlaps.length,2);
 for(const hit of x.overlaps){
  assert.equal(hit.classification,'proximal-socket-candidate');
  assert.equal(hit.localization.from,0);assert.ok(Math.abs(hit.localization.to-.2)<1e-10);
  assert.ok(Math.abs(hit.localization.spanUnits-2)<1e-10);
 }
 const opposite=localize(packet([organ('shoulder-0',[10,30,0],1)]));
 assert.equal(opposite.overlaps[0].classification,'non-socket-organ');
 const deep=localize(packet([organ('torso',[10,28,0],4)]));
 assert.equal(deep.overlaps[0].classification,'socket-extends-distally');
 assert.ok(deep.overlaps[0].localization.to>.5);
});
test('distal, degenerate and non-organ contacts retain raw evidence and no exemptions',()=>{
 const p=packet([organ('torso',[10,25,0],1),organ('skull',[10,10,0],1)]);
 const before=JSON.stringify(p),x=localize(p);
 assert.equal(x.counts.proximal,0);assert.equal(x.overlaps.length,x.raw.unexpected.length);
 const hand=x.overlaps.find(v=>v.a==='right:hand'&&v.b==='skull');
 assert.equal(hand.localization.length,0);assert.equal(hand.localization.spanUnits,0);
 const upper=x.overlaps.find(v=>v.a==='right:upper');assert.ok(Math.abs(upper.localization.from-.3)<1e-10);assert.ok(Math.abs(upper.localization.to-.7)<1e-10);
 assert.equal(JSON.stringify(p),before);assert.ok(Object.isFrozen(x.overlaps));assert.ok(Object.isFrozen(hand.localization.nearest));
 const floor=localize({...packet([]),floor:9});assert.ok(floor.overlaps.every(v=>v.classification==='non-organ'&&v.localization===null));
 assert.throws(()=>localize(packet([{...organ('torso',[10,30,0],1),intentionalContacts:['right:upper']} ])),RangeError);
 assert.throws(()=>localize(p,{proximalFraction:.6}),RangeError);
 assert.equal(localize(packet([])).status,'proxy-clear');
});
test('localization interval matches sampled segment contacts without suppressing any flag',()=>{
 let cases=0;
 for(let y=19;y<=31;y+=.25)for(const dx of [0,.5,1,1.5,1.9]){
  const p=packet([organ('torso',[10+dx,y,0],1)]),x=localize(p);
  assert.deepEqual(x.raw,inspect(p));
  const hit=x.overlaps.find(v=>v.a==='right:upper');
  if(!hit)continue;
  const q=hit.localization;
  for(let j=0;j<=100;j++){
   const t=j/100,inside=Math.hypot(dx,30-10*t-y)<2-1e-7;
   if(inside)assert.ok(t>=q.from-1e-7&&t<=q.to+1e-7);
  }
  cases++;
 }
 assert.ok(cases>100);
});
