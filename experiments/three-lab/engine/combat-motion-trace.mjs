// Opt-in observation of the already consumed core receipts and actually posed actors.
// No clocks, combat writes, synthetic events, or gameplay drain ownership.
export const TRACE_ACTOR_LIMIT=16;
export function motionTraceEnabled(params,bridge,fixture=false){return (bridge===true||fixture===true)&&params.get('combatMotionTrace')==='1';}
export function createCombatMotionTrace(){
 let previous=null,tracks={outgoing:null,incoming:null},counts={events:0,nonfatal:0,lethal:0,missingPose:0,unmatchedReceipt:0,unchangedHp:0,expired:0};
 const copyEvent=e=>({id:e.id,target:e.target,born:e.born,amount:e.amount,kind:e.kind,dx:e.dx,dy:e.dy,dead:e.dead});
 const valid=e=>Number.isSafeInteger(e?.id)&&e.id>0&&Number.isSafeInteger(e.target)&&Number.isFinite(e.born)&&Number.isFinite(e.amount)&&e.amount>0&&!e.dead;
 return {sample(time,poses,events,receipts){
  if(!Number.isFinite(time)||previous&&time<=previous.time)return;
  const map=new Map(poses.slice(0,TRACE_ACTOR_LIMIT).map(p=>[p.id,p]));
  const frame=id=>({time,player:map.get(-1)??null,target:map.get(id)??null});
  for(const [side,t] of Object.entries(tracks)){
   if(!t||t.complete)continue;
   if(time-t.event.born>.65){t.complete=true;t.status='expired';counts.expired++;continue;}
   if(events.some(e=>valid(e)&&e.target===t.event.target&&e.id!==t.event.id))t.interrupted=true;
   const age=time-t.event.born;
   if(t.frames.length===2&&age>=.08||t.frames.length===3&&age>=.36){
    const row=frame(t.event.target);
    if(row.target&&row.player)t.frames.push(row);
    if(t.frames.length===4){t.complete=true;t.status='sampled';}
   }
  }
  if(previous)for(const e of events){
   counts.events++;if(e?.dead===true){counts.lethal++;continue;}
   if(!valid(e)||e.born<previous.time-1e-7||e.born>time+1e-7)continue;
   const side=e.target===-1?'incoming':'outgoing';
   counts.nonfatal++;if(tracks[side])continue;
   const receipt=side==='outgoing'?receipts.find(r=>r.target?.impactId===e.id&&r.target.id===e.target&&r.target.hpDamage>0):null;
   if(side==='outgoing'&&!receipt){counts.unmatchedReceipt++;continue;}
   const before=previous.map.get(e.target),after=map.get(e.target),heroBefore=previous.map.get(-1),heroAfter=map.get(-1);
   if(!before||!after||!heroBefore||!heroAfter||after.hitId!==e.id){counts.missingPose++;continue;}
   if(Number.isFinite(before.hp)&&Number.isFinite(after.hp)&&!(before.hp>after.hp)){counts.unchangedHp++;continue;}
   tracks[side]={event:copyEvent(e),receipt:receipt?{id:receipt.id,attackId:receipt.attackId,target:{...receipt.target}}:null,complete:false,status:'recording',interrupted:false,frames:[{time:previous.time,player:heroBefore,target:before},frame(e.target)]};
  }
  previous={time,map};
 },snapshot(){return tracks;},diagnostics(){return {...counts,lastTime:previous?.time??null};},reset(){previous=null;tracks={outgoing:null,incoming:null};counts={events:0,nonfatal:0,lethal:0,missingPose:0,unmatchedReceipt:0,unchangedHp:0,expired:0};}};
}
