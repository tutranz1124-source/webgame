// G14 live shadow kinematics: observe the existing frame, never write actor
// transforms or simulation state. B2 owns IK and posture; C owns anchors.
import {HUMANOID_JOINTS,humanoidLimbAnchors} from '../creature/hero-humanoid-study.mjs';
import {sampleHumanoidPosture} from '../creature/animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from '../creature/animation/humanoid-kinematics.mjs';
export function humanoidJointReviewEnabled(params,g08,director,heroForm){
 return g08===true&&director===true&&heroForm==='athletic'&&params.get('practice')==='1'&&params.get('profile')==='1'&&params.get('benchmark')!=='1'&&params.get('humanoidJointReview')==='1';
}
import {reviewHumanoidJointContract} from './humanoid-joint-contract.mjs';
import {sampleCombatWristReview,finishCombatWristReview} from './humanoid-combat-review.mjs';
import {createHumanoidAttachmentReview} from './humanoid-attachment-review.mjs';
const anchors=[humanoidLimbAnchors(1),humanoidLimbAnchors(-1)];
const offset=(p,x,z)=>[p[0]+x,p[1],p[2]+z];
// D25: opt-in presentation only; the B21 posture solver owns the drive.
export function groundedPistonEnabled(params,piston,biped){
 return piston===true&&biped===true&&params.get('groundedPiston')==='1';
}
export function groundedPistonAllowed(input,combatEnabled){
 const gland=input?.visual?.attack?.gland;
 return combatEnabled===true&&input?.groundedCombat===true&&!!input.starterInput&&
  !(gland?.visible===true&&gland.attachment==='dominant-hand');
}
export function createHumanoidJointReview(enabled,combatEnabled=false,attachmentEnabled=false){
 const attachmentReview=attachmentEnabled?createHumanoidAttachmentReview():null;
 let acceptedMappedFrames=0,attachmentBlockedFrames=0,targetMissFrames=0;
 let state=null,latest=null,frames=0,movingFrames=0,unreachableFrames=0,legacyOutsideFrames=0;
 return {sample(input){
  if(!enabled)return null;
  const {body,bodyOffset=[0,0],hipDeltas,shoulderDeltas,legacyHands,stance,moving,terminal,reduced}=input;
  const groundedCombat=groundedPistonAllowed(input,combatEnabled);
  const p=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body,hipDeltas,shoulderDeltas,stance,moving,terminal,neutral:reduced,groundedCombat,starterInput:input.starterInput});
  const grounded=input.groundedCombat===true?{allowed:groundedCombat,delta:[p.body.y-(body.y+HUMANOID_JOINTS.bodyLift),p.body.pitch-body.pitch,p.body.roll-body.roll]}:null;
  const [ox,oz]=bodyOffset;
  const combat=combatEnabled?sampleCombatWristReview(p,{...input,bodyOffset}):null;
  const kinInput={...input,hips:p.hips.map(v=>offset(v,ox,oz)),shoulders:p.shoulders.map(v=>offset(v,ox,oz)),restHands:p.restHands.map(v=>offset(v,ox,oz)),elbowPoles:p.elbowPoles,profile:p.profile,handTargets:combat?.targets??[null,null]};
  const q=sampleHumanoidKinematics(state,kinInput);
  const attachment=attachmentReview?.sample(p,input,kinInput,state);
  state=q.state;
  // Legacy LEFT/RIGHT wrist values are explicitly remapped by host.
  // Range comparison is diagnostic only, not a new attack target.
  const reach=q.pose.arms.map((arm,i)=>{
   const distance=Math.hypot(...legacyHands[i].map((v,k)=>v-arm.root[k]));
   return {distance,limit:(p.profile.upperArm+p.profile.forearm)*1.12,outside:distance>(p.profile.upperArm+p.profile.forearm)*1.12};
  });
  frames++;if(moving&&!input.paused&&!terminal)movingFrames++;if(q.pose.unreachable)unreachableFrames++;if(reach.some(v=>v.outside))legacyOutsideFrames++;
  const contract=reviewHumanoidJointContract(p,{hipDeltas,shoulderDeltas,bodyOffset});
  const combatEvidence=combat?finishCombatWristReview(combat,q.pose.arms,p.body,bodyOffset):null;
  if(combatEvidence){if(combatEvidence.requested&&combatEvidence.accepted.length&&!input.paused&&!terminal)acceptedMappedFrames++;if(combatEvidence.attachmentBlocked)attachmentBlockedFrames++;if(combatEvidence.targetMiss)targetMissFrames++;}
  latest={...(grounded?{grounded}:{}),...(attachment?{attachmentReview:attachment}:{}),...(combatEvidence?{combat:combatEvidence}:{}),contract,time:input.time,paused:!!input.paused,reduced:!!reduced,terminal:!!terminal,body:p.body,profile:p.profile,legs:q.pose.legs,arms:q.pose.arms,feet:state.feet.feet.map(f=>({x:f.x,y:f.y,z:f.z})),unreachable:q.pose.unreachable,legacyReach:reach};
  return latest;
 },snapshot(){return {frames,movingFrames,unreachableFrames,legacyOutsideFrames,latest,...(attachmentReview?{attachmentReview:attachmentReview.snapshot()}:{}),...(combatEnabled?{combat:{acceptedMappedFrames,attachmentBlockedFrames,targetMissFrames}}:{})};},reset(){attachmentReview?.reset();acceptedMappedFrames=attachmentBlockedFrames=targetMissFrames=0;state=latest=null;frames=movingFrames=unreachableFrames=legacyOutsideFrames=0;}};
}
