// G14B18: single run-scoped host entry for accepted starter animation data.
// The host drains current-run receipt streams exactly once; no simulation writes.
import {sampleCarapaceLifecycle} from './starter-receipt-motion.mjs';
import {sampleSpineLifecycle} from './spine-lifecycle.mjs';
import {sampleStarterMotion,STARTER_MOTION_IDS} from './starter-motion.mjs';
const freeze=Object.freeze;
const token=v=>(typeof v==='string'&&v.length>0&&v.length<=128)||(Number.isSafeInteger(v)&&v>=0);
const validRank=v=>Number.isInteger(v)&&v>=1&&v<=5;
const emptyInput=()=>freeze({enabled:false,neutral:true,time:0,heading:0,progression:freeze({}),attacks:freeze([]),spineCatch:null,carapaceCue:null});
function output(state,starterInput){
 return freeze({state,starterInput,motion:sampleStarterMotion(starterInput)});
}
/** Returns one immutable starterInput for mapHumanoidCombatHands and one
 * matching motion packet for C art. Both consume the same accepted data.
 * Use the same director heading in this call and the hand mapper.
 * Never pass raw receipt queues to the renderer or use wall time.
 */
export function sampleArsenalFrame(previous,input={}){
 const {runId,time,heading,enabled=false,progression={},attacks=[],spineReceipts=[],carapaceReceipts=[],paused=false,reduced=false,quiet=false,terminal=false,carapaceGuardStudy=false}=input;
 if(!token(runId)||!Number.isFinite(time)||time<0)return output(previous??null,emptyInput());
 const old=previous?.runId===runId?previous:null;
 const blocked=!!old&&(old.blocked||time<old.time),ended=!!terminal||!!old?.terminal;
 const ranks=freeze(Object.fromEntries(STARTER_MOTION_IDS.map(id=>[id,validRank(progression?.[id])?progression[id]:0])));
 const limit=validRank(ranks.reactiveCarapace)?21:20;
 const snapshotsValid=Array.isArray(attacks)&&attacks.length<=limit;
 const rows=freeze(snapshotsValid?attacks.map(a=>a&&typeof a==='object'?freeze({id:a.id,weapon:a.weapon,phase:a.phase,progress:a.progress,heading:a.heading,releasedAt:a.releasedAt}):null):[]);
 const invalidPause=paused===true&&(!old||time!==old.time);
 const muted=enabled!==true||!Number.isFinite(heading)||!snapshotsValid||reduced||quiet||ended||blocked||invalidPause;
 const safeHeading=Number.isFinite(heading)?heading:0;
 // Keep high-water marks while muted; rollback quarantines both channels.
 const carapace=sampleCarapaceLifecycle(old?.carapace,{runId,time,enabled:enabled===true,progression:ranks,attacks:rows,receipts:carapaceReceipts,paused,quiet:muted,terminal:ended});
 // Do not feed a backwards clock into B6's internal implicit reset.
 const spineTime=blocked?old.time:time;
 const spine=sampleSpineLifecycle(old?.spine,{enabled:enabled===true,time:spineTime,heading:safeHeading,progression:ranks,receipts:blocked?[]:spineReceipts,paused,quiet:muted});
 const state=freeze({runId,time:blocked?old.time:time,blocked,terminal:ended,carapace:carapace.state,spine:spine.state});
 const starterInput=freeze({enabled:!muted,neutral:!!muted,time,heading:safeHeading,progression:ranks,attacks:rows,
  spineCatch:muted?null:spine.pose,carapaceCue:muted?null:carapace.cue,carapaceGuardStudy:carapaceGuardStudy===true});
 return output(state,starterInput);
}
