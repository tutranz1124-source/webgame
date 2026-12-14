// D-owned exact-once pending UI intents; no client-owned reward clock.
import {blessingView,blessingIntent,policyIntent} from './renaissance-model.mjs';
export function createBlessingQueue(){
 let choice=null,policy=null;
 function clear(){choice=policy=null;}
 function choose(s,id,running){if(choice||!running||!s)return false;choice=blessingIntent(blessingView(s.g16?.blessings,s.tick,running),s.runId,id);return !!choice;}
 function change(s,id,running){if(policy||!running||!s)return false;policy=policyIntent(blessingView(s.g16?.blessings,s.tick,running),s.runId,id,running);return !!policy;}
 function take(s,running){const c=choice,p=policy;clear();if(!s||!running)return {};const v=blessingView(s.g16?.blessings,s.tick,running);
 return {...(c&&c.runId===s.runId&&v.canChoose&&c.sequence===v.sequence&&v.choices.some(o=>o.id===c.choice)?{blessing:c}:{}),...(p&&p.runId===s.runId&&v.available?{blessingPolicy:p}:{})};}
 return {clear,choose,change,take,read:()=>({choice:choice?.choice??null,policy:policy?.policy??null})};
}
