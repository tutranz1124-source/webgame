// C39 diagnostic: actual Spine flight, B27 layering, bilateral wrists and authored grounded feet.
// No live host changes, catch extrapolation, or new damage/animation clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleCombatLayering,applyCombatLayering} from './animation/combat-layering.mjs';
import {sampleStarterMotion} from './animation/starter-motion.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors,createHumanoidPartGeometry} from './hero-humanoid-study.mjs';
import {createHumanoidExtremityGeometry} from './hero-extremity-study.mjs';
import {prepareHumanoidRenderFrame} from './hero-render-frame.mjs';
import {createStarterArtGeometry,returningSpineArtTransform} from './starter-weapon-art.mjs';
const zero={x:0,y:0},scale=4,id=910;
const body={y:0,pitch:0,roll:0,scale:[1,1,1]};
const base={joints:HUMANOID_JOINTS,anchors:[1,-1].map(humanoidLimbAnchors)};
const near=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-5,JSON.stringify({a,b}));
function start(){
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,returningSpine:true,starterWeapon:'returningSpine',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
 s.spawnTimer=1000;s.setPause('start',false);s.enemies=[{id,x:650,y:600,hp:10000}];return s;
}
const observed=s=>JSON.stringify([s.elapsed,s.hp,s.position,s.enemies,s.enemyContactReceiptWindow(),s.impactReceiptWindow(),s.xpEconomy,s.gold]);
test('actual Spine launch, flight, turn and catch preserve exact projectile geometry and layered humanoid hand targets',()=>{
 const sim=start(),control=start(),art=createStarterArtGeometry(THREE,'returningSpine',1),mat=new THREE.MeshStandardMaterial({vertexColors:true}),mesh=new THREE.Mesh(art,mat);
 const unit=new THREE.SphereGeometry(1,24,16),boot=createHumanoidPartGeometry(unit,'boot'),talon=createHumanoidExtremityGeometry(THREE,mergeGeometries,'foot');
 const root=new THREE.Group(),torso=new THREE.Group(),hands=[new THREE.Object3D(),new THREE.Object3D()];root.add(torso);torso.add(...hands);root.scale.setScalar(scale);
 const feet=[boot,talon].map(g=>{const m=new THREE.Mesh(g,mat);m.scale.set(3.9,2.4,6.2);root.add(m);return m;});
 mesh.visible=false;const flights=new Map(),counts={frames:0,launch:0,hit:0,turn:0,catch:0,expire:0,outbound:0,returning:0,movingAttack:0,movingHit:0,armActive:0,paused:0};
 let layer=null,a=null,b=null,minFloor=Infinity,maxTargetError=0,minBootFloor=Infinity,planted=0,maxBootError=0,prior=null;
 const positions=art.attributes.position.array;
 try{for(let n=0;n<180;n++){
  const input=n<120||n>=144?zero:n<132?{x:1,y:0}:{x:0,y:1};
  sim.advance(STEP,input);control.advance(STEP,input);
  const packet=sim.drainArsenalPresentation(),other=control.drainArsenalPresentation();assert.deepEqual(packet,other);
  const m=sim.playerMotionSnapshot,iw=sim.impactReceiptWindow(),cw=sim.enemyContactReceiptWindow();
  assert.equal(iw.gap,false);assert.equal(cw.gap,false);
  for(const q of packet.spineReceipts){
   counts[q.phase]++;
   if(q.phase==='launch'){
    assert.ok(!flights.has(q.projectileId));flights.set(q.projectileId,{attackId:q.attackId,rank:q.rank,turned:false,closed:false,targets:new Set()});
   }
   const f=flights.get(q.projectileId);assert.ok(f&&!f.closed);assert.equal(f.attackId,q.attackId);assert.equal(f.rank,q.rank);
   if(q.phase==='hit'){
    assert.ok(!f.targets.has(q.target.id));f.targets.add(q.target.id);
    assert.ok(iw.receipts.some(e=>e.id===q.target.impactId&&e.target===q.target.id&&e.amount===q.target.hpDamage&&e.born===q.born));
   }else if(q.phase==='turn'){assert.equal(f.turned,false);f.turned=true;}
   else if(q.phase==='catch'){assert.ok(f.turned);f.closed=true;assert.equal(packet.spine,null);}
   else if(q.phase==='expire'){f.closed=true;assert.equal(packet.spine,null);}
  }
  const before=observed(sim),acceptedAttack=packet.attacks.some(q=>['active','follow-through','recovery'].includes(q.phase)&&Number.isFinite(q.releasedAt));
  const args={enabled:true,runId:'c38',actorId:-1,actorKind:'player',time:packet.time,heading:0,snapshot:m,ordinaryContacts:cw.receipts,impacts:iw.receipts,acceptedAttack};
  const result=sampleCombatLayering(layer,args);layer=result.state;
  const clean=sampleHumanoidPosture({...base,body}),hit=sampleHumanoidPosture({...base,body:applyCombatLayering(body,result,{enabled:true,baseExcludesImpact:true})});
  if(result.impactId!==null)assert.ok(iw.receipts.some(e=>e.id===result.impactId&&e.target===-1&&e.amount>0&&!e.dead));
  if(acceptedAttack){assert.equal(result.accent.armForward,0);assert.equal(result.accent.armSide,0);assert.equal(result.accent.armLift,0);}
  const motion=sampleStarterMotion({enabled:true,time:packet.time,heading:0,progression:packet.progression,attacks:packet.attacks});
  if(motion.spine){assert.ok([...flights.values()].some(f=>f.attackId===motion.spine.id));counts.armActive++;}
  // Shared diagnostic target, not the live release/catch hand solver.
  const targets=clean.restHands.map((p,j)=>p.map((v,k)=>v+.35*motion.arms[j].weight*motion.arms[j].offset[k]));
  const k={x:m.x,z:m.y,heading:0,scale,time:m.sampledAt,world:1200,speed:Math.min(5,m.speed/60),handTargets:targets};
  a=sampleHumanoidKinematics(a?.state,{...hit,...k});b=sampleHumanoidKinematics(b?.state,{...clean,...k});
  assert.equal(a.pose.unreachable,0);assert.equal(b.pose.unreachable,0);assert.deepEqual(a.state.feet,b.state.feet);
  for(let j=0;j<2;j++){near(a.pose.arms[j].end,targets[j]);near(a.pose.legs[j].end,b.pose.legs[j].end);}
  const frame=prepareHumanoidRenderFrame({body:hit.body,...a.pose});
  root.position.set(m.x,0,m.y);torso.position.set(...frame.body.position);torso.rotation.set(...frame.body.rotation);torso.scale.set(...frame.body.scale);
  for(let j=0;j<2;j++){hands[j].position.set(...frame.arms[j].end);feet[j].position.set(...frame.legs[j].bootCenter);}
  root.updateMatrixWorld(true);
  const footPositions=[];
  for(let j=0;j<2;j++){
   // Renderer arms are LEFT/RIGHT, IK arms RIGHT/LEFT. Feet stay RIGHT/LEFT.
   const w=hands[j].getWorldPosition(new THREE.Vector3()),expected=new THREE.Vector3(...a.pose.arms[1-j].end).multiplyScalar(scale).add(root.position);
   near(w.toArray(),expected.toArray());maxTargetError=Math.max(maxTargetError,w.distanceTo(expected));
   const f=a.state.feet.feet[j],p=feet[j].getWorldPosition(new THREE.Vector3());
   const expectedFoot=[f.x,f.y+2.4*scale,f.z+1.4*scale];near(p.toArray(),expectedFoot);
   const floor=new THREE.Box3().setFromObject(feet[j],true).min.y;
   assert.ok(floor>=-1e-5);assert.ok(Math.abs(floor-f.y)<1e-5);
   minBootFloor=Math.min(minBootFloor,floor);maxBootError=Math.max(maxBootError,Math.abs(floor-f.y));
   if(prior&&!prior.steps[j]&&!f.step){near(p.toArray(),prior.positions[j]);planted++;}
   footPositions.push(p.toArray());
  }
  prior={steps:a.state.feet.feet.map(f=>!!f.step),positions:footPositions};
  const transform=returningSpineArtTransform(packet.spine);
  mesh.visible=!!transform;
  if(transform){
   const snap=packet.spine,f=flights.get(snap.id);assert.ok(f&&!f.closed);assert.equal(transform.attackId,f.attackId);assert.equal(transform.rank,f.rank);assert.equal(snap.hitCount,f.targets.size);
   assert.equal(transform.returning,f.turned);counts[snap.phase]++;
   mesh.position.set(...transform.position);mesh.rotation.y=transform.yaw;mesh.scale.setScalar(transform.scale);mesh.updateMatrixWorld(true);
   near(mesh.getWorldPosition(new THREE.Vector3()).toArray(),[snap.x,12,snap.y]);
   near(new THREE.Vector3(1,0,0).transformDirection(mesh.matrixWorld).toArray(),[Math.cos(snap.angle),0,Math.sin(snap.angle)]);
   const floor=new THREE.Box3().setFromObject(mesh,true).min.y;assert.ok(floor>=0);minFloor=Math.min(minFloor,floor);
   assert.equal(mesh.geometry,art);assert.equal(art.attributes.position.array,positions);
  }else assert.equal(packet.spine,null);
  if(result.moving&&acceptedAttack)counts.movingAttack++;
  if(result.moving&&result.impactId!==null)counts.movingHit++;
  assert.equal(observed(sim),before);assert.equal(observed(sim),observed(control));counts.frames++;
  if(transform&&!counts.paused){
   // Pause both matched simulations; no new flight integration or receipt.
   sim.setPause('test',true);control.setPause('test',true);sim.advance(.1,zero);control.advance(.1,zero);
   const p=sim.drainArsenalPresentation(),q=control.drainArsenalPresentation();assert.deepEqual(p,q);
   assert.equal(p.time,packet.time);assert.deepEqual(p.spine,packet.spine);assert.equal(p.spineReceipts.length,0);
   assert.deepEqual(returningSpineArtTransform(p.spine),transform);
   sim.setPause('test',false);control.setPause('test',false);counts.paused++;
  }
 }
 for(const k of ['launch','hit','turn','catch','outbound','returning','movingAttack','movingHit','armActive','paused'])assert.ok(counts[k]>0,k+' '+JSON.stringify(counts));
 assert.equal(counts.frames,180);assert.ok(planted>0);console.log('G14_C39_SPINE_GROUNDED '+JSON.stringify({...counts,minFloor,maxTargetError,minBootFloor,maxBootError,planted}));
 }finally{for(const g of [art,unit,boot,talon])g.dispose();mat.dispose();}
});
