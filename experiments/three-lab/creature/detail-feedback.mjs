import {createOrganicLimb} from './organic-limb.mjs';
import {runCreatureCleanup} from './renderer-contract.mjs';
// G03.B24–B25 — opt-in mesh detail and event-derived feedback, no camera or game writes.
export function selectCreatureDetail(previous,input={}){
 const {enabled=false,kind='enemy',critical=false,projectedPixels}=input;
 if(!enabled||critical||!['enemy','biter','intern','reject'].includes(kind)||!Number.isFinite(projectedPixels)||projectedPixels<0)return 'high';
 // A narrow deadband prevents toggling around the distance threshold.
 if(previous==='low')return projectedPixels<64?'low':'high';
 return projectedPixels<=48?'low':'high';
}

export function createAdaptiveOrganicLimb(THREE,parent,material,pointCount,enabled=false){
 // Both geometries exist before pool snapshot; default remains single eight-sided skin.
 const high=createOrganicLimb(THREE,parent,material,pointCount,8);
 let low=null,active=high,disposed=false;
 try{if(enabled)low=createOrganicLimb(THREE,parent,material,pointCount,6);}
 catch(error){try{high.dispose();}catch(cleanup){throw new AggregateError([error,cleanup],'Adaptive limb creation failed');}throw error;}
 return {get mesh(){return active.mesh;},update(points,options={}){
  if(disposed)throw new Error('Adaptive limb disposed');
  const next=options.detail==='low'&&low?low:high;
  next.update(points,options);
  if(active!==next)active.mesh.visible=false;
  active=next;
 },reset(){if(disposed)return false;high.mesh.visible=false;if(low)low.mesh.visible=false;active=high;return true;},
 dispose(){if(disposed)return;disposed=true;runCreatureCleanup([()=>high.dispose(),()=>low?.dispose()],'Adaptive limb disposal failed');}};
}

export function combatFeedback(events,now,reduced=false){
 const neutral={intensity:0,defeatPulse:0,heavyPulse:0,latestId:null};
 if(reduced||!Number.isFinite(now)||!Array.isArray(events))return neutral;
 const result={...neutral};let latest=-Infinity;
 for(const e of events){
  if(!e||!Number.isFinite(e.born)||!Number.isFinite(e.amount)||e.amount<=0)continue;
  const age=now-e.born;if(age<0||age>=.22)continue;
  const envelope=(1-age/.22)**2;
  const strength=Math.min(1,Math.sqrt(e.amount)/10)*envelope;
  result.intensity=Math.max(result.intensity,strength);
  if(e.dead&&e.target>=0)result.defeatPulse=Math.max(result.defeatPulse,envelope);
  if(e.kind==='charge'||e.kind==='blast'||e.kind==='slap')result.heavyPulse=Math.max(result.heavyPulse,strength);
  if(e.born>latest||(e.born===latest&&Number.isFinite(e.id)&&e.id>(result.latestId??-Infinity))){latest=e.born;result.latestId=Number.isFinite(e.id)?e.id:null;}
 }
 return result;
}
