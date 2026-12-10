// A4.1/A4.2 read-only enemy presentation adapter. No event or hit synthesis.
const finite=Number.isFinite;
const id=v=>Number.isSafeInteger(v)&&v>=0;
const kindOf=e=>e.boss?'boss':e.charger?'charger':e.shooter?'shooter':e.elite?'elite':e.exploder?'exploder':e.variant==='toxic'?'toxic':e.tactical?.kind==='controller'?'controller':null;
const phases=['anticipation','active','recovery'];
const patterns=['slam','reactor','inspection'];
export function applyEnemyAttackSnapshot(actor,act,snapshot,time){
 const s=snapshot,kind=kindOf(actor);
 if(!s||!kind||s.kind!==kind||!id(s.id)||!id(s.actorId)||s.actorId!==actor.id||actor.hp<=0||act.emerging||!finite(time)||!finite(s.startedAt)||s.startedAt<0||s.startedAt>time||!finite(s.windup)||s.windup<=0||!finite(s.progress)||s.progress<0||s.progress>1||!phases.includes(s.phase)||![s.x,s.y,s.radius].every(finite)||s.radius<=0)return act;
 if(s.releasedAt!==undefined&&(!finite(s.releasedAt)||s.releasedAt<s.startedAt||s.releasedAt>time||s.phase==='anticipation'))return act;
 if(s.projectileId!==undefined&&!id(s.projectileId))return act;
 // A controller has its own zone lifetime. D's authoritative controlWarning
 // remains the sole warning renderer; do not invent a charge or recovery.
 if(kind==='controller'){
  if(s.phase==='recovery')return act;
  return {...act,attackSnapshot:identity(s),phase:s.phase==='anticipation'?'windup':'control-active',wind:s.phase==='anticipation'?s.progress:0,recovery:0};
 }
 const phase=s.phase==='anticipation'?'windup':s.phase==='active'?'charge':'recovery';
 if(phase!==act.phase||s.phase==='active'&&kind!=='charger')return act;
 const lane=kind==='charger'||kind==='shooter'||kind==='boss'&&s.pattern==='inspection';
 if(kind==='boss'){
  if(![1,2,3].includes(s.attackTier)||s.pattern!==undefined&&!patterns.includes(s.pattern))return act;
  const locked=actor.boss.pattern?.kind??(actor.boss.laneEnd?'inspection':actor.boss.reactorTarget?'reactor':undefined);
  if(locked!==undefined&&s.pattern!==locked)return act;
 }
 if(lane&&(!finite(s.heading)||!finite(s.length)||s.length<0))return act;
 if(kind==='boss'&&s.pattern==='inspection'&&![s.endX,s.endY].every(finite))return act;
 const out={...act,attackSnapshot:identity(s),wind:phase==='windup'?s.progress:0,recovery:phase==='recovery'?1-s.progress:0};
 if(lane&&(kind!=='boss'||phase==='windup'))out.heading=s.heading;
 if(phase==='windup'){
  const attackKind=kind==='boss'?(s.pattern??'slam'):kind;
  // Shooter is only an aim ray; never an area hit. Explicit endpoints preserve
  // the locked origin and keep the renderer from reanchoring to a moving actor.
  out.warning=lane?{kind:'lane',attackKind,x:s.x,z:s.y,endX:kind==='boss'?s.endX:s.x+Math.sin(s.heading)*s.length,endZ:kind==='boss'?s.endY:s.y+Math.cos(s.heading)*s.length,length:s.length,heading:s.heading,radius:s.radius,progress:s.progress}:{kind:'circle',attackKind,x:s.x,z:s.y,radius:s.radius,progress:s.progress};
 }else out.warning=null;
 return out;
}
function identity(s){
 return Object.freeze({id:s.id,actorId:s.actorId,kind:s.kind,phase:s.phase,progress:s.progress,startedAt:s.startedAt,...(s.pattern===undefined?{}:{pattern:s.pattern}),...(s.attackTier===undefined?{}:{attackTier:s.attackTier}),...(s.releasedAt===undefined?{}:{releasedAt:s.releasedAt}),...(s.projectileId===undefined?{}:{projectileId:s.projectileId})});
}
/** One index per render frame. Reject ambiguous actor and instance IDs. */
export function indexEnemyAttackSnapshots(snapshots){
 const out=new Map(),actors=new Set(),ids=new Map(),bad=new Set();
 for(const s of Array.isArray(snapshots)?snapshots:[]){
  if(!s||!id(s.actorId)||!id(s.id))continue;
  if(actors.has(s.actorId))bad.add(s.actorId);
  if(ids.has(s.id)){bad.add(s.actorId);bad.add(ids.get(s.id));}
  actors.add(s.actorId);ids.set(s.id,s.actorId);out.set(s.actorId,s);
 }
 for(const actor of bad)out.delete(actor);
 return out;
}
