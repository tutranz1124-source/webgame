// G14C10 isolated B8/C9 composition. Synthetic presentation/gait and
// accepted-shaped release snapshots; not an actual game tick or browser run.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands} from './animation/humanoid-combat-hands.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from './hero-humanoid-study.mjs';
import {prepareHumanoidRenderFrame} from './hero-render-frame.mjs';
import {createCreatureController} from './controller.mjs';
import {createSocketSampler} from './sockets.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {previewFixtures,sampleFixture} from './preview-fixtures.mjs';
import {heroStudyRigOptions} from './gallery-catalog.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const anchors=[humanoidLimbAnchors(1),humanoidLimbAnchors(-1)];
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const addOffset=(v,[x,z])=>[v[0]+x,v[1],v[2]+z];
function solveFrame(previous,posture,{time,x,z,heading,gait,combatLoad,bodyOffset,visual,attacks=[],reduced=false,paused=false}){
 const m=mapHumanoidCombatHands({posture,visual,starterInput:{enabled:true,time,heading,progression:{pistonFist:1,returningSpine:1},attacks},gaitBlend:{enabled:true,gait,combatLoad},reduced});
 const q=sampleHumanoidKinematics(previous,{time,x,z,heading,world:900,speed:gait.moving?2:0,gait,combatLoad,reduced,paused,hips:posture.hips.map(v=>addOffset(v,bodyOffset)),shoulders:posture.shoulders.map(v=>addOffset(v,bodyOffset)),restHands:posture.restHands.map(v=>addOffset(v,bodyOffset)),elbowPoles:posture.elbowPoles,profile:posture.profile,handTargets:m.handTargets.map(v=>v?addOffset(v,bodyOffset):null)});
 return {state:q.state,frame:{body:posture.body,...q.pose},mapped:m};
}
const release=(weapon,time,progress)=>({weapon,id:weapon==='pistonFist'?1:2,releasedAt:time-.02,heading:.8,phase:'follow-through',progress});
const neutralVisual=heading=>({animation:{heading},attack:{arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}});
function syntheticSweep(onFrame){
 let previous=null,mapped=0,lifted=0,clamped=0,maxError=0;
 for(let i=0;i<=120;i++){
  const time=i/60+1,heading=.25*Math.sin(i/24),gait={moving:true,swing:Math.sin(i/8)},combatLoad=.2,bodyOffset=[.8*Math.sin(i/11),.4*Math.cos(i/17)];
  const posture=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:{y:.5*Math.sin(i/12),pitch:.06*Math.sin(i/9),roll:.05*Math.cos(i/10),scale:[1,1,1]}});
  const attacks=i>=30&&i<60?[release('pistonFist',time,(i-30)/30)]:i>=75&&i<105?[release('returningSpine',time,(i-75)/30)]:[];
  const q=solveFrame(previous,posture,{time,x:300+i*.9,z:300,heading,gait,combatLoad,bodyOffset,visual:neutralVisual(heading),attacks});
  previous=q.state;const f=prepareHumanoidRenderFrame(q.frame,{bodyOffset});assert.equal(f.status,'ready');
  if(q.mapped.handTargets.some(Boolean))mapped++;if(previous.feet.feet.some(v=>v.y>1e-6))lifted++;clamped+=f.clamped;
  for(let k=0;k<2;k++){
   const v=q.frame.legs[k];assert.deepEqual(f.legs[k].points,[v.root,v.joint,v.end]);
   assert.equal(f.legs[k].bootCenter[1],v.end[1]);
   if(!v.clamped)maxError=Math.max(maxError,dist(v.end,v.target));
  }
  onFrame?.(q,f);
 }
 assert.ok(mapped>40&&lifted>0);assert.ok(maxError<1e-6);
 return {frames:121,mapped,lifted,clamped,maxError};
}
test('actual B8 solver and C9 adapter compose with moving feet and accepted-shaped starter samples',()=>{
 const result=syntheticSweep();console.log('G14_C10_SOLVER '+JSON.stringify(result));
});
test('native B8 and C9 composition retains actual mesh centers, joint rings, and boot geometry evidence',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),results=[];
 for(const rank of ['base',5]){
  const fixture=all.find(x=>x.id==='g14-hero-mask-'+rank),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(fixture),chitinArt:!!fixture.chitinArt});
  const controller=createCreatureController({bodyDuration:.45,heroDetail:true,heroForm:'athletic',heroTorsoStudy:'integrated'});
  let previous=null,sample=null,baseline=null,maxWrist=0,maxElbow=0,maxKnee=0,minBoot=Infinity,minHand=Infinity,clamped=0,mapped=0,lifted=0;
  try{for(let i=0;i<=120;i++){
   const time=i/60+1,heading=.25*Math.sin(i/24),gait={moving:true,swing:Math.sin(i/8)},combatLoad=.2,bodyOffset=[.8*Math.sin(i/11),.4*Math.cos(i/17)];
   sample=sampleFixture(sample,fixture,time,false);
   const {surface,bodyVisual}=controller.sync(sample.progression,time,{reduced:false}),scale=sample.coreScale.map((v,k)=>v*bodyVisual.scale[k]);
   const shift=name=>{const a=createSocketSampler('player',name,surface.sculpt)(scale,{center:[0,24,0],inset:0}).position,b=createSocketSampler('player',name)(anatomyProfile('player').core,{inset:0}).position;return a.map((v,k)=>v-b[k]);};
   const posture=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:sample.visual.body,hipDeltas:[shift('hipFrontRight'),shift('hipFrontLeft')],shoulderDeltas:[shift('armRight'),shift('armLeft')]});
   const attacks=i>=30&&i<60?[release('pistonFist',time,(i-30)/30)]:i>=75&&i<105?[release('returningSpine',time,(i-75)/30)]:[];
   const q=solveFrame(previous,posture,{time,x:300+i*.9,z:300,heading,gait,combatLoad,bodyOffset,visual:neutralVisual(heading),attacks});previous=q.state;
   const f=prepareHumanoidRenderFrame(q.frame,{bodyOffset});assert.equal(f.status,'ready');clamped+=f.clamped;
   if(q.mapped.handTargets.some(Boolean))mapped++;if(previous.feet.feet.some(v=>v.y>1e-6))lifted++;
   rig.update(sample,{accents:true,solvedHumanoidFrame:q.frame,humanoidBodyOffset:bodyOffset});
   const body=rig.root.children[0],direct=(parent,count)=>parent.children.filter(o=>o.isMesh&&o.visible&&o.geometry.index?.count===count);
   const hands=direct(body,840*3),feet=direct(rig.root,672*3),arms=direct(body,336),legs=direct(rig.root,192);
   assert.equal(hands.length,2);assert.equal(feet.length,2);assert.equal(arms.length,2);assert.equal(legs.length,2);
   const center=(mesh,ring)=>{const p=mesh.geometry.attributes.position,v=new THREE.Vector3();for(let j=0;j<8;j++)v.add(new THREE.Vector3().fromBufferAttribute(p,ring*8+j));return v.multiplyScalar(1/8);};
   const minY=(mesh,parent)=>{mesh.updateMatrix();const p=mesh.geometry.attributes.position;let min=Infinity;for(let j=0;j<p.count;j++){const v=new THREE.Vector3().fromBufferAttribute(p,j).applyMatrix4(mesh.matrix);if(parent)v.applyMatrix4(parent.matrix);min=Math.min(min,v.y);}return min;};
   for(let k=0;k<2;k++){
    maxWrist=Math.max(maxWrist,dist(hands[k].position.clone().applyMatrix4(body.matrix).toArray(),q.frame.arms[1-k].end));
    maxElbow=Math.max(maxElbow,dist(center(arms[k],2).applyMatrix4(body.matrix).toArray(),q.frame.arms[1-k].joint));
    maxKnee=Math.max(maxKnee,dist(center(legs[k],2).toArray(),q.frame.legs[k].joint));
    assert.deepEqual(feet[k].position.toArray(),f.legs[k].bootCenter);
    minBoot=Math.min(minBoot,minY(feet[k]));minHand=Math.min(minHand,minY(hands[k],body));
   }
   let meshes=0,triangles=0;rig.root.traverseVisible(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});
   const budget={meshes,triangles};if(!baseline)baseline=budget;else assert.deepEqual(budget,baseline);
  }
  assert.ok(maxWrist<1e-8&&maxElbow<1e-5&&maxKnee<1e-5);assert.ok(mapped>40&&lifted>0);
  assert.ok([minBoot,minHand].every(Number.isFinite));
  results.push({rank,frames:121,mapped,lifted,clamped,maxWrist,maxElbow,maxKnee,minBoot,minHand,budget:baseline});
  }finally{rig.dispose();}assert.equal(scene.children.length,0);
 }
 console.log('G14_C10_NATIVE_MESH '+JSON.stringify(results));
});
