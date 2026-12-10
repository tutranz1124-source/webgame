import {DIRECT_CAST_IDS,validDirectRank} from './direct-mutations.mjs';
// G11B1: per-organ cosmetic strain, independent of primary release and geometry.
// Core owns cast time, direction and impact. C applies the optional scale inside
// its existing organ clearance solver, never to world attack volumes.
const profile=(omega,x,y)=>Object.freeze({omega,x,y});
const PROFILES=Object.freeze({
 acidTrail:profile(14,.035,-.065),
 parasiteSeeds:profile(19,-.024,.045),
 toxicGlands:profile(12,.046,-.075),
 bioelectricHorn:profile(27,.020,-.032)
});
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const empty=Object.freeze({});
export function sampleOrganMotion(previous,input={}){
 const time=Number.isFinite(input.time)&&input.time>=0?input.time:0;
 const fresh=input.reset||!previous||time<previous.time||time-previous.time>.25;
 const neutral=!!input.neutral||!Number.isFinite(input.time)||input.time<0;
 const channels={},organs={};
 for(const id of DIRECT_CAST_IDS){
  const rank=input.progression?.[id],spec=PROFILES[id];
  if(!validDirectRank(rank)||!spec)continue;
  const old=fresh?null:previous.channels[id];
  let value=0,velocity=0;
  // Rank morphs reset only their own spring. Reduced/terminal/reset discard
  // residual strain. A newly installed organ never inherits another's state.
  if(!neutral&&old&&old.rank===rank&&!previous.neutral){
   value=old.value;velocity=old.velocity;
   const dt=time-previous.time;
   if(!input.paused&&!previous.paused&&dt>0){
    const u=clamp(input.cues?.[id+'Release']),goal=4*u*(1-u);
    const omega=spec.omega,d=Math.exp(-omega*dt),x=value-goal,b=velocity+omega*x;
    const raw=goal+(x+b*dt)*d;
    value=clamp(raw);
    velocity=value===raw?(velocity-omega*b*dt)*d:0;
    if(goal===0&&value<1e-5&&Math.abs(velocity)<1e-4){value=0;velocity=0;}
   }
  }
  channels[id]=Object.freeze({rank,value,velocity});
  const x=1+spec.x*value,y=1+spec.y*value;
  organs[id]=Object.freeze({strain:value,scale:Object.freeze([x,y,1/(x*y)])});
 }
 // No retained state, neutral keys or allocations for builds without cast organs.
 if(!Object.keys(channels).length)return {state:null,organs:empty};
 return {state:Object.freeze({time,neutral,paused:!!input.paused,channels:Object.freeze(channels)}),organs:Object.freeze(organs)};
}
