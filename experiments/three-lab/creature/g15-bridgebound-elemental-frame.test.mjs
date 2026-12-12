import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBridgeboundGauntletFrame} from './animation/bridgebound-gauntlet-frame.mjs';
function verify(sample,assert){
 const rules={mode:'bridgebound',version:1,tickSeconds:1/60,weapon:{attackId:'gauntletStraight',windup:18,followThrough:12,duration:60}};
 const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
 let frames=0,contacts=0;
 for(const element of [null,'fire','earth'])for(const combo of [false,true])for(const reduced of [false,true]){
  let prev=null;
  const end=(combo?84:60)+(element==='earth'?11:0),windows=[{windowId:0,tick:18,hand:'left'},...(combo?[{windowId:1,tick:42,hand:'right'}]:[])];
  for(let tick=0;tick<=end;tick++){
   const second=combo&&tick>=31,w=windows[second?1:0],phase=tick<w.tick?'windup':tick===w.tick?'contact':tick<=w.tick+12?'followThrough':'recovery';
   const a=tick===end?null:{id:1,definitionId:'gauntletStraight',startTick:0,endTick:end,heading:{x:0,y:1},doubleStrike:combo,element,windows,windowId:w.windowId,hand:w.hand,contactTick:w.tick,phase,phaseStartTick:phase==='windup'?(second?31:0):phase==='contact'?w.tick:phase==='followThrough'?w.tick+1:w.tick+13};
   const snapshot={mode:'bridgebound',version:1,runId:'test',status:'running',tick,weaponId:'warGauntlets',element:element??'fire',elements:[{id:'earth',extraRecovery:11}],player:{id:0,position:{x:600,y:600},attack:a,guardUntil:200,wardUntil:element==='earth'?200:0,guarding:true,warding:element==='earth'}};
   const input={snapshot,rules,joints,anchors,reduced};
   const r=sample(prev,input);assert(r,'supported frame');const q=r.frame;
   assert(q.element===(a?element:snapshot.element),'attack locked element');
   assert(q.arms.every(a=>a.stretch===1&&a.end.every(Number.isFinite)),'bounded arms');
   if(a?.phase==='contact'){contacts++;assert(q.poseProgress===1&&q.windowId===w.windowId&&q.defenseWeight===0,'contact retained');}
   if(a&&tick===end-1)assert(q.poseProgress===1,'actual recovery endpoint');
   if(a?.phase==='windup'||a?.phase==='followThrough')assert(q.defenseWeight===0,'committed pose priority');
   const paused=sample(r.state,{...input,snapshot:{...snapshot,paused:true,player:{...snapshot.player,guarding:false,warding:false}}});
   assert(JSON.stringify(paused.frame)===JSON.stringify(q),'pause exact pose');
   prev=r.state;frames++;
  }
 }
 return {frames,contacts};
}
test('A04 attack locked element, extended recovery and defensive pose priority',()=>{console.log('G15_B08_POSES '+JSON.stringify(verify(sampleBridgeboundGauntletFrame,(v,m)=>assert.ok(v,m))));});
