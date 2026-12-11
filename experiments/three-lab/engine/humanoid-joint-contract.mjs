// G14D3: review-only coordinate contract, not a new visible rig.
// Art's sole is ground-relative. Animation's endpoint is ankle-center.
// Body-local sockets receive the lifted body transform; planted feet do not.
import {humanoidRootJointInputs} from '../creature/hero-humanoid-study.mjs';
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export function reviewHumanoidJointContract(posture,{hipDeltas,shoulderDeltas,bodyOffset=[0,0]}={}){
 const b=posture.body,[ox,oz]=bodyOffset;
 const c=Math.cos(b.roll),s=Math.sin(b.roll),p=Math.cos(b.pitch),q=Math.sin(b.pitch);
 const art=humanoidRootJointInputs(v=>{
  const [x,y,z]=v.map((n,i)=>n*b.scale[i]);
  const X=c*x-s*y,Y=s*x+c*y;
  return [X+ox,p*Y-q*z+b.y,q*Y+p*z+oz];
 },{hipDeltas,shoulderDeltas});
 const offset=v=>[v[0]+ox,v[1],v[2]+oz];
 const socketErrors=[...art.hips.map((v,i)=>distance(v,offset(posture.hips[i]))),
  ...art.shoulders.map((v,i)=>distance(v,offset(posture.shoulders[i]))),
  ...art.handTargets.map((v,i)=>distance(v,offset(posture.restHands[i])))];
 const ankleTargets=art.soleTargets.map(([x,y,z])=>[x,y+art.ankleOffset,z]);
 const animationAnkles=[1,-1].map(side=>[side*posture.profile.halfWidth,posture.profile.footHeight,posture.profile.forward]);
 const ankleError=Math.max(...ankleTargets.map((v,i)=>distance(v,animationAnkles[i])));
 const armLengthDelta={upper:art.profile.upperArm-posture.profile.upperArm,forearm:art.profile.forearm-posture.profile.forearm};
 const maxSocketError=Math.max(...socketErrors);
 return {maxSocketError,ankleError,ankleTargets,armLengthDelta,
  coordinatesAgree:maxSocketError<1e-8&&ankleError<1e-8,
  armLengthsAgree:Math.abs(armLengthDelta.upper)<1e-8&&Math.abs(armLengthDelta.forearm)<1e-8};
}
