// G15B11: signature receipt composition and bounded presentation envelopes. No damage/attack authority.
export function advanceBridgeboundSignatures(previous,snapshot,events=[]){
 // Complete current-tick stream only. A gap discards transient cues.
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||
 !Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!Array.isArray(events))return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId&&previous.tick<=tick;
 let cursor=same?previous.cursor:0,gap=false;
 const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!Number.isSafeInteger(e.eventId)||e.eventId<=cursor)continue;
  if(e.tick!==tick||e.eventId!==cursor+1)gap=true;
  cursor=e.eventId;batch.push(e);
 }
 const state={runId,tick,cursor,charges:[],releases:[]};
 const s=snapshot.signature,element=snapshot.element;
 const ids={fire:'infernoFist',earth:'seismicFist'};
 const ready=!!(s?.unlocked===true&&ids[element]===s.id&&Number.isSafeInteger(s.chargeRequired)&&s.chargeRequired>0&&Number.isSafeInteger(s.charge)&&s.charge>=0&&s.charge<=s.chargeRequired);
 const readiness=ready?{signature:s.id,element,charge:s.charge,required:s.chargeRequired,primed:s.charge===s.chargeRequired}:null;
 if(gap||snapshot.status!=='running'||!ready)return {state,readiness:snapshot.status==='running'?readiness:null,charged:[],released:[],gap};
 const point=v=>[v?.x,v?.y].every(Number.isFinite);
 const samePoint=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.y===b.y;
 const contact=e=>e?.kind==='contact'&&['hit','fatal'].includes(e.result)&&Number.isFinite(e.hpDamage)&&e.hpDamage>0;
 const index=new Map(batch.map(e=>[e.eventId,e])),charged=[],released=[];
 for(const e of batch){
  if(e.element!==element||e.signature!==s.id)continue;
  const origin=index.get(e.originEventId);
  if(!contact(origin)||origin.eventId>=e.eventId)continue;
  if(e.kind==='signatureCharged'){
   if(!Number.isSafeInteger(e.charge)||e.charge<1||e.charge>e.chargeRequired||e.chargeRequired!==s.chargeRequired)continue;
   if(element==='fire'?(origin.sourceId!==0||origin.element!==element):!(origin.targetId===0&&origin.earthMitigation>0))continue;
   charged.push({eventId:e.eventId,tick,signature:e.signature,element,originEventId:origin.eventId,charge:e.charge,required:e.chargeRequired});
  }else if(e.kind==='signatureReleased'){
   if(origin.sourceId!==0||origin.element!==element||origin.attackId!==e.attackId||!samePoint(origin.targetPosition,e.center)||
     !Number.isFinite(e.radius)||e.radius<=0||e.radius!==s.radius||!Number.isSafeInteger(s.maxTargets)||s.maxTargets<1||s.maxTargets>3||
     !Array.isArray(e.targetIds)||e.targetIds.length<1||e.targetIds.length>s.maxTargets||new Set(e.targetIds).size!==e.targetIds.length||
     !e.targetIds.every(id=>Number.isSafeInteger(id)&&id>0))continue;
   const hits=batch.filter(h=>h.kind==='signatureDamage'&&h.releaseEventId===e.eventId);
   // A release is rendered only with all authoritative damage joins, not
   // guessed radius victims or speculative contact windows.
   if(hits.length!==e.targetIds.length||hits.some((h,i)=>h.actorId!==e.targetIds[i]||h.eventId<=e.eventId||h.sourceId!==0||h.originEventId!==origin.eventId||
     h.attackId!==e.attackId||h.element!==element||h.signature!==s.id||!point(h.targetPosition)||
     Math.hypot(h.targetPosition.x-e.center.x,h.targetPosition.y-e.center.y)>e.radius+1e-8||
     !Number.isFinite(h.hpDamage)||h.hpDamage<=0||h.hpDamage>s.damage||!Number.isFinite(h.targetHp)||h.targetHp<0||
     !['hit','fatal'].includes(h.result)||(h.result==='fatal')!==(h.targetHp===0)))continue;
   released.push({eventId:e.eventId,tick,signature:e.signature,element,originEventId:origin.eventId,attackId:e.attackId,
    center:{...e.center},radius:e.radius,hand:origin.hand,windowId:origin.windowId,
    targets:hits.map(h=>({actorId:h.actorId,eventId:h.eventId,position:{...h.targetPosition},fatal:h.result==='fatal',hpDamage:h.hpDamage,
      interrupted:batch.some(i=>i.kind==='attackInterrupted'&&i.actorId===h.actorId&&i.causedByEventId===h.eventId&&i.eventId>h.eventId)}))});
  }
 }
 // Presentation lifetime is measured from the authoritative receipt tick.
 // Bounded lists are independent of gameplay target count and damage.
 state.charges=[...(same?previous.charges:[]),...charged].filter(c=>tick-c.tick>=0&&tick-c.tick<12).slice(-8);
 state.releases=[...(same?previous.releases:[]),...released].filter(c=>tick-c.tick>=0&&tick-c.tick<24).slice(-8);
 return {state,readiness,charged,released,gap};
}
export function sampleBridgeboundSignatures(state,{runId,tick,reduced=false}={}){
 if(state?.runId!==runId||state.tick!==tick)return {charges:[],releases:[]};
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const gain=reduced?.4:1;
 return {
  charges:state.charges.map(c=>({...c,weight:(1-smooth((tick-c.tick)/12))*gain})),
  releases:state.releases.map(r=>{
   const age=tick-r.tick,fire=r.element==='fire',duration=fire?18:24;
   const front=smooth(age/(fire?8:12)),weight=(1-smooth(age/duration))*gain;
   // Visual spread only; affected targets were decided by A at release.
   return {...r,age,weight,visualRadius:r.radius*front,
    lift:(fire?6:2)*Math.sin(Math.PI*front)*gain,
    victimWeight:(1-smooth(age/10))*gain,
    style:fire?'heatBurst':'groundPulse'};
  }).filter(r=>r.weight>0)
 };
}
