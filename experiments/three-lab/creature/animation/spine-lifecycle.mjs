// G14B6: actual Returning Spine lifecycle receipts; one active flight,
// one cosmetic catch response, one monotonic high-water mark per run.
// Never infer catch from elapsed projectile travel or launch recovery.
const freeze=Object.freeze;
const id=v=>Number.isSafeInteger(v)&&v>0;
const rank=v=>Number.isInteger(v)&&v>=1&&v<=5;
const valid=(a,t)=>a&&id(a.id)&&id(a.projectileId)&&id(a.attackId)&&rank(a.rank)&&
 [a.born,a.x,a.y,a.angle].every(Number.isFinite)&&a.born>=0&&a.born<=t&&
 ['launch','turn','hit','catch','expire'].includes(a.phase)&&['outbound','returning'].includes(a.leg);
const same=(f,a)=>f&&f.projectileId===a.projectileId&&f.attackId===a.attackId&&f.rank===a.rank;
const DURATION=.22; // Cosmetic response anchored only to an accepted catch.
export function sampleSpineLifecycle(previous,{enabled=false,time,heading=0,progression={},receipts=[],paused=false,reduced=false,quiet=false,reset=false}={}){
 const t=Number.isFinite(time)&&time>=0?time:0,old=reset||!previous||t<previous.time?null:previous;
 let high=old?.high??0,flight=old?.flight??null,caught=old?.caught??null;
 const allowed=enabled===true&&rank(progression.returningSpine)&&Number.isFinite(time)&&time>=0&&Number.isFinite(heading);
 const mute=!allowed||reduced||quiet;
 if(mute)caught=null;
 // Core emits ordered immutable batches bounded to 128 rows. Invalid rows
 // are not rendered. Older valid rows never replay after reset of pose.
 if(Array.isArray(receipts)&&receipts.length<=128)for(const a of receipts){
  if(!valid(a,t)||a.id<=high)continue;
  high=a.id;
  if(a.phase==='launch'&&a.leg==='outbound'){
   flight=freeze({projectileId:a.projectileId,attackId:a.attackId,rank:a.rank,turned:false});caught=null;
  }else if(same(flight,a)){
   if(a.phase==='turn'&&a.leg==='returning')flight=freeze({...flight,turned:true});
   if(a.phase==='expire'){flight=null;caught=null;}
   if(a.phase==='catch'&&a.leg==='returning'){
    if(flight.turned&&!mute&&!paused)caught=freeze({id:a.id,projectileId:a.projectileId,attackId:a.attackId,rank:a.rank,born:a.born,angle:a.angle});
    flight=null;
   }
  }
 }
 if(!allowed||quiet){flight=null;caught=null;}
 const age=caught?t-caught.born:Infinity;
 if(age<0||age>=DURATION)caught=null;
 let pose=null;
 if(caught&&!mute){
  const u=age/DURATION,weight=1-u*u*(3-2*u);
  // Incoming projectile direction is atan2(y,x) in combat coordinates.
  // Reach toward its approach, not along the inbound travel direction.
  const approach=Math.PI*1.5-caught.angle-heading;
  pose=freeze({id:caught.id,projectileId:caught.projectileId,attackId:caught.attackId,weight,offset:freeze([Math.sin(approach)*8,9+3*Math.sin(Math.PI*u),Math.cos(approach)*8])});
 }
 return {state:freeze({time:t,high,flight,caught}),pose};
}
