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
// Exercise states not guaranteed to occur in the natural paired run.
// Synthetic frames here are isolated visual inputs, never gameplay events.
function transitionReview(weapon){
 const l=lease(),driver=createReforgedKnightDriver(l),b=bones(l.root),initial=createReforgedPresentation(make(weapon).snapshot());
 const root=b.find(x=>x.name==='root'),rootBefore=pose([root]);
 const moving=(tick,velocity,speed=48,extra={})=>({...initial,tick,runId:'g18-b-transition-'+weapon,paused:false,status:'running',receipts:[],
  hero:{...initial.hero,attack:null,guarding:false,warding:false,velocity,speed,facing:{x:1,y:0}},...extra});
 const step=f=>driver.step({frame:f,facing:{x:1,y:0}});
 const forward={x:1,y:0},left={x:0,y:1},still={x:0,y:0};
 let state=step(moving(0,forward));
 for(let tick=1;tick<=12;tick++)state=step(moving(tick,forward));
 const before=state.gaitSamples[KNIGHT_CLIPS.run];
 const switched=step(moving(13,left)),later=step(moving(14,left));
 const shared=s=>Math.abs(s.gaitSamples[KNIGHT_CLIPS.run]-s.gaitSamples[KNIGHT_CLIPS.left])<1e-8;
 const delta=(a,b)=>((b-a)%1+1)%1;
 assert(switched.clip===KNIGHT_CLIPS.left&&shared(switched)&&shared(later),'outgoing and incoming gaits must share stride phase');
 assert(delta(before,switched.stridePhase)>0&&delta(switched.stridePhase,later.stridePhase)>0,'gait froze during crossfade');
 assert(switched.weights[KNIGHT_CLIPS.run]>0&&later.weights[KNIGHT_CLIPS.left]>switched.weights[KNIGHT_CLIPS.left],'direction fade weights');
 const stopped=step(moving(15,still,0)),stopping=step(moving(16,still,0));
 assert(delta(later.stridePhase,stopped.gaitSamples[KNIGHT_CLIPS.left])>0&&delta(stopped.gaitSamples[KNIGHT_CLIPS.left],stopping.gaitSamples[KNIGHT_CLIPS.left])>0,'outgoing gait froze on stop');
 const frozen=pose(b);
 assert(step({...moving(16,still,0),paused:true})===stopping,'same-tick pause changed driver');
 same(pose(b),frozen,'pause changed skeleton');
 const injury=moving(17,still,0);
 injury.receipts=[{positiveImpact:true,targetId:injury.hero.id,sourcePosition:{x:0,y:-1},targetPosition:{x:0,y:0}}];
 const hurt=step(injury);assert(hurt.mode==='hurt'&&hurt.clip===KNIGHT_CLIPS.hitB,'directional hurt pose');
 const death=moving(18,still,0);death.hero={...death.hero,hp:0};death.status='terminal';
 const terminal=step(death);assert(terminal.mode==='death'&&terminal.normalizedTime===1&&terminal.weights[KNIGHT_CLIPS.death]===1,'terminal pose');
 const finalPose=pose(b);assert(finalPose.flat().every(Number.isFinite),'terminal nonfinite');
 assert(JSON.stringify(finalPose)!==JSON.stringify(frozen),'terminal pose did not change');
 assert(step(death)===terminal,'terminal same-tick changed driver');
 same(pose(b),finalPose,'terminal pose drift');
 driver.reset();const restart=step(moving(0,forward));assert(restart.mode==='loop'&&restart.stridePhase===0,'reset leaked terminal/stride state');
 same(pose([root]),rootBefore,'transition root transform changed');
 driver.dispose();driver.dispose();l.mixer.uncacheRoot(l.root);
 return {switchPhase:switched.stridePhase,nextPhase:later.stridePhase,stopPhase:stopped.gaitSamples[KNIGHT_CLIPS.left],hurt: hurt.clip,terminal:terminal.clip,reset:true};
}
// Compare masked contact to an independently sampled, unblended rake on
// the same pinned GLB. This tests actual lower/upper bone transforms.
function compareClawContact(live,state){
 const ref=lease(),clip=ref.clips.get(KNIGHT_CLIPS.rake).clone();
 clip.tracks=clip.tracks.filter(t=>!/^root\.(position|quaternion|scale)$/.test(t.name));
 const action=ref.mixer.clipAction(clip);action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;
 action.play();action.paused=true;action.time=Math.min(clip.duration-1e-6,state.normalizedTime*clip.duration);
 ref.mixer.update(0);ref.root.updateMatrixWorld(true);
 const actual=new Map(bones(live.root).map(b=>[b.name,b])),base=new Map(bones(ref.root).map(b=>[b.name,b]));
 const named=n=>THREE.PropertyBinding.sanitizeNodeName(n);
 const lower=['hips',...['upperleg','lowerleg','foot','toes','IK-foot','IK-toe','control-foot-roll','control-heel-roll','control-toe-roll','heelIK','kneeIK'].flatMap(n=>[n+'.l',n+'.r'])];
 const upper=['chest','spine',...['upperarm','lowerarm','hand','wrist'].flatMap(n=>[n+'.l',n+'.r'])];
 function error(name){
  const x=actual.get(named(name)),y=base.get(named(name));
  assert(x&&y,'missing comparison bone '+name);
  // angleTo assumes perfectly unit quaternions; float32 tracks can yield a
  // nonzero self-angle. Compare signed-equivalent raw quaternion components.
  const q=x.quaternion.toArray(),r=y.quaternion.toArray();
  const quatError=Math.min(Math.hypot(...q.map((v,i)=>v-r[i])),Math.hypot(...q.map((v,i)=>v+r[i])));
  return Math.max(x.position.distanceTo(y.position),x.scale.distanceTo(y.scale),quatError);
 }
 const lowerError=Math.max(...lower.map(error)),upperDifference=Math.max(...upper.map(error));
 assert(lowerError<1e-5,'Claws overlay altered base local lower-body transforms '+lowerError);
 assert(upperDifference>1e-4,'Claws upper-body overlay produced no pose difference');
 action.stop();ref.mixer.uncacheClip(clip);ref.mixer.uncacheRoot(ref.root);
 return {overlay:state.overlay.clip,lowerBones:lower.length,lowerError,upperDifference};
}
window.g18BReview=async weapon=>{
 const a=lease(),b=lease(),bs=bones(a.root),other=bones(b.root);
 assert(bs.length===41&&other.length===41&&bs[0]!==other[0],'independent skeletons');
 const restOther=pose(other),rootBone=bs.find(x=>x.name==='root');assert(rootBone,'root bone');
 const rootPose=pose([rootBone]);scene.add(a.root);
 const driver=createReforgedKnightDriver(a),run=make(weapon),control=make(weapon);
 let s=run.snapshot(),frame=createReforgedPresentation(s),hits=0,windows=new Set(),used=new Set(),contactClips=new Set(),contacts=0,changed=0,lastPose=null,images={},fps=0,clawOverlays=new Set(),clawMasks=[],secondary=0,checkpoints=[];
 driver.step({frame});let begin=performance.now();
 for(let i=0;i<18000;i++){
  const input=intent(s,i),events=run.step(input),expected=control.step(input);s=run.snapshot();
  same(events,expected,'event parity');same(s,control.snapshot(),'snapshot parity');frame=advanceReforgedPresentation(frame,s,events);
  const state=driver.step({frame,facing:{x:1,y:0}});assert(state,'pose state');
  used.add(state.clip);assert(Math.abs(Object.values(state.weights).reduce((a,b)=>a+b,0)-1)<1e-6,'weight normalization');
  if(frame.hero.attack&&frame.tick===frame.hero.attack.contactTick){
   assert(state.contact&&state.attackId===frame.hero.attack.id&&state.windowId===frame.hero.attack.windowId,'contact clock mismatch');
   contacts++;windows.add(state.windowId);contactClips.add(state.clip);
   if(weapon==='claws'){assert(state.overlay&&Math.abs(state.weights[state.overlay.clip]-.38)<1e-6,'claw contact blend');assert(state.overlayMask==='upper-body','Claws mask missing');if(!clawOverlays.has(state.overlay.clip))clawMasks.push(compareClawContact(a,state));clawOverlays.add(state.overlay.clip);}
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
 const transitions=transitionReview(weapon);
 const result={weapon,transitions,ticks:s.tick,hp:s.player.hp,xp:s.xp,hits,contacts,windows:[...windows],used:[...used],contactClips:[...contactClips],clawOverlays:[...clawOverlays],clawMasks,secondary,checkpoints,changed,displayedFrames:fps,webgl2:renderer.capabilities.isWebGL2,elapsedMs:performance.now()-begin};
 driver.dispose();a.mixer.uncacheRoot(a.root);scene.remove(a.root);return result;
};
window.g18BReady=true;
