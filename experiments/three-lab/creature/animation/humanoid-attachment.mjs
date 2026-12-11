// G14B4: upright Slobber attachment adapter, presentation only.
// Reuse the existing migration/rank sampler; never run its clock twice.
// All attachment points are BODY-local; IK arms arrive ROOT-local RIGHT/LEFT.
import {humanoidArmsToBody} from './humanoid-combat-hands.mjs';
import {ellipsoidFloorLift} from '../organ-clearance.mjs';
import {handFloorClearance} from './hand-floor-clearance.mjs';
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const curve=(a,k)=>a.start.map((v,i)=>(1-k)**2*v+2*(1-k)*k*a.middle[i]+k*k*a.end[i]);
const eps=1e-7;
/** Host supplies actual current body-local torso gland and tether sockets.
 * For legacy migration these are [10,21,5] and [6,22,2], not universal art
 * constants. No implicit fallback when a changed torso is activated.
 * No corrective motion after IK: return a blocked diagnostic for a pose
 * whose hand, gland, or tether centerline would cross the floor. */
export function remapHumanoidAttachment({visual,posture,kinematics,bodySocket,rootSocket}={}){
 const source=visual?.attachment;
 if(visual?.attack?.gland?.attachment!=='dominant-hand'||visual.attack.gland.visible!==true)
  return {status:'not-required',attachment:source,arms:null};
 if(!source||!Number.isFinite(source.progress)||source.progress<0||source.progress>1||
 !vec(source.glandScale)||source.glandScale.some(v=>v<=0)||!source.tethers?.gland||
 !vec(bodySocket)||!vec(rootSocket)||!posture?.body||!Array.isArray(kinematics?.arms)||kinematics.arms.length!==2||
 !Array.isArray(visual.arms)||visual.arms.length!==2||visual.arms.some(a=>!Number.isFinite(a.handRadius)||a.handRadius<=0))
  throw new RangeError('Invalid upright gland attachment inputs');
 const body=posture.body,converted=humanoidArmsToBody(kinematics.arms,body);
 const arms=converted.map((a,i)=>({...visual.arms[i],...a}));
 const p=source.progress,k=p*p*(3-2*p),hand=arms[1];
 const handSocket=[hand.end[0],hand.end[1]+hand.handRadius*.85,hand.end[2]];
 const position=mix(bodySocket,handSocket,k),root=mix(rootSocket,curve(hand,k),k);
 const middle=mix(root,position,.5);
 middle[1]-=Math.min(1.2,Math.hypot(...position.map((v,i)=>v-root[i]))*.08);
 const gland={...source.tethers.gland,visible:true,points:[root,middle,position.slice()],tension:hand.tension};
 const bottom=ellipsoidFloorLift(position,source.glandScale,body).bottom;
 const handBottoms=arms.map(a=>ellipsoidFloorLift(a.end,[a.handRadius,a.handRadius,a.handRadius],body).bottom);
 // Use the exact existing hand-floor projection as a second check. Its
 // returned lift is deliberately never applied to the articulated wrist.
 const handLift=arms.map(a=>handFloorClearance(a,body).lift);
 const tetherBottom=Math.min(...gland.points.map(v=>ellipsoidFloorLift(v,[0,0,0],body).bottom));
 const reasons=[];
 if(kinematics.arms.some(a=>a.clamped))reasons.push('arm-unreachable');
 if(handBottoms.some(v=>v< -eps)||handLift.some(v=>v>eps))reasons.push('hand-floor');
 if(bottom< -eps)reasons.push('gland-floor');
 if(tetherBottom< -eps)reasons.push('tether-floor');
 return {status:reasons.length?'blocked':'clear',reasons,arms,
  attachment:{...source,arms,glandPosition:position,glandScale:source.glandScale.slice(),tethers:{...source.tethers,gland}},
  evidence:{progress:p,handSocket,glandBottom:bottom,handBottoms,tetherCenterlineBottom:tetherBottom}};
}
