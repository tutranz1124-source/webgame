import {DIRECT_CAST_IDS,validDirectRank} from './animation/direct-mutations.mjs';
// G03.B14 — bounded cosmetic secondary motion, simulation-time driven.
export function secondaryMotion(input={}){
 const {kind='player',reduced=false,defeated=false,emerging=false,gait={},cues={}}=input;
 const neutral={core:[1,1,1],gland:[1,1,1],gut:[1,1,1],armMidY:0,armMidZ:0};
 if(reduced||defeated||emerging||!Number.isFinite(input.time))return neutral;
 const t=input.time,seed=Number.isFinite(input.id)?input.id%97:0;
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const weight=kind==='reject'||kind==='professor'?.65:kind==='biter'?1.15:1;
 const breath=Math.sin(t*3.2+seed)*.023*weight;
 const stride=gait.moving?clamp(Math.abs(gait.swing||0)):0;
 // Release is a read-only envelope, not a new timer or an inferred attack.
 const recoil=r=>Math.sin(Math.PI*r*3)*r*(1-r)*.08;
 const spit=recoil(clamp(cues.spitRelease)),slap=recoil(clamp(cues.slapReach)),bubble=recoil(clamp(cues.bubbleRelease)),electric=recoil(clamp(cues.electricRelease));
 const ripple=spit+slap+bubble+electric;
 return {core:[1+breath*.6+ripple*.25,1+breath-ripple*.35,1+breath*.5+ripple*.25],
  gland:[1+spit+slap*.5,1-spit*.5-slap*.25,1+spit*.5+slap*.4],
  gut:[1+bubble*.7,1-bubble,1+bubble*.6],
  armMidY:stride*Math.sin(t*9+seed)*.65+slap*8,
  armMidZ:stride*Math.cos(t*8+seed)*.45+electric*4};
}

// G10B11: pressure travels through the soft torso, not the weapon geometry.
// Signed, actor-local XYZ strain profiles; zero release means zero new pressure.
// The existing critically damped filter supplies inertia; no independent clock.
const TISSUE=Object.freeze({
 acidTrail:Object.freeze([.025,-.045,.020]),
 parasiteSeeds:Object.freeze([-.018,.035,-.017]),
 toxicGlands:Object.freeze([.038,-.055,.017]),
 bioelectricHorn:Object.freeze([.012,.028,-.040])
});
const unit=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function directTissueTarget(motion,{progression={},cues={},chitinWeight=0,neutral=false}={}){
 if(neutral)return motion;
 const strain=[0,0,0];let active=false;
 for(const w of DIRECT_CAST_IDS){
  if(!validDirectRank(progression[w])||!Object.hasOwn(TISSUE,w))continue;
  const u=unit(cues[w+'Release']);
  // Secondary pressure peaks after contact, and is zero at contact/end.
  const pressure=4*u*(1-u);
  if(!pressure)continue;
  active=true;for(let i=0;i<3;i++)strain[i]+=TISSUE[w][i]*pressure;
 }
 const contact=validDirectRank(progression.chitinBlades)?unit(chitinWeight):0;
 if(contact){active=true;strain[0]+=.012*contact;strain[1]-=.024*contact;strain[2]+=.012*contact;}
 if(!active)return motion;
 // Preserve approximate volume and cap combined strain uniformly rather than
 // clipping each axis independently. Primary casts, limbs and organ scales untouched.
 const max=Math.max(...strain.map(Math.abs)),factor=max>.065?.065/max:1;
 const x=strain[0]*factor,y=strain[1]*factor;
 const shape=[1+x,1+y,1/((1+x)*(1+y))];
 return {...motion,core:motion.core.map((v,i)=>v*shape[i])};
}

export function applyPlayerSecondary(attack,arms,motion){
 const scale=(a,b)=>a.map((v,i)=>v*b[i]);
 return {attack:{...attack,core:scale(attack.core,motion.core),gland:{...attack.gland,scale:scale(attack.gland.scale,motion.gland)},gut:{...attack.gut,scale:scale(attack.gut.scale,motion.gut)}},
  arms:arms.map((a,i)=>({...a,middle:[a.middle[0],a.middle[1]+motion.armMidY*(i?1:-1),a.middle[2]+motion.armMidZ]}))};
}

// G08B6: critically damped cosmetic response, not a second attack envelope.
// Each frame consumes the existing secondary target; primary poses stay immediate.
const pack=m=>[...m.core,...m.gland,...m.gut,m.armMidY,m.armMidZ];
const unpack=v=>Object.freeze({core:Object.freeze(v.slice(0,3)),gland:Object.freeze(v.slice(3,6)),gut:Object.freeze(v.slice(6,9)),armMidY:v[9],armMidZ:v[10]});
const bound=(v,i)=>Math.max(i<9?.88:-1.2,Math.min(i<9?1.12:1.2,v));
export function sampleElasticSecondary(previous,{time,target,signature='',neutral=false,reset=false}={}){
 const t=Number.isFinite(time)?time:0;
 const goal=pack(neutral?secondaryMotion({}):target??secondaryMotion({})).map((v,i)=>bound(Number.isFinite(v)?v:i<9?1:0,i));
 const fresh=neutral||reset||!previous||previous.signature!==signature||previous.neutral||t<previous.time||t-previous.time>.25;
 const finish=(value,velocity)=>({state:Object.freeze({time:t,signature,neutral,value:Object.freeze(value),velocity:Object.freeze(velocity)}),motion:unpack(value)});
 if(fresh)return finish(goal,goal.map(()=>0));
 const dt=t-previous.time;
 if(dt===0)return {state:previous,motion:unpack(previous.value)};
 const values=[],velocities=[];
 for(let i=0;i<goal.length;i++){
  const omega=i<3?22:i<9?17:20,decay=Math.exp(-omega*dt);
  const x=previous.value[i]-goal[i],v=previous.velocity[i],b=v+omega*x;
  const raw=goal[i]+(x+b*dt)*decay,next=bound(raw,i);
  values.push(next);velocities.push(raw===next?(v-omega*b*dt)*decay:0);
 }
 return finish(values,velocities);
}
