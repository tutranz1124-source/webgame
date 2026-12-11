// G14D6: isolated candidate attachment. Never write the visible rig.
// The legacy presentation supplies actual pre-fusion source sockets. At
// settled progress the source sockets have zero weight. No guessed sockets.
import {mapHumanoidCombatHands} from '../creature/animation/humanoid-combat-hands.mjs';
import {remapHumanoidAttachment} from '../creature/animation/humanoid-attachment.mjs';
import {sampleHumanoidKinematics} from '../creature/animation/humanoid-kinematics.mjs';
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const offset=(v,x,z)=>[v[0]+x,v[1],v[2]+z];
const readSockets=a=>vec(a?.glandPosition)&&vec(a?.tethers?.gland?.points?.[0])?{bodySocket:a.glandPosition.slice(),rootSocket:a.tethers.gland.points[0].slice()}:null;
export function createHumanoidAttachmentReview(){
 let source=null,frames=0,clearFrames=0,blockedFrames=0;
 return {sample(posture,input,kinInput,previous){
  const {visual,bodyOffset=[0,0],reduced,terminal}=input;
  const gland=visual?.attack?.gland,a=visual?.attachment;
  if(gland?.attachment!=='dominant-hand'||gland.visible!==true){
   source=gland?.visible===true?readSockets(a):null;
   return {status:'not-required'};
  }
  frames++;
  const fail=(reason)=>{blockedFrames++;return {status:'blocked',reasons:[reason]};};
  if(reduced||terminal)return fail('muted');
  if(!Number.isFinite(a?.progress)||a.progress<0||a.progress>1)return fail('invalid-progress');
  const sockets=a.progress===1?readSockets(a):source;
  if(!sockets)return fail('missing-source-sockets');
  const [ox,oz]=bodyOffset;
  const mapping=mapHumanoidCombatHands({posture,visual});
  // Separate pure solve from the same previous frame; candidate state is
  // discarded. The original D5 relaxed shadow remains authoritative here.
  const targets=mapping.handTargets.map(v=>v===null?null:offset(v,ox,oz));
  const q=sampleHumanoidKinematics(previous,{...kinInput,handTargets:targets});
  const arms=q.pose.arms.map(a=>({...a,root:offset(a.root,-ox,-oz),joint:offset(a.joint,-ox,-oz),end:offset(a.end,-ox,-oz)}));
  const remap=remapHumanoidAttachment({visual,posture,kinematics:{arms},...sockets});
  if(remap.status==='clear')clearFrames++;else blockedFrames++;
  return {status:remap.status,reasons:remap.reasons,progress:a.progress,source:a.progress===1?'settled-zero-weight':'observed-legacy-presentation',targets,arms:remap.arms,attachment:remap.attachment,evidence:remap.evidence};
 },snapshot(){return {frames,clearFrames,blockedFrames};},reset(){source=null;frames=clearFrames=blockedFrames=0;}};
}
