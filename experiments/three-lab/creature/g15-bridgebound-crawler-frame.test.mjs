import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundCrawler} from './animation/bridgebound-crawler-frame.mjs';
function verify(sample,assert){
 const rules={mode:'bridgebound',version:1,tickSeconds:1/60,crawler:{id:'abyssCrawler',windup:24,followThrough:10,duration:84,interruptRecovery:36}};
 const actor={id:1,hp:36,state:'active',targetable:true,position:{x:600,y:600},attack:null,staggerUntil:0};
 const snap={mode:'bridgebound',version:1,status:'running',runId:'fixture',bounds:{minX:370,maxX:830,minZ:530,maxZ:670},creatures:[actor]};
 let frames=0,maxError=0;
 for(const scale of [.55,.65,.8])for(const reduced of [false,true])for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  let prior=null;
  for(let tick=0;tick<120;tick++){
   const age=tick,phase=age<24?'windup':age===24?'contact':age<=34?'followThrough':'recovery';
   const attack=tick<84?{id:1,targetId:0,definitionId:'crawlerBite',hand:null,startTick:0,contactTick:24,endTick:84,heading:{x:Math.sin(yaw),y:Math.cos(yaw)},phase}:null;
   const s={...snap,tick,creatures:[{...actor,attack,staggerUntil:tick>=84?120:0}]};
   const result=sample(prior,{snapshot:s,actorId:1,rules,scale,reduced,idleHeading:yaw});
   assert(result&&result.frame.unreachable===0,'reachable crawler');
   const f=result.frame;
   assert(f.root[0]===600&&f.root[1]===0&&f.root[2]===600,'root authoritative');
   assert(f.phase===(tick>=84?'stagger':phase),'authoritative phase');
   assert(f.attackId===(tick<84?1:null),'no interrupted attack');
   for(const q of [...f.arms,...f.legs]){const error=Math.hypot(...q.end.map((v,i)=>v-q.target[i]));maxError=Math.max(maxError,error);assert(error<1e-8,'exact endpoint');}
   assert(f.legs.every(q=>Math.abs(q.end[1])<1e-8),'planted feet');
   if(tick===24)assert(f.attackProgress===1,'contact extension');
   const paused=sample(result.state,{snapshot:{...s,paused:true},actorId:1,rules,scale,reduced,idleHeading:yaw});
   assert(JSON.stringify(paused.frame)===JSON.stringify(f),'same tick pose stable');
   prior=result.state;frames++;
  }
 }
 assert(sample(null,{snapshot:{...snap,tick:0,creatures:[{...actor,state:'climb'}]},actorId:1,rules})===null,'no preactive');
 return {frames,maxError};
}
test('active crawler stationary bite, stagger and same tick pause',()=>{console.log('G15_B06_POSES '+JSON.stringify(verify(sampleBridgeboundCrawler,(v,m)=>assert.ok(v,m))));});
