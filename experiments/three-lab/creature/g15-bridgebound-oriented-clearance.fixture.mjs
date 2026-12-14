import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {meshEnvelope,envelopeOverlap} from './bridgebound-oriented-clearance.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {replayGuardedRig} from './bridgebound-guarded-rig-replay.mjs';
test('affine envelope SAT rejects separated parallel rotated boxes, touch, and degenerate input',()=>{
 const g=new THREE.BoxGeometry(12,1,1),m=new THREE.MeshBasicMaterial(),a=new THREE.Mesh(g,m),b=new THREE.Mesh(g,m);
 try{a.rotation.z=b.rotation.z=Math.PI/4;b.position.set(-1.5,1.5,0);
 assert.ok(new THREE.Box3().setFromObject(a,true).intersectsBox(new THREE.Box3().setFromObject(b,true)));
 assert.equal(envelopeOverlap(THREE,meshEnvelope(THREE,a),meshEnvelope(THREE,b)).overlap,false);
 b.position.set(0,0,0);assert.equal(envelopeOverlap(THREE,meshEnvelope(THREE,a),meshEnvelope(THREE,b)).overlap,true);
 a.rotation.z=b.rotation.z=0;b.position.y=1;assert.equal(envelopeOverlap(THREE,meshEnvelope(THREE,a),meshEnvelope(THREE,b)).overlap,false);
 const parent=new THREE.Group();parent.scale.set(2,1,3);parent.add(a);a.rotation.z=.5;b.position.set(100,0,0);assert.equal(envelopeOverlap(THREE,meshEnvelope(THREE,a),meshEnvelope(THREE,b)).overlap,false);
 a.scale.x=0;assert.throws(()=>meshEnvelope(THREE,a),RangeError);
 }finally{g.dispose();m.dispose();}
});
test('actual A22 guarded wrist clearance: tighter affine box broad phase on identical actual frames',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),models=[0,1].map(()=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank,bootProfile:'compact'}));
 const nodes=models.map(m=>{const hands=[],obstacles=[];m.root.traverse(o=>{if(['g15-gauntlet-left','g15-gauntlet-right'].includes(o.name))hands.push(o);if(['g15-chest','g15-helmet','g15-pelvis'].includes(o.name))obstacles.push(o);});assert.equal(hands.length,2);assert.equal(obstacles.length,3);return {hands,obstacles};});
 const stats={frames:0,baseAABB:0,gaitAABB:0,baseSAT:0,gaitSAT:0,basePairs:0,gaitPairs:0,baseSATPairs:0,gaitSATPairs:0,baseDepth:0,gaitDepth:0};
 try{for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']])replayGuardedRig({profile,element},x=>{
 for(let i=0;i<2;i++){
 const m=models[i],f=i?x.gait:x.base,n=nodes[i],k=i?'gait':'base';m.root.position.set(...x.root);m.root.rotation.y=f.heading;assert.ok(m.update(f));m.root.updateMatrixWorld(true);
 const obs=n.obstacles.map(o=>({box:new THREE.Box3().setFromObject(o,true),env:meshEnvelope(THREE,o)}));let aabb=false,sat=false;
 for(const hand of n.hands){const box=new THREE.Box3().setFromObject(hand,true),env=meshEnvelope(THREE,hand);
 for(const o of obs){if(!box.intersectsBox(o.box))continue;aabb=true;stats[k+'Pairs']++;const r=envelopeOverlap(THREE,env,o.env);if(r.overlap){sat=true;stats[k+'SATPairs']++;stats[k+'Depth']=Math.max(stats[k+'Depth'],r.minDepth);}}}
 stats[k+'AABB']+=Number(aabb);stats[k+'SAT']+=Number(sat);
 }stats.frames++;
 });
 assert.equal(stats.frames,24000);assert.ok(stats.baseAABB>0&&stats.gaitAABB>0);for(const k of ['base','gait']){assert.ok(stats[k+'SAT']<=stats[k+'AABB']);assert.ok(stats[k+'SATPairs']<=stats[k+'Pairs']);}
 console.log('G15_C_ORIENTED_CLEARANCE '+JSON.stringify(stats));
 }finally{for(const m of models)m.dispose();bank.dispose();}
});
