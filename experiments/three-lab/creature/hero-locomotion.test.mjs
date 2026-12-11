import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleHeroLocomotion as sample} from './animation/hero-locomotion.mjs';
import {sampleAnimationDirector} from './animation/director.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {gaitSample} from '../motion.mjs';
import {stepFeet} from '../ik.mjs';
const frame=(time,extra={})=>({time,gait:{x:0,y:0,t:time,phase:0,moving:false},...extra});
test('idle uses the original breathing clock and no added stride',()=>{
 let state=null;
 for(let i=0;i<1200;i++){
  const time=i/120,a=sample(state,frame(time));state=a.state;
  assert.equal(a.pose.y,.45*Math.sin(time*2.4));assert.equal(a.pose.move,0);assert.equal(a.pose.stride,0);
 }
});
test('observed fixed-step start/stop motion blends continuously using actual gait samples',()=>{
 let state=null,gait=null,x=500,last=0,max=0;
 for(let i=0;i<2400;i++){
  const t=i/120;
  if(i>=60&&i<900||i>=1200&&i<1800)x+=.5;
  gait=gaitSample(gait,x,500,t,'player');
  const a=sample(state,{time:t,gait,bounce:gait.lift*.45});state=a.state;
  assert.ok(Math.abs(a.pose.y-last)<.35);assert.ok(a.pose.move>=0&&a.pose.move<=1);
  assert.ok(a.pose.y>=-4&&a.pose.y<=6);last=a.pose.y;max=Math.max(max,a.pose.move);
 }
 assert.ok(max>.999);assert.ok(state.move<1e-8);
});
test('combat attenuation never increases base motion or introduces an attack event',()=>{
 const a=sample(null,frame(.5)),b=sample(a.state,frame(.51));
 for(const load of [0,.25,.5,1,2]){
  const c=sample(a.state,frame(.51,{combatLoad:load}));
  assert.ok(Math.abs(c.pose.y)<=Math.abs(b.pose.y)+1e-12);
  assert.equal(c.pose.move,b.pose.move);assert.equal(c.pose.stride,b.pose.stride);
 }
 assert.ok(Math.abs(sample(a.state,frame(.51,{combatLoad:1})).pose.y-b.pose.y*.4)<1e-12);
});
test('pause, duplicate frame, gap, reset, invalid input and reduced motion are bounded',()=>{
 const a=sample(null,frame(1)),b=sample(a.state,frame(1.01));
 assert.deepEqual(sample(b.state,frame(1.01,{combatLoad:1})).pose,b.pose);
 const c=sample(b.state,frame(1.02,{paused:true}));assert.deepEqual(c.pose,b.pose);
 assert.deepEqual(sample(c.state,frame(1.03)).pose,b.pose);
 assert.equal(sample(b.state,frame(1.02,{neutral:true})).pose.y,0);
 assert.equal(sample(b.state,frame(1.02,{gait:null})).state,null);
 for(const time of [.5,2])assert.equal(sample(b.state,frame(time)).pose.move,0);
 const jump=sample(b.state,frame(1.02,{gait:{x:1000,y:0,t:1.02,phase:300,moving:true}}));
 assert.equal(jump.pose.move,0);assert.equal(jump.pose.stride,0);
});
test('stationary feet unchanged through breathing and combat attenuation',()=>{
 let gait=null,previous=null,feet=null,initial;
 for(let i=0;i<720;i++){
  const t=i/120;gait=gaitSample(gait,500,500,t,'player');
  const a=sample(previous,{time:t,gait,combatLoad:i%120<30?1:0});previous=a.state;
  feet=stepFeet(feet,{x:500,z:500,heading:0,scale:1,t,count:6,world:1000});
  initial??=feet.feet;assert.deepEqual(feet.feet,initial);
 }
});
test('director hero bob opt-in preserves accepted attack, turning, aim and hit layers',()=>{
 let a=null,b=null;
 for(let i=0;i<60;i++){
  const time=i/60,gait={x:i,y:0,t:time,phase:i*.2,moving:i>0},attacks=[{id:1,weapon:'bioelectricHorn',releasedAt:0,phase:'follow-through',heading:Math.PI/2,progress:i/60}];
  const input={time,gait,heading:.2,bounce:1.4,gaitRoll:.03,attacks,progression:{bioelectricHorn:3}};
  const legacy=sampleAnimationDirector(a,input),pilot=sampleAnimationDirector(b,{...input,heroLocomotion:true});a=legacy.state;b=pilot.state;
  assert.deepEqual(pilot.pose.attacks,legacy.pose.attacks);assert.deepEqual(pilot.pose.cues,legacy.pose.cues);
  assert.equal(pilot.pose.body.pitch,legacy.pose.body.pitch);assert.equal(pilot.pose.body.roll,legacy.pose.body.roll);
  assert.equal(pilot.pose.heading,legacy.pose.heading);assert.ok(Number.isFinite(pilot.pose.heroLocomotion.y));
 }
});
test('director preserves actual hit reactions and held poses across pilot toggle and reduced motion',()=>{
 const input={time:1,gait:{x:0,y:0,t:1,phase:0,moving:false},heading:.4,
  hit:{id:7,target:-1,born:1,amount:10,dx:1,dy:0,kind:'contact'},attacks:[],progression:{}};
 const a=sampleAnimationDirector(null,input),b=sampleAnimationDirector(null,{...input,heroLocomotion:true});
 assert.equal(a.pose.hitId,b.pose.hitId);assert.equal(a.pose.hitWeight,b.pose.hitWeight);
 assert.equal(a.pose.body.pitch,b.pose.body.pitch);assert.equal(a.pose.body.roll,b.pose.body.roll);
 const held=sampleAnimationDirector(b.state,{...input,heroLocomotion:true,paused:true});
 assert.deepEqual(held.pose,b.pose);
 const off=sampleAnimationDirector(held.state,{...input,paused:true});
 assert.equal(off.pose.heroLocomotion,undefined);
 const reduced=sampleAnimationDirector(held.state,{...input,heroLocomotion:true,paused:true,reduced:true});
 assert.equal(reduced.pose.body.y,0);assert.equal(reduced.pose.heroLocomotion.y,0);
});
test('presentation hero locomotion is opt-in; reduced motion remains neutral',()=>{
 const input={time:.5,dt:1/60,heading:0,gait:{x:0,y:0,t:.5,phase:0,moving:false},progression:{},animation:{attacks:[]}};
 const legacy=samplePlayerPresentation(null,input),pilot=samplePlayerPresentation(null,{...input,animation:{...input.animation,heroLocomotion:true}});
 assert.equal(legacy.animation.heroLocomotion,undefined);assert.ok(pilot.animation.heroLocomotion);
 const reduced=samplePlayerPresentation(pilot.state,{...input,reduced:true,animation:{...input.animation,heroLocomotion:true}});
 assert.equal(reduced.animation.heroLocomotion.y,0);
});
