// Opt-in weighted gauntlet choreography. Render-only; all phase timing remains A-owned.
import {sampleGauntletPose} from './bridgebound-gauntlet-pose.mjs';
const profiles=Object.freeze({
 neutral:Object.freeze({sink:.48,coil:.045,lean:.035,draw:.045,drive:.045,guard:.025}),
 fire:Object.freeze({sink:.28,coil:.055,lean:.060,draw:.075,drive:.075,guard:.035}),
 earth:Object.freeze({sink:.95,coil:.075,lean:.045,draw:.055,drive:.035,guard:.030})
});
// Zero value AND zero derivative at the phase boundaries. Keep the B13 keys,
// including contact, identical; add shape only inside the accepted window.
const envelope=p=>p<=0||p>=1?0:Math.sin(Math.PI*p)**2;
export function sampleWeightedGauntletPose({element=null,...input}={}){
 if(![null,'fire','earth'].includes(element))throw new RangeError('Invalid locked element');
 const base=sampleGauntletPose(input);if(!base)return null;
 const {phase='guard',progress=0,hand='right',reduced=false,variant='standard'}=input;
 const e=envelope(progress),gain=reduced?.35:1,sign=hand==='right'?1:-1;
 const index=hand==='right'?0:1,other=1-index,profile=profiles[element??'neutral'];
 const f=variant==='followup'?.8:1;
 const k=e*gain*f;
 if(k===0||phase==='guard')return base;
 // Torso pitch and roll are supported by the current C socket contract.
 // No independent torso yaw/shoulder translation or changes to foot targets.
 let sink=0,pitch=0,roll=0,draw=0,drive=0,guard=0;
 if(phase==='windup'){
  sink=profile.sink*k;pitch=-profile.coil*k;roll=-sign*profile.coil*k;
  draw=profile.draw*k;guard=profile.guard*k;
 }else if(phase==='contact'){
  sink=profile.sink*.36*k;pitch=profile.lean*k;roll=sign*profile.coil*.62*k;
  drive=profile.drive*k;guard=profile.guard*.55*k;
 }else if(phase==='follow-through'){
  sink=profile.sink*.52*k;pitch=profile.lean*.55*k;roll=sign*profile.coil*.45*k;
  draw=profile.draw*.35*k;guard=profile.guard*.75*k;
 }else if(phase==='recovery'){
  sink=profile.sink*.25*k;pitch=-profile.coil*.24*k;roll=-sign*profile.coil*.20*k;
  draw=profile.draw*.25*k;guard=profile.guard*.40*k;
 }
 base.bodyY-=sink;base.pitch+=pitch;base.roll+=roll;
 base.wrists[index][0]+=sign*(draw-drive*.35);
 base.wrists[index][1]+=drive*.35;
 base.wrists[index][2]+=drive-draw;
 base.wrists[other][0]-=sign*guard*.5;
 base.wrists[other][1]+=guard;
 base.wrists[other][2]+=guard*.35;
 return base;
}
