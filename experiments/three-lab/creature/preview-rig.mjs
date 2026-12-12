import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createFocusedEnemyLimbVisual} from './focused-enemy-limbs.mjs';
import {carapaceArtDescriptor,createCarapaceArtGeometry,updateCarapaceArtGeometry} from './carapace-weapon-art.mjs';
import {mortarArtDescriptor,mortarArtFrame,createMortarArtGeometry} from './mortar-weapon-art.mjs';
import {prepareHumanoidRenderFrame,pistonWristAlignment} from './hero-render-frame.mjs';
import {humanoidPaletteFor} from './hero-palette-study.mjs';
import {humanoidMaskEnabled,HUMANOID_MASK,createHumanoidMaskGeometry} from './hero-mask-study.mjs';
import {starterArtDescriptor,createStarterArtGeometry,returningSpineArtTransform} from './starter-weapon-art.mjs';
import {humanoidExtremitiesEnabled,createHumanoidExtremityGeometry} from './hero-extremity-study.mjs';
import {anatomyProfile,sculptPoint,heroFormSampler,normalizeHeroForm,fleshMotion} from '../anatomy.mjs';
import {solveTwoLink} from '../ik.mjs';
import {enemyArmOffsets} from './enemy-personality.mjs';
import {faceLayout,facePose,applyFacePose,createSpeciesTeeth,createFaceGeometryBank} from './species-face.mjs';
import {heroFaceStudyProfile} from './hero-face-study.mjs';
import {heroLimbStudyEnabled,createHeroClawGeometry} from './hero-limb-study.mjs';
import {HUMANOID_JOINTS,humanoidStudyEnabled,humanoidLimbAnchors,humanoidFaceLayout,humanoidRefinementEnabled,createHumanoidPartGeometry,humanoidTorsoEnabled,applyHumanoidTorsoPigment} from './hero-humanoid-study.mjs';
import {createOrganicLimb} from './organic-limb.mjs';
import {createAdaptiveOrganicLimb,selectCreatureDetail} from './detail-feedback.mjs';
import {createMutationAttachmentRig} from './mutation-attachment.mjs';
import {applyFusionPose} from './fusion-pose.mjs';
import {createCreatureDetailRig} from './creature-details.mjs';
import {createPreviewCoreGeometry,STATIC_PREVIEW_KINDS} from './preview-static-geometry.mjs';
import {PREVIEW_PALETTE,PREVIEW_COMMON_COLORS} from './preview-static-material.mjs';
import {createPlayerSkinPattern} from './skin-pattern.mjs';
import {createPlayerMutationRig} from './player-mutation-rig.mjs';
import {createOrganicMaterialBank,normalizePlayerSkinColor} from './materials.mjs';
import {createChitinBladeArt,createHeroChitinBank,chitinBladeTransform} from './chitin-blade-art.mjs';
import {createOrganSurfaceParams,createHeroOrganSurfaceParams} from './skin-textures.mjs';
import {createBossMetamorphRig,createBossPartGeometryBank} from './boss-metamorph.mjs';
import {surfaceFrame,createAppendageArtRig,spineArtLayout,tendrilArtAnchors} from './appendage-art.mjs';
import {ornamentLayout,sculptOrnamentGeometry} from './species-ornaments.mjs';
// Preview-only rig, independent of main.mjs, gameplay state and renderer host.
export function createPreviewRig(THREE,mergeGeometries,scene,kind,{adaptive=false,morphology=false,heroDetail=false,heroForm='classic',heroFaceStudy='baseline',heroLimbStudy='baseline',heroHumanoidStudy='baseline',heroHumanoidRefinement='baseline',heroHumanoidTorso='baseline',heroHumanoidExtremities='baseline',heroHumanoidMask='baseline',heroHumanoidPalette='bioelectric',starterWeaponArt=null,heroCoherentArmor=false,heroSiegePiston=false,bridgeboundArtTier=null,bridgeboundEquipmentBank=null,focusedEnemyLimbStudy=false,heroMaterials=false,enemyMinimal=false,appendage=null,bossMetamorph=false,playerSkinColor,playerSkinPattern,skinTextures=null,regionalTextures=false,limbTextures=false,chitinArt=false,staticGeometryBank=null,staticMaterialBank=null}={}){
 const cleanup=[],root=new THREE.Group(),body=new THREE.Group();
 root.add(body);scene.add(root);
 cleanup.push(()=>scene.remove(root));
 const own=x=>{cleanup.push(()=>x.dispose());return x;};
 let disposed=false;
 const dispose=()=>{if(disposed)return;disposed=true;const errors=[];for(const fn of cleanup.reverse())try{fn();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Preview disposal failed');};
 try{
 const mat=(color,extra={})=>own(new THREE.MeshStandardMaterial({color,roughness:.55,...extra}));
 const palette=PREVIEW_PALETTE;
 const sharedMaterials=STATIC_PREVIEW_KINDS.includes(kind)&&staticMaterialBank?.matches(skinTextures,limbTextures)?staticMaterialBank:null;
 const partMat=(role,color,extra={})=>sharedMaterials?sharedMaterials.get(kind,role):mat(color,extra);
 const upright=humanoidStudyEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy}),refined=humanoidRefinementEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement}),integratedTorso=humanoidTorsoEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso}),talons=humanoidExtremitiesEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities}),starterArt=starterArtDescriptor({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities,starterWeaponArt}),mask=humanoidMaskEnabled({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities,heroHumanoidMask}),joints=HUMANOID_JOINTS;
 const heroPalette=humanoidPaletteFor({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities,heroHumanoidMask,heroHumanoidPalette});
 const skinColor=upright?heroPalette.skin:kind==='player'?normalizePlayerSkinColor(playerSkinColor):palette[kind]??palette.enemy;
 const pattern=kind==='player'?createPlayerSkinPattern(playerSkinPattern):null;
 const premiumMaterials=kind==='player'&&heroMaterials===true;
 const skin=partMat('skin',skinColor,premiumMaterials?{roughness:.50}:{}),coreMat=partMat('core',integratedTorso?0xffffff:skinColor,{vertexColors:true,...(premiumMaterials?{roughness:.50}:{}),...(skinTextures?{...skinTextures.materialParams(),normalScale:new THREE.Vector2(.45,.45)}:{})});
 const limbMaps=limbTextures&&skinTextures?skinTextures.materialParams():null,limbVariants=new Map();
 const limbMaterial=base=>{if(!limbMaps)return base;if(sharedMaterials&&base===skin)return sharedMaterials.get(kind,'limb');if(!limbVariants.has(base)){const variant=own(base.clone());Object.assign(variant,limbMaps,{normalScale:new THREE.Vector2(.20,.20)});limbVariants.set(base,variant);}return limbVariants.get(base);};
 const mappedLimb=(parent,material,count,sides=8)=>createOrganicLimb(THREE,parent,limbMaterial(material),count,sides,{uv:!!limbMaps});
 const common=role=>partMat(role,upright&&role==='pupil'?heroPalette.shadow:upright&&role==='ivory'?heroPalette.claw:PREVIEW_COMMON_COLORS[role]);
 const ivory=common('ivory'),pupil=common('pupil'),mouthMat=common('mouth'),glandMat=common('gland'),gutMat=common('gut'),acidMat=common('acid'),electricMat=common('electric'),scarMat=common('scar');
 const shared=STATIC_PREVIEW_KINDS.includes(kind)?staticGeometryBank:null;
 const staticPart=(part,create)=>shared?shared.get(kind,part,{enemyMinimal}):own(create());
 const form=kind==='player'&&heroDetail===true&&morphology===true?normalizeHeroForm(heroForm):'classic';
 const ball=staticPart('ball',()=>new THREE.SphereGeometry(1,16,12)),rodGeo=staticPart('rod',()=>new THREE.CylinderGeometry(1,1,1,6)),coreGeo=staticPart('core',()=>createPreviewCoreGeometry(THREE,kind,pattern,{heroDetail,heroForm:form,enemyMinimal}));
 const mesh=(g,m,p)=>{const o=new THREE.Mesh(g,m);p.add(o);return o;};
 const orb=(p,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>{const o=mesh(ball,m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const core=mesh(coreGeo,coreMat,body);core.position.set(0,24,0);
 const hero=kind==='player'&&heroDetail===true;
 const faceStudy=heroFaceStudyProfile({kind,heroDetail,morphology,heroForm:form,heroFaceStudy});
 const sculptedLimbs=heroLimbStudyEnabled({kind,heroDetail,morphology,heroForm:form,heroLimbStudy}),clawGeo=sculptedLimbs?own(createHeroClawGeometry(ball)):null;
 const faceBank=shared??own(createFaceGeometryBank(THREE,{heroDetail:hero}));
 const jaw=orb(body,mouthMat),lip=orb(body,skin),eyeRigs=[],eyeSockets=[];
 lip.geometry=faceBank.get(kind,'lip');
 mesh(staticPart('teeth',()=>createSpeciesTeeth(THREE,mergeGeometries,kind)),ivory,jaw);
 for(const [,,r] of (kind==='player'&&morphology?[[0,0,4.5],[0,0,3.5]]:faceLayout(kind).eyes)){
  const socket=orb(body,skin,0,0,0,...faceStudy.socket.map(v=>r*v));socket.geometry=faceBank.get(kind,'socket');eyeSockets.push(socket);
  const eye=new THREE.Group();body.add(eye);const white=orb(eye,ivory,0,0,0,...faceStudy.white.map(v=>r*v)),iris=orb(eye,pupil,0,0,r*faceStudy.pupilDepth,...faceStudy.pupil.map(v=>r*v));white.geometry=faceBank.get(kind,'eye');iris.geometry=faceBank.get(kind,'pupil');eyeRigs.push(eye);
 }
 const player=kind==='player',bladeBank=player&&chitinArt?own(hero?createHeroChitinBank(THREE,skinTextures):createChitinBladeArt(THREE,skinTextures)):null,bladeMeshes=bladeBank?Array.from({length:4},()=>{const art=hero?bladeBank.get(1):bladeBank;const node=mesh(art.geometry,art.material,root);node.visible=false;return node;}):[],gameKind=kind==='professor'?'reject':kind;
 const coherent=heroCoherentArmor===true&&mask&&talons&&integratedTorso;
 const coherentLimbMaterial=coherent?mat(0xffffff,{vertexColors:true,roughness:.55}):null;
 const makeLimb=(p,count)=>{const l=coherent?createOrganicLimb(THREE,p,coherentLimbMaterial,count,8,{uv:!!limbMaps,humanoidPigment:{role:count===4?'arm':'leg',palette:heroPalette}}):createAdaptiveOrganicLimb(THREE,p,limbMaterial(skin),count,adaptive&&!player&&kind!=='professor',{uv:!!limbMaps});own(l);return l;};
 const legs=Array.from({length:upright?2:gameKind==='reject'||kind==='swarm'||kind==='armored'?6:4},()=>makeLimb(root,3));
 const arms=Array.from({length:2},()=>({limb:makeLimb(body,4),hand:orb(body,skin)}));
 const focusedLimbs=['enemy','biter'].includes(kind)&&focusedEnemyLimbStudy===true?own(createFocusedEnemyLimbVisual({THREE,material:mat(skinColor,{flatShading:true})})):null;
 if(focusedLimbs)root.add(focusedLimbs.mesh);
 const focusedPoint=focusedLimbs?new THREE.Vector3():null;
 const gland=orb(body,glandMat),gut=orb(body,gutMat),acidResidual=player?orb(body,glandMat):null;
 // All new parts borrow the existing unit sphere; four bounded zone materials.
 const humanoid=upright?(()=>{
  const ventral=mat(heroPalette.ventral,{roughness:.46}),armor=mat(heroPalette.armor,{roughness:.6}),claw=mat(heroPalette.claw,{roughness:.46}),shadow=mat(heroPalette.shadow,{roughness:.63});
  const neck=orb(body,skin,...joints.neck,4.6,6.2,4.4),pelvis=orb(body,shadow,...joints.pelvis,7.5,5.8,6.1);
  const chest=integratedTorso?null:orb(body,ventral,0,27,6.8,8.1,10.2,4.3),head=new THREE.Group();body.add(head);head.position.set(...joints.head);
  const skull=orb(head,skin,0,0,0,7.8,9.1,7.1);
  for(const node of [jaw,lip,...eyeRigs,...eyeSockets])head.add(node);
  for(const socket of eyeSockets){socket.scale.set(socket.scale.x*joints.faceScale,socket.scale.y*joints.faceScale,socket.scale.z*joints.faceScale);}
  const shoulders=[-1,1].map(side=>orb(body,armor,side*joints.shoulderX,joints.shoulderY,0,4.7,5.1,4.8));
  const feet=Array.from({length:2},()=>orb(root,shadow,0,0,0,3.9,2.4,6.2));
  if(coherent){const shoulderMaterial=mat(new THREE.Color(heroPalette.skin).lerp(new THREE.Color(heroPalette.armor),.42),{roughness:.55});for(const shoulder of shoulders)shoulder.material=shoulderMaterial;}
  const palmGeo=refined?own(createHumanoidPartGeometry(ball,'palm')):null;
  if(refined){if(chest)chest.geometry=own(createHumanoidPartGeometry(ball,'chest'));skull.geometry=own(createHumanoidPartGeometry(ball,'skull'));
   const shoulderGeo=own(createHumanoidPartGeometry(ball,'shoulder')),bootGeo=own(createHumanoidPartGeometry(ball,'boot'));
   for(const m of shoulders)m.geometry=shoulderGeo;for(const m of feet)m.geometry=bootGeo;
  }
  if(mask){skull.geometry=own(createHumanoidMaskGeometry(THREE,ball,heroPalette));skull.material=mat(0xffffff,{vertexColors:true,roughness:.52});
   for(const socket of eyeSockets)socket.scale.multiply(new THREE.Vector3(...HUMANOID_MASK.socketScale));
  }
  const extremityMat=talons?mat(0xffffff,{vertexColors:true,roughness:.55}):null;
  const handGeos=talons?[-1,1].map(side=>own(createHumanoidExtremityGeometry(THREE,mergeGeometries,'hand',side,heroPalette))):null;
  if(talons){const footGeo=own(createHumanoidExtremityGeometry(THREE,mergeGeometries,'foot',1,heroPalette));for(const foot of feet){foot.geometry=footGeo;foot.material=extremityMat;}}
  return {neck,pelvis,chest,head,skull,shoulders,feet,claw,armor,ventral,shadow,palmGeo,handGeos,extremityMat};
 })():null;
 // Synthetic installed weapon reference only. Live host must supply actual
 // accepted snapshots and retain existing mutation-specific hand precedence.
 const bb=bridgeboundArtTier!==null&&upright?(()=>{
  const bank=bridgeboundEquipmentBank??own(createBridgeboundEquipmentBank(THREE,mergeGeometries));
  const lease=bank.acquire(bridgeboundArtTier);cleanup.push(()=>{root.removeFromParent();lease.release();});
  const {geometries,material,lining}=lease.bundle,armor=part=>geometries[part];
  const gauntlets=[geometries.leftGauntlet,geometries.rightGauntlet];
  const chest=mesh(armor('chest'),material,body);chest.name='g15-breastplate';chest.position.copy(core.position);
  humanoid.skull.geometry=armor('helmet');humanoid.skull.material=material;humanoid.skull.name='g15-helmet';
  const boot=armor('boot'),pauldron=armor('pauldron');
  for(const f of humanoid.feet){f.geometry=boot;f.material=material;f.name='g15-boot';}
  for(const s of humanoid.shoulders){s.geometry=pauldron;s.material=material;s.name='g15-pauldron';}
  const segment=(part,parent)=>{const g=armor(part);return Array.from({length:2},()=>{const o=mesh(g,material,parent);o.name='g15-'+part;return o;});};
  return {chest,gauntlets,material,lining,greaves:segment('greave',root),cuisses:segment('cuisses',root),vambraces:segment('vambrace',body)};
 })():null;
 const starterGeometry=starterArt?own(createStarterArtGeometry(THREE,starterArt.weapon,starterArt.rank,{pistonStyle:coherent?(heroSiegePiston===true?'siege':'forged'):'baseline'})):null;
 const starterMaterial=starterArt?mat(0xffffff,{vertexColors:true,roughness:.48}):null;
 const spineStudy=starterArt?.weapon==='returningSpine'?mesh(starterGeometry,starterMaterial,root):null;
 if(spineStudy)spineStudy.visible=false;
 const carapaceArt=carapaceArtDescriptor({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities,starterWeaponArt});
 const carapaceStudy=carapaceArt?mesh(own(createCarapaceArtGeometry(THREE,carapaceArt.rank)),mat(0xffffff,{vertexColors:true,roughness:.5,metalness:.12}),body):null;
 if(carapaceStudy){carapaceStudy.name='g14-carapace-study';carapaceStudy.visible=false;}
 const mortarArt=mortarArtDescriptor({kind,heroDetail,morphology,heroForm,heroHumanoidStudy,heroHumanoidRefinement,heroHumanoidTorso,heroHumanoidExtremities,starterWeaponArt});
 const mortarStudy=mortarArt?mesh(own(createMortarArtGeometry(THREE,mortarArt.rank)),mat(0xffffff,{vertexColors:true,roughness:.6}),root):null;
 const mortarWarning=mortarArt?mesh(own(new THREE.RingGeometry(.94,1,64)),own(new THREE.MeshBasicMaterial({color:0xdcb76a,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false})),root):null;
 if(mortarStudy){mortarStudy.visible=false;mortarWarning.visible=false;mortarWarning.rotation.x=-Math.PI/2;}
 const antennae=[-1,1].map(()=>[mesh(rodGeo,skin,body),orb(body,electricMat)]);
 const actor={kind,root,body,core,gland,gut,antennae,eyeRigs,eyeSockets,jaw,lip,legs:legs.map(l=>[l.mesh]),arms:arms.map(a=>[a.limb.mesh,a.limb.mesh,a.limb.mesh,a.hand])};
 const organSurfaceParams=regionalTextures&&skinTextures?(premiumMaterials?createHeroOrganSurfaceParams: createOrganSurfaceParams)(THREE,skinTextures):null;
 const organicBank=player&&morphology?own(createOrganicMaterialBank(THREE.MeshStandardMaterial,{playerSkinColor:skinColor,organSurfaceParams,heroMaterials:premiumMaterials})):null;
 const torsoUnit=hero&&organicBank?own(new THREE.SphereGeometry(1,48,32)):ball;
 const mutation=organicBank?own(createPlayerMutationRig({THREE,actor,unitGeometry:ball,torsoUnitGeometry:torsoUnit,heroDetail:hero,heroForm:form,...(integratedTorso?{heroTorsoStudy:'integrated',torsoPigment:(three,target,unit)=>applyHumanoidTorsoPigment(three,target,unit,heroPalette)}:{}),heroMaterials:premiumMaterials,baseGeometry:coreGeo,bank:organicBank,bodyDuration:.45,torsoMaterial:()=>coreMat,playerSkinPattern,limbMaterial:limbMaps?limbMaterial:null,appendageLimbFactory:limbMaps?mappedLimb:null,neckMaterial:limbMaps?limbMaterial:null})):null;
 const concept=player&&appendage?own(createAppendageArtRig({THREE,parent:body,skinMaterial:skin,boneMaterial:ivory,form:appendage.form,createLimb:mappedLimb})):null;
 const bossParts=kind==='professor'&&bossMetamorph?own(createBossPartGeometryBank(ball)):null;
 const bossArt=bossParts?own(createBossMetamorphRig({THREE,parent:body,geometry:ball,partGeometry:bossParts,materials:{armor:ivory,organ:glandMat,core:electricMat}})):null;
 const ornamentParts=bossArt?[]:ornamentLayout(kind);
 const ornamentGeo=ornamentParts.length?sculptOrnamentGeometry(own(new THREE.SphereGeometry(1,16,12)),kind):null;
 const ornaments=ornamentParts.map(()=>mesh(ornamentGeo,kind==='toxic'?gutMat:kind==='support'?electricMat:kind==='armored'?ivory:skin,body));
 const attachment=player&&!mutation?own(createMutationAttachmentRig(actor,(p,count)=>createOrganicLimb(THREE,p,skin,count,6))):null;
 const details=own(createCreatureDetailRig(kind,body,(p,key)=>orb(p,key.startsWith('scar')?scarMat:key.startsWith('gland')?glandMat:key.startsWith('gut')?gutMat:key.startsWith('antenna')?electricMat:skin)));
 const synergy=player&&!mutation?own(createOrganicLimb(THREE,body,electricMat,3,6)):null;
 const a=new THREE.Vector3(),b=new THREE.Vector3(),delta=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0),hip=new THREE.Vector3();
 function bone(o,x1,y1,z1,x2,y2,z2,width){a.set(x1,y1,z1);b.set(x2,y2,z2);delta.subVectors(b,a);const len=Math.max(.01,delta.length());o.position.copy(a).addScaledVector(delta,.5);o.quaternion.setFromUnitVectors(axis,delta.normalize());o.scale.set(width,len,width);}
 const curve=(arm)=>Array.from({length:4},(_,j)=>{const u=j/3;return arm.start.map((v,i)=>(1-u)**2*v+2*(1-u)*u*arm.middle[i]+u*u*arm.end[i]);});
 let lod='high',previousTime=-Infinity;
 let wristAlignmentRestore=null;
 return {root,update(sample,{reduced=false,accents=true,projectedPixels=Infinity,critical=false,allowLow=false,solvedHumanoidFrame=null,humanoidBodyOffset=[0,0],carapaceLayoutStudy='baseline',alignPistonWrist=false}={}){
  if(disposed)throw Error('Preview rig disposed');
  if(sample.kind!==kind)throw Error('Preview fixture kind mismatch');
  if(solvedHumanoidFrame&&!upright)throw RangeError('Solved humanoid frame requires upright study');
  const dynamic=solvedHumanoidFrame?prepareHumanoidRenderFrame(solvedHumanoidFrame,{bodyOffset:humanoidBodyOffset,dominantHandAttached:sample.progression?.slobber>0||sample.visual?.attack?.gland?.attachment==='dominant-hand'&&sample.visual.attack.gland.visible===true}):null;
  if(dynamic&&dynamic.status!=='ready')throw Error('Humanoid render blocked: '+dynamic.reason);
  // Restore only the preview-owned swing before ordinary mutation selection.
  if(wristAlignmentRestore){const {hand,quaternion}=wristAlignmentRestore;hand.quaternion.copy(quaternion);wristAlignmentRestore=null;}
  const p=sample.visual,profile=anatomyProfile(kind),bulk=kind==='swarm'?.68:kind==='armored'?1.32:kind==='toxic'?1.12:gameKind==='reject'?1.65:gameKind==='biter'?1.15:gameKind==='intern'?.9:1;
  root.scale.setScalar(bulk);
  for(const blade of bladeMeshes)blade.visible=false;
  if(bladeBank&&accents)for(const row of sample.chitinBladeReview??[]){const blade=bladeMeshes[row.id-1];if(!blade)continue;if(hero){const rank=sample.progression?.chitinBlades;if(!Number.isInteger(rank)||rank<1||rank>5)continue;const art=bladeBank.get(rank,sample.visual?.localGrowth?.chitinBlades,{reduced});blade.geometry=art.geometry;blade.material=art.material;}const pose=chitinBladeTransform(row);blade.position.set(...pose.position);blade.rotation.y=pose.yaw;blade.scale.setScalar(pose.scale);blade.visible=true;}
  lod=selectCreatureDetail(lod,{enabled:adaptive&&allowLow,kind,critical,projectedPixels});
  const blink=fleshMotion(sample.time,7,0,0,reduced).blink;
  const bp=player?p.body:{y:p.pose.bodyY,pitch:p.pose.pitch,roll:p.pose.roll,scale:[1,1,1]};
  if(dynamic){body.position.set(...dynamic.body.position);body.rotation.set(...dynamic.body.rotation);body.scale.set(...dynamic.body.scale);}else{body.position.set(0,bp.y+(upright?joints.bodyLift:0),0);body.rotation.set(bp.pitch,0,bp.roll);body.scale.set(...bp.scale);}body.updateMatrix();
  if(mutation&&sample.time<previousTime)mutation.reset();previousTime=sample.time;
  const plan=mutation?.sync(sample.progression,sample.time,reduced);
  const posedScale=sample.coreScale.map((v,i)=>v*(plan?.body.scale[i]??1));core.scale.set(...posedScale);
  const shift=name=>mutation?mutation.anchorDelta(name,posedScale,[0,24,0]):[0,0,0];
  const jawScale=profile.jaw.map((v,i)=>v*(player?p.attack.jaw[i]:p.pose.jaw[i]));
  const eyeOpen=player?p.death.active?p.death.eyeOpen:blink:blink*(sample.bossDetail?.eyeOpen??1);
  if(mutation){const j=shift('jaw');jaw.position.set(j[0],20+j[1],12+j[2]);lip.position.set(j[0],20+j[1],11+j[2]);jaw.scale.set(...jawScale);lip.scale.set(...jawScale.map((v,i)=>v*faceStudy.lip[i]));for(let i=0;i<2;i++){const d=shift(i?'eyeRight':'eyeLeft'),base=i?[5,28,9,3.5]:[-5,32,8,4.5];eyeSockets[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+d[2]);eyeRigs[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+base[3]*faceStudy.eyeDepth+d[2]);eyeRigs[i].scale.set(1,eyeOpen,1);}}
  else applyFacePose(actor,facePose(kind,posedScale,jawScale,eyeOpen));
  if(humanoid){const layout=mask?HUMANOID_MASK:humanoidFaceLayout(),s=joints.faceScale;
   jaw.position.set(...layout.jaw);lip.position.set(...layout.lip);jaw.scale.set(...jawScale.map((v,i)=>v*s*(mask?HUMANOID_MASK.jawFactor[i]:1)));lip.scale.set(...jawScale.map((v,i)=>v*s*faceStudy.lip[i]*(mask?HUMANOID_MASK.jawFactor[i]:1)));
   for(let i=0;i<2;i++){const e=layout.eyes[i],r=i?3.5:4.5;eyeSockets[i].position.set(...e);eyeRigs[i].position.set(e[0],e[1],e[2]+r*s*(mask?HUMANOID_MASK.eyeDepth:faceStudy.eyeDepth));if(mask){const [x,y,z]=HUMANOID_MASK.eyeScale;eyeRigs[i].scale.set(x,y*eyeOpen,z);}else eyeRigs[i].scale.set(s,s*eyeOpen,s);}
   // Chest follows the existing torso morph proportions, not an independent skeleton.
   if(humanoid.chest){humanoid.chest.scale.set(8.1*posedScale[0]/12,10.2*posedScale[1]/15,4.3*posedScale[2]/10);humanoid.chest.position.set(0,27,6.8*posedScale[2]/10);}
  }
  if(bossArt)bossArt.update(sample.bossMorph,{sampleSurface:direction=>surfaceFrame((x,y,z)=>sculptPoint(x,y,z,kind),direction,posedScale,[0,24,0]),bossPose:sample.bossDetail,reduced,visible:accents});
  const role=ornamentLayout(kind,posedScale,[0,24,0],sample.bossDetail??{},{enemyMinimal});for(let i=0;i<ornaments.length;i++){ornaments[i].position.set(...role[i].center);ornaments[i].scale.set(...role[i].scale);ornaments[i].visible=accents;}
  const focusedArms=focusedLimbs?[]:null;
  focusedLimbs?.reset();
  const bbArms=[];
  const legAnchors=[];for(let i=0;i<legs.length;i++){
   const side=i%2?-1:1,z=5-Math.floor(i/2)*8;
   const d=shift('hip'+(Math.floor(i/2)===0?'Front':'Rear')+(side<0?'Left':'Right')),proposal=upright?humanoidLimbAnchors(side):null;
   if(proposal)hip.set(...proposal.hip.map((v,k)=>v+d[k]*.35));else hip.set(side*6+d[0],17+d[1],z+d[2]);hip.applyMatrix4(body.matrix);
   const start=[hip.x,hip.y,hip.z],target=proposal?proposal.foot:[side*16,0,z],solved=dynamic?.legs[i],ik=solved?{knee:solved.points[1],foot:solved.points[2],stretch:solved.stretch}:proposal?solveTwoLink(start,target,[side*.12,0,1],joints.legUpper,joints.legLower):solveTwoLink(start,target,[side,0,.15]);
   if(humanoid)humanoid.feet[i].position.set(...(solved?solved.bootCenter:[ik.foot[0],Math.max(2.4,ik.foot[1]),ik.foot[2]+1.4]));
   legAnchors.push(solved?solved.points:[start,ik.knee,ik.foot]);legs[i].update(legAnchors.at(-1),{...(solved?{preserveJointCenters:true}:{}),type:'leg',kind:gameKind,stretch:ik.stretch,reduced,floor:0,detail:lod,radiusScale:(plan?.body.legTaper??1)*(refined?1.42:1),...(sculptedLimbs?{heroLimbRole:i<2?'front-support':'rear-support'}:{})});
  }
  for(let i=0;i<2;i++){
   const side=i?1:-1,off=player?null:enemyArmOffsets(p.pose,side);
   const arm=player?p.arms[i]:{start:[side*9,25,1],middle:[side*23+off.x*.5,18+off.y*.5,3+off.z*.5],end:[side*16+off.x,15+off.y,4+off.z],handRadius:(gameKind==='biter'?7:4)*off.handScale,tension:off.tension};
   const d=shift(i?'armRight':'armLeft'),proposal=upright?humanoidLimbAnchors(side).arm:null;
   const solved=dynamic?.arms[i],pose=solved?{...arm,...solved}:proposal?{...arm,...proposal,start:proposal.start.map((v,k)=>v+d[k]*.45)}:{...arm,start:arm.start.map((v,j)=>v+d[j])};
   const armPoints=solved?solved.points:curve(pose);
   if(bb)bbArms.push({middle:pose.middle,end:pose.end});
   if(focusedArms)focusedArms.push([armPoints[0],armPoints[1],armPoints.at(-1)].map(v=>focusedPoint.set(...v).applyMatrix4(body.matrix).toArray()));
   arms[i].limb.update(armPoints,{...(solved?{preserveJointCenters:true,stretch:solved.stretch}:{}),type:'arm',kind:gameKind,tension:arm.tension,reduced,detail:lod,...(sculptedLimbs?{heroLimbRole:'combat-arm'}:{})});
   arms[i].hand.position.set(...pose.end);arms[i].hand.scale.setScalar(arm.handRadius);
   if(humanoid)humanoid.shoulders[i].position.set(...pose.start);
  }
  // Gallery-only comparison across synthetic poses, including windup/recovery.
  // This does not authorize critical-state replacement by the live host.
  if(focusedLimbs){const row=focusedLimbs.update({legs:legAnchors,arms:focusedArms},{enabled:true});if(row.mode==='articulated'){for(const l of legs)l.mesh.visible=false;for(const arm of arms)arm.limb.mesh.visible=false;}}
  gland.visible=player&&p.attack.gland.visible;gut.visible=player&&p.attack.gut.visible;
  if(player){gland.position.set(...p.glandPosition);gland.scale.set(...p.attack.gland.scale);gut.scale.set(...p.attack.gut.scale);gut.material=p.attack.gut.acid?acidMat:gutMat;}
  for(let i=0;i<2;i++){
   const side=i?1:-1,[rod,tip]=antennae[i],enabled=player?p.attack.antenna.visible:gameKind==='intern',spread=player?p.attack.antenna.spread:9,height=player?p.attack.antenna.height:45;
   rod.visible=tip.visible=enabled;bone(rod,side*4,34,0,side*spread,height,0,1.5);tip.position.set(side*spread,height,0);tip.scale.setScalar(player?p.attack.antenna.tipRadius:3);
  }
  if(mutation){mutation.pose({elapsed:sample.time,weapon:sample.artCues??{},organMotion:sample.visual?.organMotion,localGrowth:sample.visual?.localGrowth,fusionResponse:{cues:sample.artCues??{}},reduced,legAnchors,...(upright?{protectedBounds:[{id:'humanoid-head',radius:11,center:joints.head}]}:{}),shockProgress:p.fusion.progress,attachment:p.attachment,fusion:p.fusion,acidMorph:p.acidMorph});acidResidual.visible=false;}
  else if(player){applyFusionPose(actor,p.fusion,bone);attachment.update(p.attachment,reduced);const residual=p.acidMorph?.residual;acidResidual.visible=!!residual;if(residual){acidResidual.position.set(...residual.center);acidResidual.scale.set(...residual.scale);}}
  // Mutation pose owns the general skin assignment; restore only the four
  // preview-owned pigmented tube materials after that pass. Never touch hands,
  // fusion organs, appendages, or shared legacy materials here.
  if(coherent){
   for(const limb of legs)limb.mesh.material=coherentLimbMaterial;
   for(const arm of arms)arm.limb.mesh.material=coherentLimbMaterial;
  }
  // Apply only to ordinary hands after the mutation rig restores or replaces its fist.
  if(clawGeo)for(let i=0;i<arms.length;i++){const {hand}=arms[i],art=humanoid?.handGeos?.[i];
   if(hand.geometry===ball||hand.geometry===clawGeo||hand.geometry===humanoid?.palmGeo||hand.geometry===art||hand.geometry===starterGeometry){
    const piston=starterArt?.weapon==='pistonFist'&&i===1;
    hand.geometry=piston?starterGeometry:art??humanoid?.palmGeo??clawGeo;if(humanoid)hand.material=piston?starterMaterial:art?humanoid.extremityMat:humanoid.claw;
   }
  }
  // Explicit solved-frame diagnostic. Never rotate an overriding mutation hand.
  if(alignPistonWrist===true&&coherent&&starterArt?.weapon==='pistonFist'&&dynamic){
   const hand=arms[1].hand,solved=dynamic.arms[1];
   const q=hand.geometry===starterGeometry?pistonWristAlignment(solved.middle,solved.end):null;
   if(q){wristAlignmentRestore={hand,quaternion:hand.quaternion.clone()};hand.quaternion.set(...q);}
  }
  // G15 art-only gallery: stable equipment, never a combat event or skill grant.
  if(bb){
   core.visible=false;bb.chest.scale.copy(core.scale);
   for(const node of [jaw,lip,...eyeRigs,...eyeSockets])node.visible=false;
   for(const limb of legs)limb.mesh.material=bb.lining;
   // Use existing solved segment endpoints, never alter the IK solution.
   // Segment shell spans 72% of the bone, leaving both joints clear.
   const armorBone=(o,a,b,width,depth)=>{bone(o,...a,...b,width);o.scale.y*=.44;o.scale.z=depth;};
   for(let i=0;i<2;i++){
    const [h,k,f]=legAnchors[i];armorBone(bb.cuisses[i],h,k,4.0,3.6);armorBone(bb.greaves[i],k,f,3.5,3.4);
    armorBone(bb.vambraces[i],bbArms[i].middle,bbArms[i].end,3.1,3.0);
   }
   for(let i=0;i<2;i++){
    const {hand,limb}=arms[i];limb.mesh.material=bb.lining;
    hand.geometry=bb.gauntlets[i];hand.material=bb.material;hand.name='g15-gauntlet-'+(i?'right':'left');hand.scale.setScalar(5);
    const q=pistonWristAlignment(bbArms[i].middle,bbArms[i].end);if(q)hand.quaternion.set(...q);
   }
  }
  if(spineStudy){const q=returningSpineArtTransform({id:1,attackId:1,rank:starterArt.rank,born:0,x:38,y:9,angle:.35,phase:'outbound',hitCount:0});spineStudy.visible=accents;spineStudy.position.set(...q.position);spineStudy.rotation.y=q.yaw;spineStudy.scale.setScalar(q.scale);}
  // Static concept at synthetic snapshot progress; never an accepted attack.
  if(mortarStudy){const q=mortarArtFrame({id:1,attackId:1,rank:mortarArt.rank,born:0,impactAt:.65,origin:{x:0,y:0},x:55,y:25,angle:Math.atan2(25,55),progress:.48,radius:48+3*(mortarArt.rank-1),damage:24+7*(mortarArt.rank-1)});
   mortarStudy.visible=mortarWarning.visible=accents;mortarStudy.position.set(...q.position);mortarStudy.rotation.y=q.yaw;mortarStudy.scale.setScalar(q.scale);
   mortarWarning.position.set(...q.warning.center);mortarWarning.scale.setScalar(q.warning.radius);
  }
  if(carapaceStudy){carapaceStudy.visible=accents&&!!mutation;if(carapaceStudy.visible)updateCarapaceArtGeometry(THREE,carapaceStudy.geometry,carapaceArt.rank,d=>mutation.surfacePoint(d,core.scale.toArray(),core.position.toArray()),{reduced,layout:carapaceLayoutStudy});}
  if(concept){if(!accents)concept.clear();else{const input={rank:appendage.rank,sculpt:hero?heroFormSampler(form):sculptPoint,scale:posedScale,center:[0,24,0]};concept.update(appendage.form==='tendril'?{anchors:tendrilArtAnchors(input),rank:appendage.rank,reduced}:{spines:spineArtLayout(input),rank:appendage.rank,reduced});}}
  details.update(sample.growth.details,accents&&!mutation);
  // Optional cosmetic energy tissue; never a real damage beam.
  if(synergy){const s=sample.synergy;if(accents&&s.active&&s.energy>.05){synergy.update(s.anchors,{type:'arm',radiusScale:.13+s.energy*.10,reduced});}else synergy.mesh.visible=false;}
  return lod;
 },dispose};
 }catch(error){try{dispose();}catch(cleanupError){throw new AggregateError([error,cleanupError],'Preview creation and cleanup failed');}throw error;}
}
