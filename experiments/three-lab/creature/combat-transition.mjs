import {enemyPersonality} from './enemy-personality.mjs';
import {applyEnemyChoreography} from './animation/enemy-choreography.mjs';
// G03.B11 — bounded cosmetic transitions; no authoritative phase or clock changes.
export function mixPose(from,to,weight){
 const mix=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*weight:b;
 const out={};
 for(const key of Object.keys(to)){
  const a=from?.[key],b=to[key];
  out[key]=Array.isArray(b)?b.map((v,i)=>mix(a?.[i],v)):mix(a,b);
 }
 return out;
}

export function sampleEnemyTransition(previous,input={}){
 const {kind='enemy',act={},gait={},reduced=false,reset=false}=input;
 const time=Number.isFinite(input.time)?input.time:0;
 const target=enemyPersonality(kind,act,gait,reduced);
 const phase=act.phase||'approach',moving=!!gait.moving;
 const key=phase+':'+moving;
 const bypass=reset||reduced||act.emerging||!previous||previous.kind!==kind||time<previous.time||time-previous.time>.25||previous.bypass;
 let from=null,start=time,duration=0;
 if(!bypass){
  if(previous.key!==key){
   from=previous.basePose??previous.pose;start=time;
   // A tell must not be delayed significantly by a cosmetic crossfade.
   duration=phase==='charge'?.055:phase==='windup'?.075:.12;
  }else if(previous.from&&time<previous.start+previous.duration){
   from=previous.from;start=previous.start;duration=previous.duration;
  }
 }
 const u=duration?Math.max(0,Math.min(1,(time-start)/duration)):1;
 const weight=u*u*(3-2*u);
 const basePose=from?mixPose(from,target,weight):target;
 // Apply accepted accents after the legacy crossfade so an ended or replaced
 // receipt cannot leak its accent into another attack or approach phase.
 const pose=applyEnemyChoreography(basePose,{kind,act,time,reduced});
 return {pose,state:{kind,key,time,pose,...(pose!==basePose?{basePose}:{}),from:u<1?from:null,start,duration,bypass:!!(reduced||act.emerging)}};
}

export function blendDeathEntry(origin,body,arms,elapsed){
 // Only transforms are blended. Weapon visibility, damage cues and tension stay authoritative.
 const u=Math.max(0,Math.min(1,elapsed/.16)),w=u*u*(3-2*u);
 if(!origin||u>=1)return {body,arms};
 const mixedBody=mixPose(origin.body,body,w);
 const mixedArms=arms.map((arm,i)=>{
  const old=origin.arms[i],mixed=mixPose(old,arm,w);
  return {...arm,start:arm.start,middle:mixed.middle,end:mixed.end};
 });
 return {body:mixedBody,arms:mixedArms};
}
