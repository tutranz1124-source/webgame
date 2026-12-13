// G15B17: distance-driven heavy biped gait offsets, relative to C's neutral foot targets.
// Root/yaw, attack phases and gameplay remain exclusively authoritative B12/A09 data.
const CYCLE=10,STANCE=6,HALF=STANCE/2,LIFT=2.2,SETTLE=8;
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const valid=f=>f&&typeof f.runId==='string'&&f.runId&&Number.isSafeInteger(f.actorId)&&f.actorId>0&&
 Number.isSafeInteger(f.tick)&&f.tick>=0&&Array.isArray(f.root)&&f.root.length===3&&f.root.every(Number.isFinite)&&
 f.root[1]===0&&Number.isFinite(f.yaw)&&['idle','move','waiting','windup','contact','followThrough','recovery','stagger'].includes(f.phase);
export function sampleBridgeboundStonebackGait(previous,frame,{reduced=false}={}){
 if(!valid(frame))return null;
 const {runId,actorId,tick,root,yaw,phase}=frame;
 const old=previous?.runId===runId&&previous.actorId===actorId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 const same=old?.tick===tick;
 if(same&&(root[0]!==old.x||root[2]!==old.z||yaw!==old.yaw||phase!==old.phase))return null;
 const travel=old&&!same?Math.hypot(root[0]-old.x,root[2]-old.z):0;
 // A discontinuity is not a walking stride. A09 speed is below one world unit/tick.
 const reset=travel>1;
 const moving=phase==='move'&&!reset&&(travel>1e-6||same&&old.moving);
 const distance=same?old.distance:reset?0:((old?.distance??0)+(moving?travel:0))%CYCLE;
 const weight=same?old.weight:reset?0:Math.max(0,Math.min(1,(old?.weight??0)+(moving?1:-1)/SETTLE));
 const offsets=[-1,1].map((side,i)=>{
  const d=(distance+i*CYCLE/2)%CYCLE,stance=d<STANCE;
  const u=stance?0:(d-STANCE)/(CYCLE-STANCE);
  const z=stance?HALF-d:-HALF+STANCE*smooth(u);
  const y=stance?0:LIFT*Math.sin(Math.PI*u)**2;
  // Keep the horizontal stance path under reduced motion; suppress vertical spectacle.
  return {side,stance:weight===1&&stance,offset:[0,y*weight*(reduced?.35:1),z*weight]};
 });
 return {state:{runId,actorId,tick,x:root[0],z:root[2],yaw,phase,moving,distance,weight},
  frame:{runId,actorId,tick,root:[...root],yaw,phase,weight,feet:offsets}};
}
