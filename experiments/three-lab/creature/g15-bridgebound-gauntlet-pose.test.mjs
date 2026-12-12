import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGauntletPose} from './animation/bridgebound-gauntlet-pose.mjs';
function verify(sample,assert){
 const phases=['windup','contact','follow-through','recovery'];
 let frames=0,maxReach=0;
 const near=(a,b)=>{const x=[...a.wrists.flat(),a.pitch,a.yaw,a.roll,a.bodyY],y=[...b.wrists.flat(),b.pitch,b.yaw,b.roll,b.bodyY];assert(x.every((v,i)=>Math.abs(v-y[i])<1e-12),'phase continuity');};
 for(const hand of ['right','left']){
  near(sample({hand}),sample({hand,phase:'windup',progress:0}));
  for(let i=0;i<phases.length;i++){
   const phase=phases[i];
   near(sample({hand,phase,progress:1}),sample({hand,phase:phases[(i+1)%4],progress:0}));
   for(let j=0;j<=100;j++){
    const input={hand,phase,progress:j/100};
    const p=sample(input),q=sample({...input,hand:hand==='right'?'left':'right'}),r=sample({...input,reduced:true});
    assert(JSON.stringify(p)===JSON.stringify(sample(input)),'determinism');
    assert(p.wrists.every((w,k)=>w.every((v,l)=>Math.abs(v-q.wrists[1-k][l]*(l===0?-1:1))<1e-12)),'mirrored hands');
    assert(Math.abs(p.yaw+q.yaw)<1e-12&&Math.abs(p.roll+q.roll)<1e-12,'mirrored torso');
    assert(JSON.stringify(p.wrists)===JSON.stringify(r.wrists)&&Math.abs(r.yaw)<=Math.abs(p.yaw),'reduced pose');
    for(const w of p.wrists){const n=Math.hypot(...w);maxReach=Math.max(maxReach,n);assert(n<.94&&n>.2,'bounded normalized reach');}
    assert(p.bodyY<=0&&p.bodyY>=-1&&Math.abs(p.pitch)<=.13,'bounded body');
    frames++;
   }
  }
  const contact=sample({hand,phase:'contact',progress:1}),windup=sample({hand,phase:'windup',progress:1});
  const i=hand==='right'?0:1;
  assert(contact.wrists[i][2]-windup.wrists[i][2]>.6,'strong strike extension');
 }
 near(sample({hand:'left'}),sample({hand:'right'}));
 assert(sample({terminal:true})===null,'terminal ownership');
 for(const input of [{phase:'unknown'},{progress:NaN},{progress:1.1},{hand:'unknown'}]){
  let rejected=false;try{sample(input)}catch(e){rejected=e instanceof RangeError}assert(rejected,'reject invalid input');
 }
 return {frames,maxReach};
}
test('G15 Gauntlet bounded mirrored choreography',()=>{const r=verify(sampleGauntletPose,(v,m)=>assert.ok(v,m));assert.equal(r.frames,808);console.log('G15_B01_POSE '+JSON.stringify(r));});
