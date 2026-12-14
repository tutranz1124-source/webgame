// G14B2: coordinate adapter for C's upright body-local joint contract.
// No C geometry import or implicit attack retargeting. Host owns actual art.
// Body transform mirrors Three Euler XYZ (pitch, 0, roll), including scale.
import {sampleStarterMotion} from './starter-motion.mjs';
import {sampleWeaponChoreography} from './weapon-choreography.mjs';
const finite=Number.isFinite;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(vec);
const bound=(v,a,b)=>Math.max(a,Math.min(b,finite(v)?v:0));
const freeze=Object.freeze;
const zero=()=>[[0,0,0],[0,0,0]];
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k);
function transform(v,b,vector=false){
 const x=v[0]*b.scale[0],y=v[1]*b.scale[1],z=v[2]*b.scale[2];
 const c=Math.cos(b.roll),s=Math.sin(b.roll),p=Math.cos(b.pitch),q=Math.sin(b.pitch);
 const X=c*x-s*y,Y=s*x+c*y;
 return [X,p*Y-q*z+(vector?0:b.y),q*Y+p*z];
}
/** C joint rows in RIGHT, LEFT order, as supplied by humanoidLimbAnchors.
 * Optional torso socket deltas use the C1 preview factors (.35 hip/.45 arm).
 * Existing B director body transform is reused; optional small upright
 * balance counter-lean is bounded and only affects the visual body.
 * Host applies returned body transform ONCE to torso and sockets. */
export function sampleHumanoidPosture({joints,anchors,body,hipDeltas=zero(),shoulderDeltas=zero(),stance=null,moving=false,neutral=false,terminal=false,balance=false,groundedCombat=false,starterInput=null,velocityPostureEnabled=false,velocityPosture=null,weaponChoreography=false}={}){
 if(!joints||!finite(joints.bodyLift)||joints.bodyLift<0||joints.bodyLift>32||!finite(joints.legUpper)||!finite(joints.legLower)||
 !Array.isArray(anchors)||anchors.length!==2||anchors.some(a=>!vec(a?.hip)||!vec(a?.foot)||!vec(a?.arm?.start)||!vec(a?.arm?.middle)||!vec(a?.arm?.end))||
 !body||![body.y,body.pitch,body.roll].every(finite)||!vec(body.scale)||body.scale.some(v=>v<=0)||!pair(hipDeltas)||!pair(shoulderDeltas))throw new RangeError('Invalid upright joint contract');
 const weight=balance&&!neutral&&!terminal?bound(stance?.weightShift,-.65,.65):0;
 const counter=-.045*weight*(moving?.5:1);
 // G14B21: optional planted Piston strike. Accepted release/follow-through
 // only; no invented anticipation, translation, foot motion or damage.
 // Pitch/roll are applied BEFORE mapping all sockets and solving limbs.
 const clip=weaponChoreography!==true&&groundedCombat===true&&!moving&&!neutral&&!terminal&&starterInput?sampleStarterMotion(starterInput).piston:null;
 const rank=starterInput?.progression?.pistonFist;
 const power=clip?(.8+.1*(rank-1))*clip.weight:0;
 const drive=clip?power*(1-.55*clip.arc):0;
 const sink=clip?.arc??0;
 // Optional authoritative velocity accent, before sockets/IK; no foot or root changes.
 const v=velocityPostureEnabled===true&&!neutral&&!terminal&&velocityPosture&&[velocityPosture.pitch,velocityPosture.roll,velocityPosture.bodyY].every(finite)?velocityPosture:null;
 const weapon=sampleWeaponChoreography({enabled:weaponChoreography,starterInput,moving,neutral,terminal});
 const b=freeze({y:body.y+joints.bodyLift-.65*power*(.4+.6*sink)+bound(v?.bodyY,-.35,0)+weapon.bodyY,
  pitch:body.pitch+.085*drive*(clip?.dz??0)+bound(v?.pitch,-.085,.085)+weapon.pitch,
  roll:body.roll+counter-.075*drive*(clip?.dx??0)+.018*drive+bound(v?.roll,-.075,.075)+weapon.roll,
  scale:freeze(body.scale.slice())});
 const hips=anchors.map((a,i)=>transform(add(a.hip,hipDeltas[i],.35),b));
 const shoulders=anchors.map((a,i)=>transform(add(a.arm.start,shoulderDeltas[i],.45),b));
 const restHands=anchors.map(a=>transform(a.arm.end,b));
 // Neutral elbow direction follows the art's proposed bend. IK projects
 // this vector onto the plane orthogonal to the actual shoulder-hand axis.
 const elbowPoles=anchors.map((a,i)=>transform(a.arm.middle.map((v,k)=>v-(a.arm.start[k]+a.arm.end[k])*.5),b,true));
 const f=anchors[0].foot,g=anchors[1].foot;
 if(f[0]<=0||g[0]>=0||Math.abs(f[0]+g[0])>1e-8||f[1]!==g[1]||f[2]!==g[2])throw new RangeError('Invalid symmetric foot contract');
 const armLength=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 // Fixed art lengths from neutral anchors; no fitting to a desired strike.
 const upper=armLength(anchors[0].arm.start,anchors[0].arm.middle),lower=armLength(anchors[0].arm.middle,anchors[0].arm.end);
 const profile=freeze({halfWidth:f[0],forward:f[2],footHeight:f[1],thigh:joints.legUpper,shin:joints.legLower,upperArm:upper,forearm:lower,armHang:Math.abs(anchors[0].arm.start[1]-anchors[0].arm.end[1]),armSwing:3.5});
 return {body:b,hips,shoulders,restHands,elbowPoles,profile};
}

// Explicit coordinate conversion for D/C body-parented arm meshes.
export function humanoidBodyVector(v,body){return transform(v,body,true);}
export function humanoidRootToBody(v,b){
 const x=v[0],y=v[1]-b.y,z=v[2],p=Math.cos(b.pitch),q=Math.sin(b.pitch),c=Math.cos(b.roll),s=Math.sin(b.roll);
 const Y=p*y+q*z;
 return [(c*x+s*Y)/b.scale[0],(-s*x+c*Y)/b.scale[1],(-q*y+p*z)/b.scale[2]];
}
