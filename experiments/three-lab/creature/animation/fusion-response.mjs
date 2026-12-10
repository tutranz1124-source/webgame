import {validInterception,copyInterception} from './interception-receipt.mjs';
// G08B3: cosmetic response to A1 receipts, not a synthesized attack timeline.
const WINDOWS=Object.freeze({neuralRelease:.22,neuralImpact:.16,kineticRelease:.32,fortressAbsorb:.18,fortressBreak:.30,fortressPulse:.24});
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const finite=Number.isFinite;
const id=v=>Number.isSafeInteger(v)&&v>=0;
function keyFor(e){
 // A5.2 relay eligibility is captured at projectile launch by core, not
 // inferred from the current Neural rank. A relay impact has 1..5 actual hops.
 if(e.capstone!==undefined){
  if(e.capstone!=='execution-relay'||e.weapon!=='neural'||e.phase!=='impact'||!Array.isArray(e.points)||e.points.length<2||e.points.length>6||!e.points.every(p=>p&&finite(p.x)&&finite(p.y))||e.points[0].x!==e.x||e.points[0].y!==e.y)return null;
 }
 if(e.intercepted!==undefined&&(e.weapon!=='kinetic'||e.phase!=='release'||!validInterception(e.intercepted)))return null;
 if(e.weapon==='neural'&&e.phase==='release'&&id(e.projectileId)&&finite(e.angle))return 'neuralRelease';
 if(e.weapon==='neural'&&e.phase==='impact'&&id(e.projectileId))return 'neuralImpact';
 if(e.weapon==='kinetic'&&e.phase==='release'&&finite(e.angle)&&finite(e.radius)&&e.radius>0&&finite(e.charge)&&e.charge>=0&&e.charge<=1)return 'kineticRelease';
 if(e.weapon==='fortress'&&e.phase==='absorb'&&finite(e.absorbed)&&e.absorbed>0)return 'fortressAbsorb';
 if(e.weapon==='fortress'&&e.phase==='pulse'&&finite(e.radius)&&e.radius>0)return 'fortressPulse';
 if(e.weapon==='fortress'&&e.phase==='break'&&finite(e.radius)&&e.radius>0)return 'fortressBreak';
 return null;
}
/** One state per run. Host drains once, fans out same receipts to independent consumers. */
export function sampleFusionResponse(previous,input={}){
 const time=finite(input.time)?input.time:0,ranks=input.progression??{};
 const old=input.reset||!previous||time<previous.time?null:previous;
 const owns=w=>finite(ranks[w])&&ranks[w]>0;
 const terminal=!!input.defeated||['settlement','victory','defeat','abandoned'].includes(input.runPhase);
 const neutral=terminal||!!input.reduced;
 let high=old?.high??-1;
 const recent={};
 for(const [k,e] of Object.entries(old?.recent??{}))if(owns(e.weapon)&&time-e.born<WINDOWS[k])recent[k]=e;
 const receipts=Array.isArray(input.receipts)&&input.receipts.length<=128?input.receipts:[];
 const seen=new Set(),duplicates=new Set();
 for(const e of receipts)if(e&&id(e.id)){if(seen.has(e.id))duplicates.add(e.id);seen.add(e.id);}
 for(const e of receipts.filter(e=>e&&id(e.id)).slice().sort((a,b)=>a.id-b.id)){
  if(e.id<=high||!finite(e.born)||e.born>time||e.born<0||!finite(e.x)||!finite(e.y))continue;
  high=e.id;
  const key=keyFor(e);
  if(!key||duplicates.has(e.id)||!owns(e.weapon)||terminal||time-e.born>=WINDOWS[key])continue;
  recent[key]=Object.freeze({id:e.id,born:e.born,weapon:e.weapon,...(finite(e.angle)?{angle:e.angle}:{}),...(finite(e.radius)?{radius:e.radius}:{}),...(finite(e.charge)?{charge:e.charge}:{}),...(id(e.projectileId)?{projectileId:e.projectileId}:{}),...(e.intercepted!==undefined?{intercepted:copyInterception(e.intercepted)}:{}),...(e.capstone==='execution-relay'?{capstone:e.capstone,points:Object.freeze(e.points.map(p=>Object.freeze({x:p.x,y:p.y})))}:{})});
 }
 if(terminal)for(const k of Object.keys(recent))delete recent[k];
 const pulse=k=>neutral||!recent[k]?0:clamp(1-(time-recent[k].born)/WINDOWS[k]);
 const kineticCharge=terminal||!owns('kinetic')?0:clamp(input.kineticCharge);
 const shieldRatio=terminal||!owns('fortress')||!finite(input.shield)||!finite(input.maxShield)||input.maxShield<=0?0:clamp(input.shield/input.maxShield);
 const n=pulse('neuralRelease'),k=pulse('kineticRelease'),absorb=pulse('fortressAbsorb'),br=pulse('fortressBreak'),fp=pulse('fortressPulse');
 // Core angle is atan2(arenaY,arenaX); rig heading is atan2(worldX,worldZ).
 const heading=recent.kineticRelease?Math.PI/2-recent.kineticRelease.angle:finite(input.heading)?input.heading:0;
 const cues=Object.freeze({spitCharge:0,spitRelease:n,slapCharge:neutral?0:kineticCharge*.45,slapReach:k,slapWorldHeading:heading,fortressCharge:neutral?0:shieldRatio,fortressRelease:br,fortressPulse:fp});
 const relay=recent.neuralImpact?.capstone==='execution-relay'?recent.neuralImpact:null;
 const neuralRelay=relay?Object.freeze({id:relay.id,projectileId:relay.projectileId,points:relay.points}):null;
 const pose=Object.freeze({cues,kineticCharge,shieldRatio,neuralImpact:pulse('neuralImpact'),neuralRelay,fortressAbsorb:absorb,kineticReleaseCharge:k>0?recent.kineticRelease.charge:0,kineticRadius:recent.kineticRelease?.radius??null,kineticInterception:recent.kineticRelease?.intercepted??null,fortressRadius:recent.fortressBreak?.radius??null,fortressPulseRadius:recent.fortressPulse?.radius??null,neuralProjectileId:recent.neuralRelease?.projectileId??null});
 return {state:Object.freeze({time,high,recent:Object.freeze(recent)}),pose};
}
