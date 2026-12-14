import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
import {replayGuardianRig} from './bridgebound-guardian-rig-replay.mjs';
const meshes=m=>m.root.children.filter(o=>o.isMesh);
const topology=m=>meshes(m).map(o=>[o.name,o.geometry.index?.count??o.geometry.attributes.position.count]);
const sockets=m=>meshes(m).map(o=>[o.name,o.position.toArray(),o.quaternion.toArray()]);
const bounds=new THREE.Box3();
test('Guardian Forged profile: matched actual pose, lifecycle, mesh budget and per-actor material isolation',()=>{
 assert.throws(()=>createBridgeboundStoneback(THREE,{profile:'unknown'}),RangeError);
 const a=createBridgeboundStoneback(THREE),b=createBridgeboundStoneback(THREE,{profile:'guardianForged'});
 const stats={active:0,ingress:0,corpses:0,expired:0,defeats:0,maxDraws:0,maxTriangles:0,minFloor:Infinity};
 try{
  assert.equal(a.profile,'classic');assert.equal(b.profile,'guardianForged');assert.deepEqual(topology(a),topology(b));
  const color=m=>meshes(m).map(o=>o.material.color.getHex());assert.notDeepEqual(color(a),color(b));
  assert.notEqual(meshes(a)[0].material,meshes(b)[0].material);
  for(const reduced of [false,true])for(const [seed,profile] of [[0,'guardianPatternPractice'],[0,'guardianPatternTrial'],[2,'guardianPatternTrial']]){
   replayGuardianRig({seed,profile,reduced},x=>{
    const {guardian:g,snapshot:s,out,victory,corpse}=x;
    if(s.status==='running'&&g){
     const row=out.active.find(r=>r.actorId===g.id),ing=out.ingress.find(r=>r.actorId===g.id);
     if(ing){for(const m of [a,b])assert.ok(m.updateIngress(ing,s.bounds[ing.anchor<3?'minZ':'maxZ']));stats.ingress++;}
     if(row){for(const m of [a,b]){assert.ok(m.updateReaction(row.pose,row.stance,row.reaction));m.root.updateMatrixWorld(true);const min=bounds.setFromObject(m.root,true).min.y;assert.ok(min>=-1e-5);stats.minFloor=Math.min(stats.minFloor,min);}
      // Reaction floor fallback can legitimately differ; compare base poses independently.
      for(const m of [a,b])assert.ok(m.update(row.pose,row.stance));stats.active++;}
     if(row||ing){assert.deepEqual(sockets(a),sockets(b));assert.deepEqual(a.root.position.toArray(),b.root.position.toArray());assert.deepEqual(a.root.quaternion.toArray(),b.root.quaternion.toArray());}
    }
    if(victory){assert.ok(corpse);for(let age=0;age<=84;age++){
     const d=x.sampleDeath(corpse,age);assert.ok(a.updateDeath(d));assert.ok(b.updateDeath(d));
     if(age===84){assert.equal(a.root.visible,false);assert.equal(b.root.visible,false);stats.expired++;continue;}
     assert.deepEqual(sockets(a),sockets(b));assert.deepEqual(a.root.quaternion.toArray(),b.root.quaternion.toArray());
     for(const m of [a,b]){m.root.updateMatrixWorld(true);assert.ok(Math.abs(bounds.setFromObject(m.root,true).min.y)<1e-5);assert.equal(m.root.position.x,corpse.position.x);assert.equal(m.root.position.z,corpse.position.y);}
     assert.deepEqual(meshes(a).map(o=>o.material.opacity),meshes(b).map(o=>o.material.opacity));stats.corpses++;
    }}else if(s.status==='defeat'){assert.equal(victory,null);stats.defeats++;}
   });
  }
  stats.maxDraws=meshes(b).length;stats.maxTriangles=topology(b).reduce((n,x)=>n+x[1]/3,0);
  assert.ok(stats.active&&stats.ingress&&stats.corpses&&stats.expired&&stats.defeats);assert.ok(stats.maxDraws<=30&&stats.maxTriangles<3000);
  console.log('G15_C_GUARDIAN_IDENTITY '+JSON.stringify(stats));
 }finally{a.dispose();b.dispose();}
});
