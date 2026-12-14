import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {BridgeboundRun} from '../../../src/core/bridgebound.ts';
import {createReforgedPresentation,advanceReforgedPresentation} from '../../../src/core/g18-presentation-contract.mjs';
import {createReforgedKnightDriver,KNIGHT_CLIPS} from './animation/bridgebound-reforged-knight.mjs';
const assert=(x,m)=>{if(!x)throw Error(m);};
const same=(a,b,m)=>assert(JSON.stringify(a)===JSON.stringify(b),m);
const bytes=await (await fetch('/g18-b-local/Knight.glb')).arrayBuffer();
const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
assert(digest==='60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168','source hash');
const gltf=await new GLTFLoader().parseAsync(bytes,'');
assert(gltf.animations.length===76,'actual clip inventory');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(720,480);document.body.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x1b2332);
scene.add(new THREE.HemisphereLight(0xe3efff,0x51432b,2.4));
const light=new THREE.DirectionalLight(0xffe3b9,3);light.position.set(3,6,4);scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.MeshStandardMaterial({color:0x45434a}));floor.rotation.x=-Math.PI/2;scene.add(floor);
const camera=new THREE.PerspectiveCamera(38,720/480,.1,100);camera.position.set(3.3,2.4,4.8);camera.lookAt(0,.85,0);
const props=new Set(['1H_Sword_Offhand','Badge_Shield','Rectangle_Shield','Round_Shield','Spike_Shield','1H_Sword','2H_Sword']);
function lease(){const root=clone(gltf.scene);root.traverse(o=>{if(props.has(o.name))o.visible=false;});return {root,mixer:new THREE.AnimationMixer(root),clips:new Map(gltf.animations.map(c=>[c.name,c]))};}
const make=(weapon)=>{const g=weapon==='warGauntlets';return new BridgeboundRun('g18-b-'+weapon,0,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced');};
function intent(s,i){
 const g=s.weaponId==='warGauntlets',skill=g?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available)):s.weaponSkills?.find(k=>k.available)?.id;
 return {autoEngage:i>=240,...(i<240?{movement:[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}][Math.floor(i/60)]}:{}),
 ...(skill?(g?{purchase:{runId:s.runId,skillId:skill}}:{weaponPurchase:{runId:s.runId,skillId:skill}}):{}),...(g&&s.attunementAvailable?{attune:{runId:s.runId,element:'fire'}}:{}),...(s.weaponSpecialization?.available?{specialize:{runId:s.runId,specialization:'resolve'}}:{})};
}
function bones(root){const result=[];root.traverse(o=>{if(o.isBone)result.push(o);});return result;}
function pose(b){return b.map(o=>[...o.position.toArray(),...o.quaternion.toArray()]);}
const capture=()=>renderer.domElement.toDataURL('image/png');
window.g18BReview=async weapon=>{
 const a=lease(),b=lease(),bs=bones(a.root),other=bones(b.root);
 assert(bs.length===41&&other.length===41&&bs[0]!==other[0],'independent skeletons');
 const restOther=pose(other),rootBone=bs.find(x=>x.name==='root');assert(rootBone,'root bone');
 const rootPose=pose([rootBone]);scene.add(a.root);
 const driver=createReforgedKnightDriver(a),run=make(weapon),control=make(weapon);
 let s=run.snapshot(),frame=createReforgedPresentation(s),hits=0,windows=new Set(),used=new Set(),contactClips=new Set(),contacts=0,changed=0,lastPose=null,images={},fps=0,clawOverlays=new Set(),secondary=0,checkpoints=[];
 driver.step({frame});let begin=performance.now();
 for(let i=0;i<18000;i++){
  const input=intent(s,i),events=run.step(input),expected=control.step(input);s=run.snapshot();
  same(events,expected,'event parity');same(s,control.snapshot(),'snapshot parity');frame=advanceReforgedPresentation(frame,s,events);
  const state=driver.step({frame,facing:{x:1,y:0}});assert(state,'pose state');
  used.add(state.clip);assert(Math.abs(Object.values(state.weights).reduce((a,b)=>a+b,0)-1)<1e-6,'weight normalization');
  if(frame.hero.attack&&frame.tick===frame.hero.attack.contactTick){
   assert(state.contact&&state.attackId===frame.hero.attack.id&&state.windowId===frame.hero.attack.windowId,'contact clock mismatch');
   contacts++;windows.add(state.windowId);contactClips.add(state.clip);
   if(weapon==='claws'){assert(state.overlay&&Math.abs(state.weights[state.overlay.clip]-.38)<1e-6,'claw contact blend');clawOverlays.add(state.overlay.clip);}
   if(!images[state.clip]){renderer.render(scene,camera);images[state.clip]=capture();}
  }
  const positives=frame.receipts.filter(e=>e.sourceId===0&&e.positiveImpact);
  hits+=positives.length;
  const perWindow=new Map();for(const e of positives){const key=e.attackId+':'+e.windowId;perWindow.set(key,(perWindow.get(key)??0)+1);}
  for(const count of perWindow.values())secondary+=Math.max(0,count-1);
  if([3600,7200,18000].includes(s.tick))checkpoints.push({tick:s.tick,hp:s.player.hp,xp:s.xp,hits,secondary});
  if(i%12===0){const p=JSON.stringify(pose(bs));if(lastPose&&p!==lastPose)changed++;lastPose=p;assert(pose(bs).flat().every(Number.isFinite),'nonfinite skeleton');}
  if(i<720&&i%2===0){
   renderer.render(scene,camera);fps++;
   // Replay the actual natural first 12 active seconds at real-time speed.
   const target=begin+(i+1)*1000/60;
   await new Promise(resolve=>{const f=()=>performance.now()>=target?resolve():requestAnimationFrame(f);requestAnimationFrame(f);});
  }
  if(i===300){const p=pose(bs);assert(driver.step({frame})===state,'same tick idempotent');same(pose(bs),p,'same tick changed bone');}
 }
 assert(hits>0&&contacts>0&&changed>10,'no real combat/motion');
 assert(used.has(KNIGHT_CLIPS.run)||used.has(KNIGHT_CLIPS.walk)||used.has(KNIGHT_CLIPS.left)||used.has(KNIGHT_CLIPS.right),'no locomotion');
 assert(contactClips.has(weapon==='warGauntlets'?KNIGHT_CLIPS.punchR:weapon==='dualBlades'?KNIGHT_CLIPS.cross:KNIGHT_CLIPS.rake),'expected identity missing');
 if(weapon==='dualBlades'){assert(contactClips.has(KNIGHT_CLIPS.chop)&&contactClips.has(KNIGHT_CLIPS.cross),'both dual choreographies required');assert(secondary>0,'actual secondary target receipt required');}
 if(weapon==='claws')assert(clawOverlays.has(KNIGHT_CLIPS.punchR)&&clawOverlays.has(KNIGHT_CLIPS.punchL),'both claw blend variants required');
 same(pose(other),restOther,'clone cross-talk');same(pose([rootBone]),rootPose,'root transform changed');
 renderer.render(scene,camera);assert(renderer.info.render.calls>0,'no WebGL draws');images.final=capture();
 window.g18BImages=images;
 const result={weapon,ticks:s.tick,hp:s.player.hp,xp:s.xp,hits,contacts,windows:[...windows],used:[...used],contactClips:[...contactClips],clawOverlays:[...clawOverlays],secondary,checkpoints,changed,displayedFrames:fps,webgl2:renderer.capabilities.isWebGL2,elapsedMs:performance.now()-begin};
 driver.dispose();a.mixer.uncacheRoot(a.root);scene.remove(a.root);return result;
};
window.g18BReady=true;
