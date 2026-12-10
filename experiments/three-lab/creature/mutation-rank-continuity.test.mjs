import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMutationAttachments as sample} from './mutation-attachment.mjs';
import {playerAttackPose} from './player-attack-pose.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
const at=(old,time,rank,cues={},extra={})=>{
 const attack=playerAttackPose({slobber:rank},cues,0);
 return sample(old,{time,attack,arms:attack.arms,fusion:{fused:false,center:[-10,20,-1]},slobberRank:rank,...extra});
};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
const vec=(a,b)=>a.forEach((x,i)=>near(x,b[i]));
test('settled Slobber rank transition keeps dimensions continuous and finishes at actual target',()=>{
 const a=at(null,1,2),b=at(a.state,1.02,3);
 vec(a.glandScale,b.glandScale);assert.equal(b.progress,1);
 const c=at(b.state,1.11,3),d=at(c.state,1.21,3);
 near(c.glandScale[0],a.glandScale[0]+.175);vec(d.glandScale,at(null,1.21,3).glandScale);
 assert.deepEqual(d.tethers.gland.points[2],d.glandPosition);
});
test('rapid rank retarget is continuous and recoil remains immediate',()=>{
 const a=at(null,1,2),b=at(a.state,1.02,3),c=at(b.state,1.08,3),d=at(b.state,1.08,4);
 vec(c.glandScale,d.glandScale);
 const strike=at(d.state,1.08,4,{slapReach:1,slapWorldHeading:0});
 near(strike.glandScale[2]-d.glandScale[2],2.2);assert.equal(strike.state.rankTrack,d.state.rankTrack);
 assert.deepEqual(strike.glandPosition,strike.tethers.gland.points[2]);
});
test('rank upgrade during existing migration preserves exact scale at same time',()=>{
 const attack=playerAttackPose({spit:3}),a=sample(null,{time:1,attack,arms:attack.arms,fusion:{fused:false,center:[-10,20,-1]},slobberRank:0});
 const b=at(a.state,1.02,2),c=at(b.state,1.16,2),d=at(c.state,1.16,3);
 assert.equal(b.progress,0);assert.equal(c.progress,d.progress);vec(c.glandScale,d.glandScale);
 assert.deepEqual(d.tethers.gland.points[2],d.glandPosition);
});
test('reset reduced quiet gap or consumed rank cannot retain outdated size track',()=>{
 const a=at(null,1,2),b=at(a.state,1.02,3);
 for(const extra of [{reset:true},{reduced:true},{defeated:true}]){
  const c=at(b.state,1.04,3,{},extra);vec(c.glandScale,at(null,1.04,3).glandScale);
 }
 vec(at(b.state,2,3).glandScale,at(null,2,3).glandScale);
 const gone=at(b.state,1.04,0);assert.equal(gone.tethers.gland.visible,false);assert.equal(gone.state.rankTrack,undefined);
 const back=at(gone.state,1.05,3);assert.equal(back.progress,1);vec(back.glandScale,at(null,1.05,3).glandScale);
});
test('live presentation feeds rank continuity while legacy route remains immediate',()=>{
 const input={time:1,heading:0,progression:{slobber:2,level:2},animation:{attacks:[]}};
 const a=samplePlayerPresentation(null,input),frame={...input,time:1.02,progression:{slobber:3,level:3}};
 const b=samplePlayerPresentation(a.state,frame),c=samplePlayerPresentation(null,frame);
 vec(b.attachment.glandScale,a.attachment.glandScale);assert.ok(c.attachment.glandScale[0]>b.attachment.glandScale[0]);
 const legacy=samplePlayerPresentation(a.state,{...frame,animation:undefined});
 assert.equal(legacy.attachment.state.rankTrack,undefined);
 assert.deepEqual(b.attachment.tethers.gland.points[2],b.glandPosition);
});
