import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStonebackIngress as sample,sampleStonebackIngressPath as path} from './animation/bridgebound-stoneback-ingress.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
const v=new THREE.Vector3();
const counters=()=>({frames:0,vertices:0,penetrations:0,depth:0,byMesh:{},maxLengthError:0,maxTargetError:0,climb:0,crest:0,land:0,retract:0});
function verify(model,f,edge,stats){
 const before=JSON.stringify(f);assert.ok(model.updateIngress(f,edge));assert.equal(JSON.stringify(f),before);
 model.root.updateMatrixWorld(true);assert.deepEqual(model.root.position.toArray(),f.root);assert.equal(model.root.rotation.y,f.yaw);
 const forward=f.anchor<3?1:-1,y=22-3*f.brace,wall=(edge-f.root[2])*forward,grip=f.visualStage==='land'?0:Math.max(0,Math.min(1,wall/18));
 stats.frames++;stats[f.state]++;
 for(const side of [-1,1]){
  const reach=side===-1?f.leftReach:f.rightReach,lift=side===-1?2*f.kneeLift:0;
  const hand=[side*12,7+(Math.max(7,-f.root[1]-4+2*reach)-7)*grip,9+4.5*grip],foot=[side*(8+1.5*f.brace),2.4+lift,-7+lift];
  for(const [name,target] of [['arm-'+side+'-fist',hand],['leg-'+side+'-foot',foot]]){
   const error=model.root.getObjectByName('stoneback-'+name).position.distanceTo(new THREE.Vector3(...target));stats.maxTargetError=Math.max(stats.maxTargetError,error);assert.ok(error<1e-6,name+' reach');
  }
  for(const [kind,upper,lower] of [['arm',14,14],['leg',10,12]]){
   const u=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-upper'),l=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-lower');
   const error=Math.max(Math.abs(u.scale.y-upper),Math.abs(l.scale.y-lower));stats.maxLengthError=Math.max(stats.maxLengthError,error);assert.ok(error<1e-6);
  }
 }
 // Conservative solid half-space approximation: inside bridge AND below deck.
 // Not a certified actual bridge mesh or individual handhold collision test.
 model.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));stats.vertices++;const inward=(v.z-edge)*forward;if(v.y< -1e-5&&inward>1e-5){stats.penetrations++;stats.byMesh[o.name]=(stats.byMesh[o.name]??0)+1;stats.depth=Math.max(stats.depth,Math.min(-v.y,inward));}}});
 if(f.visualStage==='land'&&f.progress===1){const neutral={runId:f.runId,actorId:f.actorId,tick:f.tick,root:f.root,yaw:f.yaw,phase:'idle',brace:0,armRaise:0,slamDrive:0,recoveryExposure:0,stagger:0,step:0};const p=model.root.children.map(o=>[o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]);assert.ok(model.update(neutral));assert.deepEqual(model.root.children.map(o=>[o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]),p);}
}
test('C27 natural ingress rig preserves A09 and clears ideal deck/wall',()=>{
 const stats=counters(),sides=new Set(),bySide={north:0,south:0};let admitted=0;
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('ingress-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('ingress-'+seed+'-'+element,seed,'breach'),model=createBridgeboundStoneback(THREE),lowModel=createBridgeboundStoneback(THREE);
  try{for(let i=0;i<24000;i++){
   const b=run.snapshot(),skill=b.skills.find(k=>k.available),input={purchase:skill?{runId:b.runId,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:b.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.creatures.find(a=>a.species==='stoneback');
   for(const e of events)if(e.kind==='ingress'&&e.actorId===a?.id&&e.state==='active')admitted++;
   if(a&&['climb','crest','land','retract'].includes(a.state)&&s.status==='running'){
    const entry=BRIDGEBOUND_ANCHORS[a.anchor],f=sample(s,a.id,entry,BRIDGEBOUND_V1.ingress),low=sample(s,a.id,entry,BRIDGEBOUND_V1.ingress,{reduced:true});assert.ok(f&&low);assert.deepEqual(f.root,low.root);sides.add(entry.side);
    assert.equal(a.targetable,false);assert.equal(a.attack,null);for(const e of events)if(e.kind==='contact')assert.ok(e.sourceId!==a.id&&e.targetId!==a.id);
    verify(model,f,entry.edgeZ,stats);verify(lowModel,low,entry.edgeZ,stats);bySide[entry.side]+=2;
   }else{model.update(null);lowModel.update(null);}
   if(s.status==='defeat')break;
  }}finally{model.dispose();lowModel.dispose();}
 }
 assert.ok(stats.climb>0&&stats.crest>0&&stats.land>0&&admitted>0);assert.ok(bySide.north>0&&bySide.south>0,'advanced encounter must exercise both sides naturally');console.log('G15_C_ADVANCED_INGRESS '+JSON.stringify({...stats,admitted,bySide,sides:[...sides]}));assert.equal(stats.penetrations,0,'ideal wall/deck penetration');
});
test('C27 synthetic both sides and retract, landing parity, invalid inputs',()=>{
 const stats=counters(),model=createBridgeboundStoneback(THREE);
 try{for(const side of ['north','south'])for(const reduced of [false,true])for(const state of ['climb','crest','land','retract'])for(let i=0;i<=50;i++){
  const edge=side==='north'?530:670,entry={side,edgeZ:edge,landing:{x:600,y:edge+(side==='north'?16:-16)}},progress=i/50,pose=path(state,progress,entry,{reduced});assert.ok(pose);
  const f={runId:'synthetic',actorId:1,tick:i,anchor:side==='north'?0:3,state,progress,reservedLanding:[entry.landing.x,0,entry.landing.y],...pose};
  verify(model,f,edge,stats);if(i===0){assert.equal(model.updateIngress({...f,root:[NaN,0,0]},edge),false);assert.equal(model.root.visible,false);}
 }}finally{model.dispose();}
 console.log('G15_C27_INGRESS_SYNTHETIC '+JSON.stringify(stats));assert.equal(stats.penetrations,0,'ideal wall/deck penetration');
});
