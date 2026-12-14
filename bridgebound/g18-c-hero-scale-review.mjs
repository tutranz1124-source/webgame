// C-owned measurement only, using the exact D host without altering its behavior.
import * as THREE from 'three';
import {createPinnedKnightCache} from './g18-knight-cache.mjs';
import {reforgedHostOptions} from './g18-reforged-host.mjs';
import {createSkinnedHeroDecorator} from './g18-skinned-hero.mjs';
import {createReforgedKnightDriver} from '../experiments/three-lab/creature/animation/bridgebound-reforged-knight.mjs';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {buildReforgedHostFrame} from '../src/core/g18-presentation-host.mjs';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
const assert=(v,m)=>{if(!v)throw Error(m);};
const same=(a,b,m)=>assert(JSON.stringify(a)===JSON.stringify(b),m);
const sides=['l','r'],v=new THREE.Vector3();
const clean=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
function selectors(group){
 const result={footl:[],footr:[],handl:[],handr:[]};
 group.traverseVisible(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const idx=mesh.geometry.getAttribute('skinIndex'),w=mesh.geometry.getAttribute('skinWeight');
  assert(idx&&w,'missing skin attributes');
  const sets=Object.fromEntries(Object.keys(result).map(k=>[k,new Set(mesh.skeleton.bones.flatMap((b,i)=>{
   const side=k.slice(-1),n=clean(b.name);
   return (k.startsWith('foot')?new RegExp('^(foot|toe|toes|toebase)'+side+'$').test(n):n==='hand'+side)?[i]:[];
  }))]));
  for(let i=0;i<idx.count;i++)for(const [k,set] of Object.entries(sets)){
   let weight=0;for(let j=0;j<4;j++)if(set.has(idx.getComponent(i,j)))weight+=w.getComponent(i,j);
   if(weight>=.5)result[k].push([mesh,i]);
  }
 });
 for(const [k,rows] of Object.entries(result))assert(rows.length,'missing dominant weighted vertices '+k);
 return result;
}
function skinBounds(rows,transform){
 const b=new THREE.Box3();for(const [mesh,i] of rows){mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);if(transform)v.applyMatrix4(transform);b.expandByPoint(v);}
 assert(!b.isEmpty()&&[...b.min.toArray(),...b.max.toArray()].every(Number.isFinite),'invalid deformed bounds');return b;
}
function weaponBounds(group,transform){
 const b=new THREE.Box3(),m=new THREE.Matrix4();
 group.traverseVisible(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position');m.copy(o.matrixWorld);if(transform)m.premultiply(transform);for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m));});
 assert(!b.isEmpty(),'empty weapon envelope');return b;
}
function gap(a,b){return Math.hypot(...['x','y','z'].map(k=>Math.max(0,a.min[k]-b.max[k],b.min[k]-a.max[k])));}
function targetGap(b,p){return Math.hypot(Math.max(0,b.min.x-p.x,p.x-b.max.x),Math.max(0,b.min.z-p.y,p.y-b.max.z));}
// Exact projected weapon triangle distance to the receipt's XZ center.
// This is a render-envelope proxy against the authoritative actor radius,
// not a 3D hit/collision test and never feeds back to gameplay.
function triangleDistance(p,a,b,c){
 const cross=(x,y,z)=>(y.x-x.x)*(z.z-x.z)-(y.z-x.z)*(z.x-x.x);
 const area=cross(a,b,c),q={x:p.x,z:p.y};
 if(Math.abs(area)>1e-10){
  const s=[cross(a,b,q),cross(b,c,q),cross(c,a,q)];
  if(s.every(x=>x>=0)||s.every(x=>x<=0))return 0;
 }
 const edge=(x,y)=>{const dx=y.x-x.x,dz=y.z-x.z,den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((q.x-x.x)*dx+(q.z-x.z)*dz)/den)):0;
  return Math.hypot(q.x-x.x-t*dx,q.z-x.z-t*dz);};
 return Math.min(edge(a,b),edge(b,c),edge(c,a));
}
function weaponTriangleGap(group,p){
 let min=Infinity;const points=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
 group.traverseVisible(o=>{
  if(!o.isMesh)return;
  const pos=o.geometry.getAttribute('position'),index=o.geometry.index,count=index?.count??pos.count;
  assert(count%3===0,'non-triangle weapon stream');
  for(let i=0;i<count;i+=3){
   for(let k=0;k<3;k++)points[k].fromBufferAttribute(pos,index?index.getX(i+k):i+k).applyMatrix4(o.matrixWorld);
   min=Math.min(min,triangleDistance(p,...points));
  }
 });
 assert(Number.isFinite(min),'invalid triangle projection');return min;
}
function record(row,key,value,tick){assert(Number.isFinite(value),'nonfinite sample '+key);const r=row[key]??={min:null,max:null};if(!r.min||value<r.min.value)r.min={value,tick};if(!r.max||value>r.max.value)r.max={value,tick};}
window.g18CContact=async(bodyScale=1)=>{
 assert([1,.9].includes(bodyScale),'invalid review scale');
 const cache=createPinnedKnightCache({url:new URL('./g18-local-assets/Knight.glb',import.meta.url)});
 const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,360);document.body.append(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(40,640/360,1,3000),reports=[],images={};
 try{
  await cache.load();
  for(const id of ['warGauntlets','dualBlades','claws']){
   const scene=new THREE.Scene();scene.background=new THREE.Color(0x19202b);scene.add(new THREE.HemisphereLight(0xd6eaff,0x574239,2));const light=new THREE.DirectionalLight(0xffe7ce,2.4);light.position.set(100,180,60);scene.add(light);
   const opts={weaponId:id,profile:'g17OpenCrossing',runId:'g18-c-contact-'+id,seed:0};
   const adapter=reforgedHostOptions(cache);
   if(bodyScale!==1)adapter.heroDecorator=createSkinnedHeroDecorator({cache,createDriver:lease=>createReforgedKnightDriver(lease,{grounding:true}),normalize:(root,fallback,weapon)=>decorateReforgedKnight(root,fallback,weapon,{bodyScale}),createFrame:buildReforgedHostFrame});
   const host=createThreeStarterReview(THREE,scene,{...opts,...adapter}),control=createG16Run(opts);
   try{
    const group=scene.getObjectByName('g18-skinned-hero'),deck=scene.getObjectByName('grand-crossing-surface');
    assert(group?.visible&&deck,'actual hero/deck missing');scene.updateMatrixWorld(true);
    const floorY=new THREE.Box3().setFromObject(deck).max.y;assert(Number.isFinite(floorY),'invalid floor');
    const selected=selectors(group),held=sides.map((side,i)=>{const g=group.getObjectByName('reforged-'+id+'-'+(i?'right':'left'));assert(g?.parent?.isBone,'weapon socket missing '+side);return g;});
    const worstSoleTicks={warGauntlets:[2095,2251],dualBlades:[2665,1993,6061],claws:[3877,4495,3445]}[id];
    const byPose={},contacts=[],moves=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];let samples=0;
    function capture(key,s){const name=id+'-'+key;if(images[name])return;const f=feelFirstCamera(null,s,camera.aspect,s.bounds,'default');camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);renderer.render(scene,camera);assert(renderer.info.render.calls>0,'no WebGL draw');images[name]=renderer.domElement.toDataURL('image/png');}
    // 120s, deterministic D-style inputs; sample every sixth tick and every positive receipt.
    for(let i=0;i<7200;i++){
     const before=host.snapshot();
     const intent={autoEngage:i>=240,...(i<240?{movement:moves[Math.floor(i/60)]}:{}),...earnedStarterIntent(before)};
     const events=host.step(intent);same(events,control.step(intent),'event parity '+id+' '+i);
     const s=host.snapshot();same(s,control.snapshot(),'snapshot parity '+id+' '+i);
     const d=host.diagnostics().visual.warrior.skinned;assert(d.active&&d.frameTick===s.tick&&d.art?.stockPropsHidden&&d.art.bodyScale===bodyScale,'inactive exact art '+id);
     const positive=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
     if(i%6!==0&&!positive.length)continue;
     scene.updateMatrixWorld(true);samples++;
     const pose=d.driver.clip+(d.driver.overlay?'+'+d.driver.overlay.clip:'');
     const row=byPose[pose]??={samples:0};row.samples++;
     const feet=sides.map(side=>skinBounds(selected['foot'+side]).min.y-floorY);
     record(row,'leftSole',feet[0],s.tick);record(row,'rightSole',feet[1],s.tick);record(row,'lowestSole',Math.min(...feet),s.tick);
     const boxes=held.map((g,j)=>{const inv=g.matrixWorld.clone().invert();record(row,j?'rightGripGap':'leftGripGap',gap(skinBounds(selected['hand'+sides[j]],inv),weaponBounds(g,inv)),s.tick);return weaponBounds(g);});
     if(i<240&&i%60===0)capture('move-'+i,s);
     if(worstSoleTicks.includes(s.tick))capture('prior-worst-sole-'+s.tick,s);
     for(const e of positive){
      // Use the authoritative receipt anchor, including lethal contacts whose target is already removed.
      const target=e.targetPosition;assert(target&&Number.isFinite(target.x)&&Number.isFinite(target.y),'missing immutable target position');
      const distances=boxes.map(b=>targetGap(b,target));
      const actor=s.creatures.find(a=>a.id===e.targetId)??before.creatures.find(a=>a.id===e.targetId);
      assert(actor&&Number.isFinite(actor.radius)&&actor.radius>0,'missing authoritative target radius');
      const attack=[s.player.attack,before.player.attack,...events.filter(x=>x.kind==='attackStarted'&&x.sourceId===0).map(x=>x.attack)].find(a=>a?.id===e.attackId);
      assert(attack,'missing authoritative attack identity');
      const projected=held.map(g=>weaponTriangleGap(g,target)),radius=actor.radius;
      assert(projected.every((x,j)=>x+1e-5>=distances[j]),'triangle gap smaller than envelope lower bound');
      const receiptHand=e.hand==='left'?0:e.hand==='right'?1:null;
      const handGap=receiptHand===null?null:projected[receiptHand]-radius;
      const facing=new THREE.Vector3(0,0,1).applyQuaternion(group.quaternion);
      contacts.push({tick:s.tick,eventId:e.eventId,targetId:e.targetId,attackId:e.attackId,windowId:e.windowId,result:e.result,pose,feet,targetPosition:target,weaponToReceiptAnchorXZ:distances,
       targetRadius:radius,targetSpecies:actor.species,primaryTarget:attack.targetId===e.targetId,primaryTargetId:attack.targetId,receiptHand:e.hand,receiptDirection:e.direction,sourcePosition:e.sourcePosition,
       visualFacingXZ:{x:facing.x,y:facing.z},weaponTriangleToReceiptAnchorXZ:projected,weaponTriangleToTargetRadiusXZ:projected.map(x=>x-radius),receiptHandToTargetRadiusXZ:handGap});
      if([305,4506,6767].includes(s.tick))capture('prior-worst-contact-'+s.tick,s);
      capture('contact-'+pose.replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+e.windowId,s);
     }
    }
    assert(contacts.length===94&&contacts.some(x=>x.result==='fatal')&&samples>=1200&&Object.keys(byPose).length>1,'insufficient coverage '+id);
    reports.push({weaponId:id,ticks:7200,samples,bodyHeight:host.diagnostics().visual.warrior.skinned.art.bodyHeight,floorY,vertices:Object.fromEntries(Object.entries(selected).map(([k,a])=>[k,a.length])),byPose,contacts});
   }finally{host.dispose();}
   assert(cache.diagnostics().active===0,'lease leak '+id);
  }
 }finally{cache.dispose();renderer.dispose();}
 window.g18CContactImages=images;
 return {reports,scope:'Deformed dominant-weight vertices; sole minimum Y relative to deck; socket-local hand/weapon AABB gap; weapon horizontal AABB to immutable receipt target anchor. Also exact projected weapon triangle distance to authoritative target center/radius, explicit receipt hand, primary/secondary identity and visual facing. Proxies only, not physical collision, planted-foot classification, 3D surface contact or human approval.'};
};
