import {playerAttackPose} from './player-attack-pose.mjs';
import {playerDeathPose,deathArmPose} from './player-death-pose.mjs';
import {fusionPose} from './fusion-pose.mjs';
// G03.B6 — unified render-only composition and object-space skin tint.
export function handFloorClearance(arm,body,floor=0){
 // Matches Three.js Euler XYZ, y=0, and body-local nonuniform scale.
 // Assumes the upright root has positive uniform scale and floor is root-local.
 const [sx,sy,sz]=body.scale;
 const cx=Math.cos(body.pitch),sinX=Math.sin(body.pitch),cz=Math.cos(body.roll),sinZ=Math.sin(body.roll);
 const ax=cx*sinZ*sx,ay=cx*cz*sy,az=-sinX*sz;
 const radius=arm.handRadius*Math.hypot(ax,ay,az);
 const bottom=body.y+ax*arm.end[0]+ay*arm.end[1]+az*arm.end[2]-radius;
 if(bottom>=floor||ay<=1e-6)return {arm,lift:0,bottom};
 const lift=(floor-bottom)/ay;
 return {arm:{...arm,middle:[arm.middle[0],arm.middle[1]+lift*.5,arm.middle[2]],end:[arm.end[0],arm.end[1]+lift,arm.end[2]]},lift,bottom:floor};
}

export function samplePlayerPresentation(previous,input={}){
 const {progression={},cues={},reduced=false,defeated=false,reset=false}=input;
 const old=reset?null:previous;
 const heading=defeated&&old?.death?.active?old.heading:Number.isFinite(input.heading)?input.heading:0;
 const attack=playerAttackPose(progression,cues,heading,reduced,defeated);
 const death=playerDeathPose(old?.death?.state,{defeated,dt:input.dt,reduced,heading,fatalImpact:input.fatalImpact,reset});
 // A frozen simulation clock must not strand a fused organ mid-morph after defeat.
 const fusion=fusionPose(old?.fusion,{time:input.time,shock:progression.shock,charge:attack.shockCharge,release:attack.shockRelease,reduced:reduced||defeated,reset});
 const bounce=Number.isFinite(input.bounce)?input.bounce:0;
 const gaitRoll=Number.isFinite(input.gaitRoll)?input.gaitRoll:0;
 const hitTilt=Number.isFinite(input.hitTilt)?input.hitTilt:0;
 const body=death.active?{y:death.bodyY,pitch:death.pitch,roll:death.roll,scale:death.bodyScale.slice()}:
 {y:(reduced?0:bounce)+attack.body.y,pitch:attack.body.pitch,roll:(reduced?0:gaitRoll+hitTilt)+attack.body.roll,scale:[1,1,1]};
 const arms=attack.arms.map((arm,i)=>{
  if(!death.active)return arm;
  return handFloorClearance(deathArmPose(arm,death,i===0?-1:1),body).arm;
 });
 // The gland tracks the final dominant hand, including death folding and clearance.
 const hand=arms[1];
 const glandPosition=attack.gland.attachment==='dominant-hand'?
 [hand.end[0],hand.end[1]+hand.handRadius*.85,hand.end[2]]:[10,21,5];
 return {state:{death:{state:death.state,active:death.active},fusion:fusion.state,heading},heading,attack,death,fusion,body,arms,glandPosition};
}

export function creatureSurfaceTint(x,y,z,kind='enemy'){
 // Object-space deterministic mottling, no UV seam, external texture or per-frame noise.
 const clamp=v=>Math.max(0,Math.min(1,v));
 const seed={player:1,enemy:2,biter:3,intern:4,reject:5}[kind]||2;
 if(![x,y,z].every(Number.isFinite))return [1,1,1];
 const low=Math.sin(5*x+3*y+seed)*Math.cos(5*z-2*y-seed);
 const high=Math.sin(13*x-7*z+4*y+seed)*Math.sin(9*y+5*z);
 const ridge=Math.pow(.5+.5*Math.sin(8*y+3*x-2*z+seed),8);
 const shade=.91+.065*low+.025*high-.09*ridge;
 const belly=clamp((-y+.3)*.7)*clamp((z+.4)*.65);
 return [clamp(shade+.035*belly),clamp(shade+.055*belly),clamp(shade-.035*belly)];
}
