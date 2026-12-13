// G15B10: receipt-joined fatal captures and bounded cosmetic collapse. No clock, damage or live actor authority.
export function captureBridgeboundDeaths(previous,snapshot,events,frames){
 // Called once per complete step, before deleting the previous pose cache.
 // Frames are {actorId,frame} rows from the previous authoritative tick.
 if(previous?.mode!=='bridgebound'||snapshot?.mode!=='bridgebound'||previous.version!==1||snapshot.version!==1||previous.runId!==snapshot.runId||previous.status!=='running'||!Number.isSafeInteger(snapshot.tick)||snapshot.tick!==previous.tick+1||!Array.isArray(events)||!Array.isArray(frames)||!Array.isArray(previous.creatures)||!Array.isArray(snapshot.creatures))return [];
 const seen=new Set(),result=[],byId=new Map();
 let cursor=0;
 for(const e of events){
  if(e?.runId!==snapshot.runId||e.tick!==snapshot.tick||!Number.isSafeInteger(e.eventId)||e.eventId<=cursor)return [];
  cursor=e.eventId;byId.set(e.eventId,e);
 }
 const validPoint=p=>[p?.x,p?.y].every(Number.isFinite);
 const positive=e=>e?.result==='fatal'&&Number.isFinite(e.hpDamage)&&e.hpDamage>0&&e.targetHp===0;
 const live=id=>id===0?previous.player:previous.creatures.find(c=>c.id===id&&c.state==='active');
 const append=(id,cause,terminal)=>{
  if(seen.has(id)||!positive(cause)||!Number.isSafeInteger(cause.attackId)||cause.attackId<=0)return;
  const actor=live(id),f=frames.find(r=>r.actorId===id)?.frame;
  if(!actor||!(actor.hp>0)||!f||!validPoint(actor.position))return;
  const heading=id===0?f.heading:f.yaw;
  if(!Number.isFinite(heading)||!Array.isArray(f.arms)||!Array.isArray(f.legs)||f.arms.length!==2||f.legs.length!==(id===0?2:4))return;
  const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
  if(![...f.arms,...f.legs].every(r=>vector(r.root)&&vector(r.joint)&&vector(r.end)))return;
  if(id>0&&(!vector(f.root)||!Number.isFinite(f.pitch)||!Number.isFinite(f.scale)))return;
  if(id===0&&(!f.body||![f.body.y,f.body.pitch,f.body.roll].every(Number.isFinite)))return;
  let pos=actor.position,direction=null;
  if(cause.kind==='contact'){
   if(cause.targetId!==id||cause.sourceId===id||!validPoint(cause.targetPosition)||!validPoint(cause.direction)||Math.abs(Math.hypot(cause.direction.x,cause.direction.y)-1)>1e-5)return;
   pos=cause.targetPosition;direction={...cause.direction};
  }else if(cause.kind==='elementDamage'){
   if(id===0||cause.actorId!==id||cause.element!=='fire')return;
  }else if(cause.kind==='signatureDamage'){
   if(id===0||cause.actorId!==id||!validPoint(cause.targetPosition))return;
   pos=cause.targetPosition;
  }else return;
  // Snapshot-owned fatal hero position, actual target position for direct/
  // signature kills, previous active position for pre-movement burn tick.
  if(id===0){if(snapshot.status!=='defeat'||snapshot.player?.hp!==0||!validPoint(snapshot.player.position))return;pos=snapshot.player.position;}
  else if(snapshot.creatures.some(c=>c.id===id))return;
  const pose=JSON.parse(JSON.stringify(f));
  if(id>0){
   const dx=pos.x-pose.root[0],dz=pos.y-pose.root[2];
   const shift=v=>[v[0]+dx,v[1],v[2]+dz];
   pose.root=shift(pose.root);
   for(const r of [...pose.arms,...pose.legs]){for(const k of ['root','joint','end','target'])if(vector(r[k]))r[k]=shift(r[k]);}
  }
  // These are frozen render rows, not a new committed attack.
  pose.attackId=null;pose.reactionEventId=null;
  if(id>0){pose.phase='idle';pose.jawOpen=0;}else{pose.phase=null;pose.windowId=null;pose.hand=null;}
  seen.add(id);
  result.push({runId:snapshot.runId,actorId:id,tick:snapshot.tick,eventId:cause.eventId,terminalEventId:terminal.eventId,cause:cause.kind,heading,position:{...pos},direction,pose});
 };
 for(const e of events){
  if(e.kind==='kill'&&Number.isSafeInteger(e.actorId)&&e.actorId>0){
   const cause=Number.isSafeInteger(e.causeEventId)?byId.get(e.causeEventId):events.find(c=>c.kind==='contact'&&c.attackId===e.attackId&&c.targetId===e.actorId&&positive(c));
   if(cause&&cause.eventId<e.eventId&&cause.attackId===e.attackId)append(e.actorId,cause,e);
  }else if(e.kind==='defeat'){
   const cause=events.find(c=>c.kind==='contact'&&c.targetId===0&&positive(c)&&c.eventId<e.eventId);
   if(cause)append(0,cause,e);
  }
 }
 return result;
}
export function sampleBridgeboundDeath(capture,age,{reduced=false}={}){
 // Explicit presentation age, NOT a gameplay tick or self-running timer.
 if(!capture||!Number.isSafeInteger(capture.actorId)||capture.actorId<0||!Number.isFinite(age)||age<0||!Number.isFinite(capture.heading)||!capture.pose)return null;
 const hero=capture.actorId===0,duration=hero?48:30,lifetime=hero?72:60;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const u=smooth(age/duration),angle=(hero?1.40:1.27)*u;
 const d=capture.direction;
 // Direct hits fall away from contact. Secondary effects have no invented
 // direction: collapse backward relative to cached heading.
 const c=Math.cos(capture.heading),s=Math.sin(capture.heading),lx=d?c*d.x-s*d.y:0,lz=d?s*d.x+c*d.y:-1;
 const deathFade=hero?0:smooth((age-duration)/(lifetime-duration));
 const gain=reduced?.7:1;
 const frame={...capture.pose,...(hero?{}:{deathFade})};
 return {runId:capture.runId,actorId:capture.actorId,eventId:capture.eventId,frame,position:{...capture.position},heading:capture.heading,
  tilt:{pitch:lz*angle*gain,roll:-lx*angle*gain},deathFade,finished:age>=lifetime,visible:hero||age<lifetime,
  // Host updates the frozen rig first, then applies local tilt after yaw,
  // aligns actual rendered bounds to deck Y=0 and owns disposal.
  groundAlign:true};
}
