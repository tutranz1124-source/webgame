// Integrated G18 exact-owner acceptance. Legacy helpers are only for fallback regression.
import * as THREE from 'three';
import {createPinnedKnightCache} from './g18-knight-cache.mjs';
import {createSkinnedHeroDecorator} from './g18-skinned-hero.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {buildReforgedHostFrame} from '../src/core/g18-presentation-host.mjs';
import {createReforgedKnightDriver} from '../experiments/three-lab/creature/animation/bridgebound-reforged-knight.mjs';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {reforgedHostOptions} from './g18-reforged-host.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
const assert=(v,m)=>{if(!v)throw Error(m);};
assert.equal=(actual,expected,message)=>assert(Object.is(actual,expected),message??`expected ${String(expected)}, received ${String(actual)}`);
assert.ok=(value,message)=>assert(value,message);
const same=(a,b,m)=>assert(JSON.stringify(a)===JSON.stringify(b),m);
const cache=createPinnedKnightCache({url:new URL('./g18-local-assets/Knight.glb',import.meta.url)});
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(640,360);document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(40,640/360,1,3000);
let activeHost=null,activeScene=null;
function makeDriver(lease){
 const clip=lease.clips.get('Idle');assert(clip,'Idle missing');
 lease.mixer.clipAction(clip).play();
 return {step({snapshot}){lease.mixer.setTime((snapshot.tick/60)%clip.duration);},reset(){lease.mixer.setTime(0);},dispose(){lease.mixer.stopAllAction();}};
}
function normalize(root,fallback){
 fallback.updateWorldMatrix(true,true);root.updateWorldMatrix(true,true);
 const old=new THREE.Box3().setFromObject(fallback),now=new THREE.Box3().setFromObject(root);
 const h=old.max.y-old.min.y,n=now.max.y-now.min.y;assert(h>0&&n>0,'nonfinite model bounds');
 root.scale.multiplyScalar(h/n);root.updateWorldMatrix(true,true);
 const b=new THREE.Box3().setFromObject(root);root.position.y-=b.min.y;
}
const candidate=reforgedHostOptions(cache);
function sceneFor(){const s=new THREE.Scene();s.background=new THREE.Color(0x19202b);s.add(new THREE.HemisphereLight(0xd6eaff,0x574239,2.0));const light=new THREE.DirectionalLight(0xffe7ce,2.4);light.position.set(100,180,60);s.add(light);return s;}
function draw(host,scene){const s=host.snapshot(),f=feelFirstCamera(null,s,camera.aspect,s.bounds,'default');camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);renderer.render(scene,camera);}
function bone(lease){const result=lease.bones.get('upperleg.l');assert(result?.isBone,'bone missing');return result;}
function run(weaponId,hostOptions){const opts={weaponId,profile:'g17OpenCrossing',runId:'g18-d-smoke-'+weaponId,seed:0};const scene=sceneFor(),host=createThreeStarterReview(THREE,scene,{...opts,...hostOptions}),control=createG16Run(opts);return {scene,host,control};}
window.g18Smoke=async({ticks=600}={})=>{
 assert([600,18000].includes(ticks),'unsupported test duration');
 await Promise.all([cache.load(),cache.load()]);
 const a=cache.acquire(),b=cache.acquire({shareSkeletons:false});
 const aa=bone(a),bb=bone(b);assert(aa!==bb,'shared bone');
 const before=aa.quaternion.clone(),independent=bb.quaternion.clone();
 a.mixer.clipAction(a.clips.get('Running_A')).play();a.mixer.setTime(.25);
 assert(aa.quaternion.angleTo(before)>1e-4,'no skeletal motion');
 assert(bb.quaternion.angleTo(independent)<1e-6,'clone skeleton leaked');
 // Verify identical vertices with separate skeletons as the reference.
 b.mixer.clipAction(b.clips.get('Running_A')).play();b.mixer.setTime(.25);
 const meshes=lease=>{const rows=[];lease.root.updateMatrixWorld(true);lease.root.traverse(o=>{if(o.isSkinnedMesh)rows.push(o);});return rows;};
 const am=meshes(a),bm=meshes(b),av=new THREE.Vector3(),bv=new THREE.Vector3();
 assert(am.length===bm.length&&am.length>0,'skin mesh inventory differs');
 assert(a.skeletonStats.original===b.skeletonStats.original&&a.skeletonStats.unique<=b.skeletonStats.unique,'palette inventory mismatch');
 assert(new Set(am.map(m=>m.skeleton)).size===a.skeletonStats.unique,'incorrect shared palette count');
 assert(am.every(m=>!bm.some(n=>n.skeleton===m.skeleton)),'cross-lease palette sharing');
 let comparedVertices=0;
 for(let j=0;j<am.length;j++){const x=am[j],y=bm[j];assert(x.bindMatrix.equals(y.bindMatrix)&&x.bindMatrixInverse.equals(y.bindMatrixInverse),'changed bind matrices');const count=x.geometry.getAttribute('position').count;assert(count===y.geometry.getAttribute('position').count,'changed skin vertices');for(let i=0;i<count;i++){x.getVertexPosition(i,av);y.getVertexPosition(i,bv);assert(av.distanceTo(bv)<1e-6,'palette sharing changed skinned vertex');comparedVertices++;}}
 const paletteEvidence={...a.skeletonStats,meshes:am.length,comparedVertices};
 console.log('G18_D_SKIN_PALETTES '+JSON.stringify(paletteEvidence));
 a.release();b.release();assert(cache.diagnostics().active===0,'lease leak');
 // Exercise the D visibility boundary separately from the immutable A simulation.
 const poseRoot=new THREE.Group(),hiddenScene=sceneFor(),frameTicks=[],driverTicks=[];
 const f={root:poseRoot,step(s){poseRoot.visible=s.visible;},poseRows:()=>[],reset(){},dispose(){},diagnostics:()=>({})};
 const gated=createSkinnedHeroDecorator({cache,normalize:()=>null,createFrame:(p,s,e)=>{assert(!p||s.tick===p.tick+1,'frame gap');frameTicks.push(s.tick);return {tick:s.tick,cursor:e.length};},createDriver:()=>({step({frame}){driverTicks.push(frame.tick);},dispose(){}})})(f,hiddenScene);
 for(let i=0;i<7;i++)gated.step({tick:i,visible:i===2||i===6,status:'running',weaponId:'warGauntlets'},null,[]);
 same(frameTicks,[0,1,2,3,4,5,6],'hidden authoritative frames dropped');same(driverTicks,[2,3,4,5,6],'loaded driver skipped hidden ticks');assert(gated.diagnostics().skinned.active,'failed resume');gated.dispose();assert(cache.diagnostics().active===0,'gated lease leak');
 const fallbackResults=[];
 // Actual G17 rig restored after a mid-run B failure, after many suppressed mesh updates.
 for(const id of ['warGauntlets','dualBlades','claws']){
  const opts={weaponId:id,profile:'g17OpenCrossing',runId:'g18-fallback-'+id,seed:0},scene=sceneFor(),referenceScene=sceneFor();
  const failAt=180;
  const fail=createSkinnedHeroDecorator({cache,normalize:decorateReforgedKnight,createFrame:buildReforgedHostFrame,createDriver(lease){const d=createReforgedKnightDriver(lease);return {...d,step(args){if(args.frame.tick===failAt)throw Error('Injected driver failure');return d.step(args);}};}});
  const h=createThreeStarterReview(THREE,scene,{...opts,heroDecorator:fail}),r=createThreeStarterReview(THREE,referenceScene,opts);
  try{
   for(let i=0;i<240;i++){
    const input={autoEngage:i>=120,...(i<120?{movement:{x:i<60?1:-1,y:0}}:{}),...earnedStarterIntent(h.snapshot())};
    same(h.step(input),r.step(input),'restoration event parity');same(h.snapshot(),r.snapshot(),'restoration snapshot parity');
    if(i+1<failAt)assert(h.diagnostics().visual.warrior.skinned.active,'premature fallback');
    if(i+1===failAt){const d=h.diagnostics().visual.warrior.skinned;assert(!d.active&&d.failed==='Injected driver failure','fallback not restored');
     const x=scene.getObjectByName('bridgebound-warrior'),y=referenceScene.getObjectByName('bridgebound-warrior');assert(x?.visible&&y?.visible,'fallback root not visible');
     x.updateMatrixWorld(true);y.updateMatrixWorld(true);
     const a=new THREE.Box3().setFromObject(x),b=new THREE.Box3().setFromObject(y);
     assert(a.min.distanceTo(b.min)<1e-5&&a.max.distanceTo(b.max)<1e-5,'restored mesh envelope differs '+id);fallbackResults.push({weaponId:id,tick:failAt,restored:true});
    }
   }
  }finally{h.dispose();r.dispose();}
  assert(cache.diagnostics().active===0,'fallback restore lease leak');
 }
 const terminalResults=[];
 // A's natural manual/Fury traces through actual D host and renderer.
 for(const [id,mode] of [['warGauntlets','normal'],['dualBlades','normal'],['claws','normal'],['warGauntlets','reduced'],['warGauntlets','failure']]){
  const opts={weaponId:id,profile:'g17OpenCrossing',runId:'g18-terminal-'+id,seed:5,policy:'manual'},scene=sceneFor(),reduced=mode==='reduced';
  const custom=mode==='failure'?{heroDecorator:createSkinnedHeroDecorator({cache,normalize:decorateReforgedKnight,createFrame:buildReforgedHostFrame,createDriver(lease){const d=createReforgedKnightDriver(lease);return {...d,sampleTerminal(){throw Error('Injected terminal failure');}};}})}:{};
  const host=createThreeStarterReview(THREE,scene,{...opts,reduced,...reforgedHostOptions(cache,{reduced}),...custom}),control=createG16Run(opts);
  try{
   const moves=[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
   let fatal=0,defeats=0;
   for(let i=0;i<18000&&host.snapshot().status==='running';i++){
    const s=host.snapshot(),offer=s.g16.blessings.offer,input={autoEngage:false,...(i<480?{movement:moves[Math.floor(i/120)]}:{})};
    if(offer)assert(host.requestBlessing('fury'),'manual fury rejected');
    const events=host.step(input),expected=control.step({...input,...(offer?{blessing:{runId:s.runId,sequence:offer.sequence,choice:'fury'}}:{})});
    same(events,expected,'terminal receipt parity');same(host.snapshot(),control.snapshot(),'terminal snapshot parity');
    fatal+=events.filter(e=>e.kind==='contact'&&e.targetId===0&&e.result==='fatal').length;defeats+=events.filter(e=>e.kind==='defeat').length;
   }
   const snapshot=host.snapshot(),expectedTick={warGauntlets:2537,dualBlades:4862,claws:5074}[id],d=()=>host.diagnostics().visual.warrior.skinned;
   assert(snapshot.status==='defeat'&&snapshot.tick===expectedTick&&fatal===1&&defeats===1,'natural defeat trace mismatch '+id);
   const corpse=scene.getObjectByName('bridgebound-fallen-warrior'),group=scene.getObjectByName('g18-skinned-hero');
   assert(corpse&&!corpse.visible&&group.visible&&d().terminal,'skeletal terminal not exclusively visible');
   const cursor=host.diagnostics().visual.cursor;assert(host.diagnostics().visual.fatal.heroCaptured===1,'fatal capture not preserved');
   draw(host,scene);window.g18Images??={};if(mode==='normal')window.g18Images[id+'-death-start']=renderer.domElement.toDataURL('image/png');
   const initial=d().terminal.elapsedSeconds;host.pause('manual',true);assert(!host.advanceTerminal(.1),'paused terminal advanced');assert(d().terminal.elapsedSeconds===initial,'paused visual time changed');host.pause('manual',false);
   if(mode==='reduced')assert(d().terminal.complete,'reduced motion did not finish immediately');
   else if(mode==='failure'){host.advanceTerminal(.1);assert(corpse.visible&&!group.visible&&d().failed==='Injected terminal failure','terminal failure did not reveal fallback');}
   else{for(let i=0;i<4;i++)host.advanceTerminal(.1);assert(d().terminal.elapsedSeconds>0&&!d().terminal.complete,'missing terminal mid pose');draw(host,scene);window.g18Images[id+'-death-mid']=renderer.domElement.toDataURL('image/png');for(let i=0;i<20;i++)host.advanceTerminal(.1);assert(d().terminal.complete&&group.visible&&!corpse.visible,'terminal final pose not held');draw(host,scene);window.g18Images[id+'-death-final']=renderer.domElement.toDataURL('image/png');}
   same(host.step({autoEngage:true}),[],'post-defeat events');same(host.snapshot(),snapshot,'terminal core advanced');assert(host.diagnostics().visual.cursor===cursor,'terminal receipt cursor advanced');
   terminalResults.push({id,mode,tick:snapshot.tick,cursor,fatal,defeats,terminal:d().terminal,failed:d().failed});
  }finally{host.dispose();}
  assert(cache.diagnostics().active===0&&!scene.getObjectByName('g18-skinned-hero')&&!scene.getObjectByName('bridgebound-fallen-warrior'),'terminal cleanup leak');
  const restart=createThreeStarterReview(THREE,scene,{...opts,...reforgedHostOptions(cache)});try{assert(restart.snapshot().tick===0&&restart.diagnostics().visual.warrior.skinned.active&&!restart.diagnostics().visual.warrior.skinned.terminal,'same-ID restart leaked terminal');}finally{restart.dispose();}
 }
 const results=[];
 for(const id of ['warGauntlets','dualBlades','claws']){
  // Capture a real pinned-model idle pose before the combat trace begins.
  const idle=run(id,candidate),idleInput={autoEngage:false};
  same(idle.host.step(idleInput),idle.control.step(idleInput),'idle event parity '+id);
  const idleArt=idle.host.diagnostics().visual.warrior.skinned;
  assert(idleArt.active&&idleArt.driver?.mode==='loop','actual Knight idle pose missing '+id);
  assert(['Idle','Unarmed_Idle','Blocking'].includes(idleArt.driver.clip),'unexpected idle clip '+idleArt.driver.clip);
  assert.equal(idleArt.art?.weaponId,id);assert.equal(idleArt.art?.fittedArmor?.pieces,10);
  assert.ok(idleArt.art.fittedArmor.chestSamples>0&&idleArt.art.fittedArmor.headSamples>0&&idleArt.art.fittedArmor.shoulderSamples.every(n=>n>0));
  draw(idle.host,idle.scene);window.g18Images??={};window.g18Images[id+'-idle']=renderer.domElement.toDataURL('image/png');
  idle.host.dispose();assert(cache.diagnostics().active===0,'idle capture lease leak '+id);
  const {scene,host,control}=run(id,candidate);activeHost=host;activeScene=scene;
  same(host.snapshot(),control.snapshot(),'initial parity');
  assert(host.diagnostics().visual.warrior.skinned.active,'skinned not active at initial tick');
  const group=scene.getObjectByName('g18-skinned-hero');
  let meshCount=0;group.traverse(o=>{if(o.isSkinnedMesh)meshCount++;});assert(meshCount>0,'no actual skinned mesh');
  const fx=createReforgedImpacts(THREE,scene);fx.update(host.snapshot(),[]);
  const clips=new Set(),overlays=new Set(),checkpoints=[];let hits=0,frames=0,blessings=0,earned=0,secondary=0;const start=performance.now(),moves=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];
  for(let i=0;i<ticks;i++){
   const intent={autoEngage:i>=240,...(i<240?{movement:moves[Math.floor(i/60)]}:{}),...earnedStarterIntent(host.snapshot())};
   const actual=host.step(intent),expected=control.step(intent);same(actual,expected,'event parity '+id+' '+i);same(host.snapshot(),control.snapshot(),'snapshot parity '+id+' '+i);
   assert(host.diagnostics().visual.warrior.skinned.active,'fallback unexpectedly active');fx.update(host.snapshot(),actual);const d=host.diagnostics().visual.warrior.skinned;assert(d.driver?.clip&&d.art?.stockPropsHidden,'missing integrated skeletal driver or art');
   if(i===0){assert.equal(d.art.weaponId,id);assert.equal(d.art.fittedArmor?.pieces,10);assert.ok(d.art.fittedArmor.chestSamples>0&&d.art.fittedArmor.headSamples>0&&d.art.fittedArmor.shoulderSamples.every(n=>n>0));assert.ok(d.art.weaponDetailPieces>=24);assert.ok(d.art.weaponMeshes<=10);assert.ok(d.art.weaponGeometryBytes>0);}
   clips.add(d.driver.clip);if(d.driver.overlay)overlays.add(d.driver.overlay.clip);assert(d.frameTick===i+1&&d.frameCursor===host.diagnostics().visual.cursor,'frame cursor mismatch');
   if(d.driver.clip.includes('Running')&&!window.g18Images[id+'-run']){draw(host,scene);window.g18Images[id+'-run']=renderer.domElement.toDataURL('image/png');}
   if(d.driver.mode==='attack'&&!window.g18Images[id+'-attack']){draw(host,scene);window.g18Images[id+'-attack']=renderer.domElement.toDataURL('image/png');}
   hits+=actual.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;
   blessings+=actual.filter(e=>e.kind==='blessingChosen').length;earned+=actual.filter(e=>['weaponSkillPurchased','skillPurchased'].includes(e.kind)).length;secondary+=actual.filter((e,j)=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0&&actual.slice(0,j).some(p=>p.kind==='contact'&&p.sourceId===0&&p.attackId===e.attackId&&p.windowId===e.windowId&&p.targetId!==e.targetId&&p.hpDamage>0)).length;
   if([3600,7200,18000].includes(i+1))checkpoints.push({tick:i+1,hp:host.snapshot().player.hp,xp:host.snapshot().xp,hits,blessings,earned});
   if(i%(ticks===18000?120:4)===0){draw(host,scene);frames++;if(id==='warGauntlets'||ticks===18000)await new Promise(requestAnimationFrame);}
  }
  draw(host,scene);
  assert(renderer.info.render.calls>0,'no WebGL submissions');
  assert(clips.size>1,'no animation transitions '+id);if(ticks===18000){assert(window.g18Images[id+'-idle']&&window.g18Images[id+'-run']&&window.g18Images[id+'-attack'],'missing actual idle/run/attack visual captures '+id);assert(blessings===12&&earned>0&&hits>0,'300s progression missing');assert(host.snapshot().status==='running','unexpected terminal');if(id==='dualBlades')assert(clips.has('Dualwield_Melee_Attack_Slice')&&clips.has('Dualwield_Melee_Attack_Chop'),'dual variety absent');if(id==='claws')assert(overlays.size>=2,'claw alternate overlays absent');}results.push({clips:[...clips],overlays:[...overlays],checkpoints,blessings,earned,secondary,weaponId:id,tick:host.snapshot().tick,hp:host.snapshot().player.hp,xp:host.snapshot().xp,hits,meshCount,frames,vfx:fx.diagnostics(),elapsedMs:performance.now()-start,drawCalls:renderer.info.render.calls});
  window.g18LastImage=renderer.domElement.toDataURL('image/png');
  // Let the harness collect screenshots for each weapon.
  window.g18Images??={};window.g18Images[id]=window.g18LastImage;
  fx.dispose();host.dispose();activeHost=null;activeScene=null;assert(cache.diagnostics().active===0,'restart leaked lease');assert(!scene.getObjectByName('g18-skinned-hero')&&!scene.getObjectByName('g18-d-receipt-vfx'),'scene lifecycle leak');
 }
 const broken=createPinnedKnightCache({url:new URL('./g18-local-assets/Knight.glb',import.meta.url),fetcher:async()=>new Response('',{status:404})});
 await broken.load().then(()=>{throw Error('broken load accepted');},()=>{});
 const {host,scene}=run('warGauntlets',{heroDecorator:createSkinnedHeroDecorator({cache:broken,createDriver:makeDriver,normalize})});
 assert(!host.diagnostics().visual.warrior.skinned.active,'fallback not selected');host.step({autoEngage:true});draw(host,scene);host.dispose();broken.dispose();
 const lease=cache.acquire();cache.dispose();assert(cache.diagnostics().active===1,'active lease lost during close');lease.release();assert(cache.diagnostics().active===0,'deferred disposal leak');
 renderer.dispose();return {results,fallbackResults,terminalResults,paletteEvidence,webgl2:renderer.capabilities.isWebGL2,scope:'integrated exact A/B/C candidate; technical smoke, not final artistic acceptance'};
};
