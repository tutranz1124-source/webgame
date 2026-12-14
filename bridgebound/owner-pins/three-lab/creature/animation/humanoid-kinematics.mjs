// G14B1: two-leg humanoid kinematic study. Root-local +Y up/+Z forward.
// Pair order RIGHT (+X), LEFT (-X). No mesh, root or simulation writes.
// Host supplies posed hip/shoulder anchors and explicit attack hand targets.
import {stepFeet,footLocal,solveTwoLink} from '../../ik.mjs';
const bound=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(vec);
const length=v=>Number.isFinite(v)&&v>=8&&v<=30;
const freeze=Object.freeze;
// Editable PROVISIONAL dimensions, not C's approved art contract.
export const HUMANOID_STUDY=freeze({halfWidth:7,forward:1,thigh:15,shin:15,upperArm:13,forearm:13,armHang:21,armSwing:3.5,footHeight:0});
function checkProfile(p){
 if(!p||!Number.isFinite(p.halfWidth)||p.halfWidth<4||p.halfWidth>12||!Number.isFinite(p.forward)||Math.abs(p.forward)>4||
 ![p.thigh,p.shin,p.upperArm,p.forearm,p.armHang].every(length)||!Number.isFinite(p.armSwing)||p.armSwing<0||p.armSwing>6||!Number.isFinite(p.footHeight??0)||(p.footHeight??0)<0||(p.footHeight??0)>5)throw new RangeError('Invalid humanoid study dimensions');
}
const freezeVec=v=>freeze(v.slice());
const solve=(root,target,pole,upper,lower)=>{
 const q=solveTwoLink(root,target,pole,upper,lower,1.12);
 return freeze({root:freezeVec(root),joint:freezeVec(q.knee),end:freezeVec(q.foot),target:freezeVec(target),stretch:q.stretch,clamped:q.clamped});
};
/** Null hand target = relaxed idle/gait; explicit target = existing presentation
 * endpoint, never a damage position. Unreachable targets are reported.
 * Gait swing is observed from gaitSample, no new oscillator or clock. */
export function sampleHumanoidKinematics(previous,input={}){
 const {x,z,heading,scale=1,time,world=Infinity,hips,shoulders,handTargets=[null,null],profile=HUMANOID_STUDY,
  restHands=null,elbowPoles=null,gait,stance,combatLoad=0,speed=0,reduced=false,terminal=false,paused=false,reset=false,footSolver=stepFeet}=input;
 checkProfile(profile);
 if(typeof footSolver!=='function')throw new RangeError('Invalid foot solver');
 if(![x,z,heading,scale,time,speed].every(Number.isFinite)||scale<=0||time<0||speed<0||!(world>0)||
 !pair(hips)||!pair(shoulders)||(restHands!==null&&!pair(restHands))||(elbowPoles!==null&&!pair(elbowPoles))||!Array.isArray(handTargets)||handTargets.length!==2||handTargets.some(v=>v!==null&&!vec(v)))throw new RangeError('Invalid humanoid pose input');
 const old=reset||!previous||previous.terminal&&!terminal?null:previous,muted=reduced||terminal;
 let feet;
 if(terminal&&old?.feet){
  feet={...old.feet,t:time,x,z,heading,scale,group:null,feet:old.feet.feet.map(f=>({...f,y:0,step:null}))};
 }else if(paused&&!muted&&old?.feet&&time===old.feet.t&&x===old.feet.x&&z===old.feet.z&&heading===old.feet.heading&&scale===old.feet.scale){
  feet=old.feet;
 }else{
  feet=footSolver(old?.feet,{x,z,heading,scale,t:time,count:2,speed:bound(speed,0,5),world,reduced:muted,
   stance:muted?null:stance,biped:{halfWidth:profile.halfWidth,forward:profile.forward}});
 }
 const load=bound(combatLoad,0,1);
 const swing=muted||!gait?.moving?0:bound(gait.swing,-1,1)*profile.armSwing*(1-.65*load);
 const legs=hips.map((hip,i)=>solve(hip,footLocal({...feet.feet[i],y:feet.feet[i].y+(profile.footHeight??0)*scale},x,z,heading,scale),[i?-.18:.18,0,1],profile.thigh,profile.shin));
 const arms=shoulders.map((shoulder,i)=>{
  const side=i?-1:1;
  const rest=restHands?.[i]??[shoulder[0]+side*3,shoulder[1]-profile.armHang,shoulder[2]];
  const target=handTargets[i]??[rest[0],rest[1],rest[2]+side*swing];
  return solve(shoulder,target,elbowPoles?.[i]??[side*.65,-.15,-1],profile.upperArm,profile.forearm);
 });
 return {state:{feet,terminal:!!terminal},pose:freeze({legs:freeze(legs),arms:freeze(arms),unreachable:legs.filter(a=>a.clamped).length+arms.filter(a=>a.clamped).length})};
}
