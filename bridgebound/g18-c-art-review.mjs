// C visual evidence only, not B timing or D live host acceptance.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {createReforgedCrossing} from './world-pins/g18-reforged-crossing.mjs';
import {createThreeStarterReview} from './g16-three-starter.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const render=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});render.setSize(960,540);document.body.append(render.domElement);
const camera=new THREE.PerspectiveCamera(40,960/540,1,3000);
function scene(){const s=new THREE.Scene();s.background=new THREE.Color(0x1b232d);s.fog=new THREE.FogExp2(0x1b232d,.0017);s.add(new THREE.HemisphereLight(0xd5eaff,0x514039,2.1));const key=new THREE.DirectionalLight(0xffe4c4,2.6);key.position.set(100,180,60);s.add(key);return s;}
const weapons={warGauntlets:'Unarmed_Melee_Attack_Punch_A',dualBlades:'Dualwield_Melee_Attack_Slice',claws:'1H_Melee_Attack_Slice_Diagonal'};
function draw(s){render.render(s,camera);return render.domElement.toDataURL('image/png');}
window.g18CReview=async()=>{
 const url=new URL('./g18-local-assets/Knight.glb',import.meta.url),response=await fetch(url);assert(response.ok,'GLB unavailable');const bytes=await response.arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 assert(sha==='60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168','source digest');
 const gltf=await new GLTFLoader().parseAsync(bytes,''),images={},reports=[];
 for(const [weaponId,clipName] of Object.entries(weapons)){
  const baseline=scene(),host=createThreeStarterReview(THREE,baseline,{weaponId,profile:'g17OpenCrossing',runId:'g18-c-art-'+weaponId,seed:0});
  const snap=host.snapshot(),fallback=baseline.getObjectByName('bridgebound-warrior');assert(fallback,'G17 reference body missing');
  const f=feelFirstCamera(null,snap,camera.aspect,snap.bounds,'default');camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);
  images[weaponId+'-g17']=draw(baseline);
  const s=scene(),world=createReforgedCrossing(s,snap.bounds,snap.g16.anchors),root=clone(gltf.scene),art=decorateReforgedKnight(root,fallback,weaponId),holder=new THREE.Group();
  holder.position.copy(fallback.position);holder.quaternion.copy(fallback.quaternion);holder.add(root);s.add(holder);
  const mixer=new THREE.AnimationMixer(root),clip=gltf.animations.find(c=>c.name===clipName);assert(clip,'missing '+clipName);
  const bone=root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('upperarm.r'));assert(bone,'missing animated arm');mixer.clipAction(clip).play();
  let motion=0,frames=0,prior=null,first=null;
  for(let i=0;i<60;i++){mixer.setTime(clip.duration*i/60);root.updateWorldMatrix(true,true);if(prior)motion+=bone.quaternion.angleTo(prior);prior=bone.quaternion.clone();
   if(i%3===0){const img=draw(s);if(i===0)first=img;if(i===30)images[weaponId+'-g18-mid']=img;frames++;await new Promise(requestAnimationFrame);}}
  assert(motion>1e-4,'no source skeletal motion');assert(first!==images[weaponId+'-g18-mid'],'no image change');
  const stats=art.diagnostics(),worldStats=world.diagnostics();assert(stats.stockPropsHidden&&stats.weaponMeshes>=6,'art inventory');assert(worldStats.area===151200&&worldStats.anchors===6,'world geometry');assert(render.info.render.calls>0,'no actual WebGL calls');
  reports.push({weaponId,clip:clipName,clipSeconds:clip.duration,motion,frames,art:stats,world:worldStats,drawCalls:render.info.render.calls});
  mixer.stopAllAction();mixer.uncacheRoot(root);art.dispose();art.dispose();assert(art.diagnostics().disposed,'art disposal');holder.removeFromParent();root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});world.dispose();world.dispose();host.dispose();
 }
 const resources={geometries:new Set(),materials:new Set(),textures:new Set(),skeletons:new Set()};gltf.scene.traverse(o=>{if(o.geometry)resources.geometries.add(o.geometry);if(o.skeleton)resources.skeletons.add(o.skeleton);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){resources.materials.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.textures.add(v);}});for(const set of Object.values(resources))for(const r of set)r.dispose();
 render.dispose();window.g18CImages=images;return {sha256:sha,webgl2:render.capabilities.isWebGL2,reports,scope:'matched initial camera and actual skinned clip art review; not live combat or B timing acceptance'};
};