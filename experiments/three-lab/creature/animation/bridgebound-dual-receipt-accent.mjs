// B presentation-only secondary cross-cut accent. D owns drawing/lifecycle.
// This is an impact accent, NOT a blade tip, inferred collision, or additional attack.
const LIFE=12,MAX=6;
const int=n=>Number.isSafeInteger(n)&&n>=0;
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const direction=p=>point(p)&&Math.abs(Math.hypot(p.x,p.y)-1)<1e-5;
const copy=p=>({x:p.x,y:p.y});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
export const DUAL_ACCENT_LIFETIME=LIFE;
export function advanceDualReceiptAccent(previous,snapshot,events){
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||typeof snapshot.runId!=='string'||!snapshot.runId||
 !int(snapshot.tick)||!Array.isArray(events))return null;
 const {runId,tick}=snapshot,same=previous?.runId===runId;
 if(same&&tick<previous.tick)return null;
 const enabled=snapshot.g16?.profile==='g17OpenCrossing'&&snapshot.weaponId==='dualBlades';
 let cursor=same?previous.cursor:0;
 let gap=Boolean(same&&tick>previous.tick+1||!same&&tick>1);
 const batch=[];
 for(const e of events){
  if(e?.runId!==runId||!int(e.eventId)||e.eventId===0){gap=true;continue;}
  if(e.eventId<=cursor)continue;
  if(e.eventId!==cursor+1||e.tick!==tick||same&&tick===previous.tick)gap=true;
  cursor=e.eventId;batch.push(e);
 }
 if(!enabled||snapshot.status!=='running'||gap)return {state:{runId,tick,cursor,cues:[],gap},accepted:[],gap};
 const live=(same?previous.cues:[]).filter(c=>tick-c.tick>=0&&tick-c.tick<LIFE);
 const accepted=[],attack=snapshot.player?.attack;
 if(attack?.definitionId==='bladeCrossCut'&&attack.weaponId==='dualBlades'&&attack.phase==='contact'&&
 int(attack.id)&&attack.id>0&&int(attack.targetId)&&attack.targetId>0&&direction(attack.heading)&&
 attack.contactTick===tick&&Array.isArray(attack.windows)&&attack.windows.some(w=>w.windowId===attack.windowId&&w.tick===tick)){
  const targets=new Set();
  const cap=attack.weaponSkills?.maxTargets;
  if(!int(cap)||cap<1||cap>MAX)return {state:{runId,tick,cursor,cues:[],gap:true},accepted:[],gap:true};
  const contacts=batch.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.attackId===attack.id&&e.windowId===attack.windowId&&e.definitionId===attack.definitionId);
  for(const e of contacts){
   if(!int(e.targetId)||e.targetId===0||targets.has(e.targetId)||targets.size>=cap)return {state:{runId,tick,cursor,cues:[],gap:true},accepted:[],gap:true};
   targets.add(e.targetId);
   if(e.targetId===attack.targetId||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0||
    !Number.isFinite(e.targetHp)||e.targetHp<0||(e.result==='fatal')!==(e.targetHp===0)||
    !point(e.sourcePosition)||!point(e.targetPosition)||!direction(e.direction))continue;
   const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y,distance=Math.hypot(dx,dz);
   const reach=e.g16?.reach;if(!Number.isFinite(reach)||reach<=0||distance<=1e-8||distance>reach+1e-5)continue;
   const angle=Math.atan2(attack.heading.y*dx-attack.heading.x*dz,attack.heading.x*dx+attack.heading.y*dz);
   const arc=attack.weaponSkills?.arcCos;if(!Number.isFinite(arc)||Math.cos(angle)<arc-1e-5)continue;
   // Exact receipt anchor, tangent only. Never emit a connecting blade or hitbox.
   accepted.push({runId,tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,
    source:copy(e.sourcePosition),target:copy(e.targetPosition),direction:copy(e.direction),
    tangent:{x:-e.direction.y,y:e.direction.x},angle,distance,kind:'secondaryImpactAccent',fatal:e.result==='fatal'});
  }
 }
 const cues=[...live,...accepted].slice(-MAX);
 return {state:{runId,tick,cursor,cues,gap:false},accepted,gap:false};
}
export function sampleDualReceiptAccent(state,{runId,tick,reduced=false}={}){
 if(state?.runId!==runId||state.tick!==tick||state.gap||typeof reduced!=='boolean')return [];
 return state.cues.flatMap(c=>{
  const age=tick-c.tick;if(age<0||age>=LIFE)return [];
  const u=age/LIFE,fade=1-smooth(u);
  return [{...c,source:copy(c.source),target:copy(c.target),direction:copy(c.direction),tangent:copy(c.tangent),
   age,opacity:fade*(reduced?.48:.85),halfLength:reduced?4:5+4*smooth(u),width:reduced?1:1.5,
   // Render at target only. No world displacement, extra damage, or hit-stop.
   offset:reduced?0:2*smooth(u)}];
 });
}
