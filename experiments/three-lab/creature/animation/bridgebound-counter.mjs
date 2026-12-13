// G15B15: A10 Counter Punch receipt cues, not a second attack or damage source.
const int=n=>Number.isSafeInteger(n)&&n>=0;
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
export function advanceBridgeboundCounter(previous,snapshot,events=[],rules){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||
 !int(snapshot.tick)||!Array.isArray(events)||!['running','defeat'].includes(snapshot.status)||
 rules?.id!=='counterPunch'||![rules.chargeTicks,rules.cooldownTicks,rules.bonusDamage].every(n=>int(n)&&n>0)||
 rules.cooldownTicks<rules.chargeTicks)return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId&&previous.tick<=tick;
 let cursor=same?previous.cursor:0,gap=same?tick-previous.tick>1:tick>1;
 const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!int(e.eventId)||e.eventId<=cursor)continue;
  if(e.eventId!==cursor+1||e.tick!==tick||(same&&previous.tick===tick))gap=true;
  cursor=e.eventId;batch.push(e);
 }
 let prime=same?previous.prime:null,lock=same?previous.lock:null;
 if(prime&&tick>=prime.expiresTick){prime=null;lock=null;}
 const state={runId,tick,cursor,prime:null,lock:null,cues:[]},primed=[],consumed=[];
 const c=snapshot.counter;
 if(gap||c?.unlocked!==true)return {state,primed,consumed,ready:false,gap};
 const byId=new Map(batch.map(e=>[e.eventId,e]));
 for(const e of batch){
  if(e.kind==='counterPrimed'){
   const h=byId.get(e.originEventId);
   if(prime||h?.kind!=='contact'||h.eventId>=e.eventId||h.sourceId<=0||h.targetId!==0||
    h.result!=='hit'||!Number.isFinite(h.hpDamage)||h.hpDamage<=0||!(h.targetHp>0)||
    !int(h.guardMitigation)||h.guardMitigation===0||
    e.expiresTick!==tick+rules.chargeTicks||e.cooldownUntil!==tick+rules.cooldownTicks)continue;
   prime={eventId:e.eventId,originEventId:h.eventId,tick,expiresTick:e.expiresTick,cooldownUntil:e.cooldownUntil};
   lock=null;primed.push({...prime});
  }else if(e.kind==='attackStarted'&&e.sourceId===0&&prime&&e.eventId>prime.eventId){
   const a=e.attack;
   lock=a?.definitionId==='gauntletStraight'&&a.counterOriginEventId===prime.originEventId&&int(a.id)&&a.id>0&&
    a.startTick===tick&&int(a.endTick)&&a.endTick>tick?{attackId:a.id,startTick:tick,endTick:a.endTick}:null;
  }else if(e.kind==='counterConsumed'&&prime&&lock){
   const h=byId.get(e.contactEventId);
   if(e.originEventId!==prime.originEventId||e.attackId!==lock.attackId||tick>=lock.endTick||
    h?.kind!=='contact'||h.eventId>=e.eventId||h.definitionId!=='gauntletStraight'||h.sourceId!==0||
    !int(h.targetId)||h.targetId===0||h.attackId!==lock.attackId||h.counterOriginEventId!==prime.originEventId||
    !['hit','fatal'].includes(h.result)||!['left','right'].includes(h.hand)||![0,1].includes(h.windowId)||
    !int(h.counterBonus)||h.counterBonus===0||h.counterBonus>rules.bonusDamage||
    e.hpDamage!==h.counterBonus||!Number.isFinite(h.hpDamage)||h.hpDamage<h.counterBonus||
    !Number.isFinite(h.targetHp)||h.targetHp<0||(h.result==='fatal')!==(h.targetHp===0)||
    !point(h.targetPosition)||!point(h.direction)||Math.abs(Math.hypot(h.direction.x,h.direction.y)-1)>1e-5)continue;
   consumed.push({eventId:e.eventId,contactEventId:h.eventId,originEventId:prime.originEventId,tick,
    attackId:e.attackId,windowId:h.windowId,hand:h.hand,targetId:h.targetId,bonusDamage:e.hpDamage,
    position:{...h.targetPosition},direction:{...h.direction},fatal:h.result==='fatal'});
   prime=null;lock=null;
  }
 }
 // Readiness requires both verified origin and actual surviving snapshot charge.
 if(snapshot.status!=='running')return {state,primed,consumed,ready:false,gap:false};
 if(!prime||c.originEventId!==prime.originEventId||c.expiresTick!==prime.expiresTick||
 c.cooldownUntil!==prime.cooldownUntil){prime=null;lock=null;}
 if(lock&&snapshot.player?.attack?.id!==lock.attackId)lock=null;
 state.prime=prime;state.lock=lock;
 state.cues=[...(same?previous.cues:[]),...consumed].filter(q=>tick-q.tick>=0&&tick-q.tick<16).slice(-4);
 return {state,primed,consumed,ready:!!prime&&c.ready===true,gap:false};
}
export function sampleBridgeboundCounter(state,{runId,tick,reduced=false}={}){
 if(state?.runId!==runId||state.tick!==tick)return {charge:null,impacts:[]};
 const gain=reduced?.35:1,p=state.prime;
 return {charge:p?{originEventId:p.originEventId,remainingTicks:p.expiresTick-tick,lockedAttackId:state.lock?.attackId??null,
   weight:(.5+.5*(1-smooth((tick-p.tick)/(p.expiresTick-p.tick))))*gain}:null,
 impacts:state.cues.map(q=>({...q,weight:(1-smooth((tick-q.tick)/16))*gain}))};
}
