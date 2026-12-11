// D32: optional reader of A31's read-only contact journal and fixed-step motion.
// No source inference, animation triggers, second impact drain or gameplay writes.
const id=n=>Number.isSafeInteger(n)&&n>0;
const finite=(...v)=>v.every(Number.isFinite);
function motion(row,time){
 if(!row||!(row.actorId===-1||id(row.actorId))||!finite(row.x,row.y,row.vx,row.vy,row.speed,row.sampledAt)||row.sampledAt<0||row.sampledAt>time+1e-7||row.speed<0||Math.abs(row.speed-Math.hypot(row.vx,row.vy))>1e-7)return null;
 return {actorId:row.actorId,x:row.x,y:row.y,vx:row.vx,vy:row.vy,speed:row.speed,sampledAt:row.sampledAt};
}
export function createContactTraceReader(enabled){
 let cursor=0;
 const empty=status=>({status,contacts:[],player:null,enemies:new Map(),gap:false});
 return {read(sim,time,fresh){
  if(!enabled)return empty('disabled');
  if(!sim||typeof sim.enemyContactReceipts!=='function'||!('playerMotionSnapshot' in sim)||!('enemyMotionSnapshots' in sim))return empty('unsupported');
  if(!Number.isFinite(time))return empty('invalid-time');
  const batch=sim.enemyContactReceipts(cursor),player=motion(sim.playerMotionSnapshot,time),enemyRows=sim.enemyMotionSnapshots;
  if(!Array.isArray(batch)||!Array.isArray(enemyRows)||player?.actorId!==-1)return empty('invalid-contract');
  const events=new Map(fresh.filter(e=>e.target===-1&&id(e.id)&&e.amount>0).map(e=>[e.id,e]));
  const contacts=[],seen=new Set(),enemies=new Map();let next=cursor,gap=false;
  for(const raw of batch.slice().sort((a,b)=>(a?.id??0)-(b?.id??0))){
   if(!raw||!id(raw.id)||raw.id<=cursor||seen.has(raw.id))continue;
   seen.add(raw.id);if(raw.id>next+1)gap=true;next=raw.id;
   if(!id(raw.actorId)||raw.targetId!==-1||!finite(raw.x,raw.y,raw.target?.x,raw.target?.y,raw.born,raw.hpDamage)||raw.born<0||raw.born>time+1e-7||raw.hpDamage<0||!(raw.heading===null||Number.isFinite(raw.heading))||typeof raw.fatal!=='boolean')continue;
   const e=events.get(raw.impactId);
   const linked=raw.hpDamage>0&&!!e&&e.amount===raw.hpDamage&&e.born===raw.born&&e.dead===raw.fatal;
   const absorbed=raw.hpDamage===0&&raw.impactId===null&&!raw.fatal;
   if(!linked&&!absorbed)continue;
   contacts.push({id:raw.id,actorId:raw.actorId,targetId:-1,born:raw.born,x:raw.x,y:raw.y,target:{x:raw.target.x,y:raw.target.y},heading:raw.heading,hpDamage:raw.hpDamage,impactId:raw.impactId,fatal:raw.fatal,linked,absorbed});
   if(linked)events.delete(raw.impactId);
  }
  cursor=next;
  for(const raw of enemyRows){const row=motion(raw,time);if(row&&row.actorId!==-1&&!enemies.has(row.actorId))enemies.set(row.actorId,row);}
  return {status:'available',contacts:contacts.slice(-16),player,enemies,gap};
 },reset(){cursor=0;}};
}
