// G09B1: cosmetic acknowledgment of observed committed level/rank state.
 // No offer observation, event fabrication, gameplay writes, or wall-clock timer.
import {DIRECT_MUTATION_IDS} from './direct-mutations.mjs';
const KEYS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone','membrane','regeneration','attack','speed','health',...DIRECT_MUTATION_IDS]);
const LIFE=.32,RISE=.08;
const smooth=u=>{const v=Math.max(0,Math.min(1,u));return v*v*(3-2*v);};
const rank=v=>Number.isSafeInteger(v)&&v>=0&&v<=5?v:0;
function envelope(born,startWeight,time){
 if(born===null||time-born>=LIFE)return 0;
 const age=Math.max(0,time-born);
 return age<RISE?startWeight+(1-startWeight)*smooth(age/RISE):1-smooth((age-RISE)/(LIFE-RISE));
}
export function sampleMutationGrowth(previous,{time,progression,reduced=false,quiet=false,reset=false}={}){
 const level=progression?.level;
 if(!Number.isFinite(time)||time<0||!Number.isSafeInteger(level)||level<0)return {state:null,weight:0,changed:Object.freeze([])};
 const ranks=Object.freeze(KEYS.map(k=>rank(progression[k])));
 const old=reset||!previous||time<previous.time||time-previous.time>.25||level<previous.level?null:previous;
 let born=old?.born??null,startWeight=old?.startWeight??0,changed=old?.changed??Object.freeze([]);
 if(born!==null&&time-born>=LIFE){born=null;startWeight=0;changed=Object.freeze([]);}
 // A committed level increase plus an actual installed rank increase is
 // necessary. Pending offers, recover-only choices and shop-only changes do not trigger.
 if(old&&level>old.level){
  const gain=KEYS.filter((k,i)=>ranks[i]>old.ranks[i]);
  if(gain.length){
   // Retarget from the old envelope at this exact simulation time.
   // Never add amplitudes or rewind to zero on rapid accepted choices.
   startWeight=envelope(born,startWeight,time);born=time;
   changed=Object.freeze(KEYS.filter(k=>changed.includes(k)||gain.includes(k)));
  }
 }
 // Retired ranks must not keep a cosmetic acknowledgment alive.
 changed=Object.freeze(changed.filter(k=>ranks[KEYS.indexOf(k)]>0));
 if(reduced||quiet||!changed.length||born===null){born=null;startWeight=0;changed=Object.freeze([]);}
 const weight=envelope(born,startWeight,time);
 return {state:Object.freeze({time,level,ranks,born,startWeight,changed}),weight,changed};
}
// Whole-body accent uses the existing body matrix and downstream IK/clearance.
// It is a small scale pulse, not an anatomy morph or a new attack envelope.
export function applyMutationGrowth(body,weight){
 if(!Number.isFinite(weight)||weight<=0)return body;
 const w=Math.min(1,weight);
 return {...body,scale:body.scale.map((v,i)=>v*(i===1?1+.035*w:1+.022*w))};
}
