// G14B22 — opt-in, receipt-driven ordinary enemy follow-through.
// Host supplies retained, current-run authoritative receipts and impacts.
// No windup inference, clock, state mutation, root travel or damage.
// Recoil angles REPLACE existing impact angles, never add a second reaction.
import {sampleImpactAngles,IMPACT_LIFE} from '../../impact.mjs';
import {sampleDirectionalReaction} from './directional-reaction.mjs';
export const CONTACT_FOLLOW_THROUGH=.24;
const finite=Number.isFinite;
const id=v=>Number.isSafeInteger(v)&&v>=0;
const freeze=Object.freeze;
const neutral=()=>freeze({strike:null,reaction:null});
const validImpact=(e,time)=>e&&id(e.id)&&Number.isSafeInteger(e.target)&&
 [e.born,e.amount,e.dx,e.dy].every(finite)&&e.born>=0&&e.amount>0&&
 time>=e.born&&time-e.born<IMPACT_LIFE&&typeof e.dead==='boolean';
function unique(rows){
 const counts=new Map();
 for(const e of rows)if(e&&id(e.id))counts.set(e.id,(counts.get(e.id)??0)+1);
 return rows.filter(e=>e&&counts.get(e.id)===1);
}
const latest=(a,b)=>b.born-a.born||b.id-a.id;
export function sampleContactChoreography({enabled=false,actorId,time,heading,
 ordinaryContacts=[],impacts=[],reduced=false,quiet=false,terminal=false,
 emerging=false,specialAction=false,directionalReaction=false,actorKind='enemy'}={}){
 if(enabled!==true||reduced||quiet||terminal||emerging||
 !Number.isSafeInteger(actorId)||actorId< -1||!finite(time)||time<0||!finite(heading)||
 !Array.isArray(ordinaryContacts)||ordinaryContacts.length>128||
 !Array.isArray(impacts)||impacts.length>128)return neutral();
 const accepted=unique(impacts).filter(e=>validImpact(e,time));
 // Latest actual HP impact on this actor, not the nearest enemy or release.
 // Fatal reactions remain under the existing defeat director.
 const hit=accepted.filter(e=>e.target===actorId).sort(latest)[0];
 const reaction=hit&&!hit.dead&&time-hit.born<.22?
  freeze({impactId:hit.id,...(directionalReaction===true?sampleDirectionalReaction(hit,time,heading,{actorKind,specialAction}):sampleImpactAngles(hit,time,heading))}):null;
 // Ordinary melee has no accepted advance windup. Special attack phases
 // retain priority in the existing enemy personality director.
 let strike=null;
 if(actorId>=0&&!specialAction){
  const byId=new Map(accepted.map(e=>[e.id,e]));
  const c=unique(ordinaryContacts).filter(c=>{
   if(c.actorId!==actorId||c.targetId!==-1||![c.born,c.x,c.y,c.target?.x,c.target?.y,c.heading,c.hpDamage].every(finite)||
    c.born<0||time<c.born||time-c.born>=CONTACT_FOLLOW_THROUGH||c.hpDamage<0||
    typeof c.fatal!=='boolean')return false;
   const dx=c.target.x-c.x,dy=c.target.y-c.y,len=Math.hypot(dx,dy);
   if(len<=1e-8||Math.abs(Math.sin(c.heading)-dx/len)>1e-6||Math.abs(Math.cos(c.heading)-dy/len)>1e-6)return false;
   if(c.hpDamage===0)return c.impactId===null&&!c.fatal;
   const e=byId.get(c.impactId);
   return !!e&&e.target===-1&&e.born===c.born&&e.amount===c.hpDamage&&e.dead===c.fatal;
  }).sort(latest)[0];
  if(c){
   const u=(time-c.born)/CONTACT_FOLLOW_THROUGH,weight=(1-u)**2*(1+2*u);
   const angle=c.heading-heading,x=Math.sin(angle),z=Math.cos(angle);
   // Source body/arm follow-through, additive to ordinary gait only.
   // Provisional cosmetic amplitudes; no world-space root motion.
   strike=freeze({receiptId:c.id,impactId:c.impactId,weight,
    pitch:.16*z*weight,roll:-.12*x*weight,
    armForward:6*z*weight,armSide:4*x*weight,armLift:3*weight});
  }
 }
 return freeze({strike,reaction});
}
