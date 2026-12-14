// G16 presentation receipt join. A30 direct contacts only; unknown G16
// grace/blessing receipts are NOT inferred. Host must pass complete batches.
import {renaissanceContract,renaissanceReachEnvelope} from './bridgebound-renaissance-contract.mjs';
const int=v=>Number.isSafeInteger(v)&&v>=0,point=v=>[v?.x,v?.y].every(Number.isFinite);
const heroIds=new Set(['gauntletStraight','bladeCrossCut','clawRake','hammerCrush','chainArcLash','spearThrust']);
export function advanceRenaissanceImpacts(previous,snapshot,events=[]){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||!int(snapshot.tick)||!Array.isArray(snapshot.creatures)||!Array.isArray(events)||!['running','victory','defeat'].includes(snapshot.status))return null;
 const {runId,tick}=snapshot,old=previous?.runId===runId&&previous.tick<=tick?previous:null;
 let cursor=old?.cursor??0,gap=old?tick-old.tick>1:tick>1;const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!int(e.eventId)||e.eventId<=cursor)continue;
  if(e.tick!==tick||e.eventId!==cursor+1||old?.tick===tick)gap=true;
  cursor=e.eventId;batch.push(e);
 }
 const accepted=[],blessings=[],state={runId,tick,cursor,pairs:[],pendingBlessing:old?.pendingBlessing??null};
 if(gap){state.pendingBlessing=null;return {state,accepted,blessings,gap};}
 const live=new Set(snapshot.creatures.filter(a=>a.state==='active'&&a.hp>0).map(a=>a.id));if(snapshot.status==='running'&&snapshot.player.hp>0)live.add(0);
 const identities=new Set();
 for(const e of batch){
  const g=renaissanceContract(snapshot);
  if(e.kind==='blessingOffered'&&g?.flags.blessings){const o=e.offer;if(int(o?.sequence)&&o.sequence>0&&o.offeredTick===tick&&int(o.expiresTick)&&o.expiresTick>tick&&Array.isArray(o.options)&&o.options.join(',')==='vitality,fury,fortitude')state.pendingBlessing={sequence:o.sequence,offeredTick:tick,expiresTick:o.expiresTick};continue;}
  if(e.kind==='blessingChosen'&&g?.flags.blessings){
   const o=state.pendingBlessing;
   if(!o||e.sequence!==o.sequence||!['vitality','fury','fortitude'].includes(e.choice)||!['auto','manual','expiry'].includes(e.source)||tick<o.offeredTick||tick>o.expiresTick||e.source==='manual'&&tick===o.offeredTick||
    ![e.hpBefore,e.hpAfter,e.requestedHeal,e.actualHeal].every(int)||e.hpBefore<=0||e.hpAfter-e.hpBefore!==e.actualHeal||e.actualHeal>e.requestedHeal||e.hpAfter>snapshot.player.maxHp)continue;
   if(e.choice==='vitality'?e.buff!==null:(!e.buff||e.buff.id!==e.choice||e.buff.startTick!==tick||!int(e.buff.endTick)||e.buff.endTick<=tick||e.actualHeal!==0||e.requestedHeal!==0))continue;
   state.pendingBlessing=null;
   blessings.push({eventId:e.eventId,sequence:e.sequence,tick,choice:e.choice,actualHeal:e.actualHeal,hpBefore:e.hpBefore,hpAfter:e.hpAfter,buff:e.buff?{...e.buff}:null});continue;
  }
  if(e.kind!=='contact'||!['hit','fatal'].includes(e.result)||!int(e.attackId)||!e.attackId||![0,1].includes(e.windowId)||!int(e.sourceId)||!int(e.targetId)||e.sourceId===e.targetId||
  !(e.hpDamage>0)||!Number.isFinite(e.hpDamage)||!Number.isFinite(e.targetHp)||e.targetHp<0||(e.result==='fatal')!==(e.targetHp===0)||
  ![e.guardMitigation,e.earthMitigation,e.mitigatedDamage].every(int)||
  !point(e.sourcePosition)||!point(e.targetPosition)||!point(e.direction)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)continue;
  const envelope=g?renaissanceReachEnvelope(snapshot,e):null;
  if(g&&!envelope||!g&&e.g16!==undefined||e.guardMitigation+e.earthMitigation+(envelope?.blessingMitigation??0)+(envelope?.graceMitigation??0)!==e.mitigatedDamage)continue;
  const hero=e.sourceId===0;
  if(hero?!(e.targetId>0&&heroIds.has(e.definitionId)&&(e.definitionId==='gauntletStraight'?['left','right'].includes(e.hand):e.hand===null)&&e.mitigatedDamage===0):!(e.targetId===0&&['crawlerBite','stonebackSlam'].includes(e.definitionId)&&e.hand===null&&e.windowId===0))continue;
  const identity=[e.sourceId,e.attackId,e.windowId,e.targetId].join(':');if(identities.has(identity))continue;identities.add(identity);
  const interruption=batch.find(i=>i.kind==='attackInterrupted'&&i.actorId===e.targetId&&i.causedByEventId===e.eventId&&i.eventId>e.eventId&&int(i.untilTick)&&i.untilTick>tick);
  const terminal=e.result==='fatal'||!live.has(e.targetId);
  accepted.push({eventId:e.eventId,tick,attackId:e.attackId,windowId:e.windowId,sourceId:e.sourceId,targetId:e.targetId,definitionId:e.definitionId,hand:e.hand,element:e.element,
   hpDamage:e.hpDamage,mitigatedDamage:e.mitigatedDamage,guardMitigation:e.guardMitigation,earthMitigation:e.earthMitigation,sourcePosition:{...e.sourcePosition},targetPosition:{...e.targetPosition},direction:{...e.direction},fatal:e.result==='fatal',
   ...(envelope?{envelope}:{}),victimMode:terminal?'terminal':interruption?'stagger':e.mitigatedDamage?'defended':'recoil',interruptEventId:interruption?.eventId??null});
 }
 if(snapshot.status==='running')state.pairs=[...(old?.pairs??[]),...accepted].filter(p=>tick-p.tick>=0&&tick-p.tick<12).map(p=>({...p,sourceLive:live.has(p.sourceId),targetLive:live.has(p.targetId)})).filter(p=>p.sourceLive||p.targetLive).slice(-24);
 if(snapshot.status!=='running')state.pendingBlessing=null;
 return {state,accepted,blessings,gap:false};
}
export function sampleRenaissanceImpacts(state,{runId,tick,reduced=false}={}){
 if(state?.runId!==runId||state.tick!==tick)return [];
 const gain=reduced?.35:1;
 return state.pairs.map(p=>{const u=Math.min(1,(tick-p.tick)/12),w=(1-u*u*(3-2*u))*gain;return {...p,sourceWeight:p.sourceLive?w*.7:0,victimWeight:p.targetLive&&p.victimMode!=='terminal'?w*(p.victimMode==='defended'?.5:.85):0};});
}
