// G10B8: receipt-only contact response for continuous Chitin Blades.
// Authoritative orbit positions belong to core/D; never rotate or displace a blade here.
const WINDOW=.18,MAX_BATCH=128;
const finite=Number.isFinite;
const id=n=>Number.isSafeInteger(n)&&n>0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,finite(v)?v:0));
const empty=Object.freeze([]);
export function sampleChitinResponse(previous,input={}){
 const time=finite(input.time)&&input.time>=0?input.time:0;
 const old=input.reset||!previous||time<previous.time?null:previous;
 const rank=input.progression?.chitinBlades;
 const count=Number.isInteger(rank)&&rank>=1&&rank<=5?2+Math.floor((rank-1)/2):0;
 const terminal=!!input.defeated||['settlement','victory','defeat','abandoned'].includes(input.runPhase);
 const neutral=terminal||!!input.reduced||count===0;
 let high=old?.high??0;
 const recent={};
 if(!neutral&&!input.reset)for(const [key,e] of Object.entries(old?.recent??{})){
  if(e.bladeId<=count&&time>=e.born&&time-e.born<WINDOW)recent[key]=e;
 }
 const batch=Array.isArray(input.receipts)&&input.receipts.length<=MAX_BATCH?input.receipts:empty;
 const counts=new Map();
 for(const e of batch)if(e&&id(e.id))counts.set(e.id,(counts.get(e.id)??0)+1);
 for(const e of batch.filter(e=>e&&id(e.id)).slice().sort((a,b)=>a.id-b.id)){
  if(e.id<=high||!finite(e.born)||e.born<0||e.born>time)continue;
  high=e.id;
  if(neutral||input.reset||input.paused||counts.get(e.id)!==1||!id(e.bladeId)||e.bladeId>count||!id(e.targetId)||!finite(e.x)||!finite(e.y)||!finite(e.hpDamage)||e.hpDamage<0||time-e.born>=WINDOW)continue;
  const prior=recent[e.bladeId];
  if(prior&&prior.born>e.born)continue;
  recent[e.bladeId]=Object.freeze({id:e.id,bladeId:e.bladeId,targetId:e.targetId,born:e.born,x:e.x,y:e.y,hpDamage:e.hpDamage});
 }
 // One cosmetic response per installed blade, using most recent accepted contact.
 // A zero-HP-damage receipt is still a physical contact, not a confirmed health hit.
 const contacts=Object.freeze(Object.values(recent).map(e=>{
  const u=clamp((time-e.born)/WINDOW,0,1);
  const weight=(1-u)**2;
  return Object.freeze({...e,weight});
 }));
 const weight=contacts.reduce((max,e)=>Math.max(max,e.weight),0);
 // G13 pilot: a bounded torso counter-recoil after accepted contact.
 // Derive age from the existing latest-contact envelope; retain exact receipt,
 // weight and duration. No blade displacement, impact inference or extra timer.
 const u=1-Math.sqrt(weight);
 const beat=input.choreography===true&&weight>0&&u>0?Math.sin(Math.PI*u)**2:0;
 const body=Object.freeze({y:(-.22*weight+.20*beat)||0,pitch:(.016*weight-.028*beat)||0,roll:0});
 return {state:Object.freeze({time,high,recent:Object.freeze(recent)}),pose:Object.freeze({contacts,weight,body})};
}
export function applyChitinBody(body,pose){
 if(!pose.weight)return body;
 return {...body,y:clamp(body.y+pose.body.y,-6,7),pitch:clamp(body.pitch+pose.body.pitch,-.42,.42)};
}
