// G15B18: bounded stance anchors for B17 gait, relative to caller-owned neutral feet.
// Does not solve IK, alter B12 root/yaw, or guarantee mesh clearance.
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const world=(v,root,yaw)=>[root[0]+Math.cos(yaw)*v[0]+Math.sin(yaw)*v[2],root[1]+v[1],root[2]-Math.sin(yaw)*v[0]+Math.cos(yaw)*v[2]];
const local=(v,root,yaw)=>{const x=v[0]-root[0],z=v[2]-root[2];return [Math.cos(yaw)*x-Math.sin(yaw)*z,v[1]-root[1],Math.sin(yaw)*x+Math.cos(yaw)*z];};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export function sampleBridgeboundStonebackStance(previous,gait,neutralFeet,{maxOffset=4.5}={}){
 if(!gait||typeof gait.runId!=='string'||!gait.runId||!Number.isSafeInteger(gait.actorId)||gait.actorId<=0||
 !Number.isSafeInteger(gait.tick)||gait.tick<0||!vector(gait.root)||gait.root[1]!==0||!Number.isFinite(gait.yaw)||
 !Array.isArray(gait.feet)||gait.feet.length!==2||!Array.isArray(neutralFeet)||neutralFeet.length!==2||
 !Number.isFinite(maxOffset)||maxOffset<3||maxOffset>6)return null;
 const sides=[-1,1];
 if(!sides.every((side,i)=>gait.feet[i]?.side===side&&typeof gait.feet[i].stance==='boolean'&&vector(gait.feet[i].offset)&&
 gait.feet[i].offset[1]>=0&&Math.hypot(gait.feet[i].offset[0],gait.feet[i].offset[2])<=maxOffset&&
 neutralFeet[i]?.side===side&&vector(neutralFeet[i].target)&&neutralFeet[i].target[1]>=0))return null;
 const {runId,actorId,tick,root,yaw}=gait;
 const old=previous?.runId===runId&&previous.actorId===actorId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 const key=JSON.stringify([root,yaw,gait.feet,neutralFeet,maxOffset]);
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const continuous=old&&Math.hypot(root[0]-old.root[0],root[2]-old.root[2])<=1;
 const feet=sides.map((side,i)=>{
  const f=gait.feet[i],neutral=neutralFeet[i].target,prior=continuous?old.frame.feet[i]:null;
  const nominal=add(neutral,f.offset);
  let target=nominal,locked=false,released=false,anchor=null;
  if(f.stance&&f.offset[1]===0){
   if(prior?.stance){
    if(prior.anchor){
     const candidate=local(prior.anchor,root,yaw),delta=sub(candidate,neutral);
     if(Math.hypot(delta[0],delta[2])<=maxOffset&&Math.abs(delta[1])<=1e-6){
      target=candidate;anchor=prior.anchor;locked=true;
     }else released=true;
    }else released=true; // do not re-anchor until the next stance cycle
   }else{anchor=world(nominal,root,yaw);locked=true;}
  }
  return {side,stance:f.stance,locked,released,anchor:anchor?[...anchor]:null,target:[...target],
   offset:sub(target,neutral),world:world(target,root,yaw)};
 });
 const frame={runId,actorId,tick,root:[...root],yaw,feet};
 return {state:{runId,actorId,tick,root:[...root],key,frame},frame};
}
