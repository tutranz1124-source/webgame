// Review-only adapter: accepted director pose -> root-local wrist targets.
// Do not move damage, original meshes, or a dominant-hand attachment.
import {mapHumanoidCombatHands,humanoidArmsToBody} from '../creature/animation/humanoid-combat-hands.mjs';
const offset=(v,x,z)=>v===null?null:[v[0]+x,v[1],v[2]+z];
export function sampleCombatWristReview(posture,{visual,bodyOffset=[0,0],reduced=false,terminal=false,attacks=[],starterInput=null}={}){
 const mapped=mapHumanoidCombatHands({posture,visual,starterInput,reduced,quiet:terminal,defeated:terminal});
 const [ox,oz]=bodyOffset;
 const targets=mapped.requiresAttachmentRemap?[null,null]:mapped.handTargets.map(v=>offset(v,ox,oz));
 const accepted=Array.isArray(attacks)?attacks.slice(0,32).filter(a=>a&&Number.isFinite(a.id)&&typeof a.weapon==='string'&&typeof a.phase==='string').map(a=>({id:a.id,weapon:a.weapon,phase:a.phase})):[], requested=targets.some(Boolean);
 return {targets,desired:mapped.desired.map(v=>offset(v,ox,oz)),limited:mapped.limited,attachmentBlocked:mapped.requiresAttachmentRemap,accepted,requested};
}
export function finishCombatWristReview(sample,arms,body,bodyOffset=[0,0]){
 const [ox,oz]=bodyOffset;
 const bodyArms=humanoidArmsToBody(arms.map(a=>({...a,root:offset(a.root,-ox,-oz),joint:offset(a.joint,-ox,-oz),end:offset(a.end,-ox,-oz)})),body);
 const endpointErrors=sample.targets.map((v,i)=>v===null?null:Math.hypot(...v.map((n,j)=>n-arms[i].end[j])));
 return {...sample,bodyArms,endpointErrors,targetMiss:endpointErrors.some(v=>v!==null&&v>1e-7)};
}
