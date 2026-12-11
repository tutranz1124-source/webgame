// G13B1 opt-in cast recovery. Normalized core follow-through only; no new clock.
import {directCast,validDirectRelease} from './direct-mutations.mjs';
// Each beat uses a fraction of the existing contact or settle vector.
// Keep contact/neutral endpoints exact; no extra release, reach, or anticipation.
const BEATS=Object.freeze({
 acidTrail:[[.22,'contact',.48],[.48,'settle',1],[.78,'settle',-.20]],
 parasiteSeeds:[[.16,'contact',.35],[.38,'settle',1],[.66,'settle',-.24]],
 toxicGlands:[[.30,'contact',.62],[.54,'settle',1],[.82,'settle',.16]],
 bioelectricHorn:[[.10,'contact',.32],[.30,'settle',1],[.58,'settle',-.32]]
});
const smooth=u=>u*u*(3-2*u);
export function sampleDirectRecovery(a,contact,settle){
 if(!directCast(a?.weapon)||!validDirectRelease(a)||a.phase!=='follow-through'||!Number.isFinite(a.progress)||a.progress<0||a.progress>1)return null;
 if(a.progress===0)return contact.slice();
 const zero=contact.map(()=>0);
 if(a.progress===1)return zero;
 const knots=[[0,contact],...BEATS[a.weapon].map(([at,kind,scale])=>[at,(kind==='contact'?contact:settle).map((v,i)=>i===5?Math.max(0,v*scale):v*scale)]),[1,zero]];
 for(let i=1;i<knots.length;i++){
  const [end,b]=knots[i];if(a.progress>end)continue;
  const [start,v]=knots[i-1],u=smooth((a.progress-start)/(end-start));
  return v.map((x,j)=>x+(b[j]-x)*u);
 }
 return zero;
}
