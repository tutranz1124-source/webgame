// G15C06: reuse ordinary enemy sculpt/face with a six-limb solved-frame host.
// No IK, phase sampling, clock, damage or admission authority.
// Parent must be an identity world-space scene/group; frame rows are WORLD
// coordinates with scale already applied. Convert exactly once to root local.
import {anatomyProfile,minimalEnemyPoint} from '../anatomy.mjs';
import {facePose,createSpeciesTeeth,toothLayout} from './species-face.mjs';
const activePhases=new Set(['idle','move','windup','contact','followThrough','recovery','stagger']);
const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const rows=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(r=>r&&[r.root,r.joint,r.end].every(valid));
export function createBridgeboundCrawler(THREE,mergeGeometries,{ingressContactProfile='classic'}={}){
 if(!['classic','tapered'].includes(ingressContactProfile))throw RangeError('Unknown crawler ingress contact profile');
 const root=new THREE.Group(),body=new THREE.Group(),owned=[];root.name='bridgebound-crawler';root.add(body);root.visible=false;let disposed=false;
 const own=r=>(owned.push(r),r);
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();for(const r of owned)r.dispose();}
 try{
  const skin=own(new THREE.MeshStandardMaterial({color:0x3d5149,roughness:.78})),dark=own(new THREE.MeshStandardMaterial({color:0x28191e,roughness:.85})),ivory=own(new THREE.MeshStandardMaterial({color:0xd9b67d,roughness:.65})),pupil=own(new THREE.MeshStandardMaterial({color:0x191d20,roughness:.55}));
  const ball=own(new THREE.SphereGeometry(1,12,8)),rod=own(new THREE.CylinderGeometry(.65,1,1,8)),coreGeo=own(new THREE.SphereGeometry(1,28,20)),teeth=own(createSpeciesTeeth(THREE,mergeGeometries,'enemy'));
  // Contact-local +Y points back toward the joint; the tip stays at the
  // solved endpoint, with no sphere centered beyond the contact.
  const pad=own(new THREE.SphereGeometry(1,12,8));pad.translate(0,1,0);
  // Optional tapered climbing pad: fixed solved endpoint at y=0, narrower
  // near the contact, same longitudinal extent; never changes IK or admission.
  const tapered=ingressContactProfile==='tapered'?own(new THREE.LatheGeometry([[0,0],[.30,.12],[.62,.40],[.78,.85],[.74,1.25],[.48,1.70],[0,2]].map(([x,y])=>new THREE.Vector2(x,y)),12)):null;
  // Grounded combat feet use a low, rounded sole in world-up orientation.
  // The center of its flat sole is the solved endpoint; ingress hands/feet
  // retain the original joint-oriented grip pad exactly.
  const sole=own(new THREE.LatheGeometry([[0,0],[.66,0],[.9,.18],[.86,.42],[.55,.72],[0,.92]].map(([x,y])=>new THREE.Vector2(x,y)),12));
  // Lower segments terminate at a tapered point instead of a tilted end
  // disk penetrating the deck. The solved segment centerline is unchanged.
  const distal=own(new THREE.LatheGeometry([[0,-.5],[1,-.5],[.88,-.18],[.70,.12],[.42,.36],[0,.5]].map(([x,y])=>new THREE.Vector2(x,y)),8));
  const pos=coreGeo.attributes.position;
  const pigments=new Float32Array(pos.count*3),baseColor=new THREE.Color(0x4b6356),backColor=new THREE.Color(0x26352f),bellyColor=new THREE.Color(0x927957),stripeColor=new THREE.Color(0x9a7247),tint=new THREE.Color();
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const dorsal=Math.max(0,-z),ridge=dorsal*dorsal*(.5+.5*Math.cos(19*y+4*Math.abs(x)))**3;
   const v=minimalEnemyPoint(x,y,z,'enemy');v[2]*=1+.075*ridge;
   pos.setXYZ(i,...v);tint.copy(baseColor).lerp(backColor,Math.min(.82,dorsal*.55+ridge*.25)).lerp(bellyColor,Math.max(0,z)*Math.max(0,-y)*.45);
   // Warm segmented dorsal markings break up the silhouette at arena scale.
   const stripe=dorsal*Math.max(0,1-Math.abs(x)*1.4)*(.5+.5*Math.cos(19*y+4*Math.abs(x)))**5;
   tint.lerp(stripeColor,Math.min(.62,stripe*.85));
   pigments.set([tint.r,tint.g,tint.b],i*3);
  }
  coreGeo.setAttribute('color',new THREE.BufferAttribute(pigments,3));
  pos.needsUpdate=true;coreGeo.computeVertexNormals();coreGeo.computeBoundingBox();coreGeo.computeBoundingSphere();
  const mesh=(g,m,parent,name)=>{const o=new THREE.Mesh(g,m);o.name=name;parent.add(o);return o;};
  const coreMat=own(new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.82}));
  // C14: a caller-owned fatal presentation channel. It only changes
  // actor-local materials; no death detection, clock or lifecycle authority.
  // Alpha hash avoids sorting translucent overlapping body/limb surfaces.
  const fadeMaterials=[skin,dark,ivory,pupil,coreMat];
  let lastFade=0;
  function applyFatalFade(value){
   const fade=Number.isFinite(value)&&value>=0&&value<=1?value:0;
   if(fade===lastFade)return;
   const hashed=fade>0;
   for(const material of fadeMaterials){
    if(material.alphaHash!==hashed){material.alphaHash=hashed;material.needsUpdate=true;}
    material.opacity=1-fade;
   }
   lastFade=fade;
  }
  const profile=anatomyProfile('enemy'),core=mesh(coreGeo,coreMat,body,'crawler-core');core.position.set(0,24,0);core.scale.set(...profile.core);
  const face=facePose('enemy',profile.core,profile.jaw);
  for(const [i,e] of face.eyes.entries()){
   const socket=mesh(ball,dark,body,'crawler-socket-'+i);socket.position.set(...e.socket);socket.scale.setScalar(e.radius*1.12);
   const eye=mesh(ball,ivory,body,'crawler-eye-'+i);eye.position.set(...e.center);eye.scale.set(e.radius*.85,e.radius*.7,e.radius*.55);
   const p=mesh(ball,pupil,body,'crawler-pupil-'+i);p.position.set(e.center[0],e.center[1],e.center[2]+e.radius*.48);p.scale.set(e.radius*.35,e.radius*.52,e.radius*.18);
  }
  const jaw=mesh(ball,dark,body,'crawler-jaw');jaw.position.set(...face.jaw.center);jaw.scale.set(...face.jaw.scale);
  const neutralTeeth=mesh(teeth,ivory,jaw,'crawler-teeth');
  // C12: optional normalized pose channel. Timing belongs to the caller.
  // Preserve exact C08 neutral mesh and avoid allocating split rows until
  // a caller explicitly requests an open mouth. No phase inference.
  let articulated=null;
  function toothRow(sign){
   const parts=[];
   try{
    for(const t of toothLayout('enemy').filter(t=>Math.sign(t.position[1])===sign)){
     const g=new THREE.ConeGeometry(t.radius,t.height,5);parts.push(g);
     g.rotateZ(t.rotationZ);g.translate(...t.position);
    }
    const merged=mergeGeometries(parts);
    if(!merged)throw Error('Crawler tooth row merge failed');
    return merged;
   }finally{for(const g of parts)g.dispose();}
  }
  function mouthRig(){
   if(articulated)return articulated;
   const group=new THREE.Group(),hinge=new THREE.Group();
   group.name='crawler-articulated-mouth';hinge.name='crawler-lower-hinge';
   let upperGeo=null,lowerGeo=null;
   try{
    upperGeo=toothRow(1);lowerGeo=toothRow(-1);
    group.position.set(...face.jaw.center);group.scale.set(...face.jaw.scale);
    mesh(upperGeo,ivory,group,'crawler-upper-teeth');
    hinge.position.set(0,-.18,-.25);group.add(hinge);
    mesh(lowerGeo,ivory,hinge,'crawler-lower-teeth').position.copy(hinge.position).negate();
    body.add(group);owned.push(upperGeo,lowerGeo);
    articulated={group,hinge};return articulated;
   }catch(error){group.removeFromParent();upperGeo?.dispose();lowerGeo?.dispose();throw error;}
  }
  function applyMouth(value){
   const open=Number.isFinite(value)&&value>=0&&value<=1?value:0;
   if(open===0){
    neutralTeeth.visible=true;if(articulated)articulated.group.visible=false;
    jaw.position.set(...face.jaw.center);jaw.scale.set(...face.jaw.scale);return;
   }
   const rig=mouthRig();neutralTeeth.visible=false;rig.group.visible=true;
   rig.hinge.rotation.x=.55*open;
   // Expand the dark aperture downward, leaving its upper rim stationary.
   jaw.position.set(face.jaw.center[0],face.jaw.center[1]-.48*open*face.jaw.scale[1],face.jaw.center[2]);
   jaw.scale.set(face.jaw.scale[0],face.jaw.scale[1]*(1+.48*open),face.jaw.scale[2]);
  }
  const limbs=(count,arm)=>Array.from({length:count},(_,i)=>{
   const name='crawler-'+(arm?'arm':'leg')+'-'+i;
   const upper=mesh(rod,skin,root,name+'-upper'),lower=mesh(distal,skin,root,name+'-lower'),joint=mesh(ball,skin,root,name+'-joint'),end=mesh(pad,skin,root,name+'-end');
   return {upper,lower,joint,end};
  });
  const arms=limbs(2,true),legs=limbs(4,false);
  const up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3();
  function segment(m,start,end,radius){
   a.set(...start);b.set(...end);d.subVectors(b,a);const len=d.length();m.visible=len>1e-7;if(!m.visible)return;
   m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.multiplyScalar(1/len));m.scale.set(radius,len,radius);
  }
  function update(frame){
   if(disposed)throw Error('Crawler disposed');
   if(!frame||!valid(frame.root)||![frame.yaw,frame.pitch,frame.scale].every(Number.isFinite)||frame.scale<.55||frame.scale>.8||!rows(frame.arms,2)||!rows(frame.legs,4)){root.visible=false;return false;}
   root.position.set(...frame.root);root.rotation.set(0,frame.yaw,0);root.scale.setScalar(frame.scale);body.rotation.set(frame.pitch,0,0);
   const [x,y,z]=frame.root,c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),k=frame.scale;
   const local=v=>{const dx=v[0]-x,dz=v[2]-z;return [(c*dx-s*dz)/k,(v[1]-y)/k,(s*dx+c*dz)/k];};
   const active=frame.state===undefined&&activePhases.has(frame.phase)&&Math.abs(y)<1e-5;
   // End pads extend toward the joint, not past the solved contact along
   // that axis. Oblique contact and other limb/body intersections remain
   // subject to actual stone clearance review.
   for(const [list,solved,arm] of [[arms,frame.arms,true],[legs,frame.legs,false]])for(let i=0;i<list.length;i++){
    const o=list[i],r=solved[i],start=local(r.root),mid=local(r.joint),end=local(r.end);
    segment(o.upper,start,mid,arm?2.6:2.2);segment(o.lower,mid,end,arm?1.9:1.5);
    o.joint.position.set(...mid);o.joint.scale.setScalar(arm?2.1:1.7);
    o.end.position.set(...end);d.set(...mid).sub(a.set(...end));
    o.end.visible=d.lengthSq()>1e-12;
    const groundedLanding=tapered&&frame.state==='land'&&!arm&&Math.abs(r.end[1])<1e-5&&r.joint[1]>r.end[1];
    const groundFoot=(active&&!arm)||groundedLanding;
    const climbing=tapered&&['climb','crest','land','retract'].includes(frame.state);
    o.end.geometry=groundFoot?sole:climbing?tapered:pad;
    if(groundFoot){
     // Mesh is root-local; root rotates only about world Y.
     o.end.quaternion.identity();o.end.scale.set(.60,.80,.55);
    }else{
     if(o.end.visible)o.end.quaternion.setFromUnitVectors(up,d.normalize());
     o.end.scale.set(arm?.85:.60,arm?1.10:.80,arm?.78:.55);
    }
   }
   applyMouth(frame.jawOpen);
   applyFatalFade(frame.deathFade);
   root.visible=true;return true;
  }
  return {root,update,dispose};
 }catch(e){dispose();throw e;}
}
