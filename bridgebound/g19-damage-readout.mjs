// G19/G46/G53 presentation only: authoritative damage receipts, tiered burst/heavy/break readouts, active ticks.
export const DAMAGE_READOUT_CAP=12;
export const DAMAGE_READOUT_TICKS=36;
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function classifyTier(e,incoming){
 if(incoming)return 'incoming';
 if(e.g23Ultimate||Number(e.g23DamageBonus)>0)return 'ultimate';
 if(Number(e.timedCounterBonus)>0||Number(e.bossExposureBonus)>0||Number(e.chainBonus)>0||e.g21Art||Number(e.counterBonus)>0)return 'burst';
 if(e.result==='fatal')return 'fatal';
 return 'normal';
}
function injectDamageStyles(doc){
 if(!doc?.head||typeof doc.createElement!=='function'||doc.getElementById('g46-damage-styles'))return;
 const style=doc.createElement('style');style.id='g46-damage-styles';
 style.textContent='.damage-number[data-tier=burst]{color:#ffd778!important;font-size:19px;font-weight:800;text-shadow:0 2px 8px #000,0 0 10px #ff9e3d99}'+
  '.damage-number[data-tier=ultimate]{color:#fff5c2!important;font-size:22px;font-weight:900;text-shadow:0 2px 10px #000,0 0 14px #ffd24ccc}'+
  '.damage-number[data-tier=fatal]{color:#ffab84!important;font-size:18px;font-weight:800;text-shadow:0 2px 8px #000,0 0 8px #ff5a3d88}'+
  '.damage-number[data-break=true]{color:#8effd4!important;text-shadow:0 2px 10px #000,0 0 12px #52e8b0cc}'+
  '.damage-number[data-heavy=true]{font-size:23px;font-weight:900;text-shadow:0 2px 10px #000,0 0 14px #ff7b3dcc}';
 doc.head.append(style);
}
export function createDamageReadout(){
 let runId=null,tick=-1,cursor=0,lastIncoming=-Infinity,rows=[];
 function reset(s){runId=s.runId;tick=s.tick;cursor=0;lastIncoming=-Infinity;rows.length=0;}
 function consume(s,events){
  if(s.runId!==runId)throw Error('Damage readout run mismatch');
  if(s.tick===tick){if(events.some(e=>e.runId!==runId||e.tick!==tick||e.eventId>cursor))throw Error('Damage readout replay gap');return;}
  if(s.tick!==tick+1)throw Error('Damage readout tick gap');
  let next=cursor;for(const e of events)if(e.runId!==runId||e.tick!==s.tick||e.eventId!==++next)throw Error('Damage readout receipt gap');
  tick=s.tick;cursor=next;
  while(rows.length&&tick-rows[0].tick>=DAMAGE_READOUT_TICKS)rows.shift();
  if(s.status!=='running'){rows.length=0;lastIncoming=-Infinity;return;}
  for(const e of events){
   if(!['contact','g21HazardDamage'].includes(e.kind)||!['hit','fatal'].includes(e.result)||!Number.isFinite(e.hpDamage)||e.hpDamage<=0)continue;
   const incoming=e.targetId===0&&Number.isSafeInteger(e.sourceId)&&(e.sourceId>0||e.kind==='g21HazardDamage'&&e.hazardKind==='forgeVent'&&e.sourceId===-1);
   const outgoing=e.sourceId===0&&Number.isSafeInteger(e.targetId)&&e.targetId>0;
   if(!incoming&&!outgoing)continue;
   if(incoming)lastIncoming=tick;
   if(!finite(e.targetPosition))continue;
   const tier=classifyTier(e,incoming);
   const heavy=!incoming&&e.hpDamage>=60;
   const exposed=!incoming&&Number(e.bossExposureBonus)>0;
   rows.push({eventId:e.eventId,tick,amount:e.hpDamage,x:e.targetPosition.x,z:e.targetPosition.y,incoming,fatal:e.result==='fatal',tier,burst:tier==='burst'||tier==='ultimate',heavy,exposed});
   if(rows.length>DAMAGE_READOUT_CAP)rows.shift();
  }
 }
 function read(){
  const age=tick-lastIncoming;
  return {rows:rows.map(r=>({...r,age:(tick-r.tick)/DAMAGE_READOUT_TICKS})),danger:age<18?Math.max(0,1-age/18):0};
 }
 return {reset,consume,read};
}

// Reuse DOM elements and one scratch vector; no extra Three.js draws or timers.
export function createDamageOverlay(T,layer,vignette,{reduced=false}={}) {
 injectDamageStyles(layer.ownerDocument);
 const nodes=Array.from({length:DAMAGE_READOUT_CAP},()=>{
  const el=layer.ownerDocument.createElement('span');el.className='damage-number';el.hidden=true;layer.append(el);return el;
 });
 const v=new T.Vector3();
 function clear(){for(const el of nodes)el.hidden=true;vignette.style.opacity='0';}
 function draw(model,camera,enabled){
  if(!enabled){clear();return;}
  const {rows,danger}=model.read();
  vignette.style.opacity=String(reduced?0:danger*.48);
  for(let i=0;i<nodes.length;i++){
   const el=nodes[i],r=rows[i];if(!r){el.hidden=true;continue;}
   v.set(r.x,r.incoming?14:9,r.z).project(camera);
   if(![v.x,v.y,v.z].every(Number.isFinite)||Math.abs(v.x)>1||Math.abs(v.y)>1||v.z< -1||v.z>1){el.hidden=true;continue;}
   const text=(r.incoming?'−':'')+String(r.amount);
   if(el.textContent!==text)el.textContent=text;
   el.dataset.incoming=String(r.incoming);el.dataset.fatal=String(r.fatal);
   el.dataset.tier=r.tier??'normal';
   el.dataset.heavy=String(!!r.heavy);
   el.dataset.break=String(!!r.exposed);
   el.style.left=((v.x+1)*50)+'%';el.style.top=((1-v.y)*50)+'%';
   const pop=reduced?1:r.tier==='ultimate'||r.heavy?(1+.40*Math.max(0,1-r.age*3.5)):r.tier==='burst'||r.fatal?(1+.24*Math.max(0,1-r.age*4)):1;
   // Screen-relative rise, not a world/actor movement or hitbox correction.
   el.style.transform='translate(-50%, '+(-8-(reduced?0:r.age*26))+'px) scale('+pop.toFixed(3)+')';
   el.style.opacity=String(reduced?1:Math.min(1,(1-r.age)*2));
   el.hidden=false;
  }
 }
 function dispose(){clear();for(const el of nodes)el.remove();}
 return {draw,clear,dispose};
}
