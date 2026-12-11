// Actual core movement + B24 posture + C29 render adapter and C art meshes.
// Isolated diagnostic, not the live player rig or bridge-edge collision proof.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleVelocityPosture} from './animation/velocity-posture.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors,createHumanoidPartGeometry} from './hero-humanoid-study.mjs';
import {createHumanoidExtremityGeometry} from './hero-extremity-study.mjs';
import {prepareHumanoidRenderFrame} from './hero-render-frame.mjs';
const zero={x:0,y:0},scale=4;
const near=(a,b,tol=1e-6)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<tol,JSON.stringify({a,b}));
const base={joints:HUMANOID_JOINTS,anchors:[1,-1].map(humanoidLimbAnchors),body:{y:0,pitch:0,roll:0,scale:[1,1,1]}};
function solve(old,m,v,reduced=false){
 const posture=sampleHumanoidPosture({...base,moving:m.speed>1e-5,velocityPostureEnabled:!!v,velocityPosture:v});
 const result=sampleHumanoidKinematics(old,{...posture,x:m.x,z:m.y,heading:0,scale,time:m.sampledAt,world:1200,speed:Math.min(5,m.speed/60),reduced});
 return {...result,frame:prepareHumanoidRenderFrame({body:posture.body,...result.pose})};
}
function meshRig(geometries,material){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const feet=geometries.map(g=>{const m=new THREE.Mesh(g,material);m.scale.set(3.9,2.4,6.2);root.add(m);return m;});
 const hands=[-1,1].map(()=>{const m=new THREE.Object3D();body.add(m);return m;});
 return {root,body,feet,hands,apply(m,f){
  root.position.set(m.x,0,m.y);root.scale.setScalar(scale);
  body.position.set(...f.body.position);body.rotation.set(...f.body.rotation);body.scale.set(...f.body.scale);
  for(let i=0;i<2;i++){feet[i].position.set(...f.legs[i].bootCenter);hands[i].position.set(...f.arms[i].end);}
  root.updateMatrixWorld(true);
 }};
}
const world=o=>o.getWorldPosition(new THREE.Vector3()).toArray();
test('actual movement snapshots preserve authored boot floors and solved wrist locations through accent and recovery',()=>{
 const sim=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
 sim.spawnTimer=1000;sim.setPause('start',false);
 const unit=new THREE.SphereGeometry(1,24,16),boot=createHumanoidPartGeometry(unit,'boot'),talon=createHumanoidExtremityGeometry(THREE,mergeGeometries,'foot'),mat=new THREE.MeshStandardMaterial();
 // Same art and transform in both matched rigs. Different geometry per foot
 // intentionally covers both supported boot variants, not a proposed skin.
 const a=meshRig([boot,talon],mat),b=meshRig([boot,talon],mat);
 let v=null,x=null,y=null,prior=null,frames=0,planted=0,maxHandShift=0,minFloor=Infinity,maxFootDelta=0;
 const step=()=>{
  const m=sim.playerMotionSnapshot,before=JSON.stringify([m,sim.position,sim.hp]);
  v=sampleVelocityPosture(v?.state,{enabled:true,runId:'c35',actorId:-1,time:m.sampledAt,heading:0,snapshot:m});
  x=solve(x?.state,m,v.pose);y=solve(y?.state,m,null);
  assert.equal(x.frame.status,'ready');assert.equal(x.pose.unreachable,0);assert.deepEqual(x.state.feet,y.state.feet);
  a.apply(m,x.frame);b.apply(m,y.frame);
  for(let i=0;i<2;i++){
   const f=x.state.feet.feet[i],pos=world(a.feet[i]),expected=[f.x,f.y+scale*2.4,f.z+scale*1.4];
   near(pos,expected);near(pos,world(b.feet[i]));
   maxFootDelta=Math.max(maxFootDelta,Math.hypot(...pos.map((z,k)=>z-world(b.feet[i])[k])));
   const box=new THREE.Box3().setFromObject(a.feet[i],true);
   assert.ok(box.min.y>=-1e-5);assert.ok(Math.abs(box.min.y-f.y)<1e-5);
   minFloor=Math.min(minFloor,box.min.y);
   const wrist=x.pose.arms[1-i].end;near(world(a.hands[i]),[m.x+scale*wrist[0],scale*wrist[1],m.y+scale*wrist[2]]);
   maxHandShift=Math.max(maxHandShift,Math.hypot(...world(a.hands[i]).map((z,k)=>z-world(b.hands[i])[k])));
   if(prior&&!prior.feet[i].step&&!f.step){near(pos,prior.positions[i]);planted++;}
  }
  prior={feet:x.state.feet.feet,positions:a.feet.map(world)};frames++;
  assert.equal(JSON.stringify([sim.playerMotionSnapshot,sim.position,sim.hp]),before);
 };
 try{
  step();
  for(const direction of [{x:1,y:0},{x:0,y:1}])for(let i=0;i<12;i++){sim.advance(STEP,direction);step();}
  sim.advance(STEP,zero);step();assert.ok(v.pose.settling);
  for(let i=0;i<90;i++){sim.advance(STEP,zero);step();}
  assert.equal(v.pose.settling,false);assert.deepEqual(x.frame,y.frame);
  assert.ok(planted>0&&maxHandShift>.1);assert.equal(frames,116);
  console.log('G14_C35_LOCOMOTION_GEOMETRY '+JSON.stringify({frames,planted,minFloor,maxFootDelta,maxHandShift}));
 }finally{for(const g of [unit,boot,talon])g.dispose();mat.dispose();}
});
