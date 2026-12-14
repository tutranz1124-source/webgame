// Lane B: simulation-tick sampled skeletal pose driver. No gameplay writes or mixer events.
import {Box3, Matrix4, Vector3, Quaternion, LoopOnce, LoopRepeat, PropertyBinding} from 'three';

const clips = Object.freeze({
 idle:'Idle', guard:'Unarmed_Idle', block:'Blocking', walk:'Walking_A', run:'Running_A',
 back:'Walking_Backwards', left:'Running_Strafe_Left', right:'Running_Strafe_Right',
 punchR:'Unarmed_Melee_Attack_Punch_A', punchL:'Unarmed_Melee_Attack_Punch_B',
 cross:'Dualwield_Melee_Attack_Slice', chop:'Dualwield_Melee_Attack_Chop',
 rake:'1H_Melee_Attack_Slice_Diagonal', hitA:'Hit_A', hitB:'Hit_B', death:'Death_A'
});
export const KNIGHT_CLIPS=clips;
const gait=new Set([clips.walk,clips.run,clips.back,clips.left,clips.right]);
// Exact source rig names; GLTFLoader sanitizes dots before generating tracks.
// Keep pelvis, leg and foot controls out of the alternate punch layer.
const upperBones=new Set(['chest','spine','head',...['elbowIK','hand','handIK','handslot','lowerarm','upperarm','wrist'].flatMap(n=>[n+'.l',n+'.r'])].map(n=>PropertyBinding.sanitizeNodeName(n)));
const upperTrack=t=>upperBones.has(PropertyBinding.parseTrackName(t.name).nodeName);
const clamp=(x)=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*clamp(t);
const smooth=(t)=>{const u=clamp(t);return u*u*(3-2*u);};
const wrap=(x)=>((x%1)+1)%1;
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const heading=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x,p.y)>1e-8
 ? {x:p.x/Math.hypot(p.x,p.y),y:p.y/Math.hypot(p.x,p.y)}:null;
// Isolated contact candidate: native projected contact worsened at .82.
// Reduce left punch influence only; preserve the right strike and all gameplay clocks.
export const CLAW_OVERLAY_WEIGHTS=Object.freeze({[clips.punchL]:.38,[clips.punchR]:.38});
const CLAW_LEFT_CONTACT_AT=.34;
const contactAt=Object.freeze({[clips.punchR]:.34,[clips.punchL]:.20,[clips.cross]:.57,[clips.chop]:.36,[clips.rake]:.33});

// Fractions are starting calibration from decoded source hand/socket motion, not hit geometry.
export function sampleAttack(frame){
 const a=frame.hero.attack;
 if(!a)return null;
 const windows=a.windows;
 const index=windows.findIndex(w=>w.windowId===a.windowId);
 if(index<0)throw Error('Missing authoritative window');
 const w=windows[index],prior=windows[index-1],next=windows[index+1];
 const start=prior&&a.phase==='windup'?a.phaseStartTick:prior?Math.min(w.tick-1,Math.floor((prior.tick+w.tick)/2)):a.startTick;
 const end=next?next.tick:a.endTick;
 const clip=frame.weaponId==='warGauntlets'?(w.hand==='left'?clips.punchL:clips.punchR)
 :frame.weaponId==='dualBlades'?(windows.length>1?(index===0?clips.cross:clips.chop):(a.id%2===0?clips.chop:clips.cross))
 :frame.weaponId==='claws'?clips.rake:null;
 if(!clip)throw Error('Unsupported starter');
 // The window and contact tick are authoritative; the provisional recovery segment never emits a hit.
 const t=frame.tick;
 const sample=(name,fraction=contactAt[name])=>t<=w.tick?mix(0,fraction,(t-start)/Math.max(1,w.tick-start))
 :mix(fraction,1,(t-w.tick)/Math.max(1,end-w.tick));
 // Claws use the same skeleton's diagonal sweep plus an alternating unarmed
 // strike layer. Both clips meet their own calibrated contact fraction on
 // the same authoritative tick. This is a pose blend, never a second hit.
 const clawHand=w.hand??((a.id+index)%2===0?'right':'left');
 const overlay=frame.weaponId==='claws'?(clawHand==='left'?clips.punchL:clips.punchR):null;
 return {clip,u:sample(clip),overlay:overlay?{clip:overlay,u:sample(overlay,overlay===clips.punchL?CLAW_LEFT_CONTACT_AT:contactAt[overlay]),weight:CLAW_OVERLAY_WEIGHTS[overlay]}:null,
  mode:'attack',key:a.id+':'+w.windowId,contact:t===w.tick,windowId:w.windowId};
}
function locomotion(frame,facing,previous=null,polish=false,compact=false){
 const h=frame.hero,speed=h.speed;
 if(h.guarding||h.warding)return {clip:clips.block,rate:1,mode:'loop'};
 if(speed<1)return {clip:frame.weaponId==='warGauntlets'?clips.guard:clips.idle,rate:1,mode:'loop'};
 const direction=heading(h.velocity);
 if(!direction)return {clip:frame.weaponId==='warGauntlets'?clips.guard:clips.idle,rate:1,mode:'loop'};
 const f=heading(facing)??heading(h.facing)??direction;
 const longitudinal=dot(direction,f),lateral=f.x*direction.y-f.y*direction.x;
 // Hysteresis prevents tiny steering changes from repeatedly rekeying the gait.
 const prior=polish&&previous?.mode==='loop'?previous.clip:null;
 const backward=longitudinal<(prior===clips.back?-.34:polish?-.52:-.45);
 const side=lateral>0?clips.left:clips.right;
 const strafing=Math.abs(lateral)>(prior===side ? .55 : polish ? .73 : .65);
 const walkThreshold=prior===clips.walk?35:prior===clips.run?29:32;
 const clip=backward?clips.back:strafing?side:speed<walkThreshold?clips.walk:clips.run;
 // Smaller limbs cover less world distance per cycle. A capped, partial
 // compensation is a visual candidate, not exact foot-speed calibration.
 const compactFactor=compact?Math.sqrt(.95/.60):1;
 const targetRate=Math.max(.55,Math.min(compact?1.90:1.65,speed/(clip===clips.walk?25:48)*compactFactor));
 const rate=polish&&gait.has(prior)&&previous.clip===clip?mix(previous.rate,targetRate,.25):targetRate;
 return {clip,rate,mode:'loop'};
}

// A bounded, penetration-only correction on the *visual* GLTF scene root.
// It preserves every local bone transform, the authored airborne stride,
// the actor's world position, and the authoritative attack/receipt timeline.
// Sample the actual dominant foot/toe vertices (not a static lift or a bone
// origin proxy). Build the selection once per lease; reuse matrices/vectors.
function createSoleSupport(root){
 const rows=[],v=new Vector3(),inverse=new Matrix4(),matrix=new Matrix4(),bounds=new Box3();
 const clean=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
 const base=root.position.y;
 root.parent?.updateWorldMatrix(true,false);root.updateMatrixWorld(true);
 root.traverseVisible(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const idx=mesh.geometry.getAttribute('skinIndex'),weight=mesh.geometry.getAttribute('skinWeight');
  if(!idx||!weight)return;
  const feet=new Set(mesh.skeleton.bones.flatMap((bone,i)=>/^(foot|toe|toes|toebase)[lr]$/.test(clean(bone.name))?[i]:[]));
  const indices=[];
  for(let i=0;i<idx.count;i++){
   let sum=0;for(let j=0;j<4;j++)if(feet.has(idx.getComponent(i,j)))sum+=weight.getComponent(i,j);
   if(sum>=.5)indices.push(i);
  }
  if(indices.length)rows.push({mesh,indices});
 });
 if(!rows.length)return null;
 function parentInverse(){if(root.parent)inverse.copy(root.parent.matrixWorld).invert();else inverse.identity();}
 function sole(){
  parentInverse();let y=Infinity;
  for(const {mesh,indices} of rows){
   matrix.multiplyMatrices(inverse,mesh.matrixWorld);
   for(const i of indices){mesh.getVertexPosition(i,v).applyMatrix4(matrix);y=Math.min(y,v.y);}
  }
  return y;
 }
 parentInverse();
 root.traverseVisible(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  mesh.computeBoundingBox();
  matrix.multiplyMatrices(inverse,mesh.matrixWorld);
  bounds.union(mesh.boundingBox.clone().applyMatrix4(matrix));
 });
 const height=bounds.max.y-bounds.min.y,floor=sole(),sampleCount=rows.reduce((n,r)=>n+r.indices.length,0);
 if(!(height>0&&Number.isFinite(height)&&Number.isFinite(floor)))return null;
 const cap=.06*height,tolerance=.001*height;
 let lift=0;
 function set(value){
  if(Math.abs(value-lift)<1e-8*height)return;
  lift=value;root.position.y=base+lift;root.updateMatrixWorld(true);
 }
 function sample(){
  const raw=sole()-lift-floor;
  if(!Number.isFinite(raw))throw Error('Nonfinite Knight sole support');
  // Preserve positive clearance. Limit lift to 6% of calibrated rest body
  // height; leave larger anomalies observable instead of hiding them.
  set(Math.min(cap,Math.max(0,-raw-tolerance)));
  return Object.freeze({rawSoleY:raw/height,correctedSoleY:(raw+lift)/height,lift:lift/height,liftLocal:lift,bodyHeightLocal:height,sampleCount,capped:-raw-tolerance>cap});
 }
 return {sample,clear:()=>set(0),terminal:(start,fade)=>set(start*(1-fade)),get lift(){return lift;}};
}

// Issue #6: experimental 95% visual-scale pose compensation. Only actual
// socket descendants are rotated, never translated or scaled. A bounded
// authored-arm rotation can recover projection lost to smaller proportions.
// The coarse extremal-point proxy is not a collision or damage calculation.
function createScaleContactAssist(root,polish=false){
 const parent=root.parent;
 if(parent?.name!=='g18-skinned-hero')return null;
 const {x:visualScale,y,z}=parent.scale;
 const isScale=value=>Math.abs(visualScale-value)<1e-6&&Math.abs(y-value)<1e-6&&Math.abs(z-value)<1e-6;
 const compactPolish=polish&&isScale(.60);
 if(!compactPolish&&!isScale(.95)&&!(polish&&isScale(.93)))return null;
 // Keep the approved larger-scale poses on their existing bounds. At 60%,
 // recover projection through visual joint rotation within the same contact pulse.
 const assistT=compactPolish?clamp((1-visualScale)/.4):0;
 const armLimit=.18+.16*assistT,torsoLimit=.16+.14*assistT;
 const clean=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
 const arms=[],v=new Vector3(),m=new Matrix4(),inv=new Matrix4(),pivot=new Vector3(),target=new Vector3(),from=new Vector3(),to=new Vector3(),q=new Quaternion(),parentQ=new Quaternion(),localQ=new Quaternion(),identity=new Quaternion();
 const directions=[new Vector3(1,0,0),new Vector3(-1,0,0),new Vector3(0,1,0),new Vector3(0,-1,0),new Vector3(0,0,1),new Vector3(0,0,-1)];
 for(const [x,y,z] of [[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]])directions.push(new Vector3(x,y,z));
 parent.updateWorldMatrix(true,false);root.updateMatrixWorld(true);
 for(const side of ['left','right']){
  let weapon=null;root.traverse(o=>{if(o.name.startsWith('reforged-')&&o.name.endsWith('-'+side)&&o.isGroup)weapon=o;});
  if(!weapon||!weapon.parent?.isBone)continue;
  let bone=weapon.parent;while(bone&&clean(bone.name)!=='upperarm'+side[0])bone=bone.parent;
  if(!bone?.isBone||!bone.parent)continue;
  // Keep a small set of actual mesh vertices in socket-art local space.
  // No per-tick vertex scan, no geometry or skeleton ownership changes.
  inv.copy(weapon.matrixWorld).invert();
  const best=directions.map(()=>({score:-Infinity,p:new Vector3()}));
  weapon.traverse(o=>{
   if(!o.isMesh)return;const p=o.geometry.getAttribute('position');if(!p)return;
   m.multiplyMatrices(inv,o.matrixWorld);
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(m);
    for(let j=0;j<directions.length;j++){const score=v.dot(directions[j]);if(score>best[j].score){best[j].score=score;best[j].p.copy(v);}}
   }
  });
  const points=best.filter(b=>Number.isFinite(b.score)).map(b=>b.p);
  if(points.length){
   let handBone=weapon.parent;while(handBone&&handBone!==bone&&!new RegExp('^(hand|wrist)'+side[0]+'$').test(clean(handBone.name)))handBone=handBone.parent;
   const wrist=handBone?.isBone&&handBone!==bone?{bone:handBone,original:new Quaternion(),changed:false}:null;
   arms.push({side,bone,weapon,points,world:points.map(()=>new Vector3()),original:new Quaternion(),changed:false,wrist,bladeLine:weapon.name.includes('dualBlades')&&points.length===directions.length});
  }
 }
 if(!arms.length)return null;
 // A smaller rig loses radial reach as well as lateral alignment. Select an
 // upper-only torso pivot from the actual bone hierarchy, never hips/root.
 const ancestor=(parent,node)=>{for(let n=node;n;n=n.parent)if(n===parent)return true;return false;};
 let torso=null;const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
 for(const name of ['spine','chest']){
  const bone=bones.find(o=>clean(o.name)===name);
  if(bone&&arms.every(a=>ancestor(bone,a.bone))&&!bones.some(o=>/^(upperleg|lowerleg|foot|toe|toes|toebase)[lr]$/.test(clean(o.name))&&ancestor(bone,o))){
   torso={bone,original:new Quaternion(),changed:false};break;
  }
 }
 const leanAxis=new Vector3(),leanPivot=new Vector3(),leanTarget=new Vector3(),leanQ=new Quaternion(),bestLean=new Quaternion();
 function rotateWorld(a,rotation){
  a.bone.parent.getWorldQuaternion(parentQ);
  localQ.copy(parentQ).invert().multiply(rotation).multiply(parentQ);
  a.original.copy(a.bone.quaternion);a.bone.quaternion.premultiply(localQ);a.changed=true;
 }
 let anchor=null;
 function restore(){
  for(const a of arms){if(a.changed){a.bone.quaternion.copy(a.original);a.changed=false;}if(a.wrist?.changed){a.wrist.bone.quaternion.copy(a.wrist.original);a.wrist.changed=false;}}
  if(torso?.changed){torso.bone.quaternion.copy(torso.original);torso.changed=false;}
 }
 // The sword spans a long segment, not just its sampled vertices.
 // Include a projected segment proxy, preserving exact independent triangle review.
 const lineA=new Vector3(),lineB=new Vector3(),mid=new Vector3();
 function projectedError(a,rotation,target){
  let e=Infinity;for(const point of a.world){v.copy(point).applyQuaternion(rotation);e=Math.min(e,(v.x-target.x)**2+(v.z-target.z)**2);}
  if(a.bladeLine){
   lineA.copy(a.world[2]).applyQuaternion(rotation);lineB.copy(a.world[3]).applyQuaternion(rotation);
   const dx=lineB.x-lineA.x,dz=lineB.z-lineA.z,den=dx*dx+dz*dz;
   const u=den>1e-12?clamp(((target.x-lineA.x)*dx+(target.z-lineA.z)*dz)/den):0;
   e=Math.min(e,(lineA.x+dx*u-target.x)**2+(lineA.z+dz*u-target.z)**2);
  }
  return e;
 }
 function clear(){restore();anchor=null;}
 function apply(frame,plan){
  const attack=frame.hero.attack;if(!attack||plan.mode!=='attack'){anchor=null;return null;}
  const window=attack.windows.find(w=>w.windowId===plan.windowId),offset=window?frame.tick-window.tick:Infinity;
  if(!window||Math.abs(offset)>=6)return null;
  const key=attack.id+':'+window.windowId;
  const receipt=frame.receipts.find(r=>r.sourceId===frame.hero.id&&r.targetId===attack.targetId&&r.attackId===attack.id&&r.windowId===window.windowId&&r.positiveImpact);
  if(receipt)anchor={key,position:receipt.targetPosition};
  const p=anchor?.key===key&&offset>=0?anchor.position:frame.actors.find(a=>a.id===attack.targetId&&a.state==='active')?.position;
  if(!p||![p.x,p.y].every(Number.isFinite))return null;
  const hand=receipt?.hand??window.hand??null,pulse=smooth(1-Math.abs(offset)/6),limit=armLimit*pulse;
  parent.updateWorldMatrix(true,false);root.updateMatrixWorld(true);
  const selected=[],eligible=arms.filter(a=>(hand!=='left'&&hand!=='right')||a.side===hand);
  // Lean forward through the upper torso rather than extending a weapon or
  // translating an actor. Gauntlets already passed the previous arm-only
  // gate; keep that exact path. Evaluate the same actual vertex proxy before
  // committing a small lean, so an off-axis strike is not forced forward.
  if(torso&&eligible.length&&frame.weaponId!=='warGauntlets'){
   torso.bone.getWorldPosition(leanPivot);leanTarget.set(p.x-leanPivot.x,0,p.y-leanPivot.z);
   const horizontal=leanTarget.length();
   if(horizontal>1e-6){
    leanAxis.set(leanTarget.z/horizontal,0,-leanTarget.x/horizontal);
    for(const a of eligible)for(let i=0;i<a.points.length;i++)a.world[i].copy(a.points[i]).applyMatrix4(a.weapon.matrixWorld).sub(leanPivot);
    const leanError=rotation=>{let e=Infinity;for(const a of eligible)e=Math.min(e,projectedError(a,rotation,leanTarget));return e;};
    const baseline=leanError(identity);let error=baseline,angle=0;
    for(const fraction of [.25,.5,.75,1]){
     const candidate=torsoLimit*pulse*fraction;leanQ.setFromAxisAngle(leanAxis,candidate);
     const e=leanError(leanQ);if(e<error-1e-6){error=e;angle=candidate;bestLean.copy(leanQ);}
    }
    if(angle>0){rotateWorld(torso,bestLean);root.updateMatrixWorld(true);selected.push({side:'torso',angle,before:Math.sqrt(baseline),after:Math.sqrt(error)});}
   }
  }
  function articulate(a,joint,side,jointLimit=limit){
   joint.bone.getWorldPosition(pivot);target.set(p.x-pivot.x,0,p.y-pivot.z);
   const distance=target.length();if(distance<1e-6)return;
   for(let i=0;i<a.points.length;i++)a.world[i].copy(a.points[i]).applyMatrix4(a.weapon.matrixWorld).sub(pivot);
   const error=rotation=>projectedError(a,rotation,target);
   const baseline=error(identity);let bestError=baseline,bestAngle=0;const bestQ=new Quaternion();
   // Derive candidate rotations from real attached vertices toward the
   // authoritative primary target; choose only a better bounded projection.
   const candidates=a.bladeLine?[...a.world,mid.copy(a.world[2]).lerp(a.world[3],.5)]:a.world;
   for(const point of candidates){
    const length=point.length();if(length<1e-6)continue;
    const horizontal=Math.min(distance,length);
    from.copy(point).divideScalar(length);to.copy(target).multiplyScalar(horizontal/distance);
    to.y=(point.y<0?-1:1)*Math.sqrt(Math.max(0,length*length-horizontal*horizontal));to.divideScalar(length);
    q.setFromUnitVectors(from,to);const angle=identity.angleTo(q);if(angle<1e-7)continue;
    q.slerp(identity,1-Math.min(1,jointLimit/angle));
    const e=error(q);if(e<bestError-1e-6){bestError=e;bestQ.copy(q);bestAngle=Math.min(angle,jointLimit);}
   }
   if(bestAngle===0)return;
   // Convert world rotation to parent-local delta, preserving the authored
   // bone length, elbow/wrist local transforms and socket attachment.
   rotateWorld(joint,bestQ);
   selected.push({side,angle:bestAngle,before:Math.sqrt(baseline),after:Math.sqrt(bestError)});
   if(a.bladeLine||compactPolish&&frame.weaponId==='claws')root.updateMatrixWorld(true);
  }
  for(const a of eligible){
   articulate(a,a,a.side);
   if(a.bladeLine&&a.wrist)articulate(a,a.wrist,a.side+'-wrist');
   // Compact Claws: a restrained wrist-only follow-through, using the same
   // receipt anchor and improvement criterion. No bone translation/scale.
   else if(compactPolish&&frame.weaponId==='claws'&&a.wrist)articulate(a,a.wrist,a.side+'-wrist',.12*pulse);
  }
  if(selected.length)root.updateMatrixWorld(true);
  return selected.length?Object.freeze(selected.map(Object.freeze)):null;
 }
 return {apply,restore,clear};
}

export function createReforgedKnightDriver(lease,{grounding=true,polish=false}={}){
 const {root,mixer,clips:source}=lease;
 if(!root||!mixer||!(source instanceof Map))throw TypeError('Knight clone lease required');
 const support=grounding?createSoleSupport(root):null;
 const contactAssist=createScaleContactAssist(root,polish);
 const compact=polish&&Math.abs((root.parent?.scale.x??1)-.60)<1e-6;
 // Only alter the clone's head bone, after sampling. Restore the sampled
 // local scale before each mixer evaluation to prevent cumulative shrinkage.
 const headBones=[];
 if(polish)root.traverse(o=>{if(o.isBone&&o.name.toLowerCase()==='head')headBones.push(o);});
 if(polish&&headBones.length!==1)throw Error('Expected one Knight head bone');
 const head=headBones[0],sampledHeadScale=new Vector3();
 let headAdjusted=false;
 function restoreHead(){if(headAdjusted){head.scale.copy(sampledHeadScale);headAdjusted=false;}}
 function samplePose(){restoreHead();mixer.update(0);if(head){sampledHeadScale.copy(head.scale);head.scale.multiplyScalar(.70);headAdjusted=true;}root.updateMatrixWorld(true);}
 const actions=new Map(),owned=new Map();
 for(const name of new Set(Object.values(clips))){
  const original=source.get(name);
  if(!original||!(original.duration>0))throw Error('Missing pinned clip '+name);
  const clip=original.clone();
  // Strip the authored root transforms (including Running_A vertical bob).
  // Keep hips and the rest of the skeleton intact. The host owns world root.
  clip.tracks=clip.tracks.filter(t=>!/^root\.(position|quaternion|scale)$/.test(t.name));
  if(!clip.tracks.length)throw Error('Empty skeletal clip '+name);
  const action=mixer.clipAction(clip);
  action.setLoop(LoopRepeat,Infinity);
  action.play();action.paused=true;action.enabled=true;action.setEffectiveWeight(0);
  actions.set(name,action);owned.set(name,clip);
 }
 // These actions are private per mixer, never mutate source or shared assets.
 // An upper-only punch plus a complementary lower-only rake makes the
 // logical complementary blend sum to one separately on upper and lower tracks.
 const createLayer=(name,sourceName,predicate)=>{
  const clip=owned.get(sourceName).clone();clip.name=name;
  clip.tracks=clip.tracks.filter(predicate);
  if(!clip.tracks.length)throw Error('Empty Knight mask '+name);
  const action=mixer.clipAction(clip);action.setLoop(LoopOnce,1);
  action.play();action.paused=true;action.enabled=true;action.clampWhenFinished=true;action.setEffectiveWeight(0);
  return {clip,action};
 };
 const maskedPunches=new Map([clips.punchR,clips.punchL].map(name=>[name,createLayer(name+'__claw_upper',name,upperTrack)]));
 const rakeLower=createLayer(clips.rake+'__claw_lower',clips.rake,t=>!upperTrack(t));
 const layers=[...maskedPunches.values(),rakeLower];
 const allActions=[...actions.values(),...layers.map(l=>l.action)];
 let last=null,sampledTick=null,transition=null,current=null,loopTime=0,hurt=null,deathTick=null,disposed=false,weights=new Map(),diag=null,previousPlan=null,stridePhase=0,terminal=null,strideHz=0;
 function reset(){
  restoreHead();contactAssist?.clear();support?.clear();
  last=null;sampledTick=null;transition=null;current=null;loopTime=0;hurt=null;deathTick=null;weights=new Map();diag=null;previousPlan=null;stridePhase=0;terminal=null;strideHz=0;
  for(const a of allActions){a.time=0;a.setEffectiveWeight(0);}
 }
 // Optional terminal playback is a visual timeline only. It accepts absolute
 // active visual seconds supplied by the host, never a simulation delta.
 function sampleTerminal({elapsedSeconds=0,paused=false,reducedMotion=false}={}){
  if(disposed)throw Error('Driver disposed');
  if(!Number.isFinite(elapsedSeconds)||elapsedSeconds<0)throw RangeError('Invalid terminal visual elapsed seconds');
  if(!terminal||paused)return diag;
  const t=terminal,elapsed=reducedMotion?t.duration:Math.min(t.duration,Math.max(t.elapsed,elapsedSeconds));
  if(t.sampled&&elapsed===t.elapsed)return diag;
  t.elapsed=elapsed;t.sampled=true;
  const u=clamp(elapsed/t.duration),fade=t.logicalFrom.size?smooth(elapsed/Math.min(.12,t.duration)):1;
  const death=actions.get(clips.death);
  death.setLoop(LoopOnce,1);death.clampWhenFinished=true;
  death.time=Math.min(t.duration-1e-6,elapsed);
  for(const a of allActions)a.setEffectiveWeight((t.from.get(a)??0)*(1-fade)+(a===death?fade:0));
  weights=new Map();
  for(const [name,w] of t.logicalFrom)if(w*(1-fade)>0)weights.set(name,w*(1-fade));
  if(fade>0)weights.set(clips.death,(weights.get(clips.death)??0)+fade);
  samplePose();
  // Fade the last live support offset with the terminal blend; do not pin a corpse by its feet.
  support?.terminal(t.supportLift,fade);
  diag=Object.freeze({tick:t.tick,headScale:head ? head.scale.length()/sampledHeadScale.length() : 1,clip:clips.death,mode:'death',normalizedTime:u,stridePhase:null,
   gaitSamples:Object.freeze({}),overlay:null,overlayMask:null,weights:Object.freeze(Object.fromEntries(weights)),
   attackId:null,windowId:null,contact:false,terminal:Object.freeze({tick:t.tick,elapsedSeconds:elapsed,durationSeconds:t.duration,complete:u===1})});
  return diag;
 }
 function beginTerminal(frame){
  terminal={tick:frame.tick,duration:owned.get(clips.death).duration,elapsed:0,sampled:false,
   from:new Map(allActions.map(a=>[a,a.getEffectiveWeight()])),logicalFrom:new Map(weights),supportLift:support?.lift??0};
  return sampleTerminal();
 }
 function step({frame,facing,animateTerminal=false}){
  if(disposed)throw Error('Driver disposed');
  if(frame?.version!==1||!frame.hero||!Number.isSafeInteger(frame.tick))throw Error('A v1 presentation frame required');
  if(!last||frame.runId!==last.runId){reset();}
  else if(frame.tick<last.tick||frame.tick>last.tick+1)throw Error('Presentation tick discontinuity');
  last={runId:frame.runId,tick:frame.tick};
  // Pause snapshots can share a tick with the first live pose. Validate the
  // observed clock independently of whether the mixer actually sampled it.
  if(frame.paused||frame.tick===sampledTick)return diag;
  const dt=sampledTick===null?0:1;
  sampledTick=frame.tick;
  contactAssist?.restore();
  if(animateTerminal&&frame.status==='defeat'&&frame.hero.hp<=0)return beginTerminal(frame);
  const positive=frame.receipts.filter(r=>r.positiveImpact&&r.targetId===frame.hero.id);
  if(positive.length){
   const r=positive[positive.length-1],f=heading(facing)??heading(frame.hero.facing)??{x:1,y:0};
   const d=heading({x:r.sourcePosition.x-r.targetPosition.x,y:r.sourcePosition.y-r.targetPosition.y});
   hurt={tick:frame.tick,clip:d&&f.x*d.y-f.y*d.x<0?clips.hitB:clips.hitA};
  }
  let plan;
  if(frame.hero.hp<=0){deathTick??=frame.tick;plan={clip:clips.death,u:frame.status==='running'?clamp((frame.tick-deathTick)/48):1,mode:'death'};}
  else if(frame.hero.attack)plan=sampleAttack(frame);
  else if(hurt&&frame.tick-hurt.tick<16)plan={clip:hurt.clip,u:clamp((frame.tick-hurt.tick)/15),mode:'hurt'};
  else plan=locomotion(frame,facing,previousPlan,polish,compact);
  const key=plan.mode+':'+plan.clip+':'+(plan.key??'');
  const moving=plan.mode==='loop'&&gait.has(plan.clip);
  const wasMoving=previousPlan?.mode==='loop'&&gait.has(previousPlan.clip);
  // One normalized stride clock drives every weighted locomotion clip.
  // During a direction change the outgoing gait keeps moving instead of
  // freezing on a planted-looking pose while the incoming gait advances.
  const residualGait=[...weights].some(([name,weight])=>weight>0&&gait.has(name));
  // A stop, hurt or attack can be interrupted before the outgoing gait
  // reaches zero weight. Preserve its phase and cadence across that rekey.
  const previousHz=wasMoving?(compact?strideHz:previousPlan.rate/owned.get(previousPlan.clip).duration):
   residualGait?(transition?.exitHz??0):0;
  if(moving&&previousHz>0){
   const targetHz=plan.rate/owned.get(plan.clip).duration;
   // Smooth frequency as well as weights when changing clip duration.
   // The phase remains shared across weighted locomotion actions.
   const nextHz=compact?mix(previousHz,targetHz,.22):targetHz;
   stridePhase=wrap(stridePhase+dt/60*(previousHz+nextHz)/2);
   strideHz=nextHz;
  }else if(moving){stridePhase=0;strideHz=plan.rate/owned.get(plan.clip).duration;}
  else if(!residualGait)strideHz=0;
  if(key!==current){
   transition={start:frame.tick,from:new Map(weights),exitHz:!moving?previousHz:0,loopFade:polish&&previousPlan?.mode==='loop'&&plan.mode==='loop'?10:7};
   current=key;loopTime=0;
  }else if(plan.mode==='loop'&&!moving)loopTime+=dt/60*plan.rate;
  if(!moving&&residualGait&&transition.exitHz)stridePhase=wrap(stridePhase+dt/60*transition.exitHz);
  previousPlan=plan;
  const fade=plan.contact||!transition.from.size||plan.mode==='death'?1:smooth((frame.tick-transition.start+1)/(plan.mode==='attack'?4:transition.loopFade));
  weights=new Map();
  const useMask=frame.weaponId==='claws';
  for(const [name,full] of actions){
   const masked=maskedPunches.get(name)?.action;
   const a=useMask&&masked?masked:full;
   if(masked)(a===full?masked:full).setEffectiveWeight(0);
   const target=name===plan.clip?1-(plan.overlay?.weight??0):name===plan.overlay?.clip?plan.overlay.weight:0;
   const weight=mix(transition.from.get(name)??0,target,fade);
   a.setEffectiveWeight(weight);
   if(weight>0)weights.set(name,weight);
   if(weight>0&&gait.has(name)&&(moving||transition.exitHz)){
    a.setLoop(LoopRepeat,Infinity);
    a.time=stridePhase*owned.get(name).duration;
   }else if(name===plan.clip||name===plan.overlay?.clip){
    const dur=owned.get(name).duration;
    a.setLoop(plan.mode==='loop'?LoopRepeat:LoopOnce,plan.mode==='loop'?Infinity:1);
    a.clampWhenFinished=true;
    a.time=plan.mode==='loop'?loopTime%dur:Math.min(dur-1e-6,clamp(name===plan.clip?plan.u:plan.overlay.u)*dur);
   }
  }
  // On lower-body tracks restore the overlay's share using the base rake,
  // rather than blending unrelated punch footwork or bind-pose weight.
  const lowerWeight=useMask?(weights.get(clips.punchL)??0)+(weights.get(clips.punchR)??0):0;
  rakeLower.action.setEffectiveWeight(lowerWeight);
  rakeLower.action.time=actions.get(clips.rake).time;
  // Paused actions sample explicit local times; zero delta never advances gameplay.
  samplePose();
  if(plan.mode==='death')support?.clear();
  const groundingState=plan.mode==='death'?null:support?.sample()??null;
  const scaleContact=contactAssist?.apply(frame,plan)??null;
  diag=Object.freeze({tick:frame.tick,headScale:head ? head.scale.length()/sampledHeadScale.length() : 1,clip:plan.clip,mode:plan.mode,normalizedTime:plan.mode==='loop'?actions.get(plan.clip).time/owned.get(plan.clip).duration:plan.u,
   grounding:groundingState,...(scaleContact?{scaleContact}:{}),stridePhase:moving?stridePhase:null,strideHz:moving?strideHz:null,gaitRate:moving?plan.rate:null,gaitSamples:Object.freeze(Object.fromEntries([...weights].filter(([name])=>gait.has(name)).map(([name])=>[name,actions.get(name).time/owned.get(name).duration]))),
   overlay:plan.overlay?Object.freeze({...plan.overlay}):null,overlayMask:plan.overlay?'upper-body':null,weights:Object.freeze(Object.fromEntries(weights)),attackId:frame.hero.attack?.id??null,windowId:plan.windowId??null,contact:!!plan.contact});
  return diag;
 }
 function dispose(){if(disposed)return;restoreHead();contactAssist?.clear();support?.clear();disposed=true;terminal=null;for(const [name,a] of actions){a.stop();mixer.uncacheClip(owned.get(name));}for(const l of layers){l.action.stop();mixer.uncacheClip(l.clip);}maskedPunches.clear();actions.clear();owned.clear();}
 return {step,sampleTerminal,reset,dispose,diagnostics:()=>diag};
}
