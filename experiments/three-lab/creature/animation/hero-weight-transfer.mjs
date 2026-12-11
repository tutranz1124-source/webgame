// G13B6: player-only grounded load transfer. No root translation, new
// hit, timer, foot teleport, or changes to world-space attack geometry.
import {validDirectRank,validDirectRelease} from './direct-mutations.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const smooth=v=>v*v*(3-2*v);
const ZERO=Object.freeze({load:0,chitin:0,horn:0,y:0,roll:0,brace:0,weightShift:0});
export function sampleHeroWeightTransfer({time,progression={},attacks=[],heading=0,chitinWeight=0,moving=false,neutral=false}={}){
 if(neutral||!Number.isFinite(time)||time<0)return ZERO;
 const chitin=validDirectRank(progression.chitinBlades)?clamp(chitinWeight,0,1):0;
 let horn=0,side=0;
 // Only the director's validated snapshot; do not infer a windup from cooldown.
 if(validDirectRank(progression.bioelectricHorn)&&Array.isArray(attacks)&&attacks.length<=17){
  const rows=attacks.filter(a=>a?.weapon==='bioelectricHorn');
  const a=rows.length===1?rows[0]:null;
  if(a&&validDirectRelease(a)&&a.releasedAt<=time&&Number.isFinite(a.progress)&&a.progress>=0&&a.progress<=1){
   if(a.phase==='active')horn=1;
   else if(a.phase==='follow-through')horn=1-smooth(a.progress);
   if(Number.isFinite(heading))side=Math.sin(a.heading-heading);
  }
 }
 const load=Math.max(chitin,horn);
 if(!load)return ZERO;
 // Reuse current stance; avoid summing load on simultaneous impacts.
 // Chitin has no signed aim, Horn uses accepted +Z-forward world heading.
 const locomotion=moving?.45:1,shift=(side*horn*.18*locomotion)||0;
 return Object.freeze({load,chitin,horn,y:-.45*load*locomotion,roll:(-.018*side*horn*locomotion)||0,
  brace:.68*load,weightShift:shift});
}
export function applyHeroWeightTransfer(body,style,pose){
 if(!pose.load)return {body,style};
 const old=style.stance;
 return {body:{...body,y:clamp(body.y+pose.y,-6,7),roll:clamp(body.roll+pose.roll,-.32,.32)},
  style:Object.freeze({...style,stance:Object.freeze({brace:Math.max(old.brace,pose.brace),
   weightShift:clamp(old.weightShift+pose.weightShift,-.65,.65)})})};
}
