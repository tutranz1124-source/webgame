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
 // Rapid resume while outgoing gait still contributes must not jump to zero.
 let rapid=restart;for(let tick=1;tick<=12;tick++)rapid=step(moving(tick,forward));
 const brake=step(moving(13,still,0));
 const resume=step(moving(14,left));
 const priorPhase=brake.gaitSamples[KNIGHT_CLIPS.run];
 assert(priorPhase>0&&delta(priorPhase,resume.stridePhase)>0&&delta(priorPhase,resume.stridePhase)<.1,'rapid resume reset the stride phase');
 assert(shared(resume),'rapid resume broke shared gait phase');
 const brakeAgain=step(moving(15,still,0));
 const interrupted=moving(16,still,0);
 interrupted.receipts=[{positiveImpact:true,targetId:interrupted.hero.id,sourcePosition:{x:0,y:-1},targetPosition:{x:0,y:0}}];
 const hurtFade=step(interrupted),continued=step(moving(17,still,0));
 assert(hurtFade.mode==='hurt'&&hurtFade.weights[KNIGHT_CLIPS.left]>0,'hurt did not interrupt outgoing gait');
 assert(delta(brakeAgain.gaitSamples[KNIGHT_CLIPS.left],hurtFade.gaitSamples[KNIGHT_CLIPS.left])>0&&delta(hurtFade.gaitSamples[KNIGHT_CLIPS.left],continued.gaitSamples[KNIGHT_CLIPS.left])>0,'interrupted outgoing gait froze');
 // Once settled, a genuinely new locomotion cycle starts at zero.
 for(let tick=18;tick<=40;tick++)step(moving(tick,still,0));
 const fresh=step(moving(41,forward));assert(fresh.stridePhase===0,'settled gait incorrectly retained old phase');
 same(pose([root]),rootBefore,'transition root transform changed');
 driver.dispose();driver.dispose();l.mixer.uncacheRoot(l.root);
 return {switchPhase:switched.stridePhase,nextPhase:later.stridePhase,stopPhase:stopped.gaitSamples[KNIGHT_CLIPS.left],hurt: hurt.clip,terminal:terminal.clip,reset:true,rapidResume:{before:priorPhase,after:resume.stridePhase,interrupted:hurtFade.gaitSamples[KNIGHT_CLIPS.left],continued:continued.gaitSamples[KNIGHT_CLIPS.left],fresh:fresh.stridePhase}};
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
// Reproduce A's seed-5 legal manual/Fury terminal fixture using the frozen
// core. The visual clock below has no reference to the run or its events.
function terminalReview(weapon,images){
 const g=weapon==='warGauntlets',makeTerminal=()=>new BridgeboundRun('g18-a-terminal-'+weapon,5,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','manual');
 const run=makeTerminal(),control=makeTerminal(),l=lease(),driver=createReforgedKnightDriver(l),b=bones(l.root);
 const root=b.find(x=>x.name==='root'),rootBefore=pose([root]);
 let snapshot=run.snapshot(),frame=createReforgedPresentation(snapshot),fatal=0,defeats=0,hits=0,blessings=0,interrupts=0;
 const step=()=>driver.step({frame,animateTerminal:true});
 step();assert(driver.sampleTerminal({elapsedSeconds:1})===driver.diagnostics(),'terminal sample before defeat changed live state');
 const accept=input=>{
  const events=run.step(input),expected=control.step(input);snapshot=run.snapshot();
  same(events,expected,'terminal raw event parity');same(snapshot,control.snapshot(),'terminal snapshot parity');
  frame=advanceReforgedPresentation(frame,snapshot,events);
  return events;
 };
 scene.add(l.root);
 for(let i=0;i<18000&&snapshot.status==='running';i++){
  const offer=snapshot.g16.blessings.offer,input={autoEngage:false,...(i<480?{movement:[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}][Math.floor(i/120)]}:{}),...(offer?{blessing:{runId:snapshot.runId,sequence:offer.sequence,choice:'fury'}}:{})};
  const events=accept(input);step();
  hits+=frame.receipts.filter(e=>e.positiveImpact).length;fatal+=frame.receipts.filter(e=>e.targetId===0&&e.positiveImpact&&e.result==='fatal').length;
  defeats+=frame.terminal.filter(e=>e.kind==='defeat').length;blessings+=events.filter(e=>e.kind==='blessingChosen').length;interrupts+=frame.interruptions.length;
  if(i===900||i===3000){run.setPaused(true);control.setPaused(true);accept({autoEngage:true});step();run.setPaused(false);control.setPaused(false);}
 }
 assert(snapshot.status==='defeat'&&frame.hero.hp===0&&fatal===1&&defeats===1,'natural fatal stream');
 const expected={warGauntlets:[2537,42,1,1,219],dualBlades:[4862,81,3,0,394],claws:[5074,84,3,0,417]}[weapon];
 same([frame.tick,hits,blessings,interrupts,frame.cursor],expected,'A legal terminal trace changed');
 const finalFrame=frame,tick=frame.tick,cursor=frame.cursor,snapshotBefore=JSON.stringify(snapshot);
 const start=driver.diagnostics(),duration=start.terminal.durationSeconds,p0=pose(b);
 assert(start.mode==='death'&&start.normalizedTime===0&&!start.terminal.complete&&duration>0,'terminal did not begin at zero');
 assert(!start.contact&&start.attackId===null&&start.tick===tick,'terminal reused a contact');
 renderer.render(scene,camera);images.terminalStart=capture();
 const mid=driver.sampleTerminal({elapsedSeconds:duration*.5}),pm=pose(b);
 assert(mid.normalizedTime===.5&&mid.tick===tick&&!mid.terminal.complete&&JSON.stringify(pm)!==JSON.stringify(p0),'death motion missing');
 assert(Math.abs(Object.values(mid.weights).reduce((a,b)=>a+b,0)-1)<1e-6,'death weights not normalized');
 renderer.render(scene,camera);images.terminalMid=capture();
 assert(driver.sampleTerminal({elapsedSeconds:duration*.9,paused:true})===mid,'paused visual clock advanced');
 assert(driver.sampleTerminal({elapsedSeconds:duration*.1})===mid,'stale visual clock rewound');
 same(pose(b),pm,'paused/stale visual clock changed bones');
 for(let i=0;i<5;i++){
  run.setPaused(i%2===0);control.setPaused(i%2===0);const events=accept({autoEngage:true,movement:{x:1,y:0}});
  assert(events.length===0&&frame.tick===tick&&frame.cursor===cursor&&!frame.receipts.length&&!frame.terminal.length,'terminal repeated event');
  assert(step()===mid,'repeated terminal frame resampled death');same(pose(b),pm,'repeated terminal frame moved bones');
 }
 const end=driver.sampleTerminal({elapsedSeconds:duration+10}),p1=pose(b);
 assert(end.normalizedTime===1&&end.terminal.complete&&end.weights[KNIGHT_CLIPS.death]===1&&JSON.stringify(p1)!==JSON.stringify(pm),'death final pose');
 assert(driver.sampleTerminal({elapsedSeconds:duration+100})===end,'completed death resampled');
 assert(p1.flat().every(Number.isFinite),'death nonfinite');
 same(pose([root]),rootBefore,'terminal changed root transform');
 assert(JSON.stringify(run.snapshot())===snapshotBefore,'terminal playback changed authoritative snapshot');
 renderer.render(scene,camera);images.terminalFinal=capture();
 scene.remove(l.root);
 const reduced=lease(),rd=createReforgedKnightDriver(reduced);rd.step({frame:finalFrame,animateTerminal:true});
 const snap=rd.sampleTerminal({elapsedSeconds:0,reducedMotion:true});
 assert(snap.terminal.complete&&snap.normalizedTime===1,'reduced-motion final pose');
 const reducedPose=pose(bones(reduced.root));
 assert(p1.every((row,i)=>row.every((v,j)=>Math.abs(v-reducedPose[i][j])<1e-5)),'reduced-motion pose differs');
 rd.dispose();reduced.mixer.uncacheRoot(reduced.root);
 driver.reset();frame=createReforgedPresentation(makeTerminal().snapshot());const restart=step();
 assert(restart.tick===0&&restart.mode==='loop'&&!restart.terminal,'same-ID restart leaked terminal state');
 assert(driver.sampleTerminal({elapsedSeconds:duration})===restart,'reset retained terminal clock');
 driver.dispose();driver.dispose();l.mixer.uncacheRoot(l.root);
 let rejected=false;try{driver.sampleTerminal({elapsedSeconds:1});}catch{rejected=true;}assert(rejected,'disposed terminal sample accepted');
 return {tick,cursor,hits,blessings,interrupts,fatal,defeats,durationSeconds:duration,mid:mid.normalizedTime,final:end.normalizedTime,reducedMotion:true,restart:true};
}
// Isolated B/C matched-art diagnostic. The review workflow supplies C's exact
// accepted art blob; ordinary B-only review remains independent of C files.
// World-space measurements use unit body height, not a fabricated host scale.
async function geometryReview(weapon){
 const artPath='/experiments/three-lab/creature/g18-reforged-knight-art.mjs';
 const {decorateReforgedKnight}=await import(/* @vite-ignore */ artPath);
 const l=lease(),control=lease(),fallback=new THREE.Group(),g=new THREE.BoxGeometry(.5,1,.5),m=new THREE.MeshBasicMaterial(),proxy=new THREE.Mesh(g,m);
 proxy.position.y=.5;fallback.add(proxy);
 let art,driver,controlArt,controlDriver;
 try{
  art=decorateReforgedKnight(l.root,fallback,weapon);controlArt=decorateReforgedKnight(control.root,fallback,weapon);
  const actor=new THREE.Group(),controlActor=new THREE.Group();actor.add(l.root);controlActor.add(control.root);
  driver=createReforgedKnightDriver(l);controlDriver=createReforgedKnightDriver(control,{grounding:false});
  const rest=l.root.position.clone(),controlRest=control.root.position.clone(),liveBones=bones(l.root),controlBones=bones(control.root);
  const named=name=>THREE.PropertyBinding.sanitizeNodeName(name);
  const find=name=>{const x=l.root.getObjectByName(named(name));assert(x?.isBone,'missing geometry-review bone '+name);return x;};
  const sides=['l','r'].map((side,i)=>{
   const slot=find('handslot.'+side),hand=find('hand.'+side);
   const attachment=l.root.getObjectByName('reforged-'+weapon+'-'+(i?'right':'left'));
   assert(attachment?.parent===slot,'weapon not parented to actual socket');
   return {slot,hand,attachment,foot:find('foot.'+side),toe:find('toes.'+side),local:attachment.matrix.clone()};
  });
  const bounds=new THREE.Box3(),v=new THREE.Vector3(),world=o=>o.getWorldPosition(new THREE.Vector3());
  const metrics={samples:0,contacts:0,groundMin:Infinity,groundMax:-Infinity,footMin:Infinity,footMax:-Infinity,gripDistanceMin:Infinity,gripDistanceMax:-Infinity,maxSocketError:0,maxGripLocalError:0,byClip:{},support:{samples:0,corrected:0,rawMin:Infinity,residualMin:Infinity,maxLift:0,capped:0,maxPoseError:0,maxProjectionError:0}};
  function measure(state){
   actor.updateMatrixWorld(true);controlActor.updateMatrixWorld(true);
   const support=state.grounding,stats=metrics.support;
   assert(support&&support.sampleCount>0,'missing actual sole selection');
   stats.samples++;stats.corrected+=Number(support.lift>0);stats.rawMin=Math.min(stats.rawMin,support.rawSoleY);stats.residualMin=Math.min(stats.residualMin,support.correctedSoleY);stats.maxLift=Math.max(stats.maxLift,support.lift);stats.capped+=Number(support.capped);
   assert(support.lift>=0&&support.lift<=.06+1e-8,'support lift outside cap');
   if(support.rawSoleY>=0)assert(support.lift===0,'authored airborne clearance changed');
   const a=pose(liveBones),b=pose(controlBones);
   stats.maxPoseError=Math.max(stats.maxPoseError,...a.flatMap((row,i)=>row.map((x,j)=>Math.abs(x-b[i][j]))));
   stats.maxProjectionError=Math.max(stats.maxProjectionError,Math.abs(l.root.position.x-rest.x),Math.abs(l.root.position.z-rest.z),Math.abs(control.root.position.y-controlRest.y),Math.abs(l.root.position.y-rest.y-support.liftLocal));
   bounds.makeEmpty();
   l.root.traverseVisible(o=>{if(!o.isSkinnedMesh)return;o.computeBoundingBox();bounds.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));});
   assert(!bounds.isEmpty()&&Number.isFinite(bounds.min.y),'invalid skinned body bounds');
   const bucket=metrics.byClip[state.clip]??={samples:0,groundMin:Infinity,groundMax:-Infinity};
   bucket.samples++;bucket.groundMin=Math.min(bucket.groundMin,bounds.min.y);bucket.groundMax=Math.max(bucket.groundMax,bounds.min.y);
   metrics.samples++;metrics.contacts+=Number(state.contact);metrics.groundMin=Math.min(metrics.groundMin,bounds.min.y);metrics.groundMax=Math.max(metrics.groundMax,bounds.min.y);
   for(const {slot,hand,attachment,foot,toe,local} of sides){
    const p=world(slot),q=world(attachment),h=world(hand),f=world(foot),t=world(toe);
    assert([p,q,h,f,t].every(x=>x.toArray().every(Number.isFinite)),'nonfinite grip/foot world pose');
    assert(attachment.parent===slot,'weapon detached during animation');
    metrics.maxSocketError=Math.max(metrics.maxSocketError,p.distanceTo(q));
    metrics.maxGripLocalError=Math.max(metrics.maxGripLocalError,...local.elements.map((x,i)=>Math.abs(x-attachment.matrix.elements[i])));
    const d=p.distanceTo(h);
    metrics.gripDistanceMin=Math.min(metrics.gripDistanceMin,d);metrics.gripDistanceMax=Math.max(metrics.gripDistanceMax,d);
    metrics.footMin=Math.min(metrics.footMin,f.y,t.y);metrics.footMax=Math.max(metrics.footMax,f.y,t.y);
   }
  }
  // Actual frozen core actions, including directional movement and purchases.
  const run=make(weapon);let s=run.snapshot(),frame=createReforgedPresentation(s);
  actor.updateMatrixWorld(true);for(const side of sides){side.attachment.updateMatrix();side.local.copy(side.attachment.matrix);}
  controlDriver.step({frame,facing:{x:1,y:0}});measure(driver.step({frame,facing:{x:1,y:0}}));
  // Paired CPU-only cost: exclude core, diagnostic bounds and rendering.
  // Alternate order to limit warm-cache bias; discard 600 warmup ticks.
  // Aggregate 60 samples to reduce browser timer quantization.
  const costBlocks=[];let costOn=0,costOff=0,costN=0;
  const facing={x:1,y:0};
  function timedStep(d){
   const t=performance.now(),state=d.step({frame,facing});
   return {state,ms:performance.now()-t};
  }
  for(let i=0;i<7200;i++){
   const events=run.step(intent(s,i));s=run.snapshot();frame=advanceReforgedPresentation(frame,s,events);
   let on,off;
   if(i%2===0){on=timedStep(driver);off=timedStep(controlDriver);}
   else{off=timedStep(controlDriver);on=timedStep(driver);}
   const state=on.state,baseline=off.state;
   if(i>=600){
    costOn+=on.ms;costOff+=off.ms;costN++;
    if(costN===60){costBlocks.push({on:costOn/60,off:costOff/60,delta:(costOn-costOff)/60});costOn=0;costOff=0;costN=0;}
   }
   assert(state.clip===baseline.clip&&state.contact===baseline.contact&&state.attackId===baseline.attackId&&state.windowId===baseline.windowId&&state.normalizedTime===baseline.normalizedTime,'support changed attack sampling');
   // Every actual release plus deterministic cadence; no fake contact events.
   if(state.contact||i%12===0)measure(state);
  }
  assert(metrics.contacts>0&&metrics.samples>250,'insufficient actual grip/grounding coverage');
  assert(metrics.maxSocketError<1e-6&&metrics.maxGripLocalError<1e-8,'socket attachment moved relative to parent');
  assert(Object.values(metrics).filter(x=>typeof x==='number').every(Number.isFinite),'nonfinite geometry metrics');
  assert(metrics.support.corrected>0&&metrics.support.rawMin<-.01,'expected measured penetration missing');
  assert(metrics.support.residualMin>=-.002&&metrics.support.capped===0,'measured sole penetration not corrected');
  assert(metrics.support.maxPoseError<1e-7&&metrics.support.maxProjectionError<1e-7,'grounding modified local pose or placement '+JSON.stringify(metrics.support));
  driver.reset();assert(l.root.position.distanceTo(rest)<1e-8,'reset retained support lift');
  driver.dispose();assert(l.root.position.distanceTo(rest)<1e-8,'dispose retained support lift');
  assert(costBlocks.length===110&&costN===0,'incomplete paired CPU blocks');
  const percentile=(key,p)=>{
   const sorted=costBlocks.map(block=>block[key]).sort((a,b)=>a-b);
   return sorted[Math.min(sorted.length-1,Math.ceil(p*sorted.length)-1)];
  };
  const cpuCost={warmupTicks:600,measuredTicks:6600,blockTicks:60,blocks:costBlocks.length,
   enabledMedianMs:percentile('on',.5),disabledMedianMs:percentile('off',.5),
   enabledP95Ms:percentile('on',.95),disabledP95Ms:percentile('off',.95),
   pairedDeltaMedianMs:percentile('delta',.5),pairedDeltaP95Ms:percentile('delta',.95),
   scope:'isolated driver wall time, block means; no renderer or hardware FPS'};
  assert(Object.values(cpuCost).filter(v=>typeof v==='number').every(Number.isFinite),'nonfinite CPU cost');
  return {weapon,bodyHeight:art.diagnostics().bodyHeight,...metrics,cpuCost,scope:'isolated normalized actor; bounded sole support and paired uncorrected skeleton; ground and hand distances are observations, not host acceptance'};
 }finally{driver?.dispose();controlDriver?.dispose();art?.dispose();controlArt?.dispose();l.mixer.uncacheRoot(l.root);control.mixer.uncacheRoot(control.root);g.dispose();m.dispose();}
}
window.g18BGeometryReview=geometryReview;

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
   if(weapon==='claws'){assert(state.overlay&&Math.abs(state.weights[state.overlay.clip]-(state.overlay.clip===KNIGHT_CLIPS.punchL?.82:.38))<1e-6,'claw contact blend');assert(state.overlayMask==='upper-body','Claws mask missing');if(!clawOverlays.has(state.overlay.clip))clawMasks.push(compareClawContact(a,state));clawOverlays.add(state.overlay.clip);}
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
 const transitions=transitionReview(weapon);scene.remove(a.root);
 const terminal=terminalReview(weapon,images);
 const result={weapon,transitions,terminal,ticks:s.tick,hp:s.player.hp,xp:s.xp,hits,contacts,windows:[...windows],used:[...used],contactClips:[...contactClips],clawOverlays:[...clawOverlays],clawMasks,secondary,checkpoints,changed,displayedFrames:fps,webgl2:renderer.capabilities.isWebGL2,elapsedMs:performance.now()-begin};
 driver.dispose();a.mixer.uncacheRoot(a.root);return result;
};
window.g18BReady=true;
