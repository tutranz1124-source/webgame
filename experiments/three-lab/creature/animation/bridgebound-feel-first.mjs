// G17 original authored pose language. Presentation only; no core/root/clock writes.
// Existing C body contract is pitch/roll/height; use solved shoulder offsets, not hidden torso yaw.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const u=clamp(v,0,1);return u*u*(3-2*u);};
const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
const zero=()=>[0,0,0];
export const FEEL_FIRST_IDS=Object.freeze(['warGauntlets','dualBlades','claws']);
const stances={
 warGauntlets:{width:8.4,stagger:4.4,lead:1,forward:1.5,body:[-.85,.065,-.025],lean:.055,bank:.05,drop:.65},
 dualBlades:{width:9.2,stagger:5.0,lead:-1,forward:1.5,body:[-1.55,.035,.025],lean:.045,bank:.065,drop:.9},
 claws:{width:8.7,stagger:3.5,lead:1,forward:2.5,body:[-2.0,.105,-.035],lean:.085,bank:.055,drop:1.0}
};
export const feelFirstFootprint=id=>stances[id]?{id,width:stances[id].width,stagger:stances[id].stagger,lead:stances[id].lead,forward:stances[id].forward}:null;
// Continuous signed transfer toward the planted side, derived only from the
// active swing's measured progress. Zero at liftoff/landing, no oscillator.
export function feelFirstSupport(feet){
 const group=feet?.group;
 if(group!==0&&group!==1)return 0;
 const step=feet.feet?.[group]?.step;
 if(!step||step.landed||!Number.isFinite(step.age)||!(step.duration>0))return 0;
 const u=clamp(step.age/step.duration,0,1);
 return u===0||u===1?0:(group===0?-1:1)*4*u*(1-u);
}
// Actual phase blend: guard fades into the contact key and returns smoothly.
// Preserve the accepted exact contact pose. First combo follow returns to guard.
export function feelFirstLocomotion(id,motion,{free=1,reduced=false,feet=null,supportWeight=null}={}){
 const p=stances[id];if(!p)return null;
 const gain=(reduced?.35:1)*clamp(free,0,1),m=motion??{},weight=clamp(m.motionWeight??0,0,1),speed=clamp((m.blendedSpeed??0)/5,0,1);
 const x=m.localX??0,z=m.localZ??0;
 // Counterbalance over the currently planted side; use the actual swing group.
 const support=clamp(supportWeight??feelFirstSupport(feet),-1,1);
 const braking=m.mode==='stop'||m.mode==='backstep';
 const bodyY=(p.body[0]-p.drop*speed*weight-(braking?.25:0)*weight)*gain;
 const pitch=(p.body[1]+p.lean*z*weight-(braking?.035:0)*weight)*gain;
 const roll=(p.body[2]-p.bank*x*weight+.018*support*weight)*gain;
 const shoulderDeltas=[[0,-.4*support*weight,1.5*support*weight],[0,.4*support*weight,-1.5*support*weight]].map(v=>v.map(n=>n*gain));
 return {bodyY,pitch,roll,shoulderDeltas,weight:weight*gain,style:id,mode:m.mode??'idle',supportTransfer:support};
}
// Deltas at guard/load/contact/follow. Striking hand returns to exactly the G16
// contact endpoint; the opposite hand stays in a compact cheek/rib guard.
const boxer=[
 {strike:[-.035,.12,-.055],guard:[.035,.12,-.055],body:[-.5,.035,0]},
 {strike:[.09,-.015,-.13],guard:[-.03,.12,-.06],body:[-1.15,-.045,-.05]},
 {strike:zero(),guard:zero(),body:zero()},
 {strike:[-.055,.025,-.09],guard:[-.025,.11,-.045],body:[-.6,.025,.045]}
];
export function feelFirstBoxer(cue,{phase,progress,hand,reduced=false,variant='standard'}){
 const edge={guard:[0,0],windup:[0,1],contact:[1,2],'follow-through':[2,3],recovery:[3,0]}[phase],u=smooth(progress);
 const [a,b]=edge.map(i=>variant==='followup'&&i===1?{...boxer[i],strike:[.015,.04,.05],body:[-.35,.015,-.015]}:boxer[i]),sign=hand==='right'?1:-1,i=hand==='right'?0:1,j=1-i,gain=reduced?.35:1;
 const strike=mix(a.strike,b.strike,u),guard=mix(a.guard,b.guard,u),body=mix(a.body,b.body,u);
 // Symmetric neutral guard independent of the upcoming hand.
 if(phase==='guard'||phase==='windup'&&progress===0||phase==='recovery'&&progress===1){
  for(let k=0;k<2;k++){cue.wrists[k][0]+=(k===0?-.035:.035);cue.wrists[k][1]+=.12;cue.wrists[k][2]-=.055;}
 }else{
  for(let k=0;k<3;k++){cue.wrists[i][k]+=strike[k]*(k===0?sign:1);cue.wrists[j][k]+=guard[k]*(k===0?sign:1);}
 }
 cue.bodyY+=body[0]*gain;cue.pitch+=body[1]*gain;cue.roll+=body[2]*sign*gain;
 return cue;
}
// Original pose keys for the two armed reference starters. Key 2 is copied
// from G16, preserving the exact authoritative contact geometry.
export function feelFirstArsenalKeys(id,base,secondWindow=false){
 if(id==='dualBlades')return [[15,30,13,.38,.22,-12,37,7,-.75,.62],[19,35,1,1.65,.58,-17,43,5,-1.95,.26],base[2],[-4,30,17,-1.9,.16,9,34,10,1.45,.42]];
 if(id==='claws'){
  const load=[19,40,0,.74,.68,-10,31,13,-.12,-.13];
  // The earned second window has less time to chamber. Blend only its load
  // toward the existing compact key, without touching guard/contact.
  const shortLoad=mix(base[1],load,.18);shortLoad[2]+=2;shortLoad[7]+=1;
  return [[12,31,16,.23,-.15,-15,29,10,-.42,.10],secondWindow?shortLoad:load,base[2],[8,26,12,-.72,-.68,-12,33,9,.52,-.12]];
 }
 return base;
}
const armBody={
 dualBlades:[[-.65,.025,.045],[-1.1,-.035,-.09],[0,0,0],[-1.0,.035,.10]],
 claws:[[-.85,.065,-.04],[-1.5,.085,-.085],[0,0,0],[-1.0,.045,.075]]
};
export function feelFirstArsenalBody(id,q,reduced=false){
 const keys=armBody[id];if(!keys)return null;
 const key=i=>keys[i].map((n,k)=>(k===2&&q.windowId===1&&i!==0?-n:n)*(id==='claws'&&q.windowId===1&&i===1?.4:1));
 const v=mix(key(q.from),key(q.to),smooth(q.u)),gain=reduced?.35:1;
 // Mirror the earned second rake; neutral guard remains invariant.
 return {bodyY:v[0]*gain,pitch:v[1]*gain,roll:v[2]*gain,free: q.phase==='guard'?1:q.to===2?1-smooth(q.u):q.from===2?smooth(q.u):1};
}
export function feelFirstReaction(hit,{actorId,heading,reduced,committed,age,weaponId}){
 const duration=18,u=clamp(age/duration,0,1);
 // Fast recoil, followed by a slower damped settle; no periodic bob.
 const pulse=(1-u)*(1-u)*(age===0?.72:Math.min(1,.72+age*.14));
 const strength=Math.min(1,hit.hpDamage/(actorId===0?12:20))*pulse*(reduced?.35:1)*(committed?.4:1);
 const c=Math.cos(heading),s=Math.sin(heading),x=c*hit.dx-s*hit.dz,z=s*hit.dx+c*hit.dz;
 const style=weaponId==='warGauntlets'?.85:weaponId==='claws'?1.12:1;
 return {weight:strength,pitch:.19*z*strength*style,roll:-.19*x*strength*style,bodyY:-1.15*strength,localX:x,localZ:z};
}
