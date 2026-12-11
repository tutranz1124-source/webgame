import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {sampleArsenalFrame} from './animation/arsenal-frame.mjs';
import {sampleHumanoidPosture} from './animation/humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './animation/humanoid-kinematics.mjs';
import {mapHumanoidCombatHands} from './animation/humanoid-combat-hands.mjs';
import {createPistonHandArt} from './piston-hand-art.mjs';
// Actual A21 packets, B18 poses and C18 Three.js geometry. This is an
// isolated root-local hand fixture, not D's live renderer or a full rig.
const start=()=>{const s=new VisualCombat(false,new GoldWallet(17),false,false,{pistonFist:true,returningSpine:true,sporeMortar:true,reactiveCarapace:true,starterWeapon:'pistonFist',selectableStartersOnly:true,pauseOnLevelUp:false,cosmeticOnlyGold:true});s.setPause('start',false);s.spawnTimer=1000;return s;};
const anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
const posture=sampleHumanoidPosture({joints:{bodyLift:16,legUpper:15,legLower:16},anchors,body:{y:0,pitch:.04,roll:.02,scale:[1,1,1]}});
const visual={animation:{heading:0},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[16,15,4],tension:0}]}};
const gait={moving:true,swing:.8},combatLoad=.4,gaitBlend={enabled:true,gait,combatLoad};
function rig(){
 const root=new THREE.Group(),unit=new THREE.SphereGeometry(1,8,6),fusion=unit.clone(),skin=new THREE.MeshStandardMaterial(),hand=new THREE.Mesh(unit,skin);
 root.add(hand);hand.scale.set(3,4,5);
 const art=createPistonHandArt({THREE,hand}),v=new THREE.Vector3();
 function floor(g){root.updateMatrixWorld(true);let min=Infinity;const p=g.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(hand.matrixWorld);min=Math.min(min,v.y);}return min;}
 return {root,unit,fusion,skin,hand,art,floor,dispose(){art.dispose();unit.dispose();fusion.dispose();skin.dispose();}};
}
function draw(s,packet,old,runId,r,enabled=true){
 const out=sampleArsenalFrame(old,{...packet,runId,enabled,heading:0});
 const mapped=mapHumanoidCombatHands({posture,visual,gaitBlend,starterInput:out.starterInput,clearanceStudy:true});
 assert.deepEqual(mapped.starterMotion,out.motion);
 const k=sampleHumanoidKinematics(null,{...posture,x:s.position.x,z:s.position.y,heading:0,time:packet.time,world:1800,gait,combatLoad,handTargets:mapped.handTargets});
 assert.equal(k.pose.unreachable,0);
 for(let i=0;i<2;i++)if(mapped.handTargets[i])assert.ok(Math.hypot(...k.pose.arms[i].end.map((v,j)=>v-mapped.handTargets[i][j]))<1e-8);
 r.art.prepare();r.hand.position.set(...k.pose.arms[0].end);const transform=()=>[...r.hand.position.toArray(),...r.hand.scale.toArray(),...r.hand.quaternion.toArray()];
 const before=transform();
 const applied=r.art.apply({enabled:enabled&&!packet.terminal,progression:packet.progression,ordinaryGeometries:[r.unit],acceptGeometry:({geometry})=>r.floor(geometry)>=-1e-7});
 assert.deepEqual(transform(),before);
 if(enabled&&!packet.terminal){assert.equal(applied.mode,'piston');assert.equal(applied.rank,packet.progression.pistonFist);assert.equal(applied.triangles,720);assert.ok(r.hand.material.vertexColors);}
 else assert.equal(applied.mode,'disabled');
 return {out,min:r.floor(r.hand.geometry),applied,wrist:k.pose.arms[0].end};
}
test('actual Piston releases across five ranks and four directions compose with native installed art',()=>{
 const r=rig();let frames=0,min=Infinity,releases=0;
 try{
  for(let rank=1;rank<=5;rank++)for(const [dx,dy] of [[50,0],[0,50],[-50,0],[0,-50]])for(const shield of [false,true]){
   const s=start();s.progression.pistonFist=rank;
   const target={id:100,x:s.position.x+dx,y:s.position.y+dy,hp:1000,...(shield?{shield:{sourceId:999,hp:1000,expiresAt:10}}:{})};s.enemies=[target];
   s.updatePistonFist();const first=s.drainArsenalPresentation(),[cue]=first.pistonReceipts,impacts=s.drainImpacts();
   assert.equal(cue.rank,rank);assert.equal(cue.target.hpDamage,shield?0:32+(rank-1)*10);assert.equal(cue.target.impactId,shield?null:impacts[0].id);releases++;
   let state=null,g=null,firstPose=null;const hp=target.hp;
   for(let j=0;j<=20;j++){
    s.elapsed=j*.02;const packet=j===0?first:s.drainArsenalPresentation();
    if(j)assert.deepEqual(packet.pistonReceipts,[]);
    const q=draw(s,packet,state,'case-'+releases,r);state=q.out.state;
    if(j===0){assert.equal(q.out.motion.piston.id,cue.attackId);assert.ok(Math.abs(q.out.motion.piston.dx-Math.cos(cue.angle))<1e-8);assert.ok(Math.abs(q.out.motion.piston.dz-Math.sin(cue.angle))<1e-8);firstPose=q.wrist;g=r.hand.geometry;}
    else assert.equal(r.hand.geometry,g);
    if(j===20){assert.equal(q.out.motion.piston,null);assert.ok(Math.hypot(...q.wrist.map((v,i)=>v-firstPose[i]))>1);}
    assert.equal(target.hp,hp);assert.equal(s.gold,17);min=Math.min(min,q.min);frames++;
   }
   r.art.reset();assert.equal(r.hand.geometry,r.unit);assert.equal(r.hand.material,r.skin);
  }
  assert.equal(releases,40);assert.equal(frames,840);assert.ok(min>=-1e-7);
  console.log('G14_B20_PISTON_NATIVE '+JSON.stringify({releases,frames,minFloor:min}));
 }finally{r.dispose();}
});
test('single-consumer fixed-step packets preserve gameplay parity, paused art and terminal cleanup',()=>{
 const a=start(),b=start(),r=rig();let state=null,seen=0,frames=0;
 try{
  for(const s of [a,b])s.enemies=[{id:100,x:s.position.x+50,y:s.position.y,hp:1000}];
  for(let i=0;i<180;i++){
   a.advance(1/60,{x:0,y:0});b.advance(1/60,{x:0,y:0});
   const p=a.drainArsenalPresentation(),q=draw(a,p,state,'fixed',r);state=q.out.state;seen+=p.pistonReceipts.length;frames++;
   assert.deepEqual(p.pistonReceipts,b.drainPistonCues());assert.deepEqual(a.drainArsenalPresentation().pistonReceipts,[]);
   assert.deepEqual(a.runStats,b.runStats);assert.deepEqual(a.combatContributions,b.combatContributions);assert.deepEqual(a.drainImpacts(),b.drainImpacts());
  }
  assert.ok(seen>0);
  const before=a.drainArsenalPresentation(),q=draw(a,before,state,'fixed',r);state=q.out.state;const geometry=r.hand.geometry;
  a.setPause('manual',true);a.advance(1/60,{x:0,y:0});const held=a.drainArsenalPresentation(),h=draw(a,held,state,'fixed',r);state=h.out.state;
  assert.equal(held.time,before.time);assert.deepEqual(h.out.motion,q.out.motion);assert.deepEqual(h.wrist,q.wrist);assert.equal(r.hand.geometry,geometry);
  r.art.prepare();r.hand.geometry=r.fusion;assert.equal(r.art.apply({enabled:true,progression:held.progression,ordinaryGeometries:[r.unit],acceptGeometry:()=>true}).mode,'mutation-priority');assert.equal(r.hand.geometry,r.fusion);
  r.hand.geometry=r.unit;a.setPause('manual',false);a.abandonRun();const terminal=a.drainArsenalPresentation(),end=draw(a,terminal,state,'fixed',r);
  assert.equal(end.out.state.terminal,true);assert.equal(end.out.motion.piston,null);assert.equal(r.hand.geometry,r.unit);
  const fresh=start(),next=draw(fresh,fresh.drainArsenalPresentation(),end.out.state,'new',r);assert.equal(next.out.state.terminal,false);assert.equal(next.out.motion.piston,null);
  console.log('G14_B20_FIXED '+JSON.stringify({frames,acceptedReleases:seen}));
 }finally{r.dispose();}
});
