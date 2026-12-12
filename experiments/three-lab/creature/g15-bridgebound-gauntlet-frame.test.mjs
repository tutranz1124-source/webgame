import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundGauntletFrame} from './animation/bridgebound-gauntlet-frame.mjs';
function verify(sample,assert){
 const rules={mode:'bridgebound',version:1,tickSeconds:1/60,weapon:{attackId:'gauntletStraight',windup:18,followThrough:12,duration:60}};
 const joints={bodyLift:16,legUpper:15,legLower:16};
 const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 const snapshot={mode:'bridgebound',version:1,weaponId:'warGauntlets',runId:'fixture',tick:0,status:'running',paused:false,player:{id:0,position:{x:600,y:600},attack:null}};
 const input={rules,joints,anchors,snapshot,scale:1};
 const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 let frames=0,maxArmStretch=0,maxFootDrift=0,maxWristError=0;
 for(const hand of ['right','left'])for(let h=0;h<8;h++){
  const heading={x:Math.sin(h*Math.PI/4),y:Math.cos(h*Math.PI/4)};
  let prior=null,planted=null;
  for(let age=0;age<60;age++){
   const phase=age<18?'windup':age===18?'contact':age<=30?'followThrough':'recovery';
   const attack={id:1,definitionId:'gauntletStraight',startTick:0,contactTick:18,endTick:60,hand,heading,phase};
   const s={...snapshot,tick:age,player:{...snapshot.player,attack}};
   const x=sample(prior,{...input,snapshot:s});
   assert(x&&x.frame.attackId===1&&x.frame.hand===hand&&x.frame.phase===phase,'contract identity');
   assert(x.frame.unreachable===0,'reachable pose');
   for(const a of x.frame.arms){const e=distance(a.end,a.target);maxWristError=Math.max(maxWristError,e);maxArmStretch=Math.max(maxArmStretch,a.stretch);assert(e<1e-8&&a.stretch===1,'exact unstretched wrist');}
   for(const leg of x.frame.legs)assert(Math.abs(leg.end[1]-2.4)<1e-8,'stationary ankle floor');
   const feet=x.state.kinematics.feet.feet.map(f=>[f.x,f.z]);
   if(!planted)planted=feet;
   for(let i=0;i<2;i++)maxFootDrift=Math.max(maxFootDrift,distance(feet[i],planted[i]));
   if(age===18)assert(x.frame.posePhase==='contact'&&x.frame.poseProgress===1,'exact contact extension');
   const paused=sample(x.state,{...input,snapshot:{...s,paused:true}});
   assert(JSON.stringify(paused.frame)===JSON.stringify(x.frame),'paused frame stable');
   prior=x.state;frames++;
  }
  const next=sample(prior,{...input,idleHeading:h*Math.PI/4,snapshot:{...snapshot,tick:60}});
  assert(next.frame.attackId===null&&next.frame.posePhase==='guard','recovered guard');
  const reset=sample(prior,{...input,snapshot:{...snapshot,runId:'new'}});
  assert(JSON.stringify(reset)===JSON.stringify(sample(null,{...input,snapshot:{...snapshot,runId:'new'}})),'run reset');
 }
 assert(maxFootDrift<1e-8,'planted feet do not drift');
 assert(sample(null,{...input,snapshot:{...snapshot,version:2}})===null,'unknown version rejected');
 assert(sample(null,{...input,snapshot:{...snapshot,status:'defeat'}})===null,'terminal delegated');
 assert(sample(null,{...input,snapshot:{...snapshot,player:{...snapshot.player,attack:{definitionId:'future'}}}})===null,'unsupported technique rejected');
 return {frames,maxArmStretch,maxFootDrift,maxWristError};
}
test('G15 candidate V1 articulated gauntlet frame',()=>{const r=verify(sampleBridgeboundGauntletFrame,(v,m)=>assert.ok(v,m));assert.equal(r.frames,960);console.log('G15_B02_FRAME '+JSON.stringify(r));});
