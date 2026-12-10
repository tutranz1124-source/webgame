import {validInterception,copyInterception} from './interception-receipt.mjs';
// G08B4: read-only A2 receipt choreography, independent of fusion receipt IDs.
const WINDOWS=Object.freeze({tendril:.28,bone:.38,membrane:.18});
const finite=Number.isFinite;
const validId=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,finite(v)?v:0));
const VARIANTS=Object.freeze({tendril:Object.freeze({'long-tendril':2,'forked-tendril':5}),bone:Object.freeze({'dense-spikes':36,'expanding-spikes':36})});
// Cosmetic profiles share the original receipt windows and immediate release.
const STYLE=Object.freeze({
 'long-tendril':Object.freeze({power:.75,y:-.85,pitch:.11,roll:.035}),
 'forked-tendril':Object.freeze({power:1.45,y:-.45,pitch:.065,roll:.09}),
 'dense-spikes':Object.freeze({power:1.65,y:.75,pitch:-.14}),
 'expanding-spikes':Object.freeze({power:.8,y:1.35,pitch:-.055}),
 'thick-membrane':Object.freeze({power:.75,y:-.7,pitch:-.075}),
 'quick-membrane':Object.freeze({power:1.7,y:-.3,pitch:-.035})
});
// Body-only counter-motion, within the original receipt decay window.
// C/D still receive the exact release envelope and immutable geometry.
function recoveryBeat(receipt,time,weapon){
 if(!receipt)return 0;
 const u=clamp((time-receipt.born)/WINDOWS[weapon]);
 return Math.sin(Math.PI*u)**2;
}
function membraneVariant(progression){
 const id=progression?.specializations?.membrane;
 return progression?.membrane>=3&&(id==='thick-membrane'||id==='quick-membrane')?id:undefined;
}
function accepted(e,progression){
 // A5.1 capstones are accepted release metadata, never inferred from rank.
 const wide=e.capstone==='wide-lash',ring=e.capstone==='spike-ring';
 if(e.capstone!==undefined&&(!wide&&!ring||e.phase!=='release'||progression?.[e.weapon]!==5||wide&&e.weapon!=='tendril'||ring&&e.weapon!=='bone'))return false;
 if(ring?(!finite(e.innerRadius)||e.innerRadius<=0||e.innerRadius>=e.radius):e.innerRadius!==undefined)return false;
 if(e.intercepted!==undefined&&(!['tendril','bone'].includes(e.weapon)||e.phase!=='release'||!validInterception(e.intercepted)))return false;
 if(e.weapon==='membrane')return e.phase==='absorb'&&finite(e.absorbed)&&e.absorbed>0;
 if(e.weapon!=='tendril'&&e.weapon!=='bone')return false;
 if(e.specialization!==undefined&&!Object.hasOwn(VARIANTS[e.weapon],e.specialization))return false;
 const cap=(e.specialization===undefined?(e.weapon==='tendril'?3:36):VARIANTS[e.weapon][e.specialization])+(wide?1:0);
 if(e.phase!=='release'||!finite(e.angle)||!finite(e.radius)||e.radius<=0||e.halfAngle!==(e.weapon==='tendril'?(wide?Math.PI/4:Math.PI/6):Math.PI)||!Array.isArray(e.targets)||(e.targets.length===0&&e.intercepted===undefined)||e.targets.length>cap)return false;
 const seen=new Set();
 for(const t of e.targets){if(!t||!validId(t.id)||seen.has(t.id)||!finite(t.x)||!finite(t.y)||!finite(t.hpDamage)||t.hpDamage<0)return false;seen.add(t.id);}
 return true;
}
// Only the already validated Bone release may carry consumed Fracture marks.
// Copy actual world-space targets, including shielded zero-HP-damage attempts.
// Unknown metadata must not invalidate an otherwise valid base release.
function fractureTargets(e){
 if(e.weapon!=='bone')return null;
 const targets=e.targets.filter(t=>t.synergy==='fracture-burst').map(t=>Object.freeze({id:t.id,x:t.x,y:t.y,hpDamage:t.hpDamage}));
 return targets.length?Object.freeze(targets):null;
}
// A6.2 reports cumulative actual extra shield restoration, not an attack event.
// Baseline on first sample/resume/reset; never replay old lastStep on render frames.
function sampleHomeostasis(previous,input,time,neutral){
 const sample=input.homeostasisRecovery;
 if(!sample||!finite(sample.total)||sample.total<0||!finite(sample.lastStep)||sample.lastStep<0||sample.lastStep>sample.total)return null;
 const rank=k=>Number.isInteger(input.progression?.[k])&&input.progression[k]>=2&&input.progression[k]<=3;
 const eligible=rank('membrane')&&rank('regeneration')&&finite(input.maxShield)&&input.maxShield>0&&finite(input.shield)&&input.shield>=0&&input.shield<=input.maxShield;
 const blocked=neutral||!!input.paused||!eligible;
 const baseline=()=>Object.freeze({time,total:sample.total,weight:0,restored:0,blocked});
 if(blocked||!previous||previous.blocked||time<previous.time||time-previous.time>.25||sample.total<previous.total)return baseline();
 if(time===previous.time)return sample.total===previous.total?previous:baseline();
 const restored=sample.total-previous.total;
 // Authored cosmetic normalization (shield units/second), not a balance rule.
 // No pulse without new cumulative restoration; batched core steps are valid.
 const weight=clamp(restored/(time-previous.time)/2);
 return Object.freeze({time,total:sample.total,weight,restored,blocked:false});
}
export function sampleEvolutionResponse(previous,input={}){
 const time=finite(input.time)?input.time:0,old=input.reset||!previous||time<previous.time?null:previous;
 const owns=w=>finite(input.progression?.[w])&&input.progression[w]>0;
 const terminal=!!input.defeated||['settlement','victory','defeat','abandoned'].includes(input.runPhase),neutral=terminal||!!input.reduced;
 const homeostasis=sampleHomeostasis(old?.homeostasis,input,time,neutral);
 const recovery=homeostasis?.weight>0?Object.freeze({weight:homeostasis.weight,restored:homeostasis.restored,total:homeostasis.total}):null;
 let high=old?.high??-1;
 const recent={};
 for(const [k,e] of Object.entries(old?.recent??{}))if(owns(k)&&time-e.born<WINDOWS[k])recent[k]=e;
 const batch=Array.isArray(input.receipts)&&input.receipts.length<=128?input.receipts:[],counts=new Map();
 for(const e of batch)if(e&&validId(e.id))counts.set(e.id,(counts.get(e.id)??0)+1);
 for(const e of batch.filter(e=>e&&validId(e.id)).slice().sort((a,b)=>a.id-b.id)){
  if(e.id<=high||!finite(e.born)||e.born<0||e.born>time||!finite(e.x)||!finite(e.y))continue;
  high=e.id;
  if(counts.get(e.id)!==1||!owns(e.weapon)||terminal||!accepted(e,input.progression)||time-e.born>=WINDOWS[e.weapon])continue;
  const fracture=fractureTargets(e);
  recent[e.weapon]=Object.freeze({id:e.id,born:e.born,...(fracture?{fracture}:{}),...(e.weapon==='membrane'?{specialization:membraneVariant(input.progression)}:{angle:e.angle,radius:e.radius,halfAngle:e.halfAngle,...(e.capstone!==undefined?{capstone:e.capstone}:{}),...(e.innerRadius!==undefined?{innerRadius:e.innerRadius}:{}),...(e.intercepted!==undefined?{intercepted:copyInterception(e.intercepted)}:{}),...(e.specialization!==undefined?{specialization:e.specialization}:{})})});
 }
 if(terminal)for(const k of Object.keys(recent))delete recent[k];
 const pulse=k=>neutral||!recent[k]?0:clamp(1-(time-recent[k].born)/WINDOWS[k])**(STYLE[recent[k].specialization]?.power??1);
 const tendril=pulse('tendril'),bone=pulse('bone'),absorb=pulse('membrane');
 const membraneRatio=terminal||!owns('membrane')||!finite(input.shield)||!finite(input.maxShield)||input.maxShield<=0?0:clamp(input.shield/input.maxShield);
 const heading=recent.tendril?Math.PI/2-recent.tendril.angle:finite(input.heading)?input.heading:0;
 const cues=Object.freeze({tendrilRelease:tendril,tendrilWorldHeading:heading,boneRelease:bone,membraneCharge:neutral?0:membraneRatio,membraneAbsorb:absorb});
 const ts=STYLE[recent.tendril?.specialization]??{y:-.6,pitch:.085,roll:.055};
 const bs=STYLE[recent.bone?.specialization]??{y:1.1,pitch:-.09};
 const ms=STYLE[recent.membrane?.specialization]??{y:-.45,pitch:-.05};
 // The held meter is actual shield state, never a healing or release event.
 const mv=membraneVariant(input.progression),guard=neutral?0:membraneRatio*(mv==='thick-membrane'?1:mv==='quick-membrane'?.4:0);
 // Tendril retracts into a counterlean; Bone settles into a compress/rebound.
 // Receipt geometry selects capstone accents, never rank alone. No extra cast.
 const tr=neutral?0:recoveryBeat(recent.tendril,time,'tendril');
 const br=neutral?0:recoveryBeat(recent.bone,time,'bone');
 const wide=recent.tendril?.capstone==='wide-lash',ring=recent.bone?.capstone==='spike-ring';
 const fork=recent.tendril?.specialization==='forked-tendril';
 const dense=recent.bone?.specialization==='dense-spikes';
 const lateral=Math.sin(heading-(finite(input.heading)?input.heading:0));
 // An accepted Fracture Burst reinforces the same Bone recoil, not a second cast.
 const fracture=bone>0&&recent.bone?.fracture?Object.freeze({id:recent.bone.id,born:recent.bone.born,weight:bone,targets:recent.bone.fracture}):null;
 const body=Object.freeze({
  y:clamp(ts.y*tendril+bs.y*bone+ms.y*absorb-.28*guard+tr*(wide?.55:.32)-br*(ring?1.05:dense?.78:.62)+(fracture?.weight??0)*.24-(fracture?br*.18:0)+(recovery?.weight??0)*.14,-1.5,1.5),
  pitch:clamp(ts.pitch*tendril+bs.pitch*bone+ms.pitch*absorb-.025*guard-tr*(wide?.12:.085)+br*(ring?.10:.07)-(fracture?.weight??0)*.025+(recovery?.weight??0)*.012,-.18,.18),
  roll:clamp((ts.roll*tendril-tr*(wide?.075:fork?.06:.045))*lateral,-.1,.1)
 });
 const geometry=k=>recent[k]?Object.freeze({radius:recent[k].radius,halfAngle:recent[k].halfAngle,angle:recent[k].angle,...(recent[k].capstone!==undefined?{capstone:recent[k].capstone}:{}),...(recent[k].innerRadius!==undefined?{innerRadius:recent[k].innerRadius}:{}),...(recent[k].intercepted?{intercepted:recent[k].intercepted}:{}),...(recent[k].specialization!==undefined?{specialization:recent[k].specialization}:{})}):null;
 return {state:Object.freeze({time,high,recent:Object.freeze(recent),...(homeostasis?{homeostasis}:{})}),pose:Object.freeze({cues,body,...(fracture?{fractureBurst:fracture}:{}),...(recovery?{homeostasisRecovery:recovery}:{}),membraneRatio,membraneSpecialization:mv??null,tendrilGeometry:geometry('tendril'),boneGeometry:geometry('bone')})};
}
/** Only torso accent: actual tendril/spike/defense geometry belongs to C. */
export function applyEvolutionBody(body,pose){
 return {...body,y:clamp(body.y+pose.body.y,-6,7),pitch:clamp(body.pitch+pose.body.pitch,-.42,.42),roll:clamp(body.roll+pose.body.roll,-.32,.32)};
}
