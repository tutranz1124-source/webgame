// G15C05: lightweight conventional warrior model, consuming B solved poses.
// No gameplay import, motion scheduler, heading control, clock or hitbox.
// Host sets root position/heading/scale, supplies a solved frame each tick,
// and owns terminal presentation. All body-local attachment work is C-owned.
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {prepareHumanoidRenderFrame,pistonWristAlignment} from './hero-render-frame.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from './hero-humanoid-study.mjs';
export const BRIDGEBOUND_WARRIOR_JOINTS=HUMANOID_JOINTS;
export function bridgeboundWarriorAnchors(){return [1,-1].map(humanoidLimbAnchors);}
// Explicit optional art envelope, independent of tier and element. Sole height
// and all solved joint/socket positions remain unchanged.
export const WARRIOR_BOOT_PROFILES=Object.freeze({classic:Object.freeze([3.9,2.4,6.2]),compact:Object.freeze([3.45,2.4,5.65]),edgeCompact:Object.freeze([3.3,2.4,5.05])});
// G17 optional silhouette: lighten the silhouette around joints so the
// existing solved limbs read more clearly at the wider combat camera.
// All hand/boot meshes, sockets, limb centers and body transforms unchanged.
export const WARRIOR_SILHOUETTES=Object.freeze(['classic','boxer','bladed','rake']);
const silhouetteProfiles=Object.freeze({classic:[1,1,1,1],boxer:[.89,.94,.93,.96],bladed:[.77,.90,.86,.91],rake:[.83,.91,.89,.93]});
export function createBridgeboundWarrior(THREE,mergeGeometries,{tier='initiate',equipmentBank=null,bootProfile='classic',silhouette='classic'}={}){
 if(!WARRIOR_SILHOUETTES.includes(silhouette))throw new RangeError('Unknown warrior silhouette');
 const [shoulderWidth,torsoWidth,limbWidth,legWidth]=silhouetteProfiles[silhouette];
 if(!Object.hasOwn(WARRIOR_BOOT_PROFILES,bootProfile))throw new RangeError('Unknown boot art profile');
 const ownBank=!equipmentBank,bank=equipmentBank??createBridgeboundEquipmentBank(THREE,mergeGeometries),root=new THREE.Group(),body=new THREE.Group(),owned=[];
 let lease,disposed=false;
 root.name='bridgebound-warrior';root.add(body);root.visible=false;
 const own=r=>(owned.push(r),r);
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();for(const r of owned)r.dispose();lease?.release();if(ownBank)bank.dispose();}
 try{
  lease=bank.acquire(tier);const {geometries:g,material,lining}=lease.bundle;
  const unit=own(new THREE.SphereGeometry(1,12,8)),rod=own(new THREE.CylinderGeometry(.86,1,1,10));
  const mesh=(geometry,mat,parent,name)=>{const m=new THREE.Mesh(geometry,mat);m.name=name;parent.add(m);return m;};
  const part=(key,parent,name=key)=>mesh(g[key],material,parent,'g15-'+name);
  const soft=(parent,name)=>mesh(unit,lining,parent,'g15-'+name);
  const chest=part('chest',body);chest.position.set(0,24,0);chest.scale.set(12*torsoWidth,15,10);
  const head=part('helmet',body);head.position.set(...HUMANOID_JOINTS.head);head.scale.set(7.8,9.1,7.1);
  const neck=soft(body,'neck');neck.position.set(...HUMANOID_JOINTS.neck);neck.scale.set(4.6,6.2,4.4);
  const pelvis=soft(body,'pelvis');pelvis.position.set(...HUMANOID_JOINTS.pelvis);pelvis.scale.set(7.5,5.8,6.1);
  const arms=[-1,1].map(side=>{
   const upper=mesh(rod,lining,body,'g15-upper-arm'),lower=mesh(rod,lining,body,'g15-forearm'),joint=soft(body,'elbow');
   const shoulder=part('pauldron',body);shoulder.scale.set(4.7*shoulderWidth,5.1*shoulderWidth,4.8*shoulderWidth);
   const guard=part('vambrace',body),hand=part(side<0?'leftGauntlet':'rightGauntlet',body,side<0?'gauntlet-left':'gauntlet-right');
   hand.scale.setScalar(5);return {upper,lower,joint,shoulder,guard,hand};
  });
  const legs=[1,-1].map(()=>{
   const upper=mesh(rod,lining,root,'g15-upper-leg'),lower=mesh(rod,lining,root,'g15-lower-leg'),joint=soft(root,'knee');
   const thigh=part('cuisses',root),shin=part('greave',root),foot=part('boot',root);foot.scale.set(...WARRIOR_BOOT_PROFILES[bootProfile]);
   return {upper,lower,joint,thigh,shin,foot};
  });
  const up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),delta=new THREE.Vector3();
  const down=new THREE.Vector3(0,-1,0),upperDirection=new THREE.Vector3(),shoulderSwing=new THREE.Quaternion();
  // Art-only pauldron hinge: partial, bounded swing around the existing
  // solved shoulder center. Do not rotate or move wrist, grip or bones.
  function followShoulder(o,r){
   o.shoulder.quaternion.identity();if(silhouette==='classic')return;
   upperDirection.set(...r.middle).sub(a.set(...r.start));if(upperDirection.lengthSq()<1e-12)return;
   shoulderSwing.setFromUnitVectors(down,upperDirection.normalize());
   const angle=2*Math.acos(Math.max(-1,Math.min(1,shoulderSwing.w)));
   o.shoulder.quaternion.slerp(shoulderSwing,angle>1e-7?Math.min(.24,.22/angle):0);
  }
  function segment(m,start,end,width,depth,lengthFactor){
   a.set(...start);b.set(...end);delta.subVectors(b,a);const len=delta.length();
   m.visible=len>1e-7;if(!m.visible)return;
   m.position.copy(a).addScaledVector(delta,.5);m.quaternion.setFromUnitVectors(up,delta.multiplyScalar(1/len));m.scale.set(width,len*lengthFactor,depth);
  }
  function update(solved){
   if(disposed)throw Error('Warrior disposed');
   if(!solved){root.visible=false;return false;}
   const f=prepareHumanoidRenderFrame(solved);
   // Validate all wrist directions before mutating visible pose.
   const rotations=f.arms.map(r=>pistonWristAlignment(r.middle,r.end));
   if(rotations.some(r=>!r)){root.visible=false;return false;}
   body.position.set(...f.body.position);body.rotation.set(...f.body.rotation);body.scale.set(...f.body.scale);
   for(let i=0;i<2;i++){
    const r=f.arms[i],o=arms[i];
    segment(o.upper,r.start,r.middle,3.5*limbWidth,3.5*limbWidth,1);segment(o.lower,r.middle,r.end,3*limbWidth,3*limbWidth,1);
    segment(o.guard,r.middle,r.end,3.1*limbWidth,3*limbWidth,.44);
    o.joint.position.set(...r.middle);o.joint.scale.setScalar(3.2*limbWidth);
    o.shoulder.position.set(...r.start);followShoulder(o,r);o.hand.position.set(...r.end);o.hand.quaternion.set(...rotations[i]);
    const l=f.legs[i],q=legs[i],[h,k,e]=l.points;
    segment(q.upper,h,k,4*legWidth,4*legWidth,1);segment(q.lower,k,e,3.2*legWidth,3.2*legWidth,1);
    segment(q.thigh,h,k,4*legWidth,3.6*legWidth,.44);segment(q.shin,k,e,3.5*legWidth,3.4*legWidth,.44);
    q.joint.position.set(...k);q.joint.scale.setScalar(3.5*legWidth);q.foot.position.set(...l.bootCenter);
   }
   root.visible=true;return true;
  }
  return {root,update,dispose};
 }catch(e){dispose();throw e;}
}
