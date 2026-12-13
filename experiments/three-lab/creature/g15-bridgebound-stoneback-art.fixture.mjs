import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_ELITE as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as sample} from './animation/bridgebound-stoneback.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';

test('C19 actual A09/B12 heavy intent drives separate Stoneback geometry',()=>{
 const phases=new Set(),stats={frames:0,contacts:0,starts:0,bonuses:0,maxArmLengthError:0,maxLegLengthError:0,minY:Infinity,below:0,vertices:0,maxDepth:0,belowByMesh:{},maxTargetError:0,maxSocketPositionError:0,maxSocketRotationError:0,socketChecks:0};
 const v=new THREE.Vector3(),box=new THREE.Box3(),scene=new THREE.Scene();
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach');
  let state=null;const model=createBridgeboundStoneback(THREE);scene.add(model.root);
  try{
   // Shared material budget and deliberate stone/plate distinction.
   const materials=new Set(),geometries=new Set();let meshCount=0;
   model.root.traverse(o=>{if(o.isMesh){meshCount++;materials.add(o.material);geometries.add(o.geometry);}});
   assert.equal(meshCount,27);assert.equal(materials.size,5);assert.equal(geometries.size,4);
   for(const [name,color,faceted] of [['torso',0x84917c,true],['carapace',0x50677a,true],['ridge-0',0xd3a35b,true],['arm-1-upper',0x685044,false],['eye-1',0xffce80,false]]){
    const material=model.root.getObjectByName('stoneback-'+name).material;
    assert.equal(material.color.getHex(),color);assert.equal(material.flatShading,faceted);
    assert.equal(material.emissive.getHex(),0);
   }
   for(let i=0;i<18000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available);
    const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
    const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
    const a=s.creatures.find(a=>a.species==='stoneback');
    for(const e of events){if(e.kind==='attackStarted'&&e.attack.definitionId==='stonebackSlam')stats.starts++;if(e.kind==='contact'&&e.sourceId===a?.id&&e.hpDamage>0)stats.contacts++;if(e.kind==='contact'&&e.recoveryBonus>0)stats.bonuses++;}
    if(a&&s.status==='running'&&a.state==='active'){
     const q=sample(state,{snapshot:s,actorId:a.id,rules});assert.ok(q);state=q.state;
     const f=q.frame,unchanged=JSON.stringify(f);assert.ok(model.update(f));model.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),unchanged);
     assert.deepEqual(model.root.position.toArray(),[a.position.x,0,a.position.y]);assert.equal(model.root.rotation.y,f.yaw);
     stats.frames++;phases.add(f.phase);
     // Invert the owner's rigid rotation and translation, not mesh scale.
     // Every actual frame must preserve socket offsets and orientation.
     for(const [owner,name,offset] of [['head','brow',[0,2,2.8]],['head','eye--1',[-2.4,.7,5]],['head','eye-1',[2.4,.7,5]],['carapace','ridge--1',[-5,7,-1]],['carapace','ridge-0',[0,7,-1]],['carapace','ridge-1',[5,7,-1]]]){
      const p=model.root.getObjectByName('stoneback-'+owner),o=model.root.getObjectByName('stoneback-'+name);assert.ok(p&&o,name);
      const local=o.position.clone().sub(p.position).applyQuaternion(p.quaternion.clone().invert());
      const error=local.distanceTo(new THREE.Vector3(...offset)),rotationError=1-Math.min(1,Math.abs(o.quaternion.dot(p.quaternion)));
      stats.maxSocketPositionError=Math.max(stats.maxSocketPositionError,error);stats.maxSocketRotationError=Math.max(stats.maxSocketRotationError,rotationError);stats.socketChecks++;
      assert.ok(error<1e-6,name+' socket translation');assert.ok(rotationError<1e-12,name+' socket rotation');
     }
     for(const side of [-1,1]){
      const {brace,armRaise,slamDrive,stagger,step}=f,z=2*slamDrive+1.2*step-2*stagger;
      const expectedArm=new THREE.Vector3(side*(12-3*slamDrive),7+24*armRaise-3*slamDrive,z+9+10*slamDrive-3*armRaise),expectedFoot=new THREE.Vector3(side*(8+1.5*brace),2.4,-7);
      for(const [name,target] of [['arm-'+side+'-fist',expectedArm],['leg-'+side+'-foot',expectedFoot]]){
       const error=model.root.getObjectByName('stoneback-'+name).position.distanceTo(target);stats.maxTargetError=Math.max(stats.maxTargetError,error);assert.ok(error<1e-6,name+' target');
      }
      for(const [kind,upper,lower] of [['arm',14,14],['leg',10,12]]){
       const u=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-upper'),l=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-lower');
       const error=Math.max(Math.abs(u.scale.y-upper),Math.abs(l.scale.y-lower));const key=kind==='arm'?'maxArmLengthError':'maxLegLengthError';stats[key]=Math.max(stats[key],error);assert.ok(error<1e-6);
      }
      const foot=model.root.getObjectByName('stoneback-leg-'+side+'-foot');assert.ok(box.setFromObject(foot,true).min.y>=-1e-5);
     }
     model.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));stats.vertices++;stats.minY=Math.min(stats.minY,v.y);if(v.y< -1e-5){stats.below++;stats.belowByMesh[o.name]=(stats.belowByMesh[o.name]??0)+1;stats.maxDepth=Math.max(stats.maxDepth,-v.y);}}});
     assert.deepEqual(sample(state,{snapshot:s,actorId:a.id,rules}),q);
    }else{assert.equal(model.update(null),false);assert.equal(model.root.visible,false);state=null;}
    if(s.status==='defeat')break;
   }
  }finally{model.dispose();model.dispose();}assert.equal(scene.children.length,0);
 }
 for(const phase of ['windup','contact','followThrough','recovery'])assert.ok(phases.has(phase),phase);
 assert.ok(stats.contacts>0&&stats.starts>0&&stats.bonuses>0);
 assert.equal(stats.socketChecks,stats.frames*6);
 console.log('G15_C24_STONEBACK '+JSON.stringify({...stats,phases:[...phases]}));
 assert.equal(stats.below,0,'All sampled Stoneback vertices must remain above the ground plane');
});
