// G15B03: receipt-only V1 reaction state; no gameplay, mesh or clock ownership.
import {feelFirstReaction} from './bridgebound-feel-first.mjs';
export function advanceBridgeboundReactions(previous,snapshot,events=[]){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||!Number.isSafeInteger(snapshot.tick)||snapshot.tick<0||!Array.isArray(snapshot.creatures)||!Array.isArray(events))return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId&&previous.tick<=tick;
 let cursor=same?previous.cursor:0;
 const floor=same?previous.tick:0,hits=same?new Map(previous.hits.map(h=>[h.targetId,h])):new Map(),accepted=[],fatal=[];
 let gap=false;
 // Consume the complete ordered step() stream, not filtered contacts.
 for(const e of events){
  if(e?.runId!==runId||!Number.isSafeInteger(e.eventId)||e.eventId<=cursor||!Number.isSafeInteger(e.tick)||e.tick>tick||e.tick<floor)continue;
  if(e.eventId!==cursor+1){gap=true;hits.clear();accepted.length=0;fatal.length=0;}
  cursor=e.eventId;
  if(gap||e.kind!=='contact'||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||
   !Number.isSafeInteger(e.sourceId)||e.sourceId<0||!Number.isSafeInteger(e.targetId)||e.targetId<0||e.sourceId===e.targetId||
   !Number.isSafeInteger(e.attackId)||e.attackId<=0||!Number.isSafeInteger(e.windowId)||e.windowId<0||
   !Number.isFinite(e.targetHp)||e.targetHp<0||(e.result==='fatal')!==(e.targetHp===0)||
   ![e.direction?.x,e.direction?.y].every(Number.isFinite)||Math.abs(Math.hypot(e.direction.x,e.direction.y)-1)>1e-5)continue;
  const h={runId,eventId:e.eventId,tick:e.tick,attackId:e.attackId,windowId:e.windowId,sourceId:e.sourceId,targetId:e.targetId,dx:e.direction.x,dz:e.direction.y,hpDamage:e.hpDamage};
  accepted.push(h);
  if(e.result==='fatal'){hits.delete(e.targetId);fatal.push(h);}
  else hits.set(e.targetId,h);
 }
 const active=new Set(snapshot.creatures.filter(c=>c.state==='active'&&c.hp>0).map(c=>c.id));
 if(snapshot.status==='running'&&snapshot.player?.hp>0)active.add(0);
 if(snapshot.status!=='running'||gap)hits.clear();
 return {state:{runId,tick,cursor,hits:[...hits.values()].filter(h=>active.has(h.targetId)&&tick-h.tick<18&&tick>=h.tick)},accepted,fatal,gap};
}
export function sampleBridgeboundReaction(state,{runId,tick,actorId,heading,reduced=false,committed=false,feelFirst=false,weaponId=null}={}){
 if(state?.runId!==runId||state.tick!==tick||!Number.isFinite(heading))return null;
 const hit=state.hits.find(h=>h.targetId===actorId);
 if(!hit)return null;
 const age=tick-hit.tick;
 if(age<0||age>=18)return null;
 if(feelFirst)return {eventId:hit.eventId,attackId:hit.attackId,windowId:hit.windowId,sourceId:hit.sourceId,...feelFirstReaction(hit,{actorId,heading,reduced,committed,age,weaponId})};
 const u=1-age/18,weight=u*u*(3-2*u);
 const strength=Math.min(1,hit.hpDamage/(actorId===0?12:20))*weight*(reduced?.35:1)*(committed?.45:1);
 const c=Math.cos(heading),s=Math.sin(heading),x=c*hit.dx-s*hit.dz,z=s*hit.dx+c*hit.dz;
 return {eventId:hit.eventId,attackId:hit.attackId,windowId:hit.windowId,sourceId:hit.sourceId,weight:strength,pitch:.12*z*strength,roll:-.12*x*strength,bodyY:-.7*strength};
}
