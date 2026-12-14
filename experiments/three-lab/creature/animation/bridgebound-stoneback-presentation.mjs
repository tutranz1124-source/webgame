// G15B20: consolidated Stoneback presentation. A owns combat; C owns rig and clearance.
import {sampleStonebackVisualTurn} from './bridgebound-stoneback-turn.mjs';
import {sampleBridgeboundStoneback as activePose} from './bridgebound-stoneback.mjs';
import {sampleBridgeboundStonebackGait as gaitPose} from './bridgebound-stoneback-gait.mjs';
import {sampleBridgeboundStonebackStance as stancePose} from './bridgebound-stoneback-stance.mjs';
import {sampleBridgeboundStonebackIngress as ingressPose} from './bridgebound-stoneback-ingress.mjs';
const int=n=>Number.isSafeInteger(n)&&n>=0;
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const direction=p=>point(p)&&Math.abs(Math.hypot(p.x,p.y)-1)<1e-5;
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const clone=x=>JSON.parse(JSON.stringify(x));
const live=a=>a?.species==='stoneback'&&a.state==='active'&&a.targetable===true&&a.hp>0;
const valid=s=>s?.mode==='bridgebound'&&s.version===1&&typeof s.runId==='string'&&s.runId&&int(s.tick)&&
 ['running','defeat'].includes(s.status)&&Array.isArray(s.creatures);
const positive=e=>['hit','fatal'].includes(e?.result)&&Number.isFinite(e.hpDamage)&&e.hpDamage>0&&
 Number.isFinite(e.targetHp)&&e.targetHp>=0&&(e.result==='fatal')===(e.targetHp===0)&&int(e.attackId)&&e.attackId>0;
const direct=e=>positive(e)&&e.kind==='contact'&&e.sourceId===0&&e.definitionId==='gauntletStraight'&&
 [0,1].includes(e.windowId)&&['left','right'].includes(e.hand)&&direction(e.direction)&&point(e.targetPosition);
const secondary=e=>positive(e)&&e.sourceId===0&&(e.kind==='elementDamage'&&e.element==='fire'||
 e.kind==='signatureDamage'&&['fire','earth'].includes(e.element)&&point(e.targetPosition));
const target=e=>e.kind==='contact'?e.targetId:e.actorId;
function signatureJoined(e,batch){
 if(e.kind!=='signatureDamage')return true;
 const r=batch.find(x=>x.eventId===e.releaseEventId),o=batch.find(x=>x.eventId===e.originEventId);
 return r?.kind==='signatureReleased'&&r.eventId<e.eventId&&r.attackId===e.attackId&&r.signature===e.signature&&
 r.element===e.element&&r.originEventId===e.originEventId&&Array.isArray(r.targetIds)&&r.targetIds.includes(e.actorId)&&
 direct(o)&&o.eventId<r.eventId&&o.attackId===e.attackId;
}
export function sampleStonebackHeavyDeath(capture,age,{reduced=false}={}){
 if(!capture||!int(capture.actorId)||capture.actorId===0||!Number.isFinite(age)||age<0||
 !Number.isFinite(capture.pose?.yaw)||!point(capture.position))return null;
 const u=smooth(age/54),fade=smooth((age-54)/30),yaw=capture.pose.yaw,d=capture.direction;
 const x=d?Math.cos(yaw)*d.x-Math.sin(yaw)*d.y:0,z=d?Math.sin(yaw)*d.x+Math.cos(yaw)*d.y:-1;
 const a=1.35*u*(reduced?.7:1);
 return {actorId:capture.actorId,runId:capture.runId,eventId:capture.eventId,terminalEventId:capture.terminalEventId,
  cause:capture.cause,position:{...capture.position},yaw,pose:clone(capture.pose),feet:clone(capture.feet??null),tilt:{pitch:z*a,roll:-x*a},
  deathFade:fade,groundAlign:true,visible:age<84,finished:age>=84};
}
export function sampleStonebackHeavyReaction(hit,frame,{reduced=false}={}){
 if(!hit||hit.runId!==frame.runId||hit.actorId!==frame.actorId||frame.tick<hit.tick||frame.tick-hit.tick>=14)return null;
 // Actual interrupted attacks use B12 stagger only. Never invent interruption or blend a second recoil into it.
 if(frame.phase==='stagger')return null;
 const committed=['windup','contact','followThrough'].includes(frame.phase);
 const strength=Math.min(1,hit.hpDamage/32)*(1-smooth((frame.tick-hit.tick)/14))*(committed?.25:hit.style==='recovery'?.85:.45)*(reduced?.35:1);
 const x=Math.cos(frame.yaw)*hit.direction.x-Math.sin(frame.yaw)*hit.direction.y;
 const z=Math.sin(frame.yaw)*hit.direction.x+Math.cos(frame.yaw)*hit.direction.y;
 return {eventId:hit.eventId,attackId:hit.attackId,style:hit.style,weight:strength,pitch:.11*z*strength,roll:-.11*x*strength,bodyY:-.55*strength};
}
// Call on every complete authoritative tick, starting at tick zero or tick one.
// neutralFeet(frame) returns C-owned local neutral foot targets, or omit for raw gait.
export function advanceBridgeboundStonebackPresentation(previous,before,snapshot,events,
 {eliteRules,ingressRules,anchors,neutralFeet,reduced=false,turnSmoothing=false,feelFirst=false}={}){
 if(!valid(snapshot)||!Array.isArray(events)||!Array.isArray(anchors)||!eliteRules||!ingressRules)return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId&&previous.tick<=tick;
 if(typeof turnSmoothing!=='boolean'||typeof feelFirst!=='boolean'||same&&(Boolean(previous.turnSmoothing)!==turnSmoothing||Boolean(previous.feelFirst)!==feelFirst))return null;
 if(same&&previous.tick===tick){
  if(events.some(e=>e?.runId===runId&&e.eventId>previous.cursor))return null;
  return {state:previous,active:previous.active,ingress:previous.ingress,deaths:previous.deaths.map(c=>sampleStonebackHeavyDeath(c,tick-c.tick,{reduced:previous.reduced})),
   accepted:[],interruptions:[],captured:[],gap:previous.gap};
 }
 const contiguous=same?previous.tick+1===tick:tick<=1;
 let gap=!contiguous||tick>0&&(!valid(before)||before.runId!==runId||before.tick!==tick-1);
 let cursor=same?previous.cursor:0;const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!int(e.eventId)||e.eventId<=cursor)continue;
  if(e.eventId!==cursor+1||e.tick!==tick)gap=true;
  cursor=e.eventId;batch.push(e);
 }
 const previousActors=gap?[]:before?.creatures??[],activeActors=snapshot.status==='running'?snapshot.creatures.filter(live):[];
 const priorRows=same&&!gap?previous.active:[];
 const oldActive=id=>previousActors.find(a=>a.id===id&&live(a));
 const actor=id=>activeActors.find(a=>a.id===id);
 const accepted=[],interruptions=[],captured=[],hits=new Map((same&&!gap?previous.hits:[]).map(h=>[h.actorId,h]));
 if(!gap){
  for(const e of batch){
   if((!direct(e)&&!secondary(e))||!signatureJoined(e,batch))continue;
   const id=target(e),old=oldActive(id);
   if(!old&&!actor(id))continue;
   accepted.push({actorId:id,eventId:e.eventId,kind:e.kind,result:e.result,hpDamage:e.hpDamage});
   if(e.result==='fatal'){hits.delete(id);continue;}
   if(direct(e)&&actor(id)){
    const style=e.recoveryBonus>0?'recovery':'armor';
    hits.set(id,{runId,actorId:id,tick,eventId:e.eventId,attackId:e.attackId,style,hpDamage:e.hpDamage,direction:{...e.direction}});
   }
  }
  for(const e of batch){
   if(e.kind!=='attackInterrupted')continue;
   const cause=batch.find(x=>x.eventId===e.causedByEventId),a=actor(e.actorId);
   const attack=oldActive(e.actorId)?.attack??batch.find(x=>x.kind==='attackStarted'&&x.sourceId===e.actorId&&x.eventId<e.eventId)?.attack;
   if(!a||cause?.kind!=='signatureDamage'||cause.element!=='earth'||!positive(cause)||cause.result!=='hit'||target(cause)!==a.id||
    !signatureJoined(cause,batch)||cause.eventId>=e.eventId||attack?.id!==e.attackId||attack.definitionId!=='stonebackSlam'||
    tick>=attack.contactTick||a.attack!==null||a.staggerUntil!==e.untilTick||e.untilTick!==tick+eliteRules.interruptRecovery)continue;
   hits.delete(a.id);
   interruptions.push({actorId:a.id,eventId:e.eventId,causeEventId:cause.eventId,attackId:e.attackId,untilTick:e.untilTick});
  }
  for(const e of batch){
   if(e.kind!=='kill'||captured.some(c=>c.actorId===e.actorId)||snapshot.creatures.some(a=>a.id===e.actorId))continue;
   const cause=batch.find(x=>x.eventId===e.causeEventId),old=oldActive(e.actorId),row=priorRows.find(r=>r.actorId===e.actorId);
   if(!old||!row||!cause||cause.eventId>=e.eventId||cause.attackId!==e.attackId||
    cause.result!=='fatal'||target(cause)!==e.actorId||(!direct(cause)&&!secondary(cause))||!signatureJoined(cause,batch))continue;
   const pos=cause.kind==='elementDamage'?old.position:cause.targetPosition;
   if(!point(pos))continue;
   const pose=clone(row.pose);pose.root=[pos.x,0,pos.y];pose.attackId=null;pose.phase='idle';
   // Freeze actual local foot targets, not the prior world's anchor.
   const feet=row.stance?.feet.map(f=>({side:f.side,target:[...f.target]}))??null;
   captured.push({runId,actorId:e.actorId,tick,eventId:cause.eventId,terminalEventId:e.eventId,cause:cause.kind,
    position:{...pos},direction:direct(cause)?{...cause.direction}:null,pose,feet});
  }
 }
 const active=[],ingress=[];
 if(snapshot.status==='running'){
  for(const a of snapshot.creatures.filter(a=>a.species==='stoneback')){
   const prior=priorRows.find(r=>r.actorId===a.id);
   if(live(a)){
    const entry=turnSmoothing&&same&&!gap?previous.ingress.find(p=>p.actorId===a.id):null;
    const q=activePose(prior?.poseState,{snapshot,actorId:a.id,rules:eliteRules,reduced,feelFirst,...(entry?{idleHeading:entry.yaw}:{})});
    if(!q)continue;
    const t=turnSmoothing?sampleStonebackVisualTurn(prior?.turnState,q.frame,{entryYaw:entry?.yaw??null}):null;
    if(turnSmoothing&&!t)continue;
    const pose=t?{...q.frame,yaw:t.frame.yaw}:q.frame;
    const g=gaitPose(prior?.gaitState,pose,{reduced});
    const neutral=g&&typeof neutralFeet==='function'?neutralFeet(pose):null;
    const stance=neutral?stancePose(prior?.stanceState,g.frame,neutral):null;
    active.push({actorId:a.id,pose,poseState:q.state,gait:g?.frame??null,gaitState:g?.state??null,
     stance:stance?.frame??null,stanceState:stance?.state??null,reaction:sampleStonebackHeavyReaction(hits.get(a.id),pose,{reduced}),
     ...(t?{authoritativePose:q.frame,turn:t.frame,turnState:t.state}:{})});
   }else{
    const q=ingressPose(snapshot,a.id,anchors[a.anchor],ingressRules,{reduced});if(q)ingress.push(q);
   }
  }
 }
 const deaths=[...(same&&!gap?previous.deaths:[]),...captured].filter(c=>tick-c.tick>=0&&tick-c.tick<84).slice(-4);
 const state={runId,tick,cursor,gap,reduced,active,ingress,deaths,...(turnSmoothing?{turnSmoothing:true}:{}),...(feelFirst?{feelFirst:true}:{}),hits:activeActors.length?[...hits.values()].filter(h=>actor(h.actorId)&&tick-h.tick<14):[]};
 return {state,active,ingress,deaths:deaths.map(c=>sampleStonebackHeavyDeath(c,tick-c.tick,{reduced})),accepted,interruptions,captured,gap};
}
