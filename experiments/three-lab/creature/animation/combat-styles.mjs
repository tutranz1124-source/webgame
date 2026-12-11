// G08B2: body-local cosmetic offsets driven only by accepted attack snapshots.
// Columns: lift, pitch, roll, reach, elbowLift, brace, jaw, core, organ.
import {PLAYER_ATTACK_IDS} from './director.mjs';
import {directCast,validDirectRelease} from './direct-mutations.mjs';
import {sampleDirectRecovery} from './direct-choreography.mjs';
const profile=(wind,contact,settle)=>Object.freeze([wind,contact,settle].map(v=>Object.freeze(v)));
const PROFILES=Object.freeze({
 spit:profile([-0.6,-.08,0,0,0,.4,.08,.04,.08],[.5,.13,0,0,-.6,.7,.25,-.06,-.10],[0,.025,0,0,0,.1,.04,0,0]),
 slappy:profile([-1,-.035,-.09,-3,2.5,.85,0,.035,0],[.2,.08,.10,5,1,1,0,-.025,0],[-.25,.025,.035,2,-.5,.3,0,0,0]),
 bubble:profile([-1.1,-.06,0,0,1,.75,.04,.07,.15],[.7,.11,0,0,-1,.55,.08,-.065,-.14],[.12,.02,0,0,0,.15,0,.015,.035]),
 wiring:profile([-.35,-.04,.035,0,1.6,.6,.025,.04,0],[.15,.045,-.055,0,2.4,.8,.09,-.03,0],[0,0,.018,0,.5,.2,0,0,0]),
 shock:profile([-1.2,-.075,.025,0,1.4,.85,.05,.075,.18],[.55,.10,-.045,0,2,.85,.12,-.075,-.16],[.1,.025,.02,0,.4,.2,.01,.015,.04]),
 slobber:profile([-1.35,-.06,-.12,-4,3,.95,.03,.05,.10],[.25,.11,.12,6,-.8,1,.08,-.035,-.08],[-.55,.055,.055,3,-1.4,.45,.02,.01,.04]),
 acid:profile([-.55,-.05,.015,0,.6,.55,.03,.035,.12],[.35,.14,-.025,0,-.7,.75,.13,-.045,-.15],[0,.015,0,0,0,.1,.015,0,.02]),
 handshake:profile([-1,-.045,-.08,-2,3.5,.85,.03,.045,0],[.4,.085,.11,4,2.5,1,.10,-.035,0],[-.15,.025,-.025,1,.7,.3,.02,0,0]),
 // Rear secretion: crouch and counterlean; no jaw, gut or melee duplication.
 acidTrail:profile([0,0,0,0,0,0,0,0,0],[-.55,-.095,.035,0,.25,.55,0,-.035,0],[.15,.04,-.012,0,0,.20,0,.025,0]),
 // Primary seed ejection: directional torso compression and elastic recoil.
 // No jaw/gut/gland reuse, melee reach, delayed detonation or extra cast.
 parasiteSeeds:profile([0,0,0,0,0,0,0,0,0],[.28,.075,.065,0,.35,.48,0,-.045,0],[-.22,-.045,-.03,0,.12,.15,0,.025,0]),
 // Radial exhalation: symmetric torso compression and expansion, not a projectile or a directional strike.
 toxicGlands:profile([0,0,0,0,0,0,0,0,0],[-.7,.025,0,0,.45,.68,0,-.065,0],[.38,-.02,0,0,-.15,.18,0,.045,0]),
 // Horn discharge: sharp head/body recoil along accepted aim, no speculative charge.
 bioelectricHorn:profile([0,0,0,0,0,0,0,0,0],[.42,-.115,.085,0,.3,.82,0,-.045,0],[-.28,.055,-.035,0,-.12,.32,0,.025,0])
});
export const COMBAT_STYLE_IDS=Object.freeze(Object.keys(PROFILES));
// G10: authored recovery beats on the actual post-release phase.
// Each fraction is normalized to core's existing follow-through window.
// No extra attack, anticipation or timer. Legacy explicit clips stay intact.
const BEATS=Object.freeze({
 spit:Object.freeze({at:.36,settle:Object.freeze([-.18,-.035,0,0,.25,.2,.025,.025,.035])}),
 slappy:Object.freeze({at:.48,sweep:.72}),
 bubble:Object.freeze({at:.48,settle:Object.freeze([-.3,-.025,0,0,.35,.3,0,.025,.055])}),
 wiring:Object.freeze({at:.28,settle:Object.freeze([-.12,-.025,.018,0,.55,.32,.015,.015,0])}),
 shock:Object.freeze({at:.42}),
 slobber:Object.freeze({at:.52,sweep:.56}),
 acid:Object.freeze({at:.4}),
 handshake:Object.freeze({at:.35,sweep:.45}),
 acidTrail:Object.freeze({at:.46}),
 parasiteSeeds:Object.freeze({at:.38}),
 toxicGlands:Object.freeze({at:.48}),
 bioelectricHorn:Object.freeze({at:.30})
});
const ZERO=Object.freeze(Array(9).fill(0));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const mix=(a,b,t)=>{const u=clamp(t,0,1),s=u*u*(3-2*u);return a.map((v,i)=>v+(b[i]-v)*s);};
function sampleClip(a,directChoreography=false){
 if(!a||!Object.hasOwn(PROFILES,a.weapon)||!Number.isFinite(a.progress)||a.progress<0||a.progress>1)return ZERO;
 if(directCast(a.weapon)&&!validDirectRelease(a))return ZERO;
 const [wind,contact,settle]=PROFILES[a.weapon],u=a.progress;
 if(a.releasedAt!==undefined){
  if(!Number.isFinite(a.releasedAt)||a.releasedAt<0)return ZERO;
  if(a.phase==='active')return contact;
  if(a.phase==='follow-through'){
   const beat=BEATS[a.weapon],rest=beat.settle??settle;
   if(directChoreography&&directCast(a.weapon))return sampleDirectRecovery(a,contact,rest)??ZERO;
   return u<=beat.at?mix(contact,rest,u/beat.at):mix(rest,ZERO,(u-beat.at)/(1-beat.at));
  }
  return ZERO;
 }
 switch(a.phase){
  case 'anticipation':return mix(ZERO,wind,u);
  case 'active':return mix(wind,contact,u/.2);
  case 'follow-through':return mix(contact,settle,u);
  case 'recovery':return mix(settle,ZERO,u);
  default:return ZERO;
 }
}
// Existing IK treats stance as a future landing hint, never a movement command.
function composeStance(brace,weightShift,evolution,neutral){
 if(neutral)return Object.freeze({brace:0,weightShift:0});
 const cues=evolution?.cues;
 const tendril=clamp(cues?.tendrilRelease,0,1),bone=clamp(cues?.boneRelease,0,1),absorb=clamp(cues?.membraneAbsorb,0,1);
 // Follow the same directional torso accent as Tendril recovery.
 // A held shield meter alone must not create a step or release.
 const roll=clamp(evolution?.body?.roll,-.1,.1);
 return Object.freeze({brace:clamp(Math.max(brace,.85*tendril,.95*bone,.60*absorb),0,1),weightShift:clamp(weightShift+4*roll,-.65,.65)});
}
export function sampleCombatStyle(attacks=[],heading=0,neutral=false,evolution=null,options={}){
 const sum=Array(9).fill(0),arm=[0,0,0],counter=[0,0,0];
 let organGland=0,organGut=0;
 const list=!neutral&&Array.isArray(attacks)&&attacks.length<=PLAYER_ATTACK_IDS.length?attacks:[];
 for(const a of list){
  const v=sampleClip(a,options?.directChoreography===true);if(v===ZERO)continue;
  const angle=Number.isFinite(a.heading)&&Number.isFinite(heading)?a.heading-heading:0;
  const melee=['slappy','slobber','handshake'].includes(a.weapon);
  const postRelease=a.releasedAt!==undefined;
  for(let i=0;i<sum.length;i++)sum[i]+=v[i];
  // Body weight follows the accepted cast direction, not a fixed right lean.
  // The additive hand accent follows a small cross-body arc after contact.
  // Base arm reach and all hit geometry still belong to the existing layers.
  if(directCast(a.weapon)?.directional){
   sum[1]+=v[1]*(Math.cos(angle)-1);
   sum[2]+=v[2]*(Math.sin(angle)-1);
  }
  let reachAngle=angle;
  if(melee&&postRelease){
   sum[2]+=v[2]*(Math.sin(angle)-1);
   sum[1]+=v[2]*.35*Math.cos(angle);
   if(a.phase==='follow-through')reachAngle-=BEATS[a.weapon].sweep*Math.sin(Math.PI*a.progress)**2;
  }
  if(melee){arm[0]+=Math.sin(reachAngle)*v[3];arm[1]+=v[4];arm[2]+=Math.cos(reachAngle)*v[3];// Supporting arm counters the actual sweep, with a smooth inward tuck during recovery.
   // Keep the dominant hand, sockets and contact direction unchanged.
   const tuck=postRelease&&a.phase==='follow-through'?Math.sin(Math.PI*a.progress)**2:0;
   const counterWeight=.25+.12*tuck;
   counter[0]-=Math.sin(reachAngle)*v[3]*counterWeight;counter[1]+=v[5]*(.65+.25*tuck);counter[2]-=Math.cos(reachAngle)*v[3]*counterWeight;}
  else{arm[1]+=v[4]*.5;counter[1]+=v[4]*.5;}
  if(a.weapon==='spit'||a.weapon==='slobber')organGland+=v[8];
  if(['bubble','shock','acid'].includes(a.weapon))organGut+=v[8];
 }
 const bounded=v=>Object.freeze([clamp(v[0],-6,6),clamp(v[1],-3,4),clamp(v[2],-6,6)]);
 return Object.freeze({body:Object.freeze({y:clamp(sum[0],-2,1.5),pitch:clamp(sum[1],-.17,.17),roll:clamp(sum[2],-.16,.16)}),arms:Object.freeze([bounded(counter),bounded(arm)]),stance:composeStance(sum[5],sum[2]*4,evolution,neutral),jaw:1+clamp(sum[6],-.1,.28),core:1+clamp(sum[7],-.1,.1),gland:1+clamp(organGland,-.17,.17),gut:1+clamp(organGut,-.18,.18)});
}
/** Compose once after secondary motion, before attachment sockets are evaluated. */
export function applyCombatStyle(attack,body,arms,style){
 const scale=(v,f)=>v.map(x=>x*f);
 return {attack:{...attack,core:scale(attack.core,style.core),jaw:scale(attack.jaw,style.jaw),gland:{...attack.gland,scale:scale(attack.gland.scale,style.gland)},gut:{...attack.gut,scale:scale(attack.gut.scale,style.gut)}},body:{...body,y:clamp(body.y+style.body.y,-6,7),pitch:clamp(body.pitch+style.body.pitch,-.42,.42),roll:clamp(body.roll+style.body.roll,-.32,.32)},arms:arms.map((a,i)=>{const d=style.arms[i];return {...a,middle:a.middle.map((v,j)=>v+d[j]*.5),end:a.end.map((v,j)=>v+d[j])};})};
}
