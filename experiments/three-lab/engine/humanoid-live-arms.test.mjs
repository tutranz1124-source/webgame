import test from 'node:test';
import assert from 'node:assert/strict';
import {humanoidLiveArmsEnabled,selectHumanoidLiveArms,articulatedArmAnchors} from './humanoid-live-arms.mjs';
const visual={arms:[{handRadius:4,tension:.2},{handRadius:7,tension:.8}],attack:{gland:{visible:false}}};
const frame={body:{y:16,pitch:0,roll:0,scale:[1,1,1]},combat:{requested:true,accepted:[{id:1,weapon:'bioelectricHorn'}],bodyArms:[{start:[-10,32,0],middle:[-17,22,1],end:[-15,11,4]},{start:[10,32,0],middle:[17,22,1],end:[15,21,12]}]}};
test('explicit gated articulated arms preserve side, radius, tension and exact elbow/wrist',()=>{
 const p=new URLSearchParams('humanoidLiveArms=1');assert.equal(humanoidLiveArmsEnabled(p,true,true),true);
 for(const pair of [[false,true],[true,false],[false,false]])assert.equal(humanoidLiveArmsEnabled(p,...pair),false);
 assert.equal(humanoidLiveArmsEnabled(new URLSearchParams(),true,true),false);
 const before=JSON.stringify({frame,visual}),q=selectHumanoidLiveArms(frame,visual);assert.equal(q.mode,'articulated');assert.equal(q.arms[1].handRadius,7);assert.equal(q.arms[1].tension,.8);assert.deepEqual(articulatedArmAnchors(q.arms[1]),[[10,32,0],[17,22,1],[16,21.5,6.5],[15,21,12]]);assert.equal(JSON.stringify({frame,visual}),before);
});
test('attachment, terminal, invalid target, clamped arm and floor failure retain both legacy arms',()=>{
 assert.equal(selectHumanoidLiveArms({...frame,terminal:true},visual).reason,'terminal');
 assert.equal(selectHumanoidLiveArms({...frame,combat:{...frame.combat,attachmentBlocked:true}},visual).reason,'attachment');
 assert.equal(selectHumanoidLiveArms(frame,{...visual,attack:{gland:{visible:true,attachment:'dominant-hand'}}}).reason,'attachment');
 assert.equal(selectHumanoidLiveArms({...frame,combat:{...frame.combat,targetMiss:true}},visual).reason,'target-miss');
 const modify=a=>({...frame,combat:{...frame.combat,bodyArms:[frame.combat.bodyArms[0],{...frame.combat.bodyArms[1],...a}]}});
 assert.equal(selectHumanoidLiveArms(modify({clamped:true}),visual).reason,'arm-unreachable');
 assert.equal(selectHumanoidLiveArms(modify({end:[15,-12,4]}),visual).reason,'hand-floor');
 assert.equal(selectHumanoidLiveArms(modify({end:[15,NaN,4]}),visual).reason,'arm-unreachable');
 assert.equal(selectHumanoidLiveArms(null,visual).reason,'missing-pose');
 assert.equal(selectHumanoidLiveArms({...frame,reduced:true},visual).mode,'articulated');
});
