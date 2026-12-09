import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
import {sampleCreatureDetails,detailSlots} from './creature-details.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';
const finite=v=>typeof v==='number'?Number.isFinite(v):Array.isArray(v)?v.every(finite):v&&typeof v==='object'?Object.values(v).every(finite):true;
test('deterministic long-form creature presentation through rank, fusion and run lifecycle',()=>{
 const simulate=()=>{
  let state=null,checksum=0,frames=0;
  for(let cycle=0;cycle<3;cycle++)for(let i=0;i<600;i++){
   const time=Math.min(i,480)/60,terminal=i>=480;
   const progression=i<100?{spit:1,slappy:1}:i<200?{spit:3,slappy:3,bubble:3,wiring:3}:i<300?{slobber:1,bubble:3,wiring:3}:i<400?{slobber:3,shock:3}:{slobber:5,shock:5};
   const defeated=terminal&&cycle===1,runPhase=terminal?(cycle===0?'victory':cycle===1?'defeat':'settlement'):'running';
   const p=samplePlayerPresentation(state,{time,dt:1/60,id:8,heading:i*.013,progression,cues:{slapReach:(1+Math.sin(i*.1))/2,bubbleCharge:(1+Math.cos(i*.07))/2,electricRelease:(i%10)/10,spitRelease:(i%9)/9},gait:{moving:true,swing:Math.sin(i*.2)},runPhase,runOutcome:runPhase==='victory'?'victory':defeated?'defeat':undefined,defeated,reduced:cycle===2,reset:i===0});
   const d=sampleCreatureDetails({kind:'player',id:8,progression,visual:p,hp:100-i%100,maxHp:100});
   assert.ok(finite(p)&&finite(d));assert.ok(Object.keys(d.slots).every(k=>detailSlots('player').includes(k)));
   assert.deepEqual(p.attachment.tethers.gland.points[2],p.glandPosition);
   if(terminal)assert.equal(p.arms[1].tension,0);
   if(defeated){assert.ok(p.arms.every(a=>handFloorClearance(a,p.body).lift<1e-7));assert.ok(ellipsoidFloorLift(p.glandPosition,p.attack.gland.scale,p.body).bottom>=-1e-7);}
   assert.equal(p.terminal.active,runPhase==='victory');
   state=p.state;checksum+=p.body.y+p.glandPosition[1]+p.attack.core[0]+Object.keys(d.slots).length;frames++;
  }
  return {checksum,frames};
 };
 const a=simulate(),b=simulate();assert.deepEqual(a,b);assert.equal(a.frames,1800);
});
test('every valid rank combination remains within fixed accent slot budget',()=>{
 for(let r=1;r<=5;r++)for(let s=1;s<=5;s++)for(const progression of [{spit:r,slappy:s,bubble:r,wiring:s},{slobber:r,shock:s},{spit:r,slappy:s,shock:r},{slobber:s,bubble:r,wiring:s}]){
  const p=samplePlayerPresentation(null,{progression,time:1,cues:{slapReach:1,bubbleCharge:1}}),d=sampleCreatureDetails({kind:'player',id:7,progression,visual:p,hp:10,maxHp:100});
  assert.ok(finite(d)&&Object.keys(d.slots).length<=10);
 }
});
