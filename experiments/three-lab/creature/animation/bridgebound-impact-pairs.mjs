// G15B14: paired presentation accents from one accepted direct contact.
// Does not replace B03 reaction, B10 fatal, B11 signature or C10 impact geometry.
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
export function advanceBridgeboundImpactPairs(previous,snapshot,events=[]){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||
 !integer(snapshot.tick)||!Array.isArray(snapshot.creatures)||!Array.isArray(events)||
 !['running','defeat'].includes(snapshot.status))return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId&&previous.tick<=tick;
 let cursor=same?previous.cursor:0,gap=same?tick-previous.tick>1:tick>1;
 const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!integer(e.eventId)||e.eventId<=cursor)continue;
  if(e.tick!==tick||e.eventId!==cursor+1||(same&&previous.tick===tick))gap=true;
  cursor=e.eventId;batch.push(e);
 }
 const active=new Set(snapshot.creatures.filter(a=>a.state==='active'&&a.hp>0).map(a=>a.id));
 if(snapshot.status==='running'&&snapshot.player?.hp>0)active.add(0);
 const state={runId,tick,cursor,pairs:[]},accepted=[];
 if(gap)return {state,accepted,gap:true};
 for(const e of batch){
  if(e.kind!=='contact'||!['hit','fatal'].includes(e.result)||!integer(e.sourceId)||!integer(e.targetId)||
   !integer(e.attackId)||e.attackId===0||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||
   !Number.isFinite(e.targetHp)||e.targetHp<0||(e.result==='fatal')!==(e.targetHp===0)||
   ![e.guardMitigation,e.earthMitigation,e.mitigatedDamage].every(integer)||
   e.guardMitigation+e.earthMitigation!==e.mitigatedDamage||
   !point(e.sourcePosition)||!point(e.targetPosition)||!point(e.direction)||
   Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)continue;
  const hero=e.sourceId===0;
  if(hero?!(e.targetId>0&&e.definitionId==='gauntletStraight'&&[0,1].includes(e.windowId)&&
    ['left','right'].includes(e.hand)&&[null,'fire','earth'].includes(e.element)&&e.mitigatedDamage===0):
   !(e.sourceId>0&&e.targetId===0&&e.definitionId==='crawlerBite'&&e.windowId===0&&e.hand===null&&e.element===null))continue;
  const interrupted=batch.some(i=>i.kind==='attackInterrupted'&&i.actorId===e.targetId&&
   i.causedByEventId===e.eventId&&i.eventId>e.eventId&&integer(i.untilTick)&&i.untilTick>tick);
  const terminal=e.result==='fatal'||!active.has(e.targetId);
  const style=hero?(e.windowId===1?'followup':'punch'):
   e.guardMitigation&&e.earthMitigation?'guardWard':e.earthMitigation?'ward':e.guardMitigation?'guard':'bite';
  // Source and victim share receipt identity, position and direction.
  // A later same-tick secondary fatal suppresses ordinary victim accents.
  const victimMode=terminal?'terminal':interrupted?'stagger':e.mitigatedDamage>0?'defended':'recoil';
  accepted.push({eventId:e.eventId,tick,attackId:e.attackId,windowId:e.windowId,hand:e.hand,
   sourceId:e.sourceId,targetId:e.targetId,style,victimMode,element:e.element,
   sourcePosition:{...e.sourcePosition},targetPosition:{...e.targetPosition},direction:{...e.direction},
   hpDamage:e.hpDamage,guardMitigation:e.guardMitigation,earthMitigation:e.earthMitigation,fatal:e.result==='fatal'});
 }
 if(snapshot.status==='running'){
  state.pairs=[...(same?previous.pairs:[]),...accepted].filter(q=>tick-q.tick>=0&&tick-q.tick<12)
   .map(q=>({...q,sourceLive:active.has(q.sourceId),targetLive:active.has(q.targetId)}))
   .filter(q=>q.sourceLive||q.targetLive).slice(-16);
 }
 return {state,accepted,gap:false};
}
export function sampleBridgeboundImpactPairs(state,{runId,tick,reduced=false}={}){
 if(state?.runId!==runId||state.tick!==tick)return [];
 const gain=reduced?.35:1;
 return state.pairs.map(q=>{
  const age=tick-q.tick;
  // Source punctuation is a cue weight, not an extra arm trajectory.
  const sourceWeight=q.sourceLive?(1-smooth(age/8))*gain*(q.style==='followup'?1:.7):0;
  const victimWeight=q.targetLive&&q.victimMode!=='terminal'?
   (1-smooth(age/12))*gain*(q.victimMode==='defended'?.55:.85):0;
  return {...q,age,sourceWeight,victimWeight};
 }).filter(q=>q.sourceWeight>0||q.victimWeight>0);
}
