// Actual nonfatal core HP impacts + approved B22 angular reaction + C geometry.
// Diagnostic skeleton with existing mesh factories; not live renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleContactChoreography} from './animation/contact-choreography.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors,createHumanoidPartGeometry} from './hero-humanoid-study.mjs';
import {createHumanoidExtremityGeometry} from './hero-extremity-study.mjs';
import {prepareHumanoidRenderFrame} from './hero-render-frame.mjs';
import {createOrganicLimb} from './organic-limb.mjs';
const zero={x:0,y:0},scale=4;
const near=(a,b,tol=1e-5)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<tol,JSON.stringify({a,b}));
const anchors=[1,-1].map(humanoidLimbAnchors);
function solve(old,m,reaction){
 const posture=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:{y:0,pitch:reaction?.pitch??0,roll:reaction?.roll??0,scale:[1,1,1]}});
 const result=sampleHumanoidKinematics(old,{...posture,x:m.x,z:m.y,heading:0,scale,time:m.sampledAt,world:1200,speed:0});
 return {...result,frame:prepareHumanoidRenderFrame({body:posture.body,...result.pose})};
}
function makeRig(geos,mat){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const mesh=(p,g,at,size)=>{const m=new THREE.Mesh(g,mat);p.add(m);m.position.set(...at);m.scale.set(...size);return m;};
 const chest=mesh(body,geos.chest,[0,27,0],[8.1,10.2,4.3]),head=mesh(body,geos.skull,HUMANOID_JOINTS.head,[7.8,9.1,7.1]);
 const feet=[0,1].map(()=>mesh(root,geos.foot,[0,0,0],[3.9,2.4,6.2]));
 const hands=[0,1].map(()=>mesh(body,geos.palm,[0,0,0],[3,3,3]));
 const legs=feet.map(()=>createOrganicLimb(THREE,root,mat,3)),arms=hands.map(()=>createOrganicLimb(THREE,body,mat,4));
 return {root,body,chest,head,feet,hands,legs,arms,apply(m,f){
  root.position.set(m.x,0,m.y);root.scale.setScalar(scale);
  body.position.set(...f.body.position);body.rotation.set(...f.body.rotation);body.scale.set(...f.body.scale);
  for(let i=0;i<2;i++){feet[i].position.set(...f.legs[i].bootCenter);hands[i].position.set(...f.arms[i].end);
   legs[i].update(f.legs[i].points,{type:'leg',kind:'player',floor:0,stretch:f.legs[i].stretch});
   arms[i].update(f.arms[i].points,{type:'arm',kind:'player',stretch:f.arms[i].stretch});}
  root.updateMatrixWorld(true);
 },dispose(){for(const l of [...legs,...arms])l.dispose();}};
}
const world=o=>o.getWorldPosition(new THREE.Vector3()).toArray();
test('actual four-direction HP impacts deform hero mesh and recover without moving planted feet',()=>{
 const unit=new THREE.SphereGeometry(1,24,16),geos={chest:createHumanoidPartGeometry(unit,'chest'),skull:createHumanoidPartGeometry(unit,'skull'),palm:createHumanoidPartGeometry(unit,'palm'),foot:createHumanoidExtremityGeometry(THREE,mergeGeometries,'foot')},mat=new THREE.MeshStandardMaterial(),a=makeRig(geos,mat),b=makeRig(geos,mat);
 let frames=0,active=0,maxHeadShift=0;const directionSamples=[];
 try{for(const [dx,dz] of [[20,0],[-20,0],[0,20],[0,-20]]){
  const sim=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
  sim.spawnTimer=1000;sim.setPause('start',false);sim.enemies=[{id:901,x:sim.position.x+dx,y:sim.position.y+dz,hp:10000}];
  const hp=sim.hp;let x=null,y=null,first=null,prior=null;
  for(let i=0;i<30;i++){
   sim.advance(STEP,zero);
   const m=sim.playerMotionSnapshot,impacts=sim.impactReceiptWindow().receipts,contacts=sim.enemyContactReceiptWindow().receipts;
   const input={enabled:true,actorId:-1,time:sim.elapsed,heading:0,ordinaryContacts:contacts,impacts};
   const reaction=sampleContactChoreography(input).reaction;
   assert.deepEqual(sampleContactChoreography({...input,reduced:true}),{strike:null,reaction:null});
   if(i===0){const c=contacts[0];assert.ok(c&&c.hpDamage>0);assert.equal(c.hpDamage,hp-sim.hp);assert.equal(reaction?.impactId,c.impactId);
    first=reaction;assert.ok(Math.abs(first.pitch)+Math.abs(first.roll)>0);directionSamples.push({dx,dz,pitch:first.pitch,roll:first.roll});}
   const before=JSON.stringify([m,sim.hp,impacts,contacts]);x=solve(x?.state,m,reaction);y=solve(y?.state,m,null);
   assert.equal(x.pose.unreachable,0);assert.deepEqual(x.state.feet,y.state.feet);
   a.apply(m,x.frame);b.apply(m,y.frame);
   const footPositions=a.feet.map(world);
   for(let j=0;j<2;j++){
    near(footPositions[j],world(b.feet[j]));if(prior)near(footPositions[j],prior[j]);
    const box=new THREE.Box3().setFromObject(a.feet[j],true);assert.ok(box.min.y>=-1e-5);
    const w=x.pose.arms[1-j].end;near(world(a.hands[j]),[m.x+scale*w[0],scale*w[1],m.y+scale*w[2]]);
   }
   for(const limb of [...a.legs,...a.arms]){const p=limb.mesh.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite));}
   const headShift=Math.hypot(...world(a.head).map((v,k)=>v-world(b.head)[k]));
   if(reaction){assert.equal(reaction.impactId,first.impactId);assert.ok(headShift>0);active++;maxHeadShift=Math.max(maxHeadShift,headShift);}
   else{near(world(a.head),world(b.head));assert.deepEqual(x.frame,y.frame);}
   prior=footPositions;frames++;
   assert.equal(JSON.stringify([sim.playerMotionSnapshot,sim.hp,sim.impactReceiptWindow().receipts,sim.enemyContactReceiptWindow().receipts]),before);
  }
  assert.equal(sampleContactChoreography({enabled:true,actorId:-1,time:sim.elapsed,heading:0,impacts:sim.impactReceiptWindow().receipts}).reaction,null);
 }
 assert.ok(active>0&&maxHeadShift>0);assert.equal(frames,120);
 assert.ok(directionSamples[0].roll*directionSamples[1].roll<0);assert.ok(directionSamples[2].pitch*directionSamples[3].pitch<0);
 console.log('G14_C36_RECOIL_GEOMETRY '+JSON.stringify({frames,active,maxHeadShift,directionSamples}));
 }finally{a.dispose();b.dispose();for(const g of [unit,...Object.values(geos)])g.dispose();mat.dispose();}
});
