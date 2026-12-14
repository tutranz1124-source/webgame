import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGauntletPose as base} from './animation/bridgebound-gauntlet-pose.mjs';
import {sampleWeightedGauntletPose as weighted} from './animation/bridgebound-gauntlet-weighted.mjs';
const phases=['guard','windup','contact','follow-through','recovery'];
const near=(a,b)=>Math.abs(a-b)<1e-10;
test('weighted choreography preserves all B13 keys and mirrored hand paths',()=>{
 let frames=0,changed=0;
 for(const element of [null,'fire','earth'])for(const variant of ['standard','followup'])for(const reduced of [false,true])for(const phase of phases){
  for(let i=0;i<=100;i++){
   const progress=i/100,input={phase,progress,variant,reduced,hand:'right'};
   const p=weighted({...input,element}),q=weighted({...input,element,hand:'left'}),b=base(input);
   assert.ok([p.bodyY,p.pitch,p.roll,p.yaw,...p.wrists.flat()].every(Number.isFinite));
   if(i===0||i===100||phase==='guard')assert.deepEqual(p,b);
   if(JSON.stringify(p)!==JSON.stringify(b))changed++;
   assert.ok(near(p.bodyY,q.bodyY)&&near(p.pitch,q.pitch)&&near(p.roll,-q.roll));
   for(let k=0;k<2;k++){
    assert.ok(near(p.wrists[k][0],-q.wrists[1-k][0]));
    assert.ok(near(p.wrists[k][1],q.wrists[1-k][1]));
    assert.ok(near(p.wrists[k][2],q.wrists[1-k][2]));
    assert.ok(Math.hypot(...p.wrists[k])<.99);
   }
   frames++;
  }
 }
 assert.ok(changed>0);
 console.log('G15_B_WEIGHTED_SWEEP '+JSON.stringify({frames,changed}));
});
test('Earth anticipation is heavier, Fire drive is sharper, reduced motion attenuates accents',()=>{
 const input={phase:'windup',progress:.5,hand:'right'};
 assert.ok(weighted({...input,element:'earth'}).bodyY<weighted({...input,element:'fire'}).bodyY);
 const drive={...input,phase:'contact'};
 assert.ok(weighted({...drive,element:'fire'}).wrists[0][2]>weighted({...drive,element:'earth'}).wrists[0][2]);
 const full=weighted({...input,element:'earth'}),red=weighted({...input,element:'earth',reduced:true});
 assert.ok(near(red.bodyY-base({...input,reduced:true}).bodyY,.35*(full.bodyY-base(input).bodyY)));
 assert.equal(weighted({...input,terminal:true}),null);
 assert.throws(()=>weighted({...input,element:'unknown'}),RangeError);
});
