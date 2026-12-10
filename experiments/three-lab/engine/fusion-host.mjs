import {validInterception} from './interception-effects.mjs';
// G08A1 optional host seam. No attack timeline, new hit, or replay of existing arc/sweep.
const phases=Object.freeze({neural:['release','impact'],kinetic:['release'],fortress:['absorb','break','pulse']});
const finite=(...xs)=>xs.every(Number.isFinite);
function valid(e,t){
 if(!e||!validInterception(e)||typeof e.weapon!=='string'||!Object.hasOwn(phases,e.weapon)||!phases[e.weapon].includes(e.phase)||!Number.isSafeInteger(e.id)||e.id<1||!finite(e.x,e.y,e.born)||e.born<0||e.born>t+1e-7)return false;
 if(e.weapon==='neural')return Number.isSafeInteger(e.projectileId)&&e.projectileId>=0&&(e.phase==='release'?finite(e.angle):Array.isArray(e.points)&&e.points.length<=128&&e.points.every(p=>p&&finite(p.x,p.y)));
 if(e.weapon==='kinetic')return finite(e.angle,e.radius,e.charge)&&e.radius>0&&e.charge>=0&&e.charge<=1;
 return e.phase==='absorb'?finite(e.absorbed)&&e.absorbed>0:finite(e.radius)&&e.radius>0;
}
export function sweepScale(sweep){
 const r=sweep?.radius;
 return Number.isFinite(r)&&r>0?r/78:1;
}
export function createFusionHost(){
 let watermark=0,breaks=[],latest=[],invalid=0;
 return {sample(sim){
  const elapsed=sim?.elapsed;
  latest=[];
  if(!Number.isFinite(elapsed))return latest;
  // G07 has no such drain. Once available, the renderer is its sole consumer.
  const batch=typeof sim.drainFusionCues==='function'?sim.drainFusionCues():[];
  const seen=new Set();let next=watermark;
  for(const e of Array.isArray(batch)?batch:[]){
   if(!valid(e,elapsed)){invalid++;continue;}
   if(e.id<=watermark||seen.has(e.id))continue;
   seen.add(e.id);next=Math.max(next,e.id);latest.push(e);
   if(e.weapon==='fortress'&&(e.phase==='break'||e.phase==='pulse'))breaks.push({id:e.id,x:e.x,y:e.y,born:e.born,radius:e.radius,chain:false,...(e.phase==='pulse'?{pulse:true}:{})});
  }
  watermark=next;breaks=sim.runResult?[]:breaks.filter(b=>elapsed>=b.born&&elapsed-b.born<.24).slice(-24);
  return latest;
 },response(sim){return {receipts:latest,kineticCharge:sim.kineticCharge,shield:sim.shield,maxShield:sim.maxShield};},bursts(base){return breaks.length?[...base,...breaks]:base;},
 reset(){watermark=0;breaks=[];latest=[];invalid=0;},diagnostics(){return {watermark,invalid,activeBreaks:breaks.length};}};
}
