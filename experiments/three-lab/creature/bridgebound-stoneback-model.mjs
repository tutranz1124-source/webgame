// C19 Stoneback heavy art candidate; B12 supplies dimensionless pose intent.
// Ground-plane root and yaw are authoritative. No clock, damage, ingress or death inference.
import {solveTwoLink} from '../ik.mjs';
const channels=['brace','armRaise','slamDrive','recoveryExposure','stagger','step'];
const phases=new Set(['idle','move','waiting','windup','contact','followThrough','recovery','stagger']);
// Explicit art selection only; no HP, phase, difficulty or Guardian inference.
export const STONEBACK_ART_PROFILES=Object.freeze(['classic','guardianForged']);
export function createBridgeboundStoneback(THREE,{profile='classic'}={}){
 if(!STONEBACK_ART_PROFILES.includes(profile))throw new RangeError('Unknown Stoneback art profile');
 const guardian=profile==='guardianForged';
 const root=new THREE.Group(),owned=[];root.name='bridgebound-stoneback';root.visible=false;let disposed=false;
 const own=r=>(owned.push(r),r);
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();for(const r of owned)r.dispose();}
 try{
  // Original mineral/forged-metal palette. Faceted surfaces use existing
  // geometry; shared materials retain the original per-actor resource budget.
  const stone=own(new THREE.MeshStandardMaterial({color:guardian?0x4d5669:0x84917c,roughness:.93,flatShading:true}));
  const plate=own(new THREE.MeshStandardMaterial({color:guardian?0x283945:0x50677a,roughness:.63,metalness:.18,flatShading:true}));
  const edge=own(new THREE.MeshStandardMaterial({color:guardian?0xd6a34b:0xd3a35b,roughness:.72,metalness:.1,flatShading:true}));
  const flesh=own(new THREE.MeshStandardMaterial({color:guardian?0x554044:0x685044,roughness:.94}));
  const eye=own(new THREE.MeshStandardMaterial({color:guardian?0xffad54:0xffce80,roughness:.6,emissive:guardian?0x8c3908:0x000000,emissiveIntensity:guardian?.65:0}));
  // All materials are per instance, shared only by this actor's meshes.
  const materials=[stone,plate,edge,flesh,eye];
  function opacity(value){for(const mat of materials){const transparent=value<1;if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true;}mat.opacity=value;mat.depthWrite=!transparent;}}
  const rock=own(new THREE.IcosahedronGeometry(1,1)),ball=own(new THREE.SphereGeometry(1,12,8)),rod=own(new THREE.CylinderGeometry(.8,1,1,10));
  // Segment +Y is distal (ankle). Keep the upper calf bulk, taper the ankle
  // radius to 2.08 at a solved foot center of 2.4 above the floor.
  const shinRod=own(new THREE.CylinderGeometry(.65,1,1,10));
  const mesh=(g,m,name,scale)=>{const o=new THREE.Mesh(g,m);o.name='stoneback-'+name;o.scale.set(...scale);root.add(o);return o;};
  const torso=mesh(rock,stone,'torso',[11,10,9]),shell=mesh(rock,plate,'carapace',guardian?[12,9,8.5]:[12,9,9.5]),head=mesh(rock,stone,'head',[5.6,4.5,5.8]);
  const brow=mesh(rock,plate,'brow',guardian?[5.8,2.1,3.2]:[5.8,2.1,3.8]);
  const eyes=[-1,1].map(i=>mesh(ball,eye,'eye-'+i,[.85,.55,.55]));
  const ridges=[-1,0,1].map(i=>mesh(rock,edge,'ridge-'+i,guardian?(i===0?[1.8,4.6,2.8]:[1.8,3.2,2.8]):[2.3,2.5,3.8]));
  const arms=[-1,1].map(side=>({side,upper:mesh(rod,flesh,'arm-'+side+'-upper',[1,1,1]),lower:mesh(rod,stone,'arm-'+side+'-lower',[1,1,1]),joint:mesh(ball,stone,'arm-'+side+'-joint',[3.3,3.3,3.3]),shoulder:mesh(rock,plate,'arm-'+side+'-shoulder',[4.5,5.1,4.8]),fist:mesh(rock,plate,'arm-'+side+'-fist',[4.3,3.5,4.5])}));
  const legs=[-1,1].map(side=>({side,upper:mesh(rod,flesh,'leg-'+side+'-upper',[1,1,1]),lower:mesh(shinRod,stone,'leg-'+side+'-lower',[1,1,1]),joint:mesh(ball,stone,'leg-'+side+'-joint',[2.7,2.7,2.7]),foot:mesh(rock,plate,'leg-'+side+'-foot',[4.2,2.4,5.1])}));
  const up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3();
  // Rigid decoration sockets use the parent's rotation, not its nonuniform mesh scale.
  function attach(o,parent,x,y,z){o.position.set(x,y,z).applyQuaternion(parent.quaternion).add(parent.position);o.quaternion.copy(parent.quaternion);}
  function segment(o,start,end,w){a.set(...start);b.set(...end);d.subVectors(b,a);const length=d.length();o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(up,d.multiplyScalar(1/length));o.scale.set(w,length,w);}
  function update(frame,stance=null){
   if(disposed)throw Error('Stoneback disposed');
   if(!frame||!Array.isArray(frame.root)||frame.root.length!==3||!frame.root.every(Number.isFinite)||Math.abs(frame.root[1])>1e-6||!Number.isFinite(frame.yaw)||!phases.has(frame.phase)||!channels.every(k=>Number.isFinite(frame[k])&&frame[k]>=0&&frame[k]<=1)){root.visible=false;return false;}
   const {brace,armRaise,slamDrive,recoveryExposure,stagger,step}=frame;
   const y=22-3*brace-3*slamDrive-1.5*stagger,z=2*slamDrive+1.2*step-2*stagger;
   // Optional B18 solved stance targets. Match the exact B12 frame and bound
   // local offsets before touching any pose. No root or timing authority.
   if(stance!==null){
    const same=stance.runId===frame.runId&&stance.actorId===frame.actorId&&stance.tick===frame.tick&&stance.yaw===frame.yaw&&Array.isArray(stance.root)&&stance.root.length===3&&stance.root.every((v,i)=>v===frame.root[i]);
    if(!same||!Array.isArray(stance.feet)||stance.feet.length!==2||![-1,1].every((s,i)=>{const f=stance.feet[i],t=f?.target;return f?.side===s&&Array.isArray(t)&&t.length===3&&t.every(Number.isFinite)&&t[1]>=2.4-1e-6&&t[1]<=4.6+1e-6&&Math.hypot(t[0]-s*(8+1.5*brace),t[2]+7)<=4.5+1e-6;})){root.visible=false;return false;}
   }
   opacity(1);for(const o of root.children)o.quaternion.identity();root.position.set(...frame.root);root.rotation.set(0,frame.yaw,0);
   torso.position.set(0,y,z);torso.rotation.x=.15+.38*slamDrive+.15*recoveryExposure;
   shell.position.set(0,y+5,z-5);shell.rotation.x=torso.rotation.x;
   head.position.set(0,y+2-2*slamDrive,z+9);head.rotation.x=.2*slamDrive;
   attach(brow,head,0,2,2.8);
   for(let i=0;i<2;i++)attach(eyes[i],head,(i?1:-1)*2.4,.7,5);
   for(let i=0;i<3;i++)attach(ridges[i],shell,(i-1)*5,7,-1);
   for(const o of arms){
    const s=o.side,shoulder=[s*10,y,z+2],target=[s*(12-3*slamDrive),7+24*armRaise-3*slamDrive,z+9+10*slamDrive-3*armRaise];
    const q=solveTwoLink(shoulder,target,[s,.2,-.25],14,14,1);
    segment(o.upper,shoulder,q.knee,3.5);segment(o.lower,q.knee,q.foot,3.8);
    o.shoulder.position.set(...shoulder);o.joint.position.set(...q.knee);o.fist.position.set(...q.foot);
   }
   for(const o of legs){
    const s=o.side,hip=[s*6,y-8,z-4],target=stance?stance.feet[s===-1?0:1].target:[s*(8+1.5*brace),2.4,-7];
    const q=solveTwoLink(hip,target,[s*.5,0,1],10,12,1);
    segment(o.upper,hip,q.knee,3.8);segment(o.lower,q.knee,q.foot,3.2);
    o.joint.position.set(...q.knee);o.foot.position.set(...q.foot);
   }
   root.visible=true;return true;
  }
  // Visual-only ingress uses the approved B19 trajectory. The wall plane
  // is supplied by the caller; it is never a combat position or hit proxy.
  function updateIngress(frame,edgeZ,{holdProfile='classic'}={}){
   if(disposed)throw Error('Stoneback disposed');
   const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
   const invalid=()=>{root.visible=false;return false;};
   if(!['classic','stonebackSplit'].includes(holdProfile)||!frame||!['climb','crest','land','retract'].includes(frame.state)||!['climb','crest','land'].includes(frame.visualStage)||!vector(frame.root)||!vector(frame.reservedLanding)||!Number.isFinite(edgeZ)||!Number.isSafeInteger(frame.anchor)||frame.anchor<0||frame.anchor>5||!Number.isSafeInteger(frame.tick)||frame.tick<0||!Number.isSafeInteger(frame.actorId)||frame.actorId<=0||typeof frame.runId!=='string'||!frame.runId||!unit(frame.progress)||!['brace','pull','leftReach','rightReach','kneeLift','pitch'].every(k=>unit(frame[k])))return invalid();
   const forward=frame.anchor<3?1:-1,yaw=forward===1?0:Math.PI,landing=frame.reservedLanding,r=frame.root,wall=(edgeZ-r[2])*forward;
   if(frame.yaw!==yaw||r[0]!==landing[0]||landing[1]!==0||(landing[2]-edgeZ)*forward<=0||r[1]<-42-1e-6||r[1]>1e-6||wall>18+1e-6||(r[2]-landing[2])*forward>1e-6||(r[1]<-1e-6&&Math.abs(wall-18)>1e-6))return invalid();
   if(frame.visualStage==='land'&&r.some((v,i)=>Math.abs(v-landing[i])>1e-6))return invalid();
   const neutral={runId:frame.runId,actorId:frame.actorId,tick:frame.tick,root:[r[0],0,r[2]],yaw,phase:'idle',brace:frame.brace,armRaise:0,slamDrive:0,recoveryExposure:0,stagger:0,step:0};
   if(!update(neutral))return invalid();
   const y=22-3*frame.brace,grip=frame.visualStage==='land'?0:Math.max(0,Math.min(1,wall/18));
   // Grip targets approach the outside face of the ideal wall; no claim
   // of actual hold geometry until a bridge mesh/socket is integrated.
   for(const o of arms){
    const s=o.side,reach=s===-1?frame.leftReach:frame.rightReach,shoulder=[s*10,y,2];
    const target=[s*12,7+(Math.max(7,-r[1]-4+2*reach)-7)*grip,9+(holdProfile==='stonebackSplit'?1.5:4.5)*grip];
    const q=solveTwoLink(shoulder,target,[s,.2,-.25],14,14,1);
    segment(o.upper,shoulder,q.knee,3.5);segment(o.lower,q.knee,q.foot,3.8);
    o.shoulder.position.set(...shoulder);o.joint.position.set(...q.knee);o.fist.position.set(...q.foot);
   }
   for(const o of legs){
    const s=o.side,hip=[s*6,y-8,-4],lift=s===-1?2*frame.kneeLift:0,target=[s*(8+1.5*frame.brace),2.4+lift,-7+lift];
    const q=solveTwoLink(hip,target,[s*.5,0,1],10,12,1);
    segment(o.upper,hip,q.knee,3.8);segment(o.lower,q.knee,q.foot,3.2);
    o.joint.position.set(...q.knee);o.foot.position.set(...q.foot);
   }
   root.position.set(...r);return true;
  }
  // C-only application of bounded presentation metadata. This does not
  // select receipts, infer death, advance a clock, or authorize B20 transfer.
  const finiteUnit=v=>Number.isFinite(v)&&v>=0&&v<=1;
  const finiteBound=(v,limit)=>Number.isFinite(v)&&Math.abs(v)<=limit+1e-9;
  const positiveId=v=>Number.isSafeInteger(v)&&v>0;
  const accentPivot=new THREE.Vector3(),delta=new THREE.Vector3(),rotation=new THREE.Quaternion(),euler=new THREE.Euler(),bounds=new THREE.Box3();
  function updateReaction(frame,stance,reaction){
   if(!update(frame,stance))return false;
   if(reaction==null)return true;
   const invalid=()=>{root.visible=false;return false;};
   if(frame.phase==='stagger'||!positiveId(reaction.eventId)||!positiveId(reaction.attackId)||!['armor','recovery'].includes(reaction.style)||!finiteUnit(reaction.weight)||!finiteBound(reaction.pitch,.11*reaction.weight)||!finiteBound(reaction.roll,.11*reaction.weight)||!Number.isFinite(reaction.bodyY)||reaction.bodyY>0||reaction.bodyY<-.55*reaction.weight-1e-9)return invalid();
   // Rigid upper-body accent: upper limb endpoints and socket offsets
   // rotate together; pelvis, leg geometry, stance anchors and root stay fixed.
   accentPivot.set(0,torso.position.y,torso.position.z);
   rotation.setFromEuler(euler.set(reaction.pitch,0,reaction.roll));
   for(const o of root.children){
    if(o.name.startsWith('stoneback-leg-'))continue;
    delta.copy(o.position).sub(accentPivot).applyQuaternion(rotation);
    o.position.copy(accentPivot).add(delta);o.position.y+=reaction.bodyY;o.quaternion.premultiply(rotation);
   }
   root.updateMatrixWorld(true);
   // Do not apply an accent that would break floor clearance. Restore the
   // exact underlying pose, rather than move the root or retime an attack.
   if(bounds.setFromObject(root,true).min.y< -1e-5){update(frame,stance);return true;}
   return true;
  }
  function updateDeath(death){
   if(disposed)throw Error('Stoneback disposed');
   const invalid=()=>{root.visible=false;return false;},p=death?.pose;
   if(!death||!p||typeof death.runId!=='string'||!death.runId||p.runId!==death.runId||p.actorId!==death.actorId||!positiveId(death.actorId)||!positiveId(death.eventId)||!positiveId(death.terminalEventId)||death.terminalEventId<=death.eventId||!['contact','elementDamage','signatureDamage'].includes(death.cause)||!Number.isFinite(death.position?.x)||!Number.isFinite(death.position?.y)||death.yaw!==p.yaw||p.phase!=='idle'||p.attackId!==null||death.groundAlign!==true||!finiteUnit(death.deathFade)||!finiteBound(death.tilt?.pitch,1.35)||!finiteBound(death.tilt?.roll,1.35)||Math.hypot(death.tilt.pitch,death.tilt.roll)>1.35+1e-9||typeof death.visible!=='boolean'||typeof death.finished!=='boolean'||death.visible===death.finished||death.finished!==(death.deathFade===1))return invalid();
   const r=[death.position.x,0,death.position.y];if(!Array.isArray(p.root)||p.root.length!==3||!p.root.every((v,i)=>v===r[i]))return invalid();
   if(death.finished){opacity(1);root.visible=false;return true;}
   const stance=death.feet==null?null:{runId:p.runId,actorId:p.actorId,tick:p.tick,yaw:p.yaw,root:r,feet:death.feet};
   if(!update(p,stance))return invalid();
   // Compose local tilt AFTER authoritative yaw. Keep horizontal location;
   // ground-align the rotated corpse using precise transformed mesh bounds.
   rotation.setFromEuler(euler.set(death.tilt.pitch,0,death.tilt.roll));
   root.quaternion.multiply(rotation);
   root.updateMatrixWorld(true);
   const low=bounds.setFromObject(root,true).min.y;if(!Number.isFinite(low))return invalid();
   root.position.y-=low;root.updateMatrixWorld(true);opacity(1-death.deathFade);
   return true;
  }
  return {root,profile,update,updateIngress,updateReaction,updateDeath,dispose};
 }catch(e){dispose();throw e;}
}
