// G13B5: correlate accepted receipts; never create an attack, damage or VFX.
// Host supplies the same once-drained arrays to all consumers. IDs are run-local
// and the three sequence namespaces are independent.
import {validDirectRank} from './direct-mutations.mjs';
const id=v=>Number.isSafeInteger(v)&&v>0;
const finite=Number.isFinite;
const point=p=>finite(p?.x)&&finite(p?.y);
const batch=(v,max=128)=>Array.isArray(v)&&v.length<=max?v:[];
const freeze=Object.freeze;
function unique(rows,key='id'){
 const map=new Map();
 for(const row of rows)if(id(row?.[key]))map.set(row[key],map.has(row[key])?null:row);
 return map;
}
function link(target,receipt,kind,impacts,claims){
 const impactId=target.impactId;
 let status='missing';
 if(impactId===null)status=target.hpDamage===0?'no-hp-loss':'mismatch';
 else if(!id(impactId)||target.hpDamage<=0||claims.get(impactId)!==1)status='mismatch';
 else if(impacts.has(impactId)){
  const hit=impacts.get(impactId);
  status=hit&&hit.kind===kind&&['enemy','biter','intern','reject'].includes(hit.creature)&&hit.target===target.id&&
   hit.born===receipt.born&&hit.amount===target.hpDamage&&hit.x===target.x&&hit.y===target.y?'matched':'mismatch';
 }
 return freeze({targetId:target.id,x:target.x,y:target.y,hpDamage:target.hpDamage,impactId,status});
}
const validTarget=t=>id(t?.id)&&point(t)&&finite(t.hpDamage)&&t.hpDamage>=0&&(t.impactId===null||id(t.impactId));
function matchCast(c,attacks){
 if(!attacks.has(c.attackId))return 'missing';
 const a=attacks.get(c.attackId);
 if(!a||a.weapon!=='bioelectricHorn'||a.releasedAt!==c.born||!finite(a.heading))return 'mismatch';
 const expected=Math.atan2(Math.cos(c.angle),Math.sin(c.angle)),delta=a.heading-expected;
 return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<1e-8?'matched':'mismatch';
}
export function samplePilotImpactLinks(previous,{time,enabled=false,reset=false,quiet=false,reduced=false,paused=false,chitin=[],horn=[],impacts=[],attacks=[]}={}){
 if(!enabled||!finite(time)||time<0)return {state:null,links:null};
 const old=!reset&&previous?previous:null;
 const rewind=!!old&&time<old.time;
 let chitinHigh=old?.chitinHigh??0,hornHigh=old?.hornHigh??0;
 const contactRows=unique(batch(chitin)),castRows=unique(batch(horn)),impactRows=unique(batch(impacts)),attackRows=unique(batch(attacks));
 const claims=new Map(),attackClaims=new Map();
 const claim=t=>{if(id(t?.impactId))claims.set(t.impactId,(claims.get(t.impactId)??0)+1);};
 // Duplicate ownership never becomes an accepted match, even across weapons.
 for(const c of contactRows.values())if(c)claim(c);
 for(const c of castRows.values())if(c){
  if(id(c.attackId))attackClaims.set(c.attackId,(attackClaims.get(c.attackId)??0)+1);
  for(const t of batch(c.targets,16))claim(t);
 }
 const contacts=[],casts=[];
 const mute=reset||quiet||reduced||paused||rewind||!!(old&&time-old.time>.25);
 for(const [key,c] of [...contactRows].sort((a,b)=>a[0]-b[0])){
  if(key<=chitinHigh)continue;
  if(c&&(!finite(c.born)||c.born<0||c.born>time))continue;
  chitinHigh=key;
  if(mute||!c||time-c.born>=.18||!validDirectRank(c.rank)||!id(c.bladeId)||
    c.bladeId>2+Math.floor((c.rank-1)/2)||![c.bladeX,c.bladeY,c.bladeAngle].every(finite))continue;
  const target={id:c.targetId,x:c.x,y:c.y,hpDamage:c.hpDamage,impactId:c.impactId};
  if(!validTarget(target))continue;
  contacts.push(freeze({id:key,born:c.born,rank:c.rank,bladeId:c.bladeId,bladeX:c.bladeX,bladeY:c.bladeY,
   bladeAngle:c.bladeAngle,target:link(target,c,'slap',impactRows,claims)}));
 }
 for(const [key,c] of [...castRows].sort((a,b)=>a[0]-b[0])){
  if(key<=hornHigh)continue;
  if(c&&(!finite(c.born)||c.born<0||c.born>time))continue;
  hornHigh=key;
  if(mute||!c||time-c.born>=.24||!validDirectRank(c.rank)||!id(c.attackId)||!point(c)||
    !finite(c.angle)||!finite(c.length)||c.length<=0||!finite(c.halfWidth)||c.halfWidth<=0||
    !Array.isArray(c.targets)||!c.targets.length||c.targets.length>16||
    !c.targets.every(validTarget)||unique(c.targets).size!==c.targets.length)continue;
  casts.push(freeze({id:key,attackId:c.attackId,born:c.born,rank:c.rank,x:c.x,y:c.y,angle:c.angle,length:c.length,halfWidth:c.halfWidth,
   attackStatus:attackClaims.get(c.attackId)===1?matchCast(c,attackRows):'mismatch',targets:freeze(c.targets.map(t=>link(t,c,'electric',impactRows,claims)))}));
 }
 return {state:freeze({time,chitinHigh,hornHigh}),links:freeze({contacts:freeze(contacts),casts:freeze(casts)})};
}
