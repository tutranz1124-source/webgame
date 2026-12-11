// G14D9: use existing solved body-local arms; never modify simulation.
import {ellipsoidFloorLift} from '../creature/organ-clearance.mjs';
export function humanoidLiveArmsEnabled(params,biped,combatReview){
 return !!biped&&combatReview===true&&params.get('humanoidLiveArms')==='1';
}
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
// Include the actual elbow rather than treating it as a Bezier control point.
export function articulatedArmAnchors(arm){
 return [arm.start.slice(),arm.middle.slice(),mix(arm.middle,arm.end,.5),arm.end.slice()];
}
export function selectHumanoidLiveArms(sample,visual){
 const fail=reason=>({mode:'legacy',reason,arms:null});
 const c=sample?.combat;
 if(!c||!sample.body||!Array.isArray(visual?.arms)||visual.arms.length!==2)return fail('missing-pose');
 if(sample.terminal||visual.death?.active)return fail('terminal');
 if(c.attachmentBlocked||visual.attack?.gland?.attachment==='dominant-hand'&&visual.attack.gland.visible)return fail('attachment');
 if(c.targetMiss||!Array.isArray(c.bodyArms)||c.bodyArms.length!==2)return fail('target-miss');
 if(c.bodyArms.some(a=>!a||a.clamped||![a.start,a.middle,a.end].every(vec)))return fail('arm-unreachable');
 const arms=c.bodyArms.map((a,i)=>({...visual.arms[i],...a}));
 if(arms.some(a=>!Number.isFinite(a.handRadius)||a.handRadius<=0))return fail('invalid-radius');
 const bottoms=arms.map(a=>ellipsoidFloorLift(a.end,[a.handRadius,a.handRadius,a.handRadius],sample.body).bottom);
 if(bottoms.some(v=>!Number.isFinite(v)||v< -1e-7))return fail('hand-floor');
 return {mode:'articulated',reason:null,arms,handBottoms:bottoms,requested:!!c.requested,accepted:c.accepted??[]};
}
