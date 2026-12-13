import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStonebackIngress as sample,sampleStonebackIngressPath as path} from './animation/bridgebound-stoneback-ingress.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
import {createBridgeboundStoneBridge} from '../world/bridgebound-stone-bridge.mjs';

// Diagnostic, not a collision authority. Measure actual instanced art boxes
// and transformed actor triangles; do not retarget the B19 pose or mutate A19.
const EPS=1e-4, bounds=BRIDGEBOUND_V1.bounds;
const v=new THREE.Vector3(), matrix=new THREE.Matrix4(), world=new THREE.Matrix4();
const triangle=new THREE.Triangle();
function bridgeBoxes(scene,quality,holdProfile){
 const bridge=createBridgeboundStoneBridge(THREE,scene,bounds,BRIDGEBOUND_ANCHORS,{quality,holdProfile});
 scene.updateMatrixWorld(true);
 const boxes=[];
 for(const mesh of bridge.group.children){
  mesh.geometry.computeBoundingBox();
  const part=mesh.name.slice('bridgebound-'.length),rows=bridge.layout.groups[part];
  assert.equal(mesh.count,rows.length);
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);world.multiplyMatrices(mesh.matrixWorld,matrix);
   const box=mesh.geometry.boundingBox.clone().applyMatrix4(world),r=rows[i];
   for(const [axis,size] of [['x','sx'],['y','sy'],['z','sz']]){
    assert.ok(Math.abs(box.min[axis]-(r[axis]-r[size]/2))<EPS);
    assert.ok(Math.abs(box.max[axis]-(r[axis]+r[size]/2))<EPS);
   }
   boxes.push({part,i,box,interior:box.clone().expandByScalar(-EPS)});
  }
 }
 return {bridge,boxes};
}
const makeStats=()=>({frames:0,vertices:0,triangleBoxTests:0,framesWithOverlap:0,overlapByPart:{},overlapByMesh:{},maxVertexDepth:0,worst:null,grip:{}});
function observe(model,f,entry,boxes,stats,quality,holdProfile){
 assert.equal(model.updateIngress(f,entry.edgeZ,{holdProfile}),true);
 model.root.updateMatrixWorld(true);
 assert.deepEqual(model.root.position.toArray(),f.root);
 assert.equal(model.root.rotation.y,f.yaw);
 stats.frames++;
 const overlaps=new Set();
 model.root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const attr=mesh.geometry.attributes.position,index=mesh.geometry.index;
  const points=Array.from({length:attr.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld));
  stats.vertices+=points.length;
  const actorBox=new THREE.Box3().setFromPoints(points);
  for(const p of points)assert.ok(p.toArray().every(Number.isFinite));
  for(const {part,i,interior} of boxes){
   if(!actorBox.intersectsBox(interior))continue;
   let hit=false;
   for(const p of points){
    if(!interior.containsPoint(p))continue;
    hit=true;
    const depth=Math.min(p.x-interior.min.x,interior.max.x-p.x,p.y-interior.min.y,interior.max.y-p.y,p.z-interior.min.z,interior.max.z-p.z);
    if(depth>stats.maxVertexDepth){stats.maxVertexDepth=depth;stats.worst={quality,side:entry.side,anchor:entry.index,tick:f.tick,actor:f.actorId,stage:f.visualStage,progress:f.progress,part,instance:i,mesh:mesh.name,point:p.toArray()};}
   }
   // Surface crossing without an interior vertex must not be missed.
   if(!hit){
    const n=index?index.count:points.length;
    for(let j=0;j+2<n;j+=3){
     triangle.set(points[index?index.getX(j):j],points[index?index.getX(j+1):j+1],points[index?index.getX(j+2):j+2]);
     stats.triangleBoxTests++;
     if(interior.intersectsTriangle(triangle)){hit=true;break;}
    }
   }
   if(hit){overlaps.add(part);stats.overlapByMesh[mesh.name]=(stats.overlapByMesh[mesh.name]??0)+1;}
  }
  if(!mesh.name.endsWith('-fist')||f.visualStage==='land')return;
  // Nearest sampled surface vertex to a real ledge on this anchor, including lip.
  // Zero indicates a sampled point on/in a hold, not successful physical grip.
  const holds=boxes.filter(b=>b.part==='ledge'&&Math.abs(Math.abs(b.box.getCenter(v).x-entry.landing.x)-(holdProfile==='stonebackSplit'?12:0))<EPS&&
   Math.abs(v.z-entry.edgeZ)<4);
  assert.equal(holds.length,holdProfile==='stonebackSplit'?8:4);
  let gap=Infinity;
  for(const h of holds)for(const p of points)gap=Math.min(gap,h.box.distanceToPoint(p));
  assert.ok(Number.isFinite(gap));
  const key=[entry.side,f.visualStage,mesh.name].join('/');
  const g=stats.grip[key]??={samples:0,zero:0,withinOne:0,min:Infinity,max:0,sum:0};
  g.samples++;g.zero+=Number(gap<=EPS);g.withinOne+=Number(gap<=1);g.min=Math.min(g.min,gap);g.max=Math.max(g.max,gap);g.sum+=gap;
 });
 if(overlaps.size)stats.framesWithOverlap++;
 for(const part of overlaps)stats.overlapByPart[part]=(stats.overlapByPart[part]??0)+1;
}
function exercise(kind,drive){
 const scene=new THREE.Scene(),model=createBridgeboundStoneback(THREE);scene.add(model.root);
 const rigs=[],stats={high:makeStats(),low:makeStats(),splitHigh:makeStats(),splitLow:makeStats()},sideCounts={north:0,south:0},stages=new Set();
 try{
  for(const quality of ['high','low'])for(const holdProfile of ['classic','stonebackSplit'])rigs.push({quality,holdProfile,key:holdProfile==='classic'?quality:quality==='high'?'splitHigh':'splitLow',...bridgeBoxes(scene,quality,holdProfile)});
  drive((f,entry)=>{
   sideCounts[entry.side]++;stages.add(f.state);
   for(const r of rigs)observe(model,f,entry,r.boxes,stats[r.key],r.quality,r.holdProfile);
  });
  assert.ok(sideCounts.north>0&&sideCounts.south>0);
  assert.ok(['climb','crest','land'].every(s=>stages.has(s)));
  if(kind==='synthetic')assert.ok(stages.has('retract'));
  for(const s of Object.values(stats)){
   assert.equal(s.frames,sideCounts.north+sideCounts.south);
   assert.ok(s.vertices>0&&s.framesWithOverlap<=s.frames);
   assert.equal(Object.keys(s.grip).length,8);
   for(const g of Object.values(s.grip)){assert.ok(g.samples>0&&g.zero<=g.withinOne&&g.withinOne<=g.samples);g.mean=g.sum/g.samples;}
  }
  for(const [a,b] of [['high','splitHigh'],['low','splitLow']]){
   assert.ok(stats[b].framesWithOverlap<stats[a].framesWithOverlap,'split holds must reduce intersection frames');
   assert.ok(stats[b].maxVertexDepth<=stats[a].maxVertexDepth,'split holds must not deepen sampled penetration');
   assert.ok(Object.keys(stats[b].overlapByPart).every(p=>p==='ledge'),'no new wall/deck overlap');
   for(const [key,g] of Object.entries(stats[b].grip))if(key.includes('/climb/'))assert.ok(g.withinOne>0,'retain some close handhold samples');
  }
  console.log('G15_C_REAL_BRIDGE '+JSON.stringify({kind,sideCounts,stages:[...stages],stats}));
  // No green claim for handhold/clearance: report actual intersections.
  // Triangle-box surface sampling cannot certify full volumetric containment.
 }finally{
  model.dispose();for(const r of rigs)r.bridge.dispose();
  assert.equal(scene.children.length,0);
 }
}
test('C real bridge: A19 naturally observed ingress on both sides and two quality levels',()=>{
 exercise('natural',observeFrame=>{
  let admitted=0;
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
   const run=new BridgeboundRun('real-bridge-'+seed+'-'+element,seed,'breach');
   for(let i=0;i<24000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available);
    const events=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined});
    const s=run.snapshot(),a=s.creatures.find(a=>a.species==='stoneback');
    for(const e of events)if(e.kind==='ingress'&&e.actorId===a?.id&&e.state==='active')admitted++;
    if(a&&['climb','crest','land','retract'].includes(a.state)&&s.status==='running'){
     assert.equal(a.targetable,false);assert.equal(a.attack,null);
     const entry=BRIDGEBOUND_ANCHORS[a.anchor];
     for(const reduced of [false,true]){
      const f=sample(s,a.id,entry,BRIDGEBOUND_V1.ingress,{reduced});
      assert.ok(f);observeFrame(f,entry);
     }
    }
    if(s.status==='defeat')break;
   }
  }
  assert.ok(admitted>0);
 });
});
test('C real bridge: all six anchor layouts, both motion profiles, synthetic reverse path',()=>{
 exercise('synthetic',observeFrame=>{
  for(const entry of BRIDGEBOUND_ANCHORS)for(const reduced of [false,true])for(const state of ['climb','crest','land','retract'])for(let i=0;i<=20;i++){
   const progress=i/20,pose=path(state,progress,entry,{reduced});assert.ok(pose);
   observeFrame({runId:'synthetic',actorId:1,tick:i,anchor:entry.index,state,progress,reservedLanding:[entry.landing.x,0,entry.landing.y],...pose},entry);
  }
 });
});
