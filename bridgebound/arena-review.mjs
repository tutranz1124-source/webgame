// Development-only spatial renderer. No gameplay decisions, no invented climb pose.
import * as THREE from 'three';
import {createSignaturePresentation} from './signature-presentation.mjs';
import {createFatalPresentation} from './fatal-presentation.mjs';
import {createBridgeboundElementalImpacts} from '../experiments/three-lab/creature/bridgebound-elemental-impacts.mjs';
import {bridgeboundCameraFrame} from './combat-camera.mjs';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
import {sampleBridgeboundCrawler} from './owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
export function createArenaReview(container,rules,anchors,{activeSampler=sampleBridgeboundCrawler}={}){
  const bounds=rules.bounds,centerX=(bounds.minX+bounds.maxX)/2,centerZ=(bounds.minZ+bounds.maxZ)/2;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
  const camera=new THREE.PerspectiveCamera(40,1,1,3000);
  const target=new THREE.Vector3(centerX,0,centerZ);
  const resources=[],own=x=>{resources.push(x);return x;};
  let renderer,observer,stone,warrior,crawlers,elemental,fatal,signature,previous=null,disposed=false,reaction=null,runId=null,contacts=0,latest=null;
  const actors=new Map(),effects=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.add(new THREE.HemisphereLight(0xdce5ff,0x514236,2.1));
  const key=new THREE.DirectionalLight(0xffe0b5,2.8);key.position.set(centerX-100,180,centerZ+100);key.target.position.copy(target);scene.add(key,key.target);
  const rim=new THREE.DirectionalLight(0x94baff,1.6);rim.position.set(centerX+100,110,centerZ-120);rim.target.position.copy(target);scene.add(rim,rim.target);
  const markerGeo=own(new THREE.SphereGeometry(1,12,8));
  const activeMat=own(new THREE.MeshBasicMaterial({color:0xe99175}));
  const anchorMat=own(new THREE.MeshBasicMaterial({color:0x766b56}));
  for(const a of anchors){
    const mesh=new THREE.Mesh(markerGeo,anchorMat);mesh.scale.set(3,3,3);mesh.position.set(a.landing.x,0,a.edgeZ);scene.add(mesh);
  }
  // Bounded reusable impact markers; only B03 accepted HP receipts acquire one.
  const effectGeo=own(new THREE.RingGeometry(5,7,24));
  const outMat=own(new THREE.MeshBasicMaterial({color:0xffd493,side:THREE.DoubleSide}));
  const inMat=own(new THREE.MeshBasicMaterial({color:0xff7766,side:THREE.DoubleSide}));
  for(let i=0;i<16;i++){
    const mesh=new THREE.Mesh(effectGeo,outMat);mesh.rotation.x=-Math.PI/2;mesh.visible=false;scene.add(mesh);
    effects.push({mesh,until:0,eventId:0});
  }
  function reset(id){
    for(const mesh of actors.values())scene.remove(mesh);
    actors.clear();for(const e of effects){e.mesh.visible=false;e.until=0;e.eventId=0;}
    reaction=null;contacts=0;runId=id;previous=null;fatal?.reset(id);signature?.reset();if(elemental)elemental.root.visible=false;warrior?.reset();crawlers?.reset();
  }
  function step(s,events){
    if(disposed)return;
    if(runId!==s.runId)reset(s.runId);
    fatal.step(previous,s,events,[...warrior.poseRows(),...crawlers.poseRows()]);
    previous=s;signature.update(s,events);
    const next=advanceBridgeboundReactions(reaction,s,events);
    if(!next||next.gap)throw Error('Invalid B03 receipt stream');
    reaction=next.state;
    warrior.step(s,reaction);crawlers.update(s,reaction);
    elemental.root.visible=true;elemental.update(s,events,{reduced});
    for(const hit of next.accepted){
      const receipt=events.find(e=>e.eventId===hit.eventId);
      if(!receipt)throw Error('Missing accepted receipt');
      contacts++;
      const slot=effects.find(e=>e.until<=s.tick)??effects.reduce((a,b)=>a.until<=b.until?a:b);
      slot.eventId=hit.eventId;slot.until=s.tick+12;
      slot.mesh.position.set(receipt.targetPosition.x,2,receipt.targetPosition.y);
      slot.mesh.material=hit.targetId===0?inMat:outMat;
      slot.mesh.visible=true;
    }
  }
  function updateActor(id,position,radius,mat){
    let mesh=actors.get(id);
    if(!mesh){mesh=new THREE.Mesh(markerGeo,mat);actors.set(id,mesh);scene.add(mesh);}
    mesh.material=mat;mesh.scale.setScalar(radius);mesh.position.set(position.x,radius,position.y);
  }
  function render(s){
    if(disposed)return;
    latest=s;
    if(!s){reset(null);frameCamera(null);renderer.render(scene,camera);return;}
    if(runId!==s.runId)reset(s.runId);
    elemental.root.visible=true;elemental.update(s,[],{reduced});
    if(!previous)previous=s;
    signature.update(s,[]);
    const visible=new Set();
    warrior.step(s,reaction);
    const rendered=crawlers.update(s,reaction);
    for(const a of s.creatures){
      if(s.status!=='running'||a.state!=='active'||rendered.has(a.id))continue;
      // Active marker remains only until the owner-approved active sampler is supplied.
      visible.add(a.id);updateActor(a.id,a.position,rules.crawler.radius,activeMat);
    }
    for(const [id,mesh] of actors)if(!visible.has(id)){scene.remove(mesh);actors.delete(id);}
    for(const e of effects){
      e.mesh.visible=e.until>s.tick;
      const age=12-(e.until-s.tick);
      e.mesh.scale.setScalar(reduced?1:1+Math.max(0,age)/12);
    }
    frameCamera(s);
    renderer.render(scene,camera);
  }
  function frameCamera(s){
    const frame=bridgeboundCameraFrame(s,bounds,camera.aspect);
    target.set(...frame.target);camera.position.set(...frame.position);
    camera.lookAt(target);camera.updateProjectionMatrix();
  }
  function resize(){
    const rect=container.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    const aspect=rect.width/rect.height;
    renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setSize(rect.width,rect.height,false);
    camera.aspect=aspect;
    frameCamera(latest);render(latest);
  }
  function dispose(){
    if(disposed)return;disposed=true;observer?.disconnect();renderer?.domElement.remove();
    signature?.dispose();fatal?.dispose();elemental?.dispose();crawlers?.dispose();warrior?.dispose();stone?.dispose();
    for(const r of resources.reverse())r.dispose();
    renderer?.dispose();renderer?.forceContextLoss();scene.clear();
  }
  try{
    stone=createBridgeboundStoneBridge(THREE,scene,bounds,anchors,{quality:'high'});
    signature=createSignaturePresentation(THREE,scene,{reduced});
    fatal=createFatalPresentation(THREE,scene,{reduced});
    elemental=createBridgeboundElementalImpacts(THREE,scene);
    warrior=createWarriorPresentation(THREE,scene,rules,{reduced});
    crawlers=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress,{rules,reduced,activeSampler});
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    Object.assign(renderer.domElement.style,{width:'100%',height:'100%',display:'block'});
    renderer.domElement.setAttribute('aria-hidden','true');container.append(renderer.domElement);
    observer=new ResizeObserver(resize);observer.observe(container);resize();
    return {step,render,dispose,needsTerminalFrame:()=>fatal.needsTerminalFrame(),advanceTerminal:seconds=>{if(fatal.advanceTerminal(seconds)){renderer.render(scene,camera);return true;}return false;},diagnostics:()=>({cursor:reaction?.cursor??0,contacts,actorCount:actors.size+crawlers.diagnostics().visible+(warrior.root.visible?1:0),activeMarkers:actors.size,crawlers:crawlers.diagnostics(),bridgeInstances:stone.layout.instanceCount,warrior:warrior.diagnostics(),activeEffects:effects.filter(e=>e.mesh.visible).length,elemental:elemental.root.visible?elemental.stats():null,fatal:fatal.diagnostics(),signature:signature.diagnostics()})};
  }catch(error){dispose();throw error;}
}
