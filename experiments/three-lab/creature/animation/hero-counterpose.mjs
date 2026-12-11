// G13B23: optional hero support-arm counterpose. Read-only, no new clock,
// root translation, attack reach, stance, collision or damage changes.
import {validDirectRank,validDirectRelease} from './direct-mutations.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const smooth=u=>u*u*(3-2*u);
const freeze=Object.freeze;
const ZERO=freeze({load:0,horn:0,chitin:0,middle:freeze([0,0,0]),end:freeze([0,0,0])});
export function sampleHeroCounterpose({time,progression={},attacks=[],heading=0,chitinWeight=0,moving=false,neutral=false}={}){
 if(neutral||!Number.isFinite(time)||time<0||!Number.isFinite(heading))return ZERO;
 const c=validDirectRank(progression.chitinBlades)?clamp(chitinWeight,0,1):0;
 let h=0,side=0,forward=0,arc=0;
 if(validDirectRank(progression.bioelectricHorn)&&Array.isArray(attacks)&&attacks.length<=17){
  const rows=attacks.filter(a=>a?.weapon==='bioelectricHorn'),a=rows.length===1?rows[0]:null;
  if(a&&validDirectRelease(a)&&a.releasedAt<=time&&Number.isFinite(a.progress)&&a.progress>=0&&a.progress<=1){
   h=a.phase==='active'?1:a.phase==='follow-through'?1-smooth(a.progress):0;
   side=Math.sin(a.heading-heading);forward=Math.cos(a.heading-heading);
   if(a.phase==='follow-through')arc=Math.sin(Math.PI*a.progress)**2*h;
  }
 }
 const load=Math.max(h,c);
 if(!load)return ZERO;
 // The Horn leads a counter-sweep; simultaneous Chitin is subordinate, not
 // additive full-strength. Walking reduces the amplitude, not event timing.
 const residual=c*(1-h),gain=moving?.55:1;
 const end=[(-1.2*h-1.4*side*h-1.8*residual)*gain,
  (1.6*h+1.4*residual+.8*arc)*gain,
  (-2.4*forward*h-.8*residual+1.1*arc)*gain].map(v=>v||0);
 const middle=[end[0]*.65,(end[1]+.65*load*gain)*.65,end[2]*.65];
 return freeze({load,horn:h,chitin:c,middle:freeze(middle),end:freeze(end)});
}
export function applyHeroCounterpose(arms,pose){
 if(!pose.load)return arms;
 const arm=arms[0],add=(a,b)=>a.map((v,i)=>v+b[i]);
 return [{...arm,middle:add(arm.middle,pose.middle),end:add(arm.end,pose.end)},arms[1]];
}
