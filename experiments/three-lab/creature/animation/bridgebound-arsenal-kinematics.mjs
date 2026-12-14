// Fixed-length grip solve for A29 intent; no gameplay or art authority.
import {feelFirstLocomotion,feelFirstFootprint} from './bridgebound-feel-first.mjs';
import {sampleRenaissanceMotion,renaissanceFocus,renaissanceFootSolver,validRenaissanceBounds,sampleRenaissanceChain} from './bridgebound-renaissance-motion.mjs';
import {solveTwoLink} from '../../ik.mjs';
import {sampleArsenalGripIntent} from './bridgebound-arsenal-pose.mjs';
import {sampleHumanoidPosture} from './humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './humanoid-kinematics.mjs';
import {sampleWarriorLocomotion} from './bridgebound-warrior-locomotion.mjs';
import {stepWarriorFeet} from './bridgebound-warrior-footwork.mjs';
import {sampleBridgeboundReaction} from './bridgebound-reactions.mjs';
const vec=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k);
const length=v=>Math.hypot(...v),dist=(a,b)=>length(sub(a,b));
const gaps={warhammer:9,spear:14};
const ids=['dualBlades','claws','warhammer','chainWhip','spear'];
function rotateY(q){const [x,y,z,w]=q;return [2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)];}
// Project a rigid pair by a COMMON translation, preserving axis, spacing
// and both orientations. Midpoint of equal-radius feasible centers is a
// constructive feasible seed; binary search toward requested grip.
export function solveArsenalGrips(intent,posture,{offset=[0,0,0]}={}){
 const id=intent?.weaponId,p=posture?.profile,s=posture?.shoulders,poles=posture?.elbowPoles;
 if(!ids.includes(id)||!vec(offset)||!Array.isArray(s)||s.length!==2||!s.every(v=>vec(v))||
 !Array.isArray(poles)||poles.length!==2||!poles.every(v=>vec(v))||
 ![p?.upperArm,p?.forearm].every(x=>Number.isFinite(x)&&x>=8&&x<=30))return null;
 const desired=['right','left'].map(hand=>intent.targetSockets?.[hand]);
 if(!desired.every(x=>vec(x?.position)&&vec(x?.quaternion,4)&&Math.abs(length(x.quaternion)-1)<1e-5))return null;
 const targets=desired.map(x=>add(x.position,offset)),gap=gaps[id],radius=p.upperArm+p.forearm-.02,minimum=Math.abs(p.upperArm-p.forearm)+.002;
 let corrected=targets;
 if(gap){
  const axis=rotateY(desired[0].quaternion),delta=mul(axis,gap);
  if(dist(add(targets[0],delta),targets[1])>1e-5)return null;
  // A right-hand center must lie inside both shoulder reach balls.
  const c0=s[0],c1=sub(s[1],delta),mid=mul(add(c0,c1),.5);
  if(dist(c0,c1)>2*radius)return null;
  const feasible=v=>dist(v,c0)<=radius&&dist(v,c1)<=radius;
  let right=targets[0];
  if(!feasible(right)){
   let lo=0,hi=1;
   for(let i=0;i<40;i++){const t=(lo+hi)/2,v=add(mid,mul(sub(right,mid),t));if(feasible(v))lo=t;else hi=t;}
   right=add(mid,mul(sub(right,mid),lo));
  }
  corrected=[right,add(right,delta)];
 }else corrected=targets.map((v,i)=>{
  const d=sub(v,s[i]),n=length(d);
  if(n>radius)return add(s[i],mul(d,radius/n));
  if(n<minimum)return add(s[i],mul(n>1e-9?d:[0,-1,0],minimum/(n>1e-9?n:1)));
  return v;
 });
 if(corrected.some((v,i)=>dist(v,s[i])<minimum||dist(v,s[i])>radius+1e-8))return null;
 const arms=corrected.map((v,i)=>{
  const q=solveTwoLink(s[i],v,poles[i],p.upperArm,p.forearm,1);
  return {root:[...s[i]],joint:q.knee,end:q.foot,target:[...v],stretch:q.stretch,clamped:q.clamped};
 });
 if(arms.some(a=>a.clamped||dist(a.end,a.target)>1e-5))return null;
 const sockets=Object.fromEntries(['right','left'].map((hand,i)=>[hand,{position:[...arms[i].end],quaternion:[...desired[i].quaternion]}]));
 if(gap&&dist(add(sockets.right.position,mul(rotateY(sockets.right.quaternion),gap)),sockets.left.position)>1e-5)return null;
 return {arms,sockets,correction:Math.max(...corrected.map((v,i)=>dist(v,targets[i]))),rigidGap:gap??null};
}
// Exact rank-one intent -> observed movement -> posed shoulders -> coupled
// fixed-length arms and existing bounded feet. C still owns wrist roll,
// geometry and actual clearance; orientation is the requested art basis.
export function sampleArsenalKinematics(previous,{snapshot,roster,rules,joints,anchors,idleHeading=0,reduced=false,reactionState=null,scale=1,world=Infinity,skillChoreography=false,renaissanceMotion=false,g16SkillVariants=null,feelFirst=false}={}){
 const intent=sampleArsenalGripIntent(snapshot,roster,{idleHeading,reduced,skillChoreography,gripRefinement:renaissanceMotion,g16SkillVariants,feelFirst});
 if(typeof renaissanceMotion!=='boolean'||renaissanceMotion&&!validRenaissanceBounds(snapshot?.bounds)||!intent||rules?.mode!=='bridgebound'||rules.version!==1||!Number.isFinite(rules.tickSeconds)||rules.tickSeconds<=0||!Number.isFinite(scale)||scale<=0)return null;
 const {runId,tick,weaponId}=intent,{x,y:z}=snapshot.player.position;
 const old=previous?.runId===runId&&previous.weaponId===weaponId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 if(old&&(Boolean(old.renaissanceMotion)!==renaissanceMotion||Boolean(old.feelFirst)!==feelFirst))return null;
 const key=JSON.stringify([intent,reduced,scale,world,joints,anchors,reactionState,renaissanceMotion,feelFirst]);
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const motionArgs={runId,tick,x,z,heading:intent.heading,attack:snapshot.player.attack,reduced};
 const focus=renaissanceMotion&&!snapshot.player.attack?renaissanceFocus(snapshot,old?.motion?.frame?.focusId):null;
 const motion=renaissanceMotion?sampleRenaissanceMotion(old?.motion,{...motionArgs,focus}):sampleWarriorLocomotion(old?.motion,motionArgs);
 if(!motion)return null;
 const m=motion.frame,guard=intent.phase==='guard',gain=reduced?0:1;
 const stride=guard?Math.min(1,m.motionWeight)*gain:0;
 const authored=feelFirst?feelFirstLocomotion(weaponId,m,{free:intent.feelBody.free,reduced,feet:old?.kinematics?.feet}):null;
 const offset=[0,-.3*stride,.55*stride];
 const reaction=sampleBridgeboundReaction(reactionState,{runId,tick,actorId:0,heading:m.heading,reduced,committed:!guard&&intent.phase!=='recovery',feelFirst,weaponId});
 // Protect all committed contact frames from new reaction/stride offsets.
 const react=intent.contact?null:reaction;
 const posture=sampleHumanoidPosture({joints,anchors,...(authored?{shoulderDeltas:authored.shoulderDeltas}:{}),body:{y:m.bodyY+(react?.bodyY??0)+(authored?.bodyY??0)+(intent.feelBody?.bodyY??0),pitch:intent.bodyPitch+m.pitch+(react?.pitch??0)+(authored?.pitch??0)+(intent.feelBody?.pitch??0),roll:m.roll+(react?.roll??0)+(authored?.roll??0)+(intent.feelBody?.roll??0),scale:[1,1,1]}});
 const grip=solveArsenalGrips(intent,posture,{offset});if(!grip)return null;
 const solved=sampleHumanoidKinematics(old?.kinematics,{...posture,x,z,heading:m.heading,scale,time:tick*rules.tickSeconds,world,speed:m.speed,stance:m.stance,reduced,paused:snapshot.paused===true,handTargets:grip.arms.map(a=>a.end),footSolver:renaissanceMotion?renaissanceFootSolver(snapshot.bounds,{committed:!guard,feelFootprint:feelFirst?feelFirstFootprint(weaponId):null}):stepWarriorFeet});
 const chain=renaissanceMotion&&weaponId==='chainWhip'?sampleRenaissanceChain(old?.chain,intent.chainPoints,{motion:m,attack:snapshot.player.attack,tick,reduced}):null;
 if(renaissanceMotion&&weaponId==='chainWhip'&&!chain)return null;
 const frame={...intent,...(chain?{chainPoints:chain.points}:{}),heading:m.heading,body:posture.body,arms:grip.arms,legs:solved.pose.legs,sockets:grip.sockets,gripCorrection:grip.correction,rigidGap:grip.rigidGap,
  locomotion:m,...(authored?{feelFirst:authored}:{}),reactionEventId:react?.eventId??null,unreachable:solved.pose.legs.filter(a=>a.clamped).length};
 const state={runId,tick,weaponId,key,motion:motion.state,kinematics:solved.state,frame,...(renaissanceMotion?{renaissanceMotion:true}:{}),...(feelFirst?{feelFirst:true}:{}),...(chain?{chain:chain.state}:{})};
 return {state,frame};
}
