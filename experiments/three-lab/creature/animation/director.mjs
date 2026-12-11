import {sampleImpactAngles} from '../../impact.mjs';
import {sampleDirectionalReaction} from './directional-reaction.mjs';
import {sampleLocomotionInertia} from './locomotion-inertia.mjs';
import {sampleHeroLocomotion} from './hero-locomotion.mjs';
import {DIRECT_CAST_IDS,directCast,validDirectRank,validDirectRelease} from './direct-mutations.mjs';
// G08B1: read-only animation layers. All clocks and attack phases come from the host.
// No Three.js, collision, damage, cooldown, projectile or gameplay state ownership.
export const PLAYER_ATTACK_IDS=Object.freeze(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone',...DIRECT_CAST_IDS]);
const PHASES=Object.freeze(['anticipation','active','follow-through','recovery','interrupted']);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const smooth=t=>t*t*(3-2*t);
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const zeroCues=()=>({spitCharge:0,spitRelease:0,slapCharge:0,slapReach:0,bubbleCharge:0,bubbleRelease:0,electricCharge:0,electricRelease:0,slapWorldHeading:0});
const validId=id=>Number.isSafeInteger(id)&&id>=0;
const terminalPhase=input=>input.defeated||input.runPhase==='defeat'?'defeat':input.runPhase==='victory'&&input.runOutcome==='victory'?'victory':['settlement','abandoned','victory'].includes(input.runPhase)?'quiet':null;

// Explicit snapshots only. No synthetic phase, hit or event ID from timers or poses.
function readAttacks(input){
 const ranks=input.progression??{},seen=new Set(),weapons=new Set(),out=[];
 if(!Array.isArray(input.attacks)||input.attacks.length>PLAYER_ATTACK_IDS.length)return Object.freeze(out);
 for(const a of input.attacks){
  if(!a||!validId(a.id)||!PLAYER_ATTACK_IDS.includes(a.weapon)||!PHASES.includes(a.phase)||!Number.isFinite(a.progress)||a.progress<0||a.progress>1||!Number.isFinite(ranks[a.weapon])||ranks[a.weapon]<=0)continue;
  // Direct weapons require actual primary releases, never speculative legacy windup.
  if(directCast(a.weapon)&&(!validDirectRank(ranks[a.weapon])||!validDirectRelease(a)))continue;
  // A4.1 actual cast snapshots are post-release, not speculative windups.
  if(a.releasedAt!==undefined&&(!Number.isFinite(a.releasedAt)||a.releasedAt<0||a.releasedAt>input.time||a.phase==='anticipation'))continue;
  // Reject the entire ambiguous snapshot rather than choose one conflicting attack.
  if(seen.has(a.id)||weapons.has(a.weapon))return Object.freeze([]);
  seen.add(a.id);weapons.add(a.weapon);
  out.push(Object.freeze({id:a.id,weapon:a.weapon,phase:a.phase,progress:a.progress,heading:Number.isFinite(a.heading)?a.heading:null,...(a.releasedAt===undefined?{}:{releasedAt:a.releasedAt})}));
 }
 return Object.freeze(out.sort((a,b)=>a.id-b.id));
}
function envelopes(a){
 const u=smooth(a.progress);
 // A4.1 active is only the accepted release step. Do not play windup late,
 // or revive motion in cooldown recovery after the bounded visual window.
 if(a.releasedAt!==undefined)return [0,a.phase==='active'?1:a.phase==='follow-through'?1-u:0];
 if(a.phase==='anticipation')return [u,0];
 if(a.phase==='active')return [0,1-.25*u];
 if(a.phase==='follow-through')return [0,.75*(1-u)];
 return [0,0];
}
function weaponCues(attacks,heading){
 const out=zeroCues();
 let meleeAim=null;
 const merge=(charge,release,c,r)=>{out[charge]=Math.max(out[charge],c);out[release]=Math.max(out[release],r);};
 for(const a of attacks){
  const [c,r]=envelopes(a);
  switch(a.weapon){
   case 'spit':merge('spitCharge','spitRelease',c,r);break;
   case 'slappy':case 'slobber':case 'handshake':
    // One shared arm channel: release outranks preparation, then strongest
    // envelope, then newest accepted identity. A windup cannot redirect a live strike.
    if(r>0||c>0){
     const priority=r>0?2:1,weight=r>0?r:c;
     if(!meleeAim||priority>meleeAim.priority||priority===meleeAim.priority&&(weight>meleeAim.weight||weight===meleeAim.weight&&a.id>meleeAim.id)){
      meleeAim={priority,weight,id:a.id};out.slapWorldHeading=a.heading??heading;
     }
    }
    merge('slapCharge','slapReach',c,r);
    if(a.weapon==='handshake')merge('electricCharge','electricRelease',c,r);
    break;
   case 'bubble':case 'acid':case 'shock':merge('bubbleCharge','bubbleRelease',c,r);break;
   case 'wiring':merge('electricCharge','electricRelease',c,r);break;
   default:if(directCast(a.weapon))out[a.weapon+'Release']=r;break;
  }
 }
 return out;
}

/**
 * input.time: simulation seconds; input.heading: world heading (+Z forward, radians).
 * input.attacks: A4.1 accepted snapshots {id,weapon,phase,progress,heading?,releasedAt}.
 * Legacy fixtures without releasedAt retain explicit anticipation/phase behavior.
 * New G08 weapon IDs retain identity only; their pose is owned by receipt samplers.
 * input.hit: optional actual player ImpactEvent {id,target:-1,born,amount,dx,dy}.
 * Terminal posture remains owned by existing death/victory samplers.
 * state is per actor/run, reset on restart; do not share between actors.
 */
export function sampleAnimationDirector(previous,input={}){
 const time=Number.isFinite(input.time)?input.time:0;
 const heading=Number.isFinite(input.heading)?input.heading:0;
 const reduced=!!input.reduced,terminal=terminalPhase(input);
 const directionalImpact=input.directionalImpact===true;
 const reset=!!input.reset||!previous||time<previous.time||time-previous.time>.25;
 const old=reset?null:previous;
 // A paused shop can consume source weapons. Do not keep their previous pose alive.
 const held=input.paused&&old&&!terminal&&old.terminal===null?readAttacks({...input,attacks:old.pose.attacks}):null;
 if(held&&held.length===old.pose.attacks.length&&old.reduced===reduced&&!!old.heroLocomotionEnabled===(input.heroLocomotion===true)&&!!old.directionalImpactEnabled===directionalImpact){
  // A committed rank change during pause may alter optional cue topology even
  // when no attack is active. Preserve the held pose/clock, not stale keys.
  const previousCues=old.pose.cues;
  const changed=DIRECT_CAST_IDS.some(w=>Object.hasOwn(previousCues,w+'Release')!==validDirectRank(input.progression?.[w]));
  if(!changed)return {state:old,pose:old.pose};
  const cues={...previousCues};
  for(const w of DIRECT_CAST_IDS){
   const key=w+'Release';
   if(validDirectRank(input.progression?.[w]))cues[key]??=0;
   else delete cues[key];
  }
  const pose=Object.freeze({...old.pose,cues:Object.freeze(cues)});
  return {state:Object.freeze({...old,pose}),pose};
 }
 const dt=old?clamp(time-old.time,0,.1):0;
 const moving=!!input.gait?.moving&&!terminal;
 const attacks=terminal?Object.freeze([]):held??readAttacks(input);
 let hit=terminal?null:old?.hit??null;
 let nonfatal=directionalImpact&&!!hit&&old?.directionalHitId===hit.id;
 const incoming=input.hit;
 if(!terminal&&incoming&&validId(incoming.id)&&incoming.target===-1&&Number.isFinite(incoming.born)&&incoming.born>=0&&incoming.born<=time&&time-incoming.born<.22&&Number.isFinite(incoming.amount)&&incoming.amount>0&&Number.isFinite(incoming.dx)&&Number.isFinite(incoming.dy)&&(!hit||incoming.id>hit.id)){
  hit=Object.freeze({id:incoming.id,born:incoming.born,amount:incoming.amount,dx:incoming.dx,dy:incoming.dy,kind:incoming.kind});
  nonfatal=directionalImpact&&incoming.dead===false;
 }
 const hitWeight=hit?clamp(1-(time-hit.born)/.22):0;
 // Only cosmetic base motion blends. Attack phase/release is never delayed or synthesized.
 const turnTarget=old&&dt>0?clamp(angleDelta(heading,old.heading)/Math.max(dt,.016),-8,8)/8:0;
 const turn=old&&dt===0?old.turn:old?old.turn+(turnTarget-old.turn)*Math.min(1,dt*12):0;
 const neutral=reduced||!!terminal;
 const gait=input.gait??{};
 // G14B30: replace angles at their original ownership boundary, before
 // roll clamp, attack styles, attachment clearance and articulated sockets.
 // Preserve the existing hit identity, load and expiry even if opt-in fails.
 const replacement=directionalImpact&&nonfatal&&hitWeight>0&&!neutral;
 const reaction=neutral?{pitch:0,roll:0}:replacement?sampleDirectionalReaction({...hit,dead:false},time,heading,{actorKind:'player'}):sampleImpactAngles(hit,time,heading);
 const inertia=sampleLocomotionInertia(old?.inertia,{time,gait,heading:input.heading,neutral,paused:input.paused,reset});
 // The opt-in hero layer replaces base bob only. Accepted attack poses, aim,
 // turn inertia, hit reactions and planted-foot targets remain authoritative.
 const combatLoad=input.heroLocomotion===true?attacks.reduce((max,a)=>Math.max(max,...envelopes(a)),0):0;
 const heroLocomotion=input.heroLocomotion===true?sampleHeroLocomotion(old?.heroLocomotion,{
  time,gait,bounce:input.bounce,combatLoad:Math.max(combatLoad,hitWeight),neutral,paused:input.paused,reset
 }):null;
 const body=neutral?{y:0,pitch:0,roll:0}:{
  y:heroLocomotion?.state?heroLocomotion.pose.y:moving?clamp(input.bounce,-4,6):.45*Math.sin(time*2.4),
  pitch:(moving?.035:0)+reaction.pitch+inertia.pose.pitch,
  roll:clamp((moving?clamp(input.gaitRoll,-.12,.12):0)+turn*.055+reaction.roll+inertia.pose.roll,-.22,.22)
 };
 const active=attacks.filter(a=>a.phase!=='interrupted');
 const primary=terminal??(hitWeight>0?'hit-react':(['active','anticipation','follow-through','recovery'].find(p=>active.some(a=>a.phase===p))??(moving?'locomotion':'idle')));
 const cues=neutral?zeroCues():weaponCues(attacks,heading);
 // Preserve legacy cue shape for builds without installed direct weapons.
 for(const w of DIRECT_CAST_IDS)if(validDirectRank(input.progression?.[w]))cues[w+'Release']??=0;
 const pose=Object.freeze({primary,attacks,body:Object.freeze(body),cues:Object.freeze(cues),hitId:hitWeight>0?hit.id:null,hitWeight:neutral?0:hitWeight,moving,heading,...(directionalImpact?{impactAngularMode:replacement?'replace':'legacy',impactAngularId:replacement?hit.id:null}:{}),...(heroLocomotion?.state?{heroLocomotion:heroLocomotion.pose}:{})});
 const state=Object.freeze({time,heading,turn:neutral?0:turn,hit,terminal,reduced,pose,...(directionalImpact?{directionalImpactEnabled:true,directionalHitId:nonfatal?hit.id:null}:{}),...(input.heroLocomotion===true?{heroLocomotionEnabled:true}:{}),...(heroLocomotion?.state?{heroLocomotion:heroLocomotion.state}:{}),...(inertia.state?{inertia:inertia.state}:{})});
 return {state,pose};
}
