// G14B12: bounded run-local receipt retention for the starter-motion sampler.
// Host supplies a unique run token and drains receipts exactly once from core.
// This module never advances gameplay time or retains a queue of attacks.
import {carapaceMatches,sampleStarterMotion} from './starter-motion.mjs';
const freeze=Object.freeze;
const id=v=>Number.isSafeInteger(v)&&v>0;
const rank=v=>Number.isInteger(v)&&v>=1&&v<=5;
const impact=v=>v===null||(Number.isSafeInteger(v)&&v>=0);
const token=v=>(typeof v==='string'&&v.length>0&&v.length<=128)||(Number.isSafeInteger(v)&&v>=0);
const receipt=(c,t)=>!!(c&&id(c.id)&&id(c.attackId)&&rank(c.rank)&&
 [c.born,c.x,c.y,c.angle,c.incomingHpDamage].every(Number.isFinite)&&c.born>=0&&c.born<=t&&c.incomingHpDamage>0&&impact(c.incomingImpactId)&&
 c.target&&Number.isSafeInteger(c.target.id)&&c.target.id>=0&&[c.target.x,c.target.y,c.target.hpDamage].every(Number.isFinite)&&c.target.hpDamage>=0&&impact(c.target.impactId));
const copy=c=>freeze({id:c.id,attackId:c.attackId,rank:c.rank,born:c.born,x:c.x,y:c.y,angle:c.angle,incomingHpDamage:c.incomingHpDamage,incomingImpactId:c.incomingImpactId,target:freeze({id:c.target.id,x:c.target.x,y:c.target.y,hpDamage:c.target.hpDamage,impactId:c.target.impactId})});
const empty=()=>freeze({runId:null,time:0,high:0,cue:null,blocked:false,terminal:false});
/** State is owned by one host run. Same-token clock rollback quarantines
 * the channel until a new run token; do not infer restart from time alone.
 * While muted, valid receipts are consumed without arming a future pose.
 * Pause retains an existing pose only at unchanged simulation time. */
export function sampleCarapaceLifecycle(previous,{runId,time,enabled=false,progression={},attacks=[],receipts=[],paused=false,reduced=false,quiet=false,neutral=false,terminal=false}={}){
 if(!token(runId)||!Number.isFinite(time)||time<0)return {state:previous??empty(),cue:null};
 const old=previous?.runId===runId?previous:null;
 const blocked=!!old&&(old.blocked||time<old.time);
 const ended=!!terminal||!!old?.terminal;
 let high=old?.high??0,cue=old?.cue??null;
 const allowed=enabled===true&&rank(progression?.reactiveCarapace)&&!reduced&&!quiet&&!neutral&&!ended&&!blocked;
 const frozen=paused===true&&!!old&&time===old.time;
 if(!allowed||(paused&&!frozen))cue=null;
 const candidates=Array.isArray(attacks)&&attacks.length<=21?attacks:[];
 const a=candidates.find(v=>v?.weapon==='reactiveCarapace');
 const matches=c=>carapaceMatches(a,c,time,progression,candidates)&&['active','follow-through'].includes(a.phase);
 // Core batches are ordered, bounded to 128. Reject malformed/future rows.
 // Consume well-formed newer IDs even when muted or unmatched; no replay.
 if(Array.isArray(receipts)&&receipts.length<=128){
  for(const c of receipts){
   if(!receipt(c,time)||c.id<=high)continue;
   high=c.id;
   if(!paused||!frozen)cue=null;
   if(allowed&&!paused&&matches(c))cue=copy(c);
  }
 }
 if(!allowed||!cue||!matches(cue))cue=null;
 const state=freeze({runId,time:blocked?old.time:time,high,cue,blocked,terminal:ended});
 return {state,cue};
}
/** Optional host adapter; legacy callers keep using sampleStarterMotion.
 * Only the Carapace receipt is stateful here. Spine lifecycle remains separate. */
export function sampleStarterReceiptMotion(previous,input={}){
 const {state,cue}=sampleCarapaceLifecycle(previous,input);
 const motion=sampleStarterMotion({...input,carapaceCue:cue,neutral:!!(input.neutral||input.reduced||input.quiet||input.terminal||state.terminal||state.blocked)});
 return {state,motion};
}
