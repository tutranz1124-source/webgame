// G14B3: remap existing accepted legacy combat offsets to upright arms.
// No new clock or attack identity. Art targets are NOT gameplay reach.
// Input: samplePlayerPresentation output and sampleHumanoidPosture output.
// Output pair order RIGHT(+X), LEFT(-X); legacy arm order is LEFT, RIGHT.
import {sampleStarterMotion} from './starter-motion.mjs';
import {humanoidBodyVector,humanoidRootToBody} from './humanoid-posture.mjs';
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>Math.hypot(...v);
const nonzero=v=>v.some(x=>x!==0);
const zero=()=>[0,0,0];
const neutral=requiresAttachmentRemap=>({handTargets:[null,null],desired:[null,null],limited:[false,false],requiresAttachmentRemap});
export function mapHumanoidCombatHands({posture,visual,starterInput=null,gaitBlend=null,clearanceStudy=false,reduced=false,quiet=false,defeated=false}={}){
 const attachment=visual?.attack?.gland?.visible===true&&visual.attack.gland.attachment==='dominant-hand';
 // Slobber migration still references the old body-local hand/tether.
 // Do not silently claim an integrated pose while that adapter is missing.
 if(reduced||quiet||defeated||visual?.death?.active||visual?.terminal?.active||!visual?.animation)return neutral(attachment);
 if(!posture||!Array.isArray(posture.shoulders)||!Array.isArray(posture.restHands)||!posture.shoulders.every(vec)||!posture.restHands.every(vec))throw new RangeError('Invalid humanoid posture');
 const style=visual.combatStyle?.arms,base=visual.attack?.arms;
 if(!Array.isArray(base)||base.length!==2||!base.every(a=>vec(a.end)))return neutral(attachment);
 const starter=starterInput?sampleStarterMotion({...starterInput,heading:visual.animation.heading??starterInput.heading}):null;
 const desired=[null,null],handTargets=[null,null],limited=[false,false];
 // Keep a small elbow bend even during the largest legacy reach.
 const max=.97*(posture.profile.upperArm+posture.profile.forearm);
 if(!Number.isFinite(max)||max<=0)throw new RangeError('Invalid humanoid arm lengths');
 for(let i=0;i<2;i++){
  const legacy=1-i,side=i?-1:1,arm=base[legacy];
  const d=sub(arm.end,[side*16,15,4]);
  const accent=vec(style?.[legacy])?style[legacy]:zero();
  const counter=i===1&&vec(visual.heroCounterpose?.end)?visual.heroCounterpose.end:zero();
  // Existing dominant tension is already rank/fusion/accepted-envelope gated.
  // Lift the wrist into a fighting stance while the actual legacy directional
  // displacement controls the punch. Non-dominant arm uses counter offsets.
  const t=i===0?clamp(arm.tension,0,1):0;
  const local=[.65*d[0]+.55*accent[0]+counter[0],
   .75*d[1]+10*t+accent[1]+counter[1],
   .65*d[2]+.55*accent[2]+counter[2]];
  const s=starter?.arms[i];
  // G14B14: opt-in cross-body visual reach study. Route excess inward
  // displacement forward BEFORE the envelope, gait blend and reach clamp.
  // No solver correction or collision guarantee; original aim stays intact.
  // Provisional study units, not live anatomy dimensions.
  let offset=s?.offset;
  if(clearanceStudy===true&&s?.weight>0){
   const inward=Math.max(0,-side*offset[0]),excess=Math.max(0,inward-6);
   offset=[offset[0]+side*excess,offset[1],offset[2]+4*Math.min(1,excess/8)];
  }
  const mapped=s?.weight>0?local.map((v,j)=>v+(offset[j]-v)*s.weight):local;
  if(!nonzero(mapped))continue;
  const q=add(posture.restHands[i],humanoidBodyVector(mapped,posture.body));
  // Opt-in: join the exact same root-local relaxed swing as kinematics.
  // The legacy/direct attack offset already contains its release envelope.
  // Attenuate gait by its magnitude and starter weight, not a new clock.
  // At zero offset the null target and explicit target converge.
  if(gaitBlend?.enabled===true&&gaitBlend.gait?.moving){
   const swing=clamp(gaitBlend.gait.swing,-1,1)*posture.profile.armSwing*(1-.65*clamp(gaitBlend.combatLoad,0,1));
   const load=Math.max(s?.weight??0,clamp(norm(mapped)/8,0,1));
   q[2]+=side*swing*(1-load);
  }
  desired[i]=q;
  const rel=sub(q,posture.shoulders[i]),len=norm(rel);
  limited[i]=len>max;
  handTargets[i]=limited[i]?add(posture.shoulders[i],rel.map(v=>v*max/len)):q;
 }
 return {handTargets,desired,limited,requiresAttachmentRemap:attachment,...(starter?{starterMotion:starter}:{})};
}
/** Convert root-local solved articulated arm to existing body-local rig space.
 * Host must use same posture body matrix once; legacy array order LEFT/RIGHT.
 * Does not modify hand radius, attachments, or game coordinates. */
export function humanoidArmsToBody(arms,body){
 if(!Array.isArray(arms)||arms.length!==2||arms.some(a=>!vec(a?.root)||!vec(a?.joint)||!vec(a?.end)))throw new RangeError('Invalid articulated arms');
 return [arms[1],arms[0]].map(a=>({start:humanoidRootToBody(a.root,body),middle:humanoidRootToBody(a.joint,body),end:humanoidRootToBody(a.end,body),clamped:!!a.clamped}));
}
