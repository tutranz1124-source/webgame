// G14D10: actual live body-local head and armor; no combat/simulation writes.
// Keep existing face objects under the body so organ clearance shares coordinates.
import {HUMANOID_JOINTS,HUMANOID_PALETTE,createHumanoidPartGeometry} from '../creature/hero-humanoid-study.mjs';
import {HUMANOID_MASK,createHumanoidMaskGeometry} from '../creature/hero-mask-study.mjs';
export function humanoidLiveHeadEnabled(params,biped,liveArms){
 return !!biped&&liveArms===true&&params.get('humanoidLiveHead')==='1';
}
const add=(a,b)=>a.map((v,i)=>v+b[i]),scale=(a,b)=>a.map((v,i)=>v*b[i]);
export function liveMaskPose(jawScale,eyeOpen){
 const j=HUMANOID_JOINTS,s=j.faceScale,k=HUMANOID_MASK;
 const jaw=jawScale.map((v,i)=>v*s*k.jawFactor[i]);
 return {jaw:{position:add(j.head,k.jaw),scale:jaw},lip:{position:add(j.head,k.lip),scale:scale(jaw,[1.16,1.22,1.18])},
  eyes:k.eyes.map((e,i)=>({socket:add(j.head,e),position:add(j.head,[e[0],e[1],e[2]+(i?3.5:4.5)*s*k.eyeDepth]),scale:[k.eyeScale[0],k.eyeScale[1]*eyeOpen,k.eyeScale[2]]})),
  socketScale:k.socketScale.map(v=>v*s)};
}
export function createHumanoidLiveHeadHost({THREE,actor,unit,palette=HUMANOID_PALETTE}){
 const j=HUMANOID_JOINTS,p=palette,owned=[],meshes=[];
 const socketScales=actor.eyeSockets.map(o=>o.scale.toArray());
 let disposed=false,latest=null,head,neck,pelvis,shoulders;
 const own=v=>(owned.push(v),v);
 const mat=(color,roughness,vertexColors=false)=>own(new THREE.MeshStandardMaterial({color,roughness,vertexColors}));
 const orb=(g,m,pos,size)=>{const o=new THREE.Mesh(g,m);o.position.set(...pos);o.scale.set(...size);o.visible=false;actor.body.add(o);meshes.push(o);return o;};
 try{
  const skin=mat(p.skin,.55),shadow=mat(p.shadow,.63),armor=mat(p.armor,.6),skullMat=mat(0xffffff,.55,true);
  const skullGeo=own(createHumanoidMaskGeometry(THREE,unit,palette)),shoulderGeo=own(createHumanoidPartGeometry(unit,'shoulder'));
  head=orb(skullGeo,skullMat,j.head,[7.8,9.1,7.1]);neck=orb(unit,skin,j.neck,[4.6,6.2,4.4]);pelvis=orb(unit,shadow,j.pelvis,[7.5,5.8,6.1]);
  shoulders=[-1,1].map(side=>orb(shoulderGeo,armor,[side*j.shoulderX,j.shoulderY,0],[4.7,5.1,4.8]));
 }catch(e){for(const o of meshes)actor.body.remove(o);for(const x of owned)x.dispose();throw e;}
 return {poseFace(jawScale,eyeOpen){
  if(disposed)throw Error('Live head disposed');
  const pose=liveMaskPose(jawScale,eyeOpen);
  actor.jaw.position.set(...pose.jaw.position);actor.jaw.scale.set(...pose.jaw.scale);
  actor.lip.position.set(...pose.lip.position);actor.lip.scale.set(...pose.lip.scale);
  for(let i=0;i<2;i++){
   actor.eyeSockets[i].position.set(...pose.eyes[i].socket);actor.eyeSockets[i].scale.set(...scale(socketScales[i],pose.socketScale));
   actor.eyeRigs[i].position.set(...pose.eyes[i].position);actor.eyeRigs[i].scale.set(...pose.eyes[i].scale);
  }
  for(const o of meshes)o.visible=true;
 },poseShoulder(i,anchor){shoulders[i].position.set(...anchor);},
 clearanceMeshes(){return [{id:'skull',mesh:head},{id:'neck',mesh:neck},{id:'pelvis',mesh:pelvis},...shoulders.map((mesh,i)=>({id:'shoulder-'+i,mesh}))];},
 protectedBounds(){return [{id:'humanoid-head',center:head.position.toArray(),radius:11},...shoulders.map((o,i)=>({id:'humanoid-shoulder'+i,center:o.position.toArray(),radius:6}))];},
 record(time,clearance){
  latest={time,visibleParts:meshes.filter(o=>o.visible).length,head:head.position.toArray(),neck:neck.position.toArray(),pelvis:pelvis.position.toArray(),shoulders:shoulders.map(o=>o.position.toArray()),eyeCenters:actor.eyeRigs.map(o=>o.position.toArray()),eyeScales:actor.eyeRigs.map(o=>o.scale.toArray()),jaw:actor.jaw.position.toArray(),maskVertices:head.geometry.attributes.position.count,maskColorCount:head.geometry.attributes.color.count,unresolvedOrganProxies:clearance.unresolved.length};
 },paletteEvidence(){const c=head.geometry.attributes.color;return {neck:neck.material.color.getHex(),pelvis:pelvis.material.color.getHex(),shoulders:shoulders.map(o=>o.material.color.getHex()),skull:[c.getX(0),c.getY(0),c.getZ(0)]};},snapshot(){return latest;},reset(){latest=null;for(const o of meshes)o.visible=false;},
 dispose(){if(disposed)return;disposed=true;for(const o of meshes)actor.body.remove(o);for(const x of owned)x.dispose();for(let i=0;i<2;i++)actor.eyeSockets[i].scale.set(...socketScales[i]);latest=null;}};
}
