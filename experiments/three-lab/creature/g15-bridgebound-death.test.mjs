import test from 'node:test';
import assert from 'node:assert/strict';
import {captureBridgeboundDeaths,sampleBridgeboundDeath} from './animation/bridgebound-death.mjs';
function verify(capture,sample,assert){
 const row={root:[0,10,0],joint:[0,5,1],end:[0,0,2],target:[0,0,2]};
 const frame={root:[600,0,600],yaw:0,pitch:0,scale:.65,arms:[row,row],legs:[row,row,row,row],attackId:1};
 const previous={mode:'bridgebound',version:1,runId:'fatal',tick:10,status:'running',player:{id:0,hp:8,position:{x:610,y:600}},creatures:[{id:1,hp:16,state:'active',position:{x:600,y:600}}]};
 const snapshot={...previous,tick:11,creatures:[]};
 const contact={runId:'fatal',tick:11,eventId:1,kind:'contact',sourceId:0,targetId:1,targetPosition:{x:601,y:600},direction:{x:-1,y:0},attackId:1,result:'fatal',hpDamage:16,targetHp:0};
 const kill={runId:'fatal',tick:11,eventId:2,kind:'kill',actorId:1,attackId:1,causeEventId:1};
 const frames=[{actorId:1,frame}],original=JSON.stringify(frames);
 const q=capture(previous,snapshot,[contact,kill],frames);assert(q.length===1,'joined kill');
 assert(q[0].pose.root[0]===601&&q[0].pose.attackId===null,'actual fatal position and cleared attack');
 assert(JSON.stringify(frames)===original,'immutable cache');
 assert(capture(previous,snapshot,[contact],frames).length===0,'no kill no corpse');
 assert(capture(previous,snapshot,[kill,contact],frames).length===0,'ordered stream');
 assert(capture(previous,{...snapshot,creatures:previous.creatures},[contact,kill],frames).length===0,'still live rejected');
 assert(capture(previous,snapshot,[{...contact,result:'miss',hpDamage:0},kill],frames).length===0,'miss rejected');
 const burn={...contact,kind:'elementDamage',element:'fire',actorId:1};const b=capture(previous,snapshot,[burn,kill],frames);
 assert(b.length===1&&b[0].direction===null,'burn no invented hit direction');
 for(const reduced of [false,true])for(let age=0;age<=72;age++){
  const s=sample(q[0],age,{reduced});assert(s.deathFade>=0&&s.deathFade<=1,'bounded fade');assert(s.visible===(age<60),'bounded corpse');assert(s.finished===(age>=60),'completion');assert(s.frame.attackId===null,'terminal no attack');assert(s.tilt.roll>=0,'away from hit');
  if(age===0)assert(s.tilt.roll===0&&s.deathFade===0,'continuous first frame');
 }
 return {samples:146};
}
test('fatal joins and bounded collapse are independent of simulation time',()=>{console.log('G15_B10_POSES '+JSON.stringify(verify(captureBridgeboundDeaths,sampleBridgeboundDeath,(v,m)=>assert.ok(v,m))));});
