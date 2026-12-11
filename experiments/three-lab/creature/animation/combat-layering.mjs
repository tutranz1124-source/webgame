// G14B27: compose optional B24 velocity and B26 angular replacement once.
// Host must provide base body EXCLUDING impact angles and these accents.
// Accepted attack pose/hand targets, foot placement, translation, compression,
// warnings and gameplay remain owned by their existing systems.
import {sampleContactChoreography} from './contact-choreography.mjs';
import {sampleVelocityPosture} from './velocity-posture.mjs';
const finite=Number.isFinite,freeze=Object.freeze;
const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
const neutral=()=>freeze({pitch:0,roll:0,bodyY:0,armForward:0,armSide:0,armLift:0});
const validBase=b=>b&&[b.pitch,b.roll,b.y].every(finite);
const id=v=>Number.isSafeInteger(v)&&v>=-1;
export function sampleCombatLayering(previous,{enabled=false,runId,actorId,time,heading,snapshot,
 referenceSpeed=180,ordinaryContacts=[],impacts=[],actorKind='enemy',specialAction=false,
 acceptedAttack=false,paused=false,reduced=false,quiet=false,terminal=false,emerging=false}={}){
 const empty=()=>freeze({state:null,accent:neutral(),impactId:null,contactId:null,angularMode:'legacy',moving:false,settling:false});
 if(enabled!==true||!id(actorId)||!finite(time)||time<0||!finite(heading)||
 !(typeof runId==='string'&&runId.length>0&&runId.length<=128||Number.isSafeInteger(runId)))return empty();
 // Muted frames should never revive retained contact history or old momentum.
 if(terminal||emerging||quiet||reduced)return empty();
 const v=sampleVelocityPosture(previous,{enabled:true,runId,actorId,time,heading,snapshot,referenceSpeed,paused});
 const c=sampleContactChoreography({enabled:true,actorId,time,heading,ordinaryContacts,impacts,
 directionalReaction:true,actorKind,specialAction:specialAction===true});
 const r=c.reaction,s=c.strike;
 // Existing accepted special pose and starter hand target always win.
 // For a normal simultaneous strike and hit retain strike arm trajectory;
 // only reduce the competing torso/locomotion accents.
 const lock=specialAction===true,attack=acceptedAttack===true;
 const locomotion=lock?0:attack||s?.weight>0?.35:1;
 const strikeGain=lock||attack?0:r?.impactId!=null?.55:1;
 const motionGain=locomotion*(r?.impactId!=null?.45:1);
 const pitch=bound(v.pose.pitch*motionGain+(s?.pitch??0)*strikeGain+(r?.pitch??0),-.22,.22)||0;
 const roll=bound(v.pose.roll*motionGain+(s?.roll??0)*strikeGain+(r?.roll??0),-.24,.24)||0;
 const accent=freeze({pitch,roll,bodyY:(v.pose.bodyY*motionGain)||0,
 armForward:lock||attack?0:s?.armForward??0,armSide:lock||attack?0:s?.armSide??0,armLift:lock||attack?0:s?.armLift??0});
 return freeze({state:v.state,accent,impactId:r?.impactId??null,contactId:s?.receiptId??null,
 angularMode:r?'replace':'legacy',moving:v.pose.moving,settling:v.pose.settling});
}
// Explicit application gate: never add these angles on top of legacy recoil.
// Caller supplies a clean body; rejects ambiguous ownership rather than guessing.
export function applyCombatLayering(body,layer,{enabled=false,baseExcludesImpact=false}={}){
 if(enabled!==true||baseExcludesImpact!==true||!validBase(body)||!layer?.accent)return body;
 const a=layer.accent;
 if(![a.pitch,a.roll,a.bodyY].every(finite))return body;
 return {...body,pitch:body.pitch+bound(a.pitch,-.22,.22),roll:body.roll+bound(a.roll,-.24,.24),y:body.y+bound(a.bodyY,-.35,0)};
}
