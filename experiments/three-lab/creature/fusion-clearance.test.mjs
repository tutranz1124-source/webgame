import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMutationAttachments} from './mutation-attachment.mjs';
import {playerAttackPose} from './player-attack-pose.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';
import {handFloorClearance,samplePlayerPresentation} from './creature-presentation.mjs';
const fusion={fused:false,center:[-10,20,-1]};
const sample=(previous,time,progression,extra={})=>{
 const attack=playerAttackPose(progression,extra.cues??{});
 return sampleMutationAttachments(previous,{time,attack,arms:attack.arms,fusion,slobberRank:progression.slobber??0,...extra});
};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
const vec=(a,b)=>a.forEach((v,i)=>near(v,b[i]));
const socket=a=>[a.end[0],a.end[1]+a.handRadius*.85,a.end[2]];
test('one rank track preserves Slobber hand radius and socket through rapid upgrades',()=>{
 const body={y:0,pitch:0,roll:0,scale:[1,1,1]},extra={body,smoothHandRadius:true};
 const a=sample(null,1,{slobber:2},extra),b=sample(a.state,1.02,{slobber:3},extra);
 near(a.arms[1].handRadius,b.arms[1].handRadius);vec(a.glandPosition,b.glandPosition);
 const c=sample(b.state,1.1,{slobber:3},extra),d=sample(b.state,1.1,{slobber:4},extra);
 near(c.arms[1].handRadius,d.arms[1].handRadius);vec(c.glandPosition,d.glandPosition);
 const e=sample(d.state,1.29,{slobber:4},extra);near(e.arms[1].handRadius,8.8);
 assert.deepEqual(e.glandPosition,socket(e.arms[1]));
});
test('actual interpolated gland ellipsoid clears compressed floor pose during migration',()=>{
 const body={y:-5,pitch:.42,roll:-.32,scale:[1.1,.54,1.08]};
 const initial=sample(null,1,{spit:3},{cues:{spitCharge:1}});
 let old=initial.state,seenPenetration=false;
 for(let i=0;i<=68;i++){
  const time=1.02+i*.01,attack=playerAttackPose({slobber:3},{slapReach:1,slapWorldHeading:Math.PI/2});
  const arms=attack.arms.map(a=>({...a,end:[a.end[0],1,a.end[2]]}));
  const raw=sampleMutationAttachments(old,{time,attack,arms,fusion,slobberRank:3});
  if(ellipsoidFloorLift(raw.glandPosition,raw.glandScale,body).bottom<-.01)seenPenetration=true;
  const p=sampleMutationAttachments(old,{time,attack,arms,fusion,slobberRank:3,body,smoothHandRadius:true});
  assert.ok(ellipsoidFloorLift(p.glandPosition,p.glandScale,body).bottom>=-1e-7);
  assert.ok(p.arms.every(a=>handFloorClearance(a,body).lift<1e-7));
  assert.deepEqual(p.glandPosition,p.tethers.gland.points[2]);assert.deepEqual(p.arms[1].start,arms[1].start);
  if(p.progress===1){assert.deepEqual(socket(p.arms[1]),p.glandPosition);assert.deepEqual(p.tethers.gland.points[0],p.arms[1].end);}
  old=p.state;
 }
 assert.ok(seenPenetration);
});
test('clearance preserves clocks, rank dimensions and input objects',()=>{
 const body=Object.freeze({y:-2,pitch:.26,roll:-.27,scale:Object.freeze([1.1,.54,1.08])});
 const attack=playerAttackPose({slobber:5}),arms=attack.arms.map(a=>({...a,end:[a.end[0],1,a.end[2]]})),before=JSON.stringify({attack,arms});
 const a=sampleMutationAttachments(null,{time:1,attack,arms,fusion,slobberRank:5});
 const b=sampleMutationAttachments(null,{time:1,attack,arms,fusion,slobberRank:5,body,smoothHandRadius:true});
 assert.deepEqual(a.state,b.state);assert.equal(a.progress,b.progress);assert.deepEqual(a.glandScale,b.glandScale);
 assert.equal(JSON.stringify({attack,arms}),before);
 assert.ok(ellipsoidFloorLift(b.glandPosition,b.glandScale,body).bottom>=-1e-7);
 assert.deepEqual(b.glandPosition,socket(b.arms[1]));
});
test('actual presentation clears final gland in moving fusion, rank change and defeat',()=>{
 const initial={time:1,heading:0,progression:{spit:3,slappy:3,level:4},animation:{attacks:[]}};
 let p=samplePlayerPresentation(null,initial);
 for(let i=0;i<=90;i++){
  const time=1.02+i/60,rank=i<20?1:i<40?2:5;
  const frame={...initial,time,dt:1/60,heading:Math.sin(i*.2),bounce:-4,gait:{moving:true},gaitRoll:-.12,progression:{slobber:rank,level:5+rank},animation:{attacks:[{id:1,weapon:'slobber',phase:'active',progress:0,releasedAt:time,heading:Math.PI/2}]}};
  p=samplePlayerPresentation(p.state,frame);
  assert.ok(ellipsoidFloorLift(p.glandPosition,p.attack.gland.scale,p.body).bottom>=-1e-7);
  assert.deepEqual(p.glandPosition,p.attachment.tethers.gland.points[2]);
  assert.ok(p.arms.every(a=>handFloorClearance(a,p.body).lift<1e-7));
 }
 for(let i=0;i<13;i++){
  p=samplePlayerPresentation(p.state,{...initial,time:2.52,dt:.1,progression:{slobber:5,level:10},defeated:true,fatalImpact:{target:-1,dead:true,dx:1,dy:0}});
  assert.ok(ellipsoidFloorLift(p.glandPosition,p.attack.gland.scale,p.body).bottom>=-1e-7);
  assert.deepEqual(socket(p.arms[1]),p.glandPosition);
 }
});
