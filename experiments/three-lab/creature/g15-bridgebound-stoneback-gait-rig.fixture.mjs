import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_ELITE as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as sample} from './animation/bridgebound-stoneback.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';
import {sampleBridgeboundStonebackGait as gait} from './animation/bridgebound-stoneback-gait.mjs';
import {sampleBridgeboundStonebackStance as stance} from './animation/bridgebound-stoneback-stance.mjs';

test('C25 actual B17/B18 gait targets drive articulated Stoneback geometry',()=>{
 const phases=new Set(),stats={frames:0,contacts:0,starts:0,bonuses:0,maxArmLengthError:0,maxLegLengthError:0,minY:Infinity,below:0,vertices:0,maxDepth:0,belowByMesh:{},maxTargetError:0,maxSocketPositionError:0,maxSocketRotationError:0,socketChecks:0,liftedFeet:0,lockedFeet:0,maxAnchorError:0,reducedFrames:0,maxFootStep:0,consecutiveLocks:0,maxLockedDrift:0,stepByPhase:{},maxStepDetail:null,largeSteps:[]};
 const v=new THREE.Vector3(),box=new THREE.Box3(),scene=new THREE.Scene();
 for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const run=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach');
  let state=null,gaitState=null,stanceState=null,priorFeet=null;const model=createBridgeboundStoneback(THREE);scene.add(model.root);
  try{
   for(let i=0;i<24000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available);
    const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
    const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
    const a=s.creatures.find(a=>a.species==='stoneback');
    for(const e of events){if(e.kind==='attackStarted'&&e.attack.definitionId==='stonebackSlam')stats.starts++;if(e.kind==='contact'&&e.sourceId===a?.id&&e.hpDamage>0)stats.contacts++;if(e.kind==='contact'&&e.recoveryBonus>0)stats.bonuses++;}
    if(a&&s.status==='running'&&a.state==='active'){
     const q=sample(state,{snapshot:s,actorId:a.id,rules,reduced});assert.ok(q);state=q.state;
     const f=q.frame,unchanged=JSON.stringify(f);
     const g=gait(gaitState,f,{reduced});assert.ok(g);gaitState=g.state;
     const st=stance(stanceState,g.frame,[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]})));assert.ok(st);stanceState=st.state;
     const stanceBefore=JSON.stringify(st.frame);assert.ok(model.update(f,st.frame));assert.equal(JSON.stringify(st.frame),stanceBefore);
     if(reduced)stats.reducedFrames++;model.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),unchanged);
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
     const currentFeet=[];
     for(const side of [-1,1]){
      const {brace,armRaise,slamDrive,stagger,step}=f,z=2*slamDrive+1.2*step-2*stagger;
      const expectedArm=new THREE.Vector3(side*(12-3*slamDrive),7+24*armRaise-3*slamDrive,z+9+10*slamDrive-3*armRaise),expectedFoot=new THREE.Vector3(...st.frame.feet[side===-1?0:1].target);
      for(const [name,target] of [['arm-'+side+'-fist',expectedArm],['leg-'+side+'-foot',expectedFoot]]){
       const error=model.root.getObjectByName('stoneback-'+name).position.distanceTo(target);stats.maxTargetError=Math.max(stats.maxTargetError,error);assert.ok(error<1e-6,name+' target');
      }
      for(const [kind,upper,lower] of [['arm',14,14],['leg',10,12]]){
       const u=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-upper'),l=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-lower');
       const error=Math.max(Math.abs(u.scale.y-upper),Math.abs(l.scale.y-lower));const key=kind==='arm'?'maxArmLengthError':'maxLegLengthError';stats[key]=Math.max(stats[key],error);assert.ok(error<1e-6);
      }
      const foot=model.root.getObjectByName('stoneback-leg-'+side+'-foot'),sf=st.frame.feet[side===-1?0:1];assert.ok(box.setFromObject(foot,true).min.y>=-1e-5);
      if(sf.target[1]>2.4+1e-6)stats.liftedFeet++;
      const world=foot.getWorldPosition(new THREE.Vector3()),index=side===-1?0:1,prior=priorFeet?.[index];
      if(prior?.actorId===f.actorId&&prior.tick+1===f.tick){const step=world.distanceTo(prior.world);const phaseKey=prior.phase+'->'+f.phase,localDelta=new THREE.Vector3(...sf.target).distanceTo(prior.local),rootDelta=new THREE.Vector3(...f.root).distanceTo(prior.root),yawDelta=Math.abs(Math.atan2(Math.sin(f.yaw-prior.yaw),Math.cos(f.yaw-prior.yaw)));
       const detail={seed,element,reduced,actorId:f.actorId,tick:f.tick,side,phaseKey,step,localDelta,rootDelta,yawDelta,wasLocked:prior.locked,locked:sf.locked,released:sf.released};
       const bucket=stats.stepByPhase[phaseKey]??{count:0,max:0,maxYaw:0,maxLocal:0,maxRoot:0};bucket.count++;bucket.max=Math.max(bucket.max,step);bucket.maxYaw=Math.max(bucket.maxYaw,yawDelta);bucket.maxLocal=Math.max(bucket.maxLocal,localDelta);bucket.maxRoot=Math.max(bucket.maxRoot,rootDelta);stats.stepByPhase[phaseKey]=bucket;
       if(step>stats.maxFootStep){stats.maxFootStep=step;stats.maxStepDetail=detail;}if(step>4){stats.largeSteps.push(detail);stats.largeSteps.sort((a,b)=>b.step-a.step);stats.largeSteps.length=Math.min(12,stats.largeSteps.length);}if(sf.locked&&prior.locked&&JSON.stringify(sf.anchor)===JSON.stringify(prior.anchor)){stats.consecutiveLocks++;stats.maxLockedDrift=Math.max(stats.maxLockedDrift,step);assert.ok(step<1e-6,'consecutive locked foot drift');}}
      currentFeet.push({actorId:f.actorId,tick:f.tick,world,phase:f.phase,yaw:f.yaw,root:new THREE.Vector3(...f.root),local:new THREE.Vector3(...sf.target),locked:sf.locked,anchor:sf.anchor});
      if(sf.locked){stats.lockedFeet++;const error=world.distanceTo(new THREE.Vector3(...sf.anchor));stats.maxAnchorError=Math.max(stats.maxAnchorError,error);assert.ok(error<1e-6,'locked foot must reach world anchor');}
     }
     priorFeet=currentFeet;
     model.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));stats.vertices++;stats.minY=Math.min(stats.minY,v.y);if(v.y< -1e-5){stats.below++;stats.belowByMesh[o.name]=(stats.belowByMesh[o.name]??0)+1;stats.maxDepth=Math.max(stats.maxDepth,-v.y);}}});
     assert.deepEqual(sample(state,{snapshot:s,actorId:a.id,rules,reduced}),q);
    }else{assert.equal(model.update(null),false);assert.equal(model.root.visible,false);state=null;gaitState=null;stanceState=null;priorFeet=null;}
    if(s.status==='defeat')break;
   }
  }finally{model.dispose();model.dispose();}assert.equal(scene.children.length,0);
 }
 for(const phase of ['windup','contact','followThrough','recovery'])assert.ok(phases.has(phase),phase);
 assert.ok(stats.contacts>0&&stats.starts>0&&stats.bonuses>0);
 assert.equal(stats.socketChecks,stats.frames*6);assert.ok(stats.liftedFeet>0&&stats.lockedFeet>0&&stats.reducedFrames>0&&stats.consecutiveLocks>0);
 console.log('G15_C_ADVANCED_GAIT '+JSON.stringify({...stats,phases:[...phases]}));
 assert.equal(stats.below,0,'All sampled Stoneback vertices must remain above the ground plane');
});

test('C25 optional stance rejects mismatched or unbounded targets and restores default pose',()=>{
 const model=createBridgeboundStoneback(THREE),f={runId:'rig',actorId:1,tick:1,root:[0,0,0],yaw:0,phase:'idle',brace:0,armRaise:0,slamDrive:0,recoveryExposure:0,stagger:0,step:0};
 const st={runId:f.runId,actorId:1,tick:1,root:[0,0,0],yaw:0,feet:[{side:-1,target:[-8,2.4,-7]},{side:1,target:[8,2.4,-7]}]};
 try{assert.ok(model.update(f,st));assert.equal(model.update(f,{...st,tick:2}),false);assert.equal(model.root.visible,false);assert.equal(model.update(f,{...st,feet:[{side:-1,target:[-80,2.4,-7]},st.feet[1]]}),false);assert.ok(model.update(f));assert.deepEqual(model.root.getObjectByName('stoneback-leg--1-foot').position.toArray().map((v,i)=>Math.abs(v-[-8,2.4,-7][i])<1e-6),[true,true,true]);}finally{model.dispose();}
});
