import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { anatomyProfile,sculptPoint,limbProfile,fleshMotion } from './anatomy.mjs';
import { stepFeet,footLocal,solveTwoLink } from './ik.mjs';
import { VisualCombat } from '../../src/core/visual-combat.ts';
import { WORLD } from '../../src/core/feasibility.ts';
import { BUBBLE_RULES,WIRING_RULES,SHOCK_RULES } from '../../src/core/progression.ts';
import { gaitSample,enemyAct } from './motion.mjs';
import { CHARGER,SHOOTER,ELITE,SPAWN_WARNING } from '../../src/core/encounters.ts';
import { weaponPose } from './weapon-pose.mjs';
import { combineImpactPoses,indexImpactsByTarget,activeImpacts,impactParticle,MAX_IMPACTS } from './impact.mjs';
import {deathPose,deathEvents,corpseEvictions} from './death.mjs';
import {createFrameLoop,createFrameMetrics} from './engine/frame-loop.mjs';
import {createSphereBatch} from './engine/sphere-batch.mjs';
import {createCreaturePool} from './engine/creature-pool.mjs';
import {createCreatureVisibility} from './engine/spatial-visibility.mjs';
import {resolutionConfig,createAdaptiveResolution} from './engine/adaptive-resolution.mjs';
import {createPlayerMutationRig} from './creature/player-mutation-rig.mjs';
import {createOrganicMaterialBank} from './creature/materials.mjs';
import {samplePlayerPresentation} from './creature/creature-presentation.mjs';
import {createOrganicLimb} from './creature/organic-limb.mjs';
import {createCreatureLimbRig} from './creature/creature-rig-lifecycle.mjs';
import {creatureVisualKind,facePose,applyFacePose,createSpeciesTeeth} from './creature/species-face.mjs';
import {enemyArmOffsets} from './creature/enemy-personality.mjs';
import {sampleEnemyTransition} from './creature/combat-transition.mjs';
import {applyLivingSkin,createTorsoMaterialBank} from './creature/living-skin.mjs';
import {createCreatureDetailRig,sampleCreatureDetails} from './creature/creature-details.mjs';
import {selectCreatureDetail,createAdaptiveOrganicLimb} from './creature/detail-feedback.mjs';
import {creatureFixture,fixtureFrames} from './creature/visual-fixture.mjs';
import {sampleBossDetails} from './creature/run-combat-details.mjs';

const $=id=>document.getElementById(id),stage=$('stage'),status=$('status');
const rules={bubble:BUBBLE_RULES,wiring:WIRING_RULES,shock:SHOCK_RULES},enemyRules={charger:CHARGER,shooter:SHOOTER,elite:ELITE,spawn:SPAWN_WARNING};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x263934);scene.fog=new THREE.FogExp2(0x263934,.00045);
const camera=new THREE.PerspectiveCamera(43,1,1,4000);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){status.textContent='WebGL 2 unavailable: '+error.message;throw error;}
const params=new URLSearchParams(window.location.search),profiling=params.get('profile')==='1';
const resolution=resolutionConfig(params,window.devicePixelRatio),adaptive=createAdaptiveResolution(resolution);
const enemyOrganic=params.get('enemyOrganic')==='1',detailLOD=enemyOrganic&&params.get('creatureLOD')==='1',damageMarks=params.get('damageMarks')==='1';
const torsoBank=createTorsoMaterialBank(),fixture=creatureFixture(params);
let fixtureDirty=true,fixtureReduced=null;
renderer.setPixelRatio(adaptive.ratio);stage.append(renderer.domElement);
renderer.outputColorSpace=THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1));
const sun=new THREE.DirectionalLight(0xffe5bc,2.8);sun.position.set(-200,500,250);scene.add(sun);
const rim=new THREE.DirectionalLight(0x83c9c2,1.4);rim.position.set(250,120,-300);scene.add(rim);
const mat=(color,roughness=.55)=>new THREE.MeshStandardMaterial({color,roughness});
const ball=new THREE.SphereGeometry(1,16,12),flat=new THREE.CircleGeometry(1,20);
const limbPoints=[new THREE.Vector2(0,-.58),...Array.from({length:9},(_,i)=>new THREE.Vector2(limbProfile(i/8),-.5+i/8)),new THREE.Vector2(0,.58)];
const rod=new THREE.LatheGeometry(limbPoints,8);
function sculptGeometry(kind){
 const g=ball.clone(),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const v=sculptPoint(p.getX(i),p.getY(i),p.getZ(i),kind);p.setXYZ(i,...v);}
 applyLivingSkin(THREE,g,ball,kind);p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// Merge the tiny teeth once; one draw call per mouth, shared across all actors.
function toothGeometry(){
 const pieces=[];
 for(const row of [-1,1])for(let i=-2;i<=2;i++){
  const g=new THREE.ConeGeometry(.12,.38,5);if(row>0)g.rotateZ(Math.PI);
  g.translate(i*.27,row*.52,.76-Math.abs(i)*.055);pieces.push(g);
 }
 const merged=mergeGeometries(pieces);for(const g of pieces)g.dispose();return merged;
}
const teethGeo=toothGeometry();
const speciesTeeth=Object.fromEntries(['player','enemy','biter','intern','reject','professor'].map(k=>[k,createSpeciesTeeth(THREE,mergeGeometries,k)]));
const palettes={player:0x687d5d,enemy:0x73766b,biter:0x94664e,intern:0x648a91,reject:0x876277,professor:0x766989};
const mats=Object.fromEntries(Object.entries(palettes).map(([k,v])=>[k,mat(v,anatomyProfile(k).roughness)]));
const flashMats=Object.fromEntries(Object.entries(mats).map(([k,v])=>{const m=v.clone();m.color.lerp(new THREE.Color(0xffe1b9),.55);return [k,m];}));
const cores=Object.fromEntries(Object.keys(palettes).map(k=>[k,sculptGeometry(k)]));
const ivory=mat(0xe4e2bd,.35),pupil=mat(0x191d20,.3),mouthMat=mat(0x34212c),organMat=mat(0x9bbd67,.3),bubbleMat=mat(0x71c4ac,.28),electricMat=mat(0x93d8e9,.25);
const shadowMat=new THREE.MeshBasicMaterial({color:0x101b19,transparent:true,opacity:.35,depthWrite:false});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),mat(0x40534e,.95));floor.rotation.x=-Math.PI/2;floor.position.set(WORLD/2,0,WORLD/2);scene.add(floor);
const grid=new THREE.GridHelper(WORLD,36,0x6b7c71,0x52675e);grid.position.set(WORLD/2,.12,WORLD/2);scene.add(grid);
const mesh=(g,m,parent)=>{const o=new THREE.Mesh(g,m);parent.add(o);return o;};
const orb=(parent,m,x,y,z,sx,sy,sz)=>{const o=mesh(ball,m,parent);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
const axis=new THREE.Vector3(0,1,0),delta=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
function bone(o,x1,y1,z1,x2,y2,z2,width){a.set(x1,y1,z1);b.set(x2,y2,z2);delta.subVectors(b,a);const length=Math.max(.01,delta.length());o.position.copy(a).addScaledVector(delta,.5);o.quaternion.setFromUnitVectors(axis,delta.normalize());o.scale.set(width,length,width);}
const warnPlane=new THREE.PlaneGeometry(1,1),warnMat=new THREE.MeshBasicMaterial({color:0xf2aa77,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}),spawnMat=new THREE.MeshBasicMaterial({color:0xd5ddb4,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide});
function makeWarning(){const root=new THREE.Group();root.visible=false;const parts=[mesh(warnPlane,warnMat,root),mesh(flat,warnMat,root),mesh(flat,warnMat,root)];for(const p of parts)p.rotation.x=-Math.PI/2;return {root,parts};}
function updateWarning(o,e,w){const {root,parts}=o;root.visible=!!w;if(!w)return;root.position.set(e.x,.55,e.y);root.rotation.y=w.heading||0;const [lane,near,far]=parts,r=w.radius;lane.visible=far.visible=w.kind==='lane';near.material=w.kind==='spawn'?spawnMat:warnMat;near.scale.set(r,r,1);near.position.set(0,0,0);if(w.kind==='lane'){lane.scale.set(r*2,w.length,1);lane.position.set(0,0,w.length/2);far.position.set(0,0,w.length);far.scale.set(r,r,1);}}
function makeCreature(visualKind){
 const kind=visualKind==='professor'?'reject':visualKind,root=new THREE.Group();
 const skin=mats[visualKind],body=new THREE.Group();root.add(body);
 const core=mesh(cores[visualKind],torsoBank.get(skin,visualKind,0),body);core.position.set(0,24,0);core.scale.set(...anatomyProfile(visualKind).core);
 const lip=orb(body,skin,0,20,11,8,4,3.5),jaw=orb(body,mouthMat,0,20,12,7,3,3);
 mesh(speciesTeeth[visualKind]||teethGeo,ivory,jaw);
 const eyeRigs=[],eyeSockets=[];
 const eyes=kind==='player'?[[-5,32,8,4.5],[5,28,9,3.5]]:facePose(visualKind,anatomyProfile(visualKind).core,anatomyProfile(visualKind).jaw).eyes.map(e=>[...e.socket,e.radius]);
 for(const [x,y,z,r] of eyes){eyeSockets.push(orb(body,skin,x,y,z,r*1.22,r*1.18,r*.86));const eye=new THREE.Group();eye.position.set(x,y,z+r*.30);body.add(eye);orb(eye,ivory,0,0,0,r,r,r*.85);orb(eye,pupil,0,0,r*.75,r*.38,r*.5,r*.30);eyeRigs.push(eye);}
 const legs=Array.from({length:kind==='reject'?6:4},()=>[mesh(rod,skin,root),mesh(rod,skin,root)]);
 const arms=Array.from({length:2},()=>[mesh(rod,skin,body),mesh(rod,skin,body),mesh(rod,skin,body),orb(body,skin,0,0,0,4,4,4)]);
 const gland=orb(body,organMat,10,21,5,5,5,5),gut=orb(body,bubbleMat,-10,20,-1,7,8,7);
 const antennae=[-1,1].map(side=>[mesh(rod,skin,body),orb(body,electricMat,side*7,43,0,3,3,3)]);
 const shadow=mesh(flat,shadowMat,root);shadow.rotation.x=-Math.PI/2;shadow.position.y=.25;shadow.scale.set(22,15,1);
 const actor={root,body,core,lip,jaw,eyeRigs,eyeSockets,legs,arms,gland,gut,antennae,kind,visualKind,shadow,gait:null,feet:null,enemyPoseState:null,detail:'high',warning:kind==='player'?null:makeWarning()};
 if(kind!=='player'&&enemyOrganic)actor.limbRig=createCreatureLimbRig(actor,(parent,count)=>createAdaptiveOrganicLimb(THREE,parent,skin,count,detailLOD));
 if(kind!=='player'&&(damageMarks||visualKind==='professor'))actor.detailRig=createCreatureDetailRig(visualKind,body,(parent,key)=>mesh(ball,key.startsWith('scar')?mouthMat:skin,parent));
 return actor;
}
// Reuse Three.js curve interpolation and matrices; never allocate geometry in the animation loop.
const hipScratch=new THREE.Vector3(),armCurve=new THREE.QuadraticBezierCurve3(),curveStart=new THREE.Vector3(),curveEnd=new THREE.Vector3();
function poseCreature(o,t,id,heading,moving,p,w,reduced,act={phase:'approach',wind:0,recovery:0},hit=null,visual=null,health=null){
 if(visual?.death.active||visual?.terminal?.active)hit=null;
 const player=o.kind==='player',mutation=player?playerMutation:null,plan=mutation?.sync(p,t,reduced),phase=act.phase,gait=o.gait,s=reduced||!moving?0:gait?.swing||0,bounce=(gait?.lift||0)*(.45+(p.speed||0)*.25);
 let enemy=null;
 if(!player){const sampled=sampleEnemyTransition(o.enemyPoseState,{kind:o.kind,act,gait:gait||{},time:t,reduced});o.enemyPoseState=sampled.state;enemy=sampled.pose;}
 if(visual)heading=visual.heading;
 if(o.limbRig&&!player){const distance=camera.position.distanceTo(o.root.position),pixels=(o.kind==='reject'?105:65)*viewportHeight/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,distance));o.detail=selectCreatureDetail(o.detail,{enabled:detailLOD,kind:o.visualKind,critical:!!hit||['windup','charge','recovery'].includes(act.phase),projectedPixels:pixels});}
 o.root.rotation.y=heading;
 const bulk=o.kind==='reject'?1.65:o.kind==='biter'?1.15:o.kind==='intern'?.9:1;
 o.root.scale.setScalar(bulk);o.body.position.set(hit?.offsetX||0,bounce,hit?.offsetZ||0);
 const charge=reduced?0:player?w.spitCharge:act.wind,release=reduced?0:player?w.spitRelease:phase==='charge'?1:act.recovery;
 o.body.rotation.x=reduced||player?0:o.kind==='biter'?-charge*.28+release*.22:o.kind==='reject'?charge*.16:0;
 o.body.rotation.z=reduced?0:(gait?.sway||0)*.035+(hit?.tilt||0);
 if(enemy){o.body.position.y=bounce+enemy.bodyY;o.body.rotation.set(enemy.pitch,0,enemy.roll+(reduced?0:(hit?.tilt||0)));}
 if(visual){o.body.position.y=visual.body.y;o.body.rotation.set(visual.body.pitch,0,visual.body.roll);o.body.scale.set(...visual.body.scale);}
 const bc=w.bubbleCharge||0,br=w.bubbleRelease||0,er=w.electricRelease||0;
 const profile=anatomyProfile(o.visualKind||o.kind),[cx,cy,cz]=profile.core,[jx,jy,jz]=profile.jaw,flesh=fleshMotion(t,id,charge,release,reduced);
 if(visual){const c=visual.attack.core;o.core.scale.set(cx*c[0]*(1+flesh.breath),cy*c[1]+cy*flesh.jiggle,cz*c[2]);}
 else o.core.scale.set(cx*(enemy?.core[0]??1)*(1+flesh.breath),cy*(enemy?.core[1]??1)+cy*flesh.jiggle,cz*(enemy?.core[2]??1));
 const bossDetail=o.visualKind==='professor'?sampleBossDetails(health?.boss,act,reduced):null;
 if(bossDetail)o.core.scale.y*=bossDetail.cranialScale;
 if(plan){const [sx,sy,sz]=plan.body.scale;o.core.scale.x*=sx;o.core.scale.y*=sy;o.core.scale.z*=sz;}
 if(hit){o.core.scale.y*=hit.compress;o.core.scale.x*=hit.spread;o.core.scale.z*=hit.spread;}o.core.material=torsoBank.get(hit&&hit.flash>.22?flashMats[o.visualKind||o.kind]:mats[o.visualKind||o.kind],o.visualKind||o.kind,id);
 if(visual){const j=visual.attack.jaw;o.jaw.scale.set(jx*j[0],jy*j[1],jz*j[2]);}
 else o.jaw.scale.set(jx*(enemy?.jaw[0]??1),jy*(enemy?.jaw[1]??1),jz*(enemy?.jaw[2]??1));
 o.jaw.position.z=cz+release*2+1;o.lip.position.z=o.jaw.position.z-.7;o.lip.scale.set(o.jaw.scale.x*1.16,o.jaw.scale.y*1.22,jz*1.18);
 const coreScale=mutation?o.core.scale.toArray():null,center=mutation?o.core.position.toArray():null;
 const shift=(name)=>mutation?mutation.anchorDelta(name,coreScale,center):[0,0,0];
 if(mutation){
  const j=shift('jaw');o.jaw.position.set(j[0],20+j[1],12+j[2]);o.lip.position.set(j[0],20+j[1],11+j[2]);
  for(let i=0;i<2;i++){const d=shift(i?'eyeRight':'eyeLeft'),base=i?[5,28,9,3.5]:[-5,32,8,4.5];o.eyeSockets[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+d[2]);o.eyeRigs[i].position.set(base[0]+d[0],base[1]+d[1],base[2]+base[3]*.30+d[2]);}
 }
 for(const eye of o.eyeRigs)eye.scale.y=visual?.death.active?visual.death.eyeOpen:flesh.blink;
 if(!player)applyFacePose(o,facePose(o.visualKind||o.kind,o.core.scale.toArray(),o.jaw.scale.toArray(),flesh.blink*(bossDetail?.eyeOpen??1)));
 // Hip follows body lean/bounce; planted feet stay in arena coordinates.
 o.body.updateMatrix();
 const legAnchors=mutation?[]:null;
 o.feet=stepFeet(o.feet,{x:o.root.position.x,z:o.root.position.z,heading,scale:bulk,t,count:o.legs.length,speed:p.speed||0,reduced,world:WORLD});
 for(let i=0;i<o.legs.length;i++){
  const side=i%2?-1:1,row=Math.floor(i/2),z=5-row*8;
  const d=shift('hip'+(row===0?'Front':'Rear')+(side<0?'Left':'Right'));hipScratch.set(side*6+d[0],17+d[1],z+d[2]).applyMatrix4(o.body.matrix);
  const hip=[hipScratch.x,hipScratch.y,hipScratch.z],foot=footLocal(o.feet.feet[i],o.root.position.x,o.root.position.z,heading,bulk);
  const ik=solveTwoLink(hip,foot,[side,0,.15*(1-row)],15,16);
  if(mutation)legAnchors.push([hip,ik.knee,ik.foot]);
  if(o.limbRig){o.limbRig.legs[i].update([hip,ik.knee,ik.foot],{type:'leg',kind:o.kind,floor:0,radiusScale:plan?.body.legTaper??1,reduced,detail:o.detail});}
  bone(o.legs[i][0],...hip,...ik.knee,2*(plan?.body.legTaper??1));
  bone(o.legs[i][1],...ik.knee,...ik.foot,1.5*(plan?.body.legTaper??1));
 }
 for(let i=0;i<2;i++){
  const side=i?1:-1,sw=player&&p.slappy?w.slapReach:0,wind=player&&p.slappy?w.slapCharge:0,active=i===1;
  const reach=player?(active?sw*20:0):o.kind==='biter'?release*14:o.kind==='reject'?charge*7:0,angle=active&&sw>0?w.slapWorldHeading-heading:side*.9;
  let tx=side*(16-wind*4)+Math.sin(angle)*reach,tz=4+Math.cos(angle)*reach-wind*6,ty=15+sw*6;
  if(enemy){const a=enemyArmOffsets(enemy,side);tx=side*16+a.x;ty=15+a.y;tz=4+a.z;}
  if(visual)[tx,ty,tz]=visual.arms[i].end;
  const d=shift(side<0?'armLeft':'armRight');armCurve.v0.set(side*9+d[0],25+d[1],1+d[2]);armCurve.v1.set(side*(23-wind*5),18+wind*9+sw*5,3-wind*7+(reduced?0:flesh.jiggle*16));armCurve.v2.set(tx,ty,tz);
  if(enemy){const a=enemyArmOffsets(enemy,side);armCurve.v1.set(side*23+a.x*.5,18+a.y*.5,3+a.z*.5);}
  if(visual){const a=visual.arms[i];armCurve.v0.set(...a.start.map((v,k)=>v+d[k]));armCurve.v1.set(...a.middle);}
  const armPoints=o.limbRig?[]:null;
  for(let j=0;j<3;j++){armCurve.getPoint(j/3,curveStart);armCurve.getPoint((j+1)/3,curveEnd);if(o.limbRig)armPoints.push(curveStart.toArray());bone(o.arms[i][j],curveStart.x,curveStart.y,curveStart.z,curveEnd.x,curveEnd.y,curveEnd.z,2.7-j*.25);}
  if(o.limbRig){armPoints.push(curveEnd.toArray());o.limbRig.arms[i].update(armPoints,{type:'arm',kind:o.kind,tension:visual?.arms[i].tension||enemy?.tension||0,reduced,detail:o.detail});}
  const end=o.arms[i][3];end.position.set(tx,ty,tz);end.scale.setScalar(visual?.arms[i].handRadius??((4+(o.kind==='biter'?3:0))*(enemy?.handScale??1)));
 }
 o.gland.visible=player&&p.spit>0;o.gland.scale.set(5+charge*4,5+charge*3+flesh.jiggle*4,5+release*5);
 o.gut.visible=player&&!!(p.bubble||p.shock);o.gut.scale.set(7+bc*4-br*2,8+bc*4+flesh.jiggle*5,7+bc*3);
 for(let i=0;i<2;i++){const [r,tip]=o.antennae[i],side=i?1:-1,enabled=!!(p.wiring||p.shock||o.kind==='intern');r.visible=tip.visible=enabled;const x=side*(9+er*4);bone(r,side*4,34,0,x,45,0,1.5);tip.position.set(x,45,0);tip.scale.setScalar(3+er*2);}
 if(mutation){
  const bounds=o.eyeRigs.map((eye,i)=>({id:'eye'+i,center:eye.position.toArray(),radius:i?4.5:5.5}));
  bounds.push({id:'jaw',center:o.jaw.position.toArray(),radius:Math.max(...o.jaw.scale.toArray())});
  // Actual body-local fist envelopes; the active arm's own details remain IK-owned.
  for(let i=0;i<2;i++){const hand=o.arms[i][3];bounds.push({id:'hand'+i,center:hand.position.toArray(),radius:Math.max(...hand.scale.toArray())});}
  mutation.pose({elapsed:t,weapon:visual?.death.active?{}:w,hit:hit?.flash||0,reduced:reduced||!!visual?.death.active||!!visual?.terminal?.active,protectedBounds:bounds,legAnchors,shockProgress:visual?.fusion.progress,attachment:visual?.attachment,fusion:visual?.fusion});
  if(o.limbRig)for(const limb of [...o.limbRig.legs,...o.limbRig.arms])limb.mesh.material=playerMaterialBank.get('player','skin',{hit:hit?.flash||0,reduced});
 }
 if(o.detailRig)o.detailRig.update(sampleCreatureDetails({kind:o.visualKind,id,coreScale:o.core.scale.toArray(),hp:damageMarks?health?.hp:undefined,maxHp:damageMarks?health?.maxHp:undefined,bossDetail}));
}
const actors=new Map(),corpses=new Map(),player=makeCreature('player');scene.add(player.root);
const playerMaterialBank=createOrganicMaterialBank(THREE.MeshStandardMaterial);
const playerMutation=createPlayerMutationRig({THREE,actor:player,unitGeometry:ball,baseGeometry:cores.player,bank:playerMaterialBank,torsoMaterial:base=>torsoBank.get(base,'player',0)});
player.limbRig=createCreatureLimbRig(player,(parent,count)=>createOrganicLimb(THREE,parent,playerMaterialBank.get('player','skin'),count));
let presentationState=null;
// Only detached enemy rigs are pooled; corpses keep their lease until removal.
const creaturePool=createCreaturePool({scene,create:makeCreature,
 onReuse:actor=>{actor.enemyPoseState=null;actor.detail='high';actor.limbRig?.reset();actor.detailRig?.reset();},onDiscard:actor=>{actor.limbRig?.dispose();actor.detailRig?.dispose();}});
const deathRingGeo=new THREE.RingGeometry(.82,1,32),deathRingMat=new THREE.MeshBasicMaterial({color:0xd0b58e,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide});
let impacts=[],impactGroups=new Map();const latestHits=new Map();const particles=new THREE.InstancedMesh(ball,new THREE.MeshBasicMaterial({color:0xd4bf8a}),MAX_IMPACTS*6);particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);particles.frustumCulled=false;particles.count=0;scene.add(particles);const particleTransform=new THREE.Object3D();
function updateImpacts(reduced){const events=sim.drainImpacts();queueDeaths(events,reduced);impacts=activeImpacts(impacts,events,sim.elapsed);impactGroups=indexImpactsByTarget(impacts);latestHits.clear();let count=0;for(const event of impacts){latestHits.set(event.target,event);if(reduced)continue;for(let i=0;i<6;i++){const p=impactParticle(event,i,sim.elapsed);particleTransform.position.set(p.x,p.y,p.z);particleTransform.scale.setScalar(p.size);particleTransform.updateMatrix();particles.setMatrixAt(count++,particleTransform.matrix);}}particles.count=count;particles.instanceMatrix.needsUpdate=true;}
function hitFor(id,heading,reduced){const events=impactGroups.get(id);return events?.length?combineImpactPoses(events,sim.elapsed,heading,reduced):null;}
const shotMat=mat(0xadd96b,.32),hostileMat=mat(0xf19677,.45),coinMat=mat(0xe1c36c,.4);
const batch=(material,height,size,initialCapacity)=>createSphereBatch({THREE,scene,geometry:ball,material,height,size,initialCapacity});
const shotBatch=batch(shotMat,12,2.8,32),hostileBatch=batch(hostileMat,12,4,16),bubbleBatch=batch(bubbleMat,12,7,16),pickupBatch=batch(coinMat,8,3,128);
const itemBatches=[shotBatch,hostileBatch,bubbleBatch,pickupBatch];
function removeActor(o){spatial.consumeStale(o);creaturePool.release(o);}
function removeCorpse(id){const c=corpses.get(id);if(c){removeActor(c.actor);if(c.ring)scene.remove(c.ring);corpses.delete(id);}}
function queueDeaths(events,reduced){
 for(const e of deathEvents(events)){
  if(corpses.has(e.target))continue;
  let o=actors.get(e.target);actors.delete(e.target);
  if(reduced){if(o)removeActor(o);continue;}
  if(!o)o=creaturePool.acquire(e.creature);
  if(spatial.consumeStale(o)||!o.gait){o.gait=null;o.feet=null;o.enemyPoseState=null;o.root.position.set(e.x,0,e.y);poseCreature(o,e.born,e.target,Math.atan2(e.dx,e.dy),false,{}, {},false);}
  if(o.warning)o.warning.root.visible=false;
  o.root.visible=true;o.shadow.visible=false;
  const style=deathPose(e,e.born).style,ring=style==='heavy'||style==='burst'?mesh(deathRingGeo,deathRingMat,scene):null;if(ring){ring.rotation.x=-Math.PI/2;ring.position.set(e.x,.65,e.y);}
  corpses.set(e.target,{event:e,actor:o,ring,heading:o.root.rotation.y,scale:o.root.scale.x,bodyY:o.body.position.y,bodyRoll:o.body.rotation.z});
 }
 for(const id of corpseEvictions([...corpses.values()].map(c=>c.event)))removeCorpse(id);
}
function updateCorpses(reduced){
 for(const [id,c] of corpses){const p=deathPose(c.event,sim.elapsed);if(reduced||p.done){removeCorpse(id);continue;}const o=c.actor;
  o.root.position.set(c.event.x+p.x,p.y,c.event.y+p.z);o.root.rotation.set(p.pitch,c.heading,p.roll);o.root.scale.set(c.scale*p.sx,c.scale*p.sy,c.scale*p.sz);
  if(c.ring){const radius=(p.style==='heavy'?48:32)*Math.min(1,p.u*1.7)+4;c.ring.scale.set(radius,radius,1);c.ring.visible=p.u<.72;}
  o.body.position.y=c.bodyY*(1-p.curl);o.body.rotation.z=c.bodyRoll*(1-p.curl);for(const eye of o.eyeRigs)eye.scale.y=Math.max(.12,1-p.curl);o.core.material=torsoBank.get(mats[o.visualKind||o.kind],o.visualKind||o.kind,id);
 }
}
function clearMap(map){for(const o of map.values())removeActor(o);map.clear();}
const arcGeo=new THREE.BufferGeometry();const arcPositions=new Float32Array(3*32);arcGeo.setAttribute('position',new THREE.BufferAttribute(arcPositions,3));arcGeo.setDrawRange(0,0);const electricArc=new THREE.Line(arcGeo,new THREE.LineBasicMaterial({color:0xc4f9f3}));electricArc.frustumCulled=false;scene.add(electricArc);
const sweep=mesh(new THREE.RingGeometry(67,78,32,1,-Math.PI/3,Math.PI*2/3),new THREE.MeshBasicMaterial({color:0xeeb47b,transparent:true,opacity:.55,side:THREE.DoubleSide}),scene);
sweep.rotation.x=-Math.PI/2;sweep.visible=false;
let sim,paused=false,lastOffer=null,heading=0,frames=9;
const spatialEnabled=params.get('spatial')==='1',spatial=createCreatureVisibility({THREE,enabled:spatialEnabled});
const itemVisibility=spatialEnabled?spatial.shouldRenderSphere:undefined;
const frameMetrics=createFrameMetrics();
function restart(){if(fixture){fixtureDirty=true;frameMetrics.reset();frameLoop.resetClock();frameLoop.start();return;}clearMap(actors);for(const id of corpses.keys())removeCorpse(id);for(const itemBatch of itemBatches)itemBatch.clear();playerMutation.reset();player.limbRig.reset();presentationState=null;sim=new VisualCombat();impacts=[];impactGroups.clear();latestHits.clear();particles.count=0;heading=0;player.gait=null;player.feet=null;const preset=$('preset').value;if(preset==='all')Object.assign(sim.progression,{slappy:1,bubble:1,wiring:1,speed:2});if(preset==='shock')Object.assign(sim.progression,{slappy:1,shock:1,speed:2});sim.setPause('start',false);paused=false;$('pause').textContent='Pause';lastOffer=null;$('upgrade').replaceChildren();$('upgrade').hidden=true;frameMetrics.reset();adaptive.resetEvidence();frames=9;frameLoop.resetClock();frameLoop.start();}
const keys=new Set(),touch={x:0,y:0};let pointer=null,origin={x:0,y:0};
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key)&&!['SELECT','INPUT','BUTTON'].includes(document.activeElement?.tagName)){keys.add(e.key.toLowerCase());e.preventDefault();}});
function resetInput(){keys.clear();touch.x=touch.y=0;pointer=null;}
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',resetInput);
stage.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;origin={x:e.clientX,y:e.clientY};stage.setPointerCapture(pointer);$('auto').checked=false;});
stage.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;const x=(e.clientX-origin.x)/60,y=(e.clientY-origin.y)/60,d=Math.max(1,Math.hypot(x,y));touch.x=x/d;touch.y=y/d;});
for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,e=>{if(e.pointerId===pointer){pointer=null;touch.x=touch.y=0;}});
function input(){if($('auto').checked){let x=0,y=0;for(const e of sim.enemies){if(e.hp<=0||(e.emergesAt??0)>sim.elapsed)continue;const dx=sim.position.x-e.x,dy=sim.position.y-e.y,d=Math.max(1,Math.hypot(dx,dy));if(d<120){x+=dx/d*(120-d)/120;y+=dy/d*(120-d)/120;}}x+=(WORLD/2-sim.position.x)*.001;y+=(WORLD/2-sim.position.y)*.001;return {x,y};}return {x:(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+touch.x,y:(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+touch.y};}
function upgrades(){const offer=sim.progression.offer;if(offer===lastOffer)return;lastOffer=offer;const el=$('upgrade');el.replaceChildren();el.hidden=!offer;if(offer)for(const choice of offer.choices){const b=document.createElement('button');b.textContent=choice.name;b.onclick=()=>{if(sim.choose(offer.id,choice.id,true))upgrades();};el.append(b);}}
$('restart').onclick=restart;$('preset').onchange=restart;$('pause').onclick=()=>{paused=!paused;sim.setPause('manual',paused);$('pause').textContent=paused?'Resume':'Pause';};
$('reduced').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(fixture){for(const id of ['preset','pause','auto'])$(id).disabled=true;$('restart').textContent='Replay fixture';$('notice').textContent='Diagnostic fixture · synthetic pose only · no combat simulation or save changes';}
let viewportWidth=0,viewportHeight=0;
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);if(w===viewportWidth&&h===viewportHeight)return;viewportWidth=w;viewportHeight=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();adaptive.resetEvidence();frameMetrics.reset();}
const frameLoop=createFrameLoop({request:fn=>requestAnimationFrame(fn),cancel:id=>cancelAnimationFrame(id),step:frame,onError:error=>{status.textContent='Renderer stopped · Restart to retry';console.error(error);}});
function onVisibility(){frameLoop.setBlocked('hidden',document.hidden);resetInput();frameMetrics.reset();adaptive.resetEvidence();frames=9;}
document.addEventListener('visibilitychange',onVisibility);onVisibility();
renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();frameLoop.setBlocked('context',true);resetInput();frameMetrics.reset();adaptive.resetEvidence();status.textContent='WebGL context lost · Waiting for recovery';});
renderer.domElement.addEventListener('webglcontextrestored',()=>{frames=9;frameLoop.setBlocked('context',false);});
const observer=new ResizeObserver(resize);observer.observe(stage);resize();restart();
function renderFixture(){
 const reduced=$('reduced').checked,center=WORLD/2;
 camera.position.set(center+Math.sin(fixture.angle)*108,76,center+Math.cos(fixture.angle)*108);camera.lookAt(center,23,center);
 if(fixtureDirty||fixtureReduced!==reduced){
  clearMap(actors);playerMutation.reset();player.limbRig.reset();presentationState=null;
  player.root.visible=fixture.kind==='player';player.root.position.set(center,0,center);
  let actor=player;
  if(fixture.kind!=='player'){actor=creaturePool.acquire(fixture.kind);actors.set(1,actor);actor.root.position.set(center,0,center);actor.warning.root.visible=false;}
  for(const f of fixtureFrames(fixture)){
   const visual=fixture.kind==='player'?samplePlayerPresentation(presentationState,{progression:f.progression,cues:f.cues,heading:0,time:f.time,dt:f.dt,reduced,defeated:f.defeated,runPhase:f.victory?'victory':undefined,runOutcome:f.victory?'victory':undefined}):null;
   if(visual)presentationState=visual.state;
   const quiet=visual?.death.active||visual?.terminal.active;
   const cues=quiet?{...f.cues,spitCharge:0,spitRelease:0,slapCharge:0,slapReach:0,bubbleCharge:0,bubbleRelease:0,electricCharge:0,electricRelease:0}:f.cues;
   poseCreature(actor,f.time,fixture.kind==='player'?0:1,0,false,f.progression,cues,reduced,f.act,null,visual,{hp:20,maxHp:100,boss:fixture.boss});
  }
  fixtureDirty=false;fixtureReduced=reduced;
 }
 renderer.render(scene,camera);
 status.textContent='Fixture '+fixture.name+' · '+fixture.pose+' · '+fixture.time.toFixed(2)+'s · '+renderer.info.render.calls+' draw calls · '+renderer.info.render.triangles+' triangles';
}
function frame(_now,dt,frameMs){
 if(fixture){renderFixture();return;}
 if(profiling)frameMetrics.record(frameMs);
 const move=input(),oldX=sim.position.x,oldY=sim.position.y;if(!sim.defeated)sim.advance(dt,move);
 camera.position.set(sim.position.x,410,sim.position.y+385);camera.lookAt(sim.position.x,0,sim.position.y);spatial.updateCamera(camera);
 const exp=sim.playerExpression,reduced=$('reduced').checked,w=weaponPose(sim,exp,reduced,rules);updateImpacts(reduced);player.gait=gaitSample(player.gait,sim.position.x,sim.position.y,sim.elapsed,'player',reduced);const moving=player.gait.moving;
 if(exp.aiming&&Math.hypot(exp.aimX,exp.aimY)>.01)heading=Math.atan2(exp.aimX,exp.aimY);else if(Math.hypot(sim.position.x-oldX,sim.position.y-oldY)>.001)heading=Math.atan2(sim.position.x-oldX,sim.position.y-oldY);
 // Three.js uses world X/Z; the Canvas sweep vector is projected, so use the actual world angle.
 if(sim.sweep){const u=Math.max(0,Math.min(1,(sim.elapsed-sim.sweep.born)/.18)),a=sim.sweep.angle+(2*u*u*(3-2*u)-1)*Math.PI/3;w.slapWorldHeading=Math.atan2(Math.cos(a),Math.sin(a));}else w.slapWorldHeading=heading;
 const playerHit=hitFor(-1,heading,reduced);
 const visual=samplePlayerPresentation(presentationState,{progression:sim.progression,cues:w,heading,time:sim.elapsed,dt,reduced,defeated:sim.defeated,fatalImpact:latestHits.get(-1),runPhase:sim.runPhase,runOutcome:sim.runResult?.outcome,id:0,gait:player.gait,bounce:(player.gait?.lift||0)*(.45+(sim.progression.speed||0)*.25),gaitRoll:(player.gait?.sway||0)*.035,hitTilt:playerHit?.tilt||0});
 presentationState=visual.state;
 const quiet=visual.death.active||visual.terminal?.active||['settlement','victory','abandoned','defeat'].includes(sim.runPhase);
 player.root.position.set(sim.position.x,0,sim.position.y);poseCreature(player,sim.elapsed,0,heading,moving,sim.progression,quiet?{spitCharge:0,spitRelease:0,slapCharge:0,slapReach:0,bubbleCharge:0,bubbleRelease:0,electricCharge:0,electricRelease:0,slapWorldHeading:visual.heading}:w,reduced,undefined,quiet?null:playerHit,visual);
 let posedCount=0,skippedCount=0;
 const live=new Set();for(const e of sim.enemies){if(e.hp<=0)continue;live.add(e.id);let o=actors.get(e.id);if(!o){o=creaturePool.acquire(creatureVisualKind(e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy',Boolean(e.boss)));actors.set(e.id,o);}o.root.position.set(e.x,0,e.y);const act=enemyAct(e,sim.elapsed,enemyRules,WORLD);o.root.visible=!act.emerging;o.gait=gaitSample(o.gait,e.x,e.y,sim.elapsed,act.kind,reduced);updateWarning(o.warning,e,act.warning);if(!spatial.shouldPose(o.visualKind||o.kind,e.x,e.y)){spatial.skip(o);skippedCount++;continue;}if(spatial.consumeStale(o))o.enemyPoseState=null;posedCount++;const face=act.heading??Math.atan2(sim.position.x-e.x,sim.position.y-e.y);poseCreature(o,sim.elapsed,e.id,face,o.gait.moving,{}, {},reduced,act,hitFor(e.id,face,reduced),null,{hp:e.hp,maxHp:e.maxHp??(e.boss?sim.bossEncounter?.maxHp:undefined),boss:e.boss?sim.bossEncounter:undefined});}
 for(const [id,o] of actors)if(!live.has(id)){removeActor(o);actors.delete(id);}updateCorpses(reduced);
 // Presentation-only batches; gameplay arrays remain authoritative.
 const visibleItems=shotBatch.sync(sim.shots,itemVisibility)+hostileBatch.sync(sim.hostileShots,itemVisibility)+bubbleBatch.sync(sim.bubbles,itemVisibility)+pickupBatch.sync(sim.pickups,itemVisibility);
 const totalItems=sim.shots.length+sim.hostileShots.length+sim.bubbles.length+sim.pickups.length;
 sweep.visible=!!sim.sweep;if(sim.sweep){sweep.position.set(sim.sweep.x,.4,sim.sweep.y);sweep.rotation.set(-Math.PI/2,0,-sim.sweep.angle);}
 const points=sim.arc?.points||sim.bursts.find(b=>b.chain?.length>1)?.chain||[];const count=Math.min(32,points.length);for(let i=0;i<count;i++){arcPositions[i*3]=points[i].x;arcPositions[i*3+1]=16;arcPositions[i*3+2]=points[i].y;}arcGeo.attributes.position.needsUpdate=true;arcGeo.setDrawRange(0,count);electricArc.visible=count>1;
 const nextRatio=adaptive.sample(frameMs,!sim.paused&&!sim.defeated);if(nextRatio!==null){renderer.setPixelRatio(nextRatio);frameMetrics.reset();frames=9;}
 renderer.render(scene,camera);upgrades();
 if(++frames%10===0||sim.defeated){const stats=profiling?frameMetrics.snapshot():null,poolStats=profiling?creaturePool.snapshot():null;status.textContent=(sim.defeated?'Defeated · Restart to retry · ':'')+'HP '+Math.ceil(sim.hp)+' · Kills '+sim.kills+' · '+sim.elapsed.toFixed(1)+'s · '+renderer.info.render.calls+' draw calls'+(stats?' · '+stats.fps.toFixed(1)+' FPS · p95 '+stats.p95Ms.toFixed(1)+' ms · '+renderer.info.render.triangles+' triangles':'')+(poolStats?' · Rigs '+poolStats.created+' new / '+poolStats.reused+' reused / '+poolStats.idle+' idle':'')+(profiling&&spatialEnabled?' · Posed '+posedCount+' / skipped '+skippedCount+' · Items '+visibleItems+'/'+totalItems:'')+(profiling?' · DPR '+adaptive.ratio.toFixed(2)+' ('+resolution.mode+(resolution.mode==='adaptive'?' / '+resolution.targetFps+' FPS target':'')+')':'');}
}
