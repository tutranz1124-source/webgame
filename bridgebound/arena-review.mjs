// Development-only spatial renderer. No gameplay decisions, no invented climb pose.
import * as THREE from 'three';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
export function createArenaReview(container,rules,anchors){
  const bounds=rules.bounds,centerX=(bounds.minX+bounds.maxX)/2,centerZ=(bounds.minZ+bounds.maxZ)/2;
  const width=bounds.maxX-bounds.minX,depth=bounds.maxZ-bounds.minZ;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x12151b);
  const camera=new THREE.PerspectiveCamera(40,1,1,3000);
  const target=new THREE.Vector3(centerX,0,centerZ);
  const resources=[],own=x=>{resources.push(x);return x;};
  let renderer,observer,disposed=false,reaction=null,runId=null,contacts=0,latest=null;
  const actors=new Map(),effects=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Boundary lines only: not a replacement for C04 stone geometry.
  const line=(points,color)=>{
    const g=own(new THREE.BufferGeometry().setFromPoints(points));
    const m=own(new THREE.LineBasicMaterial({color}));
    const l=new THREE.Line(g,m);scene.add(l);return l;
  };
  line([[bounds.minX,0,bounds.minZ],[bounds.maxX,0,bounds.minZ],[bounds.maxX,0,bounds.maxZ],[bounds.minX,0,bounds.maxZ],[bounds.minX,0,bounds.minZ]].map(v=>new THREE.Vector3(...v)),0xa8a6a1);
  const markerGeo=own(new THREE.SphereGeometry(1,12,8));
  const playerMat=own(new THREE.MeshBasicMaterial({color:0x9cd7f4}));
  const activeMat=own(new THREE.MeshBasicMaterial({color:0xe99175}));
  const ingressMat=own(new THREE.MeshBasicMaterial({color:0xc6a66a,wireframe:true}));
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
    reaction=null;contacts=0;runId=id;
  }
  function step(s,events){
    if(disposed)return;
    if(runId!==s.runId)reset(s.runId);
    const next=advanceBridgeboundReactions(reaction,s,events);
    if(!next||next.gap)throw Error('Invalid B03 receipt stream');
    reaction=next.state;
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
    if(!s){reset(null);renderer.render(scene,camera);return;}
    if(runId!==s.runId)reset(s.runId);
    const visible=new Set([0]);updateActor(0,s.player.position,rules.player.radius,playerMat);
    for(const a of s.creatures){
      if(a.state==='queued')continue;
      // Preactive logical reservation marker only, not physical climb animation.
      visible.add(a.id);updateActor(a.id,a.position,rules.crawler.radius,a.state==='active'?activeMat:ingressMat);
    }
    for(const [id,mesh] of actors)if(!visible.has(id)){scene.remove(mesh);actors.delete(id);}
    for(const e of effects){
      e.mesh.visible=e.until>s.tick;
      const age=12-(e.until-s.tick);
      e.mesh.scale.setScalar(reduced?1:1+Math.max(0,age)/12);
    }
    renderer.render(scene,camera);
  }
  function resize(){
    const rect=container.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    const aspect=rect.width/rect.height;
    renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setSize(rect.width,rect.height,false);
    camera.aspect=aspect;
    const half=Math.min(THREE.MathUtils.degToRad(20),Math.atan(Math.tan(THREE.MathUtils.degToRad(20))*aspect));
    const distance=Math.hypot(width,depth)*.55/Math.sin(half);
    camera.position.copy(target).add(new THREE.Vector3(0,.86,.51).normalize().multiplyScalar(distance));
    camera.lookAt(target);camera.updateProjectionMatrix();render(latest);
  }
  function dispose(){
    if(disposed)return;disposed=true;observer?.disconnect();renderer?.domElement.remove();
    for(const r of resources.reverse())r.dispose();
    renderer?.dispose();renderer?.forceContextLoss();scene.clear();
  }
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
    Object.assign(renderer.domElement.style,{width:'100%',height:'100%',display:'block'});
    renderer.domElement.setAttribute('aria-hidden','true');container.append(renderer.domElement);
    observer=new ResizeObserver(resize);observer.observe(container);resize();
    return {step,render,dispose,diagnostics:()=>({cursor:reaction?.cursor??0,contacts,actorCount:actors.size,activeEffects:effects.filter(e=>e.mesh.visible).length})};
  }catch(error){dispose();throw error;}
}
