// G14B17: localize B13 arm/organ proxy overlaps for human socket review.
// D14 shoulder IDs use LEFT=0, RIGHT=1. No exemptions or pose corrections.
import {inspectHumanoidArmClearance} from './humanoid-arm-clearance.mjs';
const freeze=Object.freeze;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const clamp=v=>Math.max(0,Math.min(1,v));
const at=(a,d,t)=>a.map((v,i)=>v+d[i]*t);
// Closed centerline interval inside the combined capsule/sphere radius.
// This is envelope contact localization, NOT mesh intersection depth.
function interval(a,b,c,r){
 const d=sub(b,a),w=sub(a,c),n=dot(d,d),len=Math.sqrt(n);
 const t=n?clamp(-dot(w,d)/n):0,nearest=at(a,d,t);
 if(!n)return {length:0,from:0,to:0,nearestFraction:0,nearest};
 const lineT=-dot(w,d)/n,perp=sub(at(a,d,lineT),c);
 const half=Math.sqrt(Math.max(0,r*r-dot(perp,perp))/n);
 return {length:len,from:clamp(lineT-half),to:clamp(lineT+half),nearestFraction:t,nearest};
}
/** All B13 flags survive. A proximal candidate is only a review hint:
 * an upper-arm overlap begins at its root AND involves torso or own shoulder.
 * The explicit root-span threshold is provisional, never an exemption. */
export function localizeHumanoidContacts(packet,{proximalFraction=.25}={}){
 if(!Number.isFinite(proximalFraction)||proximalFraction<=0||proximalFraction>.5)throw new RangeError('Invalid proximal review fraction');
 if(packet?.organs?.some(o=>o.intentionalContacts?.length))throw new RangeError('Socket exemptions require separate review');
 const raw=inspectHumanoidArmClearance(packet);
 const overlaps=raw.unexpected.map(hit=>{
  if(hit.kind!=='organ')return freeze({...hit,classification:'non-organ',localization:null});
  const [side,part]=hit.a.split(':'),i=side==='right'?0:1,arm=packet.arms[i],o=packet.organs.find(x=>x.id===hit.b);
  const [a,b]=part==='upper'?[arm.root,arm.joint]:part==='forearm'?[arm.joint,arm.end]:[arm.end,arm.end];
  const q=interval(a,b,o.center,packet.radii[i][part]+o.radius);
  const own=side==='right'?'shoulder-1':'shoulder-0';
  const socket=part==='upper'&&(o.id==='torso'||o.id===own)&&q.from<=1e-9&&q.length>0;
  const classification=socket?(q.to<=proximalFraction?'proximal-socket-candidate':'socket-extends-distally'):'non-socket-organ';
  return freeze({...hit,classification,localization:freeze({...q,nearest:freeze(q.nearest),spanUnits:(q.to-q.from)*q.length})});
 });
 const counts=freeze({proximal:overlaps.filter(x=>x.classification==='proximal-socket-candidate').length,
  distal:overlaps.filter(x=>x.classification==='socket-extends-distally').length,
  other:overlaps.filter(x=>!['proximal-socket-candidate','socket-extends-distally'].includes(x.classification)).length});
 return freeze({status:raw.status,raw,overlaps:freeze(overlaps),counts,proximalFraction,policy:'review-only; no exemptions'});
}
