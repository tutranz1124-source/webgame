import {anatomyProfile,sculptPoint,fleshMotion} from '../anatomy.mjs';
import {solveTwoLink} from '../ik.mjs';
import {enemyArmOffsets} from './enemy-personality.mjs';
import {faceLayout,facePose,applyFacePose,createSpeciesTeeth} from './species-face.mjs';
import {createOrganicLimb} from './organic-limb.mjs';
import {createAdaptiveOrganicLimb,selectCreatureDetail} from './detail-feedback.mjs';
import {createMutationAttachmentRig} from './mutation-attachment.mjs';
import {applyFusionPose} from './fusion-pose.mjs';
import {createCreatureDetailRig} from './creature-details.mjs';
import {organicVertexColor} from './visual-polish.mjs';
// Preview-only rig, independent of main.mjs, gameplay state and renderer host.
export function createPreviewRig(THREE,mergeGeometries,scene,kind,{adaptive=false}={}){
 const cleanup=[],root=new THREE.Group(),body=new THREE.Group();
 root.add(body);scene.add(root);
 cleanup.push(()=>scene.remove(root));
 const own=x=>{cleanup.push(()=>x.dispose());return x;};
 let disposed=false;
 const dispose=()=>{if(disposed)return;disposed=true;const errors=[];for(const fn of cleanup.reverse())try{fn();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Preview disposal failed');};
 try{
 const mat=(color,extra={})=>own(new THREE.MeshStandardMaterial({color,roughness:.55,...extra}));
 const palette={player:0x687d5d,enemy:0x73766b,biter:0x94664e,intern:0x648a91,reject:0x876277,professor:0x766989,gloopParent:0x779b72,gloopChild:0xa5b879,overseer:0x617d8c};
 const skin=mat(palette[kind]??palette.enemy),coreMat=mat(palette[kind]??palette.enemy,{vertexColors:true});
 const ivory=mat(0xe4e2bd),pupil=mat(0x191d20),mouthMat=mat(0x34212c),glandMat=mat(0x9bbd67),gutMat=mat(0x71c4ac),acidMat=mat(0xc5b85a),electricMat=mat(0x93d8e9),scarMat=mat(0x473739);
 const ball=own(new THREE.SphereGeometry(1,16,12)),rodGeo=own(new THREE.CylinderGeometry(1,1,1,6)),coreGeo=own(new THREE.SphereGeometry(1,28,20));
 const attr=coreGeo.attributes.position,colors=new Float32Array(attr.count*3);
 for(let i=0;i<attr.count;i++){
  const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
  colors.set(organicVertexColor(x,y,z,kind,7),i*3);attr.setXYZ(i,...sculptPoint(x,y,z,kind));
 }
 attr.needsUpdate=true;coreGeo.setAttribute('color',new THREE.BufferAttribute(colors,3));coreGeo.computeVertexNormals();coreGeo.computeBoundingSphere();
 const mesh=(g,m,p)=>{const o=new THREE.Mesh(g,m);p.add(o);return o;};
 const orb=(p,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>{const o=mesh(ball,m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const core=mesh(coreGeo,coreMat,body);core.position.set(0,24,0);
 const jaw=orb(body,mouthMat),lip=orb(body,skin),eyeRigs=[],eyeSockets=[];
 mesh(own(createSpeciesTeeth(THREE,mergeGeometries,kind)),ivory,jaw);
 for(const [,,r] of faceLayout(kind).eyes){
  eyeSockets.push(orb(body,skin,0,0,0,r*1.22,r*1.18,r*.86));
  const eye=new THREE.Group();body.add(eye);orb(eye,ivory,0,0,0,r,r,r*.85);orb(eye,pupil,0,0,r*.75,r*.38,r*.5,r*.30);eyeRigs.push(eye);
 }
 const player=kind==='player',gameKind=['professor','overseer'].includes(kind)?'reject':['gloopParent','gloopChild'].includes(kind)?'enemy':kind;
 const makeLimb=(p,count)=>{const l=createAdaptiveOrganicLimb(THREE,p,skin,count,adaptive&&!player&&!['professor','overseer'].includes(kind));own(l);return l;};
 const legs=Array.from({length:gameKind==='reject'?6:4},()=>makeLimb(root,3));
 const arms=Array.from({length:2},()=>({limb:makeLimb(body,4),hand:orb(body,skin)}));
 const gland=orb(body,glandMat),gut=orb(body,gutMat),acidResidual=player?orb(body,glandMat):null;
 const antennae=[-1,1].map(()=>[mesh(rodGeo,skin,body),orb(body,electricMat)]);
 const actor={kind,body,gut,antennae,eyeRigs,eyeSockets,jaw,lip};
 const attachment=player?own(createMutationAttachmentRig(actor,(p,count)=>createOrganicLimb(THREE,p,skin,count,6))):null;
 const details=own(createCreatureDetailRig(kind,body,(p,key)=>orb(p,key.startsWith('scar')?scarMat:key.startsWith('gland')?glandMat:key.startsWith('gut')?gutMat:key.startsWith('antenna')?electricMat:skin)));
 const synergy=player?own(createOrganicLimb(THREE,body,electricMat,3,6)):null;
 const a=new THREE.Vector3(),b=new THREE.Vector3(),delta=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0),hip=new THREE.Vector3();
 function bone(o,x1,y1,z1,x2,y2,z2,width){a.set(x1,y1,z1);b.set(x2,y2,z2);delta.subVectors(b,a);const len=Math.max(.01,delta.length());o.position.copy(a).addScaledVector(delta,.5);o.quaternion.setFromUnitVectors(axis,delta.normalize());o.scale.set(width,len,width);}
 const curve=(arm)=>Array.from({length:4},(_,j)=>{const u=j/3;return arm.start.map((v,i)=>(1-u)**2*v+2*(1-u)*u*arm.middle[i]+u*u*arm.end[i]);});
 let lod='high';
 return {root,update(sample,{reduced=false,accents=true,projectedPixels=Infinity,critical=false,allowLow=false}={}){
  if(disposed)throw Error('Preview rig disposed');
  if(sample.kind!==kind)throw Error('Preview fixture kind mismatch');
  const p=sample.visual,profile=anatomyProfile(kind),bulk=kind==='gloopChild'?.65:kind==='gloopParent'?1.18:gameKind==='reject'?1.65:gameKind==='biter'?1.15:gameKind==='intern'?.9:1;
  root.scale.setScalar(bulk*(sample.emergence?.scale??1));
  lod=selectCreatureDetail(lod,{enabled:adaptive&&allowLow,kind,critical,projectedPixels});
  const blink=fleshMotion(sample.time,7,0,0,reduced).blink;
  const bp=player?p.body:{y:p.pose.bodyY,pitch:p.pose.pitch,roll:p.pose.roll,scale:[1,1,1]};
  body.position.set(0,bp.y,0);body.rotation.set(bp.pitch,0,bp.roll);body.scale.set(...bp.scale);body.updateMatrix();
  core.scale.set(...sample.coreScale);
  const jawScale=profile.jaw.map((v,i)=>v*(player?p.attack.jaw[i]:p.pose.jaw[i]));
  applyFacePose(actor,facePose(kind,sample.coreScale,jawScale,player?p.death.active?p.death.eyeOpen:blink:blink*(sample.bossDetail?.eyeOpen??1)));
  for(let i=0;i<legs.length;i++){
   const side=i%2?-1:1,z=5-Math.floor(i/2)*8;
   hip.set(side*6,17,z).applyMatrix4(body.matrix);
   const start=[hip.x,hip.y,hip.z],target=[side*16,0,z],ik=solveTwoLink(start,target,[side,0,.15]);
   legs[i].update([start,ik.knee,ik.foot],{type:'leg',kind:gameKind,stretch:ik.stretch,reduced,floor:0,detail:lod});
  }
  for(let i=0;i<2;i++){
   const side=i?1:-1,off=player?null:enemyArmOffsets(p.pose,side);
   const arm=player?p.arms[i]:{start:[side*9,25,1],middle:[side*23+off.x*.5,18+off.y*.5,3+off.z*.5],end:[side*16+off.x,15+off.y,4+off.z],handRadius:(gameKind==='biter'?7:4)*off.handScale,tension:off.tension};
   arms[i].limb.update(curve(arm),{type:'arm',kind:gameKind,tension:arm.tension,reduced,detail:lod});
   arms[i].hand.position.set(...arm.end);arms[i].hand.scale.setScalar(arm.handRadius);
  }
  gland.visible=player&&p.attack.gland.visible;gut.visible=player&&p.attack.gut.visible;
  if(player){gland.position.set(...p.glandPosition);gland.scale.set(...p.attack.gland.scale);gut.scale.set(...p.attack.gut.scale);gut.material=p.attack.gut.acid?acidMat:gutMat;}
  for(let i=0;i<2;i++){
   const side=i?1:-1,[rod,tip]=antennae[i],enabled=player?p.attack.antenna.visible:gameKind==='intern',spread=player?p.attack.antenna.spread:9,height=player?p.attack.antenna.height:45;
   rod.visible=tip.visible=enabled;bone(rod,side*4,34,0,side*spread,height,0,1.5);tip.position.set(side*spread,height,0);tip.scale.setScalar(player?p.attack.antenna.tipRadius:3);
  }
  if(player){applyFusionPose(actor,p.fusion,bone);attachment.update(p.attachment,reduced);const residual=p.acidMorph?.residual;acidResidual.visible=!!residual;if(residual){acidResidual.position.set(...residual.center);acidResidual.scale.set(...residual.scale);}}
  details.update(sample.growth.details,accents);
  // Optional cosmetic energy tissue; never a real damage beam.
  if(synergy){const s=sample.synergy;if(accents&&s.active&&s.energy>.05){synergy.update(s.anchors,{type:'arm',radiusScale:.13+s.energy*.10,reduced});}else synergy.mesh.visible=false;}
  return lod;
 },dispose};
 }catch(error){try{dispose();}catch(cleanupError){throw new AggregateError([error,cleanupError],'Preview creation and cleanup failed');}throw error;}
}
