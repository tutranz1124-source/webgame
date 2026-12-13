import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {replayStonebackLifecycle} from './bridgebound-stoneback-lifecycle-replay.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
const box=new THREE.Box3(),v=new THREE.Vector3();
const local=m=>m.root.children.map(o=>[o.name,o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]);
function floor(m,stats){
 m.root.updateMatrixWorld(true);
 assert.ok(box.setFromObject(m.root,true).min.y>=-1e-5);
 m.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert.ok(v.toArray().every(Number.isFinite)&&v.y>=-1e-5);stats.vertices++;}
 });
}
test('C B20/A19 receipt-linked reaction, corpse geometry, reset and bounded lifecycle',()=>{
 const stats={active:0,reaction:0,accent:0,death:0,captured:0,expired:0,vertices:0,causes:{},interruptions:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const models=new Map(),captures=new Map(),scene=new THREE.Scene();
  const get=id=>{if(!models.has(id)){const m=createBridgeboundStoneback(THREE);scene.add(m.root);models.set(id,m);}return models.get(id);};
  try{replayStonebackLifecycle(seed,element,reduced,({snapshot:s,events,out,sampleDeath})=>{
   const shown=new Set();
   for(const row of out.ingress){const m=get(row.actorId);shown.add(row.actorId);assert.ok(m.updateIngress(row,s.bounds[row.anchor<3?'minZ':'maxZ']));}
   for(const row of out.active){
    const m=get(row.actorId);shown.add(row.actorId);assert.ok(m.update(row.pose,row.stance));
    const baseline=local(m);assert.ok(m.updateReaction(row.pose,row.stance,row.reaction));assert.deepEqual(m.root.position.toArray(),row.pose.root);
    stats.active++;
    if(row.reaction){stats.reaction++;const h=out.state.hits.find(h=>h.actorId===row.actorId);assert.ok(h&&h.eventId===row.reaction.eventId);
     assert.deepEqual(local(m).filter(o=>o[0].startsWith('stoneback-leg-')),baseline.filter(o=>o[0].startsWith('stoneback-leg-')));
     if(JSON.stringify(local(m))!==JSON.stringify(baseline))stats.accent++;floor(m,stats);
    }
    m.root.traverse(o=>{if(o.isMesh)assert.equal(o.material.opacity,1);});
   }
   for(const c of out.captured){assert.ok(!captures.has(c.actorId));const kill=events.find(e=>e.eventId===c.terminalEventId),fatal=events.find(e=>e.eventId===c.eventId);
    assert.equal(kill?.kind,'kill');assert.equal(kill.actorId,c.actorId);assert.equal(fatal?.result,'fatal');assert.equal(fatal.kind,c.cause);
    assert.equal(kill.causeEventId,c.eventId);captures.set(c.actorId,c);stats.captured++;stats.causes[c.cause]=(stats.causes[c.cause]??0)+1;
   }
   for(const d of out.deaths){assert.ok(!shown.has(d.actorId));shown.add(d.actorId);const c=captures.get(d.actorId);assert.ok(c);assert.equal(c.terminalEventId,d.terminalEventId);
    const m=get(d.actorId);assert.ok(m.updateDeath(d));assert.equal(m.root.visible,true);assert.equal(m.root.position.x,d.position.x);assert.equal(m.root.position.z,d.position.y);
    floor(m,stats);assert.ok(Math.abs(box.min.y)<1e-5);m.root.traverse(o=>{if(o.isMesh){assert.equal(o.material.opacity,1-d.deathFade);assert.equal(o.material.depthWrite,d.deathFade===0);}});stats.death++;
   }
   for(const [id,c] of captures)if(s.tick-c.tick>=84){assert.ok(!shown.has(id));const m=get(id);assert.ok(m.updateDeath(sampleDeath(c)));assert.equal(m.root.visible,false);captures.delete(id);stats.expired++;}
   for(const [id,m] of models)if(!shown.has(id)){m.dispose();models.delete(id);}
   assert.ok(out.deaths.length<=4);assert.equal(scene.children.length,models.size);
   stats.interruptions+=out.interruptions.length;
  });}finally{for(const m of models.values())m.dispose();assert.equal(scene.children.length,0);}
 }
 for(const k of ['active','reaction','accent','death','captured','expired','vertices'])assert.ok(stats[k]>0,k);
 console.log('G15_C_ACTUAL_LIFECYCLE '+JSON.stringify(stats));
});
