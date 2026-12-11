import {tagMutationArtPart} from './mutation-art-identity.mjs';
// Player-only Three.js adapter. Renderer owns shared resources and combat timing.
import {createCreatureController} from './controller.mjs';
import {createSocketSampler} from './sockets.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {createOrganGeometryBank,heroHornPoint} from './organ-shapes.mjs';
import {passiveLayout,createPassiveRig} from './passive-visuals.mjs';
import {applyLivingSkin} from './living-skin.mjs';
import {createPlayerSkinPattern} from './skin-pattern.mjs';
import {hornDetailRevealStep} from './materials.mjs';
import {createShapeMorph} from './shape-morph.mjs';
import {createAppendageArtRig,spineArtLayout,tendrilArtAnchors} from './appendage-art.mjs';
import {readArtSpecializations,forkTipAnchors,acceptedTendrilPose,acceptedSpinePose} from './specialization-art.mjs';
import {createOrganicLimb} from './organic-limb.mjs';
import {createNeckUVGeometry} from './neck-uv.mjs';

export function createPlayerMutationRig({THREE,actor,unitGeometry,baseGeometry,bank,heroDetail=false,heroForm='classic',heroTorsoStudy='baseline',torsoPigment=null,heroMaterials=false,torsoUnitGeometry=unitGeometry,torsoMaterial=null,bodyDuration=0,playerSkinPattern,limbMaterial=null,appendageLimbFactory=null,neckMaterial=null}){
 const controller=createCreatureController({bodyDuration,heroDetail,heroForm,heroTorsoStudy}),nodes=new Map(),appendages=new Map(),anchors=new Map(),baseAnchors=new Map();
 const pattern=createPlayerSkinPattern(playerSkinPattern);
 const geometryBank=createOrganGeometryBank(unitGeometry),passives=createPassiveRig({THREE,actor,geometryBank,bank});
 // A distinct Horn template never increases the other organs' topology.
 let hornUnit=null,hornBank=null;
 function hornResources(){
  if(!hornBank){const unit=new THREE.SphereGeometry(1,32,24);
   try{hornBank=createOrganGeometryBank(unit,{sculpt:heroHornPoint});hornUnit=unit;}
   catch(e){unit.dispose();throw e;}
  }
  return {unit:hornUnit,bank:hornBank};
 }
 let surface=null,plan=null,ownedCore=null,disposed=false;
 const basis=new THREE.Matrix4(),x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3();
 const mesh=(geometry,material,parent)=>{const m=new THREE.Mesh(geometry,material);parent.add(m);return m;};
 const skin=()=>bank.get('player','skin');
 const remove=id=>{const n=nodes.get(id);if(!n)return;actor.body.remove(n.group);n.mappedNeck?.dispose();n.geometry?.dispose();n.morph.dispose();nodes.delete(id);};
 function reset(){
  for(const id of nodes.keys())remove(id);
  for(const rig of appendages.values())rig.dispose();appendages.clear();
  if(ownedCore){actor.core.geometry=baseGeometry;ownedCore.dispose();ownedCore=null;}
  passives.reset();actor.arms[1][3].geometry=unitGeometry;
  delete actor.arms[1][3].userData?.mutationArtPart;
  surface=plan=null;anchors.clear();controller.reset();
 }
 function sync(progression,elapsed,reduced){
  if(disposed)throw new Error('Mutation rig disposed');
  const result=controller.sync(progression,elapsed,{reduced});
  if(surface!==result.surface){
   const g=bodyDuration>0&&ownedCore?ownedCore:torsoUnitGeometry.clone(),p=g.attributes.position,original=torsoUnitGeometry.attributes.position;
   for(let i=0;i<p.count;i++)p.setXYZ(i,...result.surface.sculpt(original.getX(i),original.getY(i),original.getZ(i),'player'));
   if(torsoMaterial){applyLivingSkin(THREE,g,torsoUnitGeometry,'player',5*Math.max(...Object.values(result.surface.weights)),pattern);if(torsoPigment)torsoPigment(THREE,g,torsoUnitGeometry);}
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   actor.core.geometry=g;if(ownedCore!==g)ownedCore?.dispose();ownedCore=g;
   surface=result.surface;anchors.clear();
  }
  for(const id of result.delta?.removed||[])remove(id);
  const wanted=new Set(result.plan.appendages.map(a=>a.id));
  for(const [id,rig] of appendages)if(!wanted.has(id)){rig.dispose();appendages.delete(id);}
  const art=readArtSpecializations(progression);
  plan={...result.plan,body:result.bodyVisual,specializations:art.choices,ignoredSpecializations:art.ignored};return plan;
 }
 // Preserve existing rig art offsets while tracking actual torso deformation.
 function anchorDelta(name,scale,center){
  if(!surface)throw new Error('Sync before anchoring');
  if(!baseAnchors.has(name))baseAnchors.set(name,createSocketSampler('player',name)(anatomyProfile('player').core,{inset:0}).position);
  if(!anchors.has(name))anchors.set(name,createSocketSampler('player',name,surface.sculpt));
  const p=anchors.get(name)(scale,{center,inset:0}).position,base=baseAnchors.get(name);
  return p.map((v,i)=>v-base[i]);
 }
 function create(o){
  const group=new THREE.Group();actor.body.add(group);
  const arm=o.anchorMode==='existing-arm-ik',art=heroDetail===true&&o.id==='bioelectricHorn'?hornResources():{unit:unitGeometry,bank:geometryBank};
  let geometry=null,neck=null,core=null,mappedNeck=null;
  if(!arm){
   geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.BufferAttribute(o.neck.positions,3).setUsage(THREE.DynamicDrawUsage));
   geometry.setIndex(new THREE.BufferAttribute(o.neck.indices,1));
   if(neckMaterial)mappedNeck=createNeckUVGeometry(THREE,geometry,o.neck);
   neck=mesh(mappedNeck?.geometry??geometry,neckMaterial?neckMaterial(skin()):skin(),group);neck.visible=false;tagMutationArtPart(neck,'organ',o.id,'neck');
   core=mesh(art.bank.get(o.descriptor.shape),bank.get('player',o.descriptor.material),group);tagMutationArtPart(core,'organ',o.id,'core');
  }
  const details=new THREE.Group();group.add(details);
  const n={group,geometry,neck,core,mappedNeck,details,parts:new Map(),arm,morph:createShapeMorph(art.unit,art.bank)};nodes.set(o.id,n);return n;
 }
 function pose({elapsed,weapon,organMotion,localGrowth,quiet=false,fusionResponse,evolutionResponse,sampleTendrilPose,sampleSpinePose,actorHeading=0,hit,reduced,protectedBounds,legAnchors=[],shockProgress,attachment,fusion,acidMorph}){
  if(disposed)throw new Error('Mutation rig disposed');
  const p=controller.pose({elapsed,coreScale:actor.core.scale.toArray(),center:actor.core.position.toArray(),weapon,organMotion,localGrowth,quiet,fusionResponse,hit,reduced,protectedBounds,shockProgress,attachment,fusion,acidMorph});
  const skinMat=bank.get('player','skin',{hit,reduced});
  actor.core.material=torsoMaterial?torsoMaterial(skinMat):skinMat;actor.lip.material=skinMat;
  for(const m of actor.eyeSockets||[])m.material=skinMat;
  for(const limb of [...actor.legs,...actor.arms])for(const m of limb)m.material=limbMaterial&&m.geometry.attributes.uv?limbMaterial(skinMat):skinMat;
  actor.gland.visible=actor.gut.visible=false;
  for(const pair of actor.antennae)for(const m of pair)m.visible=false;
  const layouts=new Map(p.clearance.layouts.map(l=>[l.id,l]));
  actor.arms[1][3].geometry=unitGeometry;
  delete actor.arms[1][3].userData?.mutationArtPart;
  for(const o of p.organs){
   const n=nodes.get(o.id)||create(o),layout=layouts.get(o.id);n.group.visible=o.visible;
   if(n.arm){
    // Existing attack curve owns the fist center. Do not render a second arm or neck.
    const fist=actor.arms[1][3];n.group.position.copy(fist.position);
    if(o.visible){tagMutationArtPart(fist,'organ',o.id,'fist');fist.material=bank.get('player',o.descriptor.material,o.materialCues);fist.scale.set(...layout.coreScale);fist.geometry=n.morph.sample(o.shapeMorph?.from,o.descriptor.shape,reduced?1:(o.shapeMorph?.progress??1));}
   }else{
    n.group.position.set(...o.frame.position);
    basis.makeBasis(x.set(...o.frame.x),y.set(...o.frame.y),z.set(...o.frame.z));
    n.group.quaternion.setFromRotationMatrix(basis);
    if(o.neck.visible&&(o.neckDirty||!n.neck.visible)){
     n.geometry.attributes.position.needsUpdate=true;n.geometry.computeVertexNormals();if(n.mappedNeck)n.mappedNeck.update();else n.geometry.computeBoundingSphere();
    }
    n.neck.visible=o.neck.visible;n.neck.material=n.mappedNeck?neckMaterial(skinMat):skinMat;
    n.core.position.fromArray(o.neck.tip);n.core.scale.set(...layout.coreScale);n.core.geometry=n.morph.sample(o.shapeMorph?.from,o.descriptor.shape,reduced?1:(o.shapeMorph?.progress??1));
    n.core.material=bank.get('player',o.descriptor.material,o.materialCues);
    n.details.position.fromArray(o.neck.tip);
   }
   const wanted=new Set(o.descriptor.details.map(d=>d.id)),visible=new Set(layout.visibleDetailIds);
   for(const [id,m] of n.parts)if(!wanted.has(id)){n.details.remove(m);n.parts.delete(id);}
   for(const d of o.descriptor.details){
    let m=n.parts.get(d.id);if(!m){m=mesh(geometryBank.get(d.shape),skinMat,n.details);tagMutationArtPart(m,'organ',o.id,'detail',d.id);n.parts.set(d.id,m);}
    m.visible=o.visible&&visible.has(d.id);
    m.position.set(...d.offset.map(v=>v*layout.detailFactor));
    m.scale.set(...d.scale.map(v=>v*layout.detailFactor));
    const cues=heroMaterials===true&&o.id==='bioelectricHorn'?{...o.materialCues,detailRevealStep:hornDetailRevealStep(o.descriptor.rank,d.id,localGrowth?.bioelectricHorn,{reduced,quiet})}:o.materialCues;
    m.material=bank.get('player',d.material,cues);
   }
  }
  // A3 specialization comes from accepted progression; B4.1 pose optional.
  for(const a of plan.appendages){
   let rig=appendages.get(a.id);
   if(!rig){rig=createAppendageArtRig({THREE,parent:actor.body,skinMaterial:skin(),boneMaterial:bank.get('player','ivory'),form:a.form,createLimb:appendageLimbFactory??((parent,material,count)=>createOrganicLimb(THREE,parent,material,count))});appendages.set(a.id,rig);}
   const specialization=plan.specializations[a.id],input={rank:a.rank,sculpt:surface.sculpt,scale:actor.core.scale.toArray(),center:actor.core.position.toArray(),specialization};
   if(a.form==='tendril'){const anchors=acceptedTendrilPose(tendrilArtAnchors(input),{samplePose:sampleTendrilPose,response:evolutionResponse,heading:actorHeading,reduced});rig.update({anchors,forkAnchors:specialization==='forked-tendril'?forkTipAnchors(anchors):null,rank:a.rank,reduced});}
   else rig.update({spines:acceptedSpinePose(spineArtLayout(input),{samplePose:sampleSpinePose,response:evolutionResponse,reduced}),rank:a.rank,reduced});
  }
  passives.update(passiveLayout(plan.body,surface,actor.core.scale.toArray(),actor.core.position.toArray(),legAnchors,plan.specializations),{hit,reduced});
  return p.clearance;
 }
 return {sync,anchorDelta,surfacePoint(direction,scale,center){if(!surface)throw new Error('Sync before sampling surface');return surface.sculpt(...direction,'player').map((v,i)=>v*scale[i]+center[i]);},pose,reset,dispose(){if(disposed)return;reset();geometryBank.dispose();hornBank?.dispose();hornUnit?.dispose();hornBank=hornUnit=null;disposed=true;}};
}
