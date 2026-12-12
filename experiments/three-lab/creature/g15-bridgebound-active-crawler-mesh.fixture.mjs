// C11: review-only composition of actual A03/B06 motion with C08 geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundCrawler} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions} from './animation/bridgebound-reactions.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';

test('C13 crawler mesh follows actual B06 active frames with deck-safe foot soles',()=>{
 const scene=new THREE.Scene(), run=new BridgeboundRun('crawler',0),control=new BridgeboundRun('crawler',0);
 const v=new THREE.Vector3(),expected=new THREE.Vector3(),box=new THREE.Box3();
 const models=new Map(),states=new Map();let rx=null;
 const stats={frames:0,contacts:0,interrupts:0,removed:0,created:0,maxEndpointError:0,phaseCounts:{},floor:{},minCoreY:Infinity,maxConcurrent:0};
 try{
  for(let i=0;i<3600;i++){
   const events=run.step(),snapshot=run.snapshot();assert.deepEqual(events,control.step());
   const nextRx=advanceBridgeboundReactions(rx,snapshot,events);assert.equal(nextRx.gap,false);rx=nextRx.state;
   const live=new Set(),poses=new Map();
   for(const actor of snapshot.creatures){
    const id=actor.id,q=sampleBridgeboundCrawler(states.get(id),{snapshot,actorId:id,rules,reactionState:rx});
    if(actor.state!=='active'||snapshot.status!=='running'){assert.equal(q,null);continue;}
    assert.ok(q);live.add(id);states.set(id,q.state);poses.set(id,q.frame);
    let model=models.get(id);
    if(!model){model=createBridgeboundCrawler(THREE,mergeGeometries);models.set(id,model);scene.add(model.root);stats.created++;}
    const frame=q.frame,before=JSON.stringify(frame);
    assert.equal(model.update(frame),true);model.root.updateMatrixWorld(true);
    assert.equal(JSON.stringify(frame),before);
    assert.deepEqual(model.root.position.toArray(),[actor.position.x,0,actor.position.y]);
    for(const [kind,rows] of [['arm',frame.arms],['leg',frame.legs]])for(let n=0;n<rows.length;n++){
     for(const point of ['joint','end']){
      const mesh=model.root.getObjectByName('crawler-'+kind+'-'+n+'-'+point);
      const error=mesh.getWorldPosition(v).distanceTo(expected.set(...rows[n][point]));
      stats.maxEndpointError=Math.max(stats.maxEndpointError,error);assert.ok(error<1e-5);
     }
    }
    const core=box.setFromObject(model.root.getObjectByName('crawler-core'),true);
    assert.ok([...core.min.toArray(),...core.max.toArray()].every(Number.isFinite));
    stats.minCoreY=Math.min(stats.minCoreY,core.min.y);
    assert.ok(core.min.y>=-1e-5,'active core below deck');
    const phase=frame.phase;stats.phaseCounts[phase]=(stats.phaseCounts[phase]??0)+1;stats.frames++;
    // Diagnostic, not collision acceptance: count actual vertices below the
    // deck plane AND inside the authoritative footprint, by mesh class.
    model.root.traverse(mesh=>{
     if(!mesh.isMesh||!mesh.visible)return;
     const p=mesh.geometry.attributes.position;
     const category=mesh.name.startsWith('crawler-arm')||mesh.name.startsWith('crawler-leg')?(mesh.name.endsWith('-end')?'pad':'limb'):'body';
     const metric=stats.floor[category]??={sampled:0,below:0,maxDepth:0};
     for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));metric.sampled++;
      const b=snapshot.bounds;
      if(v.x>=b.minX&&v.x<=b.maxX&&v.z>=b.minZ&&v.z<=b.maxZ&&v.y< -1e-5){metric.below++;metric.maxDepth=Math.max(metric.maxDepth,-v.y);}
     }
    });
   }
   for(const [id,model] of models)if(!live.has(id)){assert.equal(model.update(null),false);assert.equal(model.root.visible,false);model.dispose();models.delete(id);states.delete(id);stats.removed++;}
   assert.equal(scene.children.length,models.size);assert.equal(states.size,models.size);stats.maxConcurrent=Math.max(stats.maxConcurrent,models.size);
   for(const e of events){
    if(e.kind==='contact'&&e.sourceId>0){stats.contacts++;const f=poses.get(e.sourceId);if(f){assert.equal(f.phase,'contact');assert.equal(f.attackId,e.attackId);}}
    if(e.kind==='attackInterrupted'){stats.interrupts++;const f=poses.get(e.actorId);if(f){assert.equal(f.phase,'stagger');assert.equal(f.attackId,null);}}
   }
   assert.deepEqual(snapshot,control.snapshot());if(snapshot.status==='defeat')break;
  }
  for(const phase of ['move','windup','contact','followThrough','recovery','stagger'])assert.ok(stats.phaseCounts[phase]>0,phase);
  assert.ok(stats.contacts>0&&stats.interrupts>0&&stats.removed>0);
  console.log('G15_C13_ACTIVE_MESH '+JSON.stringify(stats));
  assert.equal(stats.floor.pad.below,0,'active contact pad penetrates deck');
  assert.equal(stats.floor.body.below,0,'active body penetrates deck');
  assert.ok(stats.floor.limb.below<=8&&stats.floor.limb.maxDepth<=.096409,'limb clearance regressed');
 }finally{for(const model of models.values())model.dispose();models.clear();states.clear();}
 assert.equal(scene.children.length,0);
});
