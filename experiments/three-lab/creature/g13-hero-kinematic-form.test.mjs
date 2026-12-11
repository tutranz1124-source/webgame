import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {anatomyProfile,fleshMotion} from '../anatomy.mjs';
import {gaitSample} from '../motion.mjs';
import {stepFeet,footLocal,solveTwoLink} from '../ik.mjs';
import {createCreatureController} from './controller.mjs';
import {createSocketSampler} from './sockets.mjs';
import {samplePlayerPresentation,handFloorClearance} from './creature-presentation.mjs';
import {ellipsoidFloorLift} from './organ-clearance.mjs';

// Reproduce D17's body/anchor/IK transform order without mounting the game.
// Authored snapshots exercise presentation only, not simulated combat.
const core=anatomyProfile('player').core,center=[0,24,0];
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const distance=(a,b)=>Math.hypot(...sub(a,b));
const vec=v=>assert.ok(v.every(Number.isFinite));
const close=(a,b,eps=1e-8)=>assert.ok(distance(a,b)<=eps,JSON.stringify({a,b}));
const names=['hipFrontRight','hipFrontLeft','hipRearRight','hipRearLeft','armLeft','armRight'];
const base=new Map(names.map(n=>[n,createSocketSampler('player',n)(core,{inset:0}).position]));
function actor(form){return {form,controller:createCreatureController({heroDetail:true,heroForm:form,bodyDuration:.45}),pose:null,gait:null,feet:null};}
function frame(a,{time,x,z,heading,rank,spit=0,slobber=0,attacks=[],paused=false,reduced=false,defeated=false}){
 const progression={bioelectricHorn:rank,chitinBlades:rank,spit,slobber,speed:1};
 const sync=a.controller.sync(progression,time,{reduced:reduced||defeated});
 a.gait=gaitSample(a.gait,x,z,time,'player',reduced);
 const p=samplePlayerPresentation(a.pose,{time,dt:1/60,heading,progression,gait:a.gait,
  bounce:a.gait.lift*.70,gaitRoll:a.gait.sway*.035,reduced,defeated,
  animation:{attacks,paused,heroWeightTransfer:true,heroLocomotion:true,directChoreography:true},
  chitinResponse:{receipts:[]}});
 a.pose=p.state;
 const flesh=fleshMotion(time,0,p.animation.cues.spitCharge,p.animation.cues.spitRelease,reduced||defeated);
 const scale=core.map((v,i)=>v*sync.bodyVisual.scale[i]*p.attack.core[i]*(i===0?1+flesh.breath:i===1?1+flesh.jiggle:1));
 const delta=n=>sub(createSocketSampler('player',n,sync.surface.sculpt)(scale,{center,inset:0}).position,base.get(n));
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(0,p.body.y,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.body.pitch,0,p.body.roll)),new THREE.Vector3(...p.body.scale));
 a.feet=stepFeet(a.feet,{x,z,heading:p.heading,scale:1,t:time,count:4,speed:1,reduced:reduced||defeated,world:1800,stance:p.combatStyle.stance});
 const legs=a.feet.feet.map((f,i)=>{
  const side=i%2?-1:1,row=Math.floor(i/2);
  const hip=new THREE.Vector3(...add([side*6,17,5-row*8],delta(names[i]))).applyMatrix4(matrix).toArray();
  const target=footLocal(f,x,z,p.heading,1),ik=solveTwoLink(hip,target,[side,0,.15*(1-row)],15,16);
  for(const v of [hip,target,ik.knee,ik.foot])vec(v);
  assert.ok(ik.stretch>=1&&ik.stretch<=1.3);
  if(!ik.clamped)close(ik.foot,target);
  return {hip,target,ik};
 });
 const arms=p.arms.map((arm,i)=>{
  const start=add(arm.start,delta(names[4+i]));
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...start),new THREE.Vector3(...arm.middle),new THREE.Vector3(...arm.end));
  close(curve.getPoint(0).toArray(),start);close(curve.getPoint(1).toArray(),arm.end);
  return {start,curve};
 });
 return {p,legs,arms,feet:a.feet,delta};
}
test('classic and athletic final body sockets preserve identical planted targets across Horn release, motion and rank morph',()=>{
 const classic=actor('classic'),athletic=actor('athletic');
 let x=600,previous=null,changedRoot=false,active=false,steps=0;
 for(let i=0;i<=120;i++){
  const time=i/60,rank=i<30?1:i<70?3:5,moving=i>=45&&i<90;
  if(moving)x+=.65;
  const age=i>=70?i-70:i>=30?i-30:100;
  const attacks=age<=12?[{id:i>=70?2:1,weapon:'bioelectricHorn',releasedAt:(i>=70?70:30)/60,heading:Math.PI/2,phase:age===0?'active':'follow-through',progress:age/12}]:[];
  const input={time,x,z:600,heading:moving?.25:0,rank,attacks};
  const a=frame(classic,input),b=frame(athletic,input);
  assert.deepEqual(a.p.animation.attacks,b.p.animation.attacks);
  assert.deepEqual(a.p.body,b.p.body);assert.deepEqual(a.p.arms,b.p.arms);
  assert.deepEqual(a.feet,b.feet);
  assert.deepEqual(a.p.combatStyle.stance,b.p.combatStyle.stance);
  for(let k=0;k<4;k++){
   close(a.legs[k].target,b.legs[k].target);
   if(i<30){assert.equal(a.legs[k].ik.clamped,false);assert.equal(b.legs[k].ik.clamped,false);}
   changedRoot||=distance(a.legs[k].hip,b.legs[k].hip)>1e-4;
   if(previous&&!previous.feet[k].step&&!b.feet.feet[k].step)assert.deepEqual(b.feet.feet[k],previous.feet[k]);
  }
  for(let k=0;k<2;k++)close(a.arms[k].curve.getPoint(1).toArray(),b.arms[k].curve.getPoint(1).toArray());
  active||=b.p.heroWeightTransfer.load===1;
  steps+=b.feet.feet.filter(f=>f.step).length;previous=b.feet;
 }
 assert.ok(changedRoot&&active&&steps>0);
});
test('athletic Slobber migration preserves floor clearance and quantifies the shifted-root-only tether residual',()=>{
 const a=actor('athletic');let intermediate=0,peak=0;
 for(let i=0;i<=90;i++){
  const fused=i>=12,time=i/60,rank=i<45?1:3;
  const p=frame(a,{time,x:600,z:600,heading:0,rank,spit:fused?0:3,slobber:fused?3:0});
  for(const arm of p.p.arms)assert.ok(handFloorClearance(arm,p.p.body).bottom>=-1e-8);
  if(!fused)continue;
  assert.ok(ellipsoidFloorLift(p.p.glandPosition,p.p.attachment.glandScale,p.p.body).lift<1e-8);
  const u=p.p.attachment.progress,k=u*u*(3-2*u),arm=p.p.arms[1];
  const original=new THREE.QuadraticBezierCurve3(new THREE.Vector3(...arm.start),new THREE.Vector3(...arm.middle),new THREE.Vector3(...arm.end));
  const before=original.getPoint(k).toArray(),after=p.arms[1].curve.getPoint(k).toArray();
  const measured=distance(before,after)*k,expected=k*(1-k)**2*Math.hypot(...p.delta('armRight'));
  assert.ok(Math.abs(measured-expected)<1e-8);
  assert.ok(measured<=4/27*Math.hypot(...p.delta('armRight'))+1e-8);
  if(k>0&&k<1){intermediate++;peak=Math.max(peak,measured);}
  else assert.ok(measured<1e-8);
 }
 assert.ok(intermediate>0&&peak>0);
 console.log('Athletic dynamic tether residual (body-local units, not mesh clipping):',peak);
});
