// Render-only heavy turning. B12 remains the authoritative pose/attack sampler.
// C consumes the visual yaw and the same-yaw stance; no gameplay root or timing writes.
export const STONEBACK_MAX_TURN_STEP=0.12; // radians per authoritative 60 Hz tick
const phases=new Set(['idle','move','waiting','windup','contact','followThrough','recovery','stagger']);
const locked=new Set(['contact','followThrough','recovery']);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const valid=f=>f&&typeof f.runId==='string'&&f.runId.length>0&&Number.isSafeInteger(f.actorId)&&f.actorId>0&&
 Number.isSafeInteger(f.tick)&&f.tick>=0&&Array.isArray(f.root)&&f.root.length===3&&f.root.every(Number.isFinite)&&f.root[1]===0&&
 Number.isFinite(f.yaw)&&phases.has(f.phase)&&Number.isFinite(f.progress)&&f.progress>=0&&f.progress<=1;
export function sampleStonebackVisualTurn(previous,frame,{entryYaw=null}={}){
 if(!valid(frame)||(entryYaw!==null&&!Number.isFinite(entryYaw)))return null;
 const {runId,actorId,tick,root,phase}=frame;
 const old=previous?.runId===runId&&previous.actorId===actorId&&Number.isFinite(previous.yaw)&&
 tick>=previous.tick&&tick-previous.tick<=1&&Math.hypot(root[0]-previous.root[0],root[2]-previous.root[2])<=1?previous:null;
 const key=JSON.stringify([root,frame.yaw,phase,frame.attackId,frame.progress,entryYaw]);
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const start=old?.yaw??entryYaw??frame.yaw;
 const delta=angle(frame.yaw-start),limit=STONEBACK_MAX_TURN_STEP;
 // By contact the exact accepted direction is mandatory, including on late attachment.
 // A correction is explicit telemetry, not a fabricated attack or a hidden timing change.
 const required=locked.has(phase);
 const step=required?delta:Math.max(-limit,Math.min(limit,delta));
 const yaw=required?frame.yaw:angle(start+step);
 const remaining=angle(frame.yaw-yaw),turning=Math.abs(remaining)>1e-8;
 const turn={runId,actorId,tick,root:[...root],yaw,authoritativeYaw:frame.yaw,phase,attackId:frame.attackId,
  angularStep:step,remaining,turning,deadlineCorrection:required&&Math.abs(delta)>limit+1e-9,
  // Optional art intent; not a planted foot claim. C may use it only with rig clearance.
  weightShift:Math.max(-1,Math.min(1,step/limit)),pivotIntent:Math.abs(step)>1e-8&&phase!=='contact'};
 const state={runId,actorId,tick,root:[...root],yaw,key,frame:turn};
 return {state,frame:turn};
}
