import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGauntletWindow} from './animation/bridgebound-gauntlet-frame.mjs';
import {sampleGauntletPose} from './animation/bridgebound-gauntlet-pose.mjs';
function verify(sample,pose,assert){
 const w={attackId:'gauntletStraight',windup:18,followThrough:12,duration:60};
 const a={id:1,definitionId:w.attackId,startTick:100,endTick:184,heading:{x:0,y:1},doubleStrike:true,windows:[{windowId:0,tick:118,hand:'left'},{windowId:1,tick:142,hand:'right'}]};
 const view=tick=>{const second=tick>=131,windowId=second?1:0,contactTick=second?142:118,phase=tick<contactTick?'windup':tick===contactTick?'contact':tick<=contactTick+12?'followThrough':'recovery';return {...a,windowId,contactTick,hand:second?'right':'left',phase,phaseStartTick:phase==='windup'?(second?131:100):phase==='contact'?contactTick:phase==='followThrough'?contactTick+1:contactTick+13};};
 let last=null,maxDelta=0,frames=0;
 for(let tick=100;tick<184;tick++){
  const s=sample(view(tick),tick,w);assert(s&&s.windowId===view(tick).windowId,'window identity');
  const q=pose(s);if(last)maxDelta=Math.max(maxDelta,Math.hypot(...q.wrists.flat().map((v,i)=>v-last.wrists.flat()[i])));
  if(tick===118||tick===142)assert(s.phase==='contact'&&s.progress===1,'contact extension');
  if(tick===130||tick===183)assert(s.phase==='recovery'&&s.progress===1,'guard return');
  if(tick===131)assert(JSON.stringify(q)===JSON.stringify(last),'opposite hand transition exact guard');
  last=q;frames++;
 }
 assert(maxDelta<.3,'bounded adjacent wrist delta');
 assert(sample({...view(142),windowId:0},142,w)===null,'wrong window');
 assert(sample({...view(142),phaseStartTick:141},142,w)===null,'wrong phase start');
 assert(sample({...view(142),hand:'left'},142,w)===null,'wrong hand');
 assert(sample({...view(142),windows:[a.windows[0],{...a.windows[1],tick:119}]},142,w)===null,'invalid window spacing');
 const single={id:2,definitionId:w.attackId,startTick:0,endTick:60,heading:{x:1,y:0},hand:'right',contactTick:18,phase:'contact'};
 assert(sample(single,18,w)?.progress===1,'legacy A01 contact');
 assert(sample({...single,windowId:0,windows:[{windowId:0,tick:18,hand:'right'}],doubleStrike:false,phaseStartTick:18},18,w)?.progress===1,'A02 base contact');
 return {frames,maxDelta};
}
test('A02 two contact windows maintain continuous mirrored guard transition',()=>{console.log('G15_B04_WINDOWS '+JSON.stringify(verify(sampleGauntletWindow,sampleGauntletPose,(v,m)=>assert.ok(v,m))));});
