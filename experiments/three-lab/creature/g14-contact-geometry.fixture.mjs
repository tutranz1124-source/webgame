// Controlled native geometry composition. Real fixed-step receipts, but
// diagnostic Three meshes/anchors, not the live renderer or a balance run.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {solveTwoLink} from '../ik.mjs';
import {sampleContactChoreography} from './animation/contact-choreography.mjs';
import {createFocusedEnemyLimbVisual} from './focused-enemy-limbs.mjs';
const zero={x:0,y:0},id=910;
const sample=(s,actorId,reduced=false)=>sampleContactChoreography({enabled:true,actorId,time:s.elapsed,heading:0,reduced,ordinaryContacts:s.enemyContactReceiptWindow().receipts,impacts:s.impactReceiptWindow().receipts});
function anchors(body,{strike,reaction}){
 body.rotation.set((strike?.pitch??0)+(reaction?.pitch??0),0,(strike?.roll??0)+(reaction?.roll??0));body.updateMatrix();
 const map=v=>new THREE.Vector3(...v).applyMatrix4(body.matrix).toArray();
 // Representative planted targets, not authoritative live foot positions.
 const legs=Array.from({length:4},(_,i)=>{
  const side=i%2?-1:1,z=5-Math.floor(i/2)*8,hip=map([side*6,17,z]),foot=[side*16,.1,z],ik=solveTwoLink(hip,foot,[side,0,.15]);
  return [hip,ik.knee,ik.foot];
 });
 const x=strike?.armSide??0,y=strike?.armLift??0,z=strike?.armForward??0;
 const arms=[-1,1].map(side=>{
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(side*9,25,1),new THREE.Vector3(side*23+x,18+y,3+z*.5),new THREE.Vector3(side*16+x,15+y,4+z));
  return [0,1/3,1].map(t=>curve.getPoint(t).applyMatrix4(body.matrix).toArray());
 });
 return {legs,arms};
}
const near=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<3e-6);
for(const starter of ['pistonFist','returningSpine'])test('actual '+starter+' and enemy contact drive diagnostic geometry without altering receipts',()=>{
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,returningSpine:true,starterWeapon:starter,cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
 s.spawnTimer=1000;s.setPause('start',false);const enemy={id,x:650,y:600,hp:10000};s.enemies=[enemy];
 const mat=new THREE.MeshStandardMaterial({flatShading:true}),v=createFocusedEnemyLimbVisual({THREE,material:mat}),control=createFocusedEnemyLimbVisual({THREE,material:mat}),body=new THREE.Group(),neutral=new THREE.Group();
 const geometry=v.mesh.geometry,positions=geometry.attributes.position;
 let strikes=0,reactions=0,playerReactions=0,outgoing=0;
 try{
  for(let n=0;n<120;n++){
   s.advance(STEP,zero);
   const packet=s.drainArsenalPresentation(),window=s.impactReceiptWindow(),contacts=s.enemyContactReceiptWindow();
   assert.equal(window.gap,false);assert.equal(contacts.gap,false);
   const byId=new Map(window.receipts.map(e=>[e.id,e]));
   const shots=starter==='pistonFist'?packet.pistonReceipts:packet.spineReceipts.filter(q=>q.phase==='hit');
   for(const q of shots){const e=byId.get(q.target.impactId);assert.ok(e);assert.equal(e.target,id);assert.equal(e.amount,q.target.hpDamage);assert.equal(e.born,q.born);outgoing++;}
   const before=JSON.stringify([s.hp,enemy.hp,s.position,window,contacts]),pose=sample(s,id),player=sample(s,-1);
   const rows=anchors(body,pose),base=anchors(neutral,{strike:null,reaction:null});
   assert.equal(v.update(rows,{enabled:true}).mode,'articulated');assert.equal(control.update(base,{enabled:true}).mode,'articulated');
   assert.equal(v.mesh.geometry,geometry);assert.equal(geometry.attributes.position,positions);
   assert.ok(positions.array.every(Number.isFinite));assert.ok(geometry.boundingBox.min.y>=0);
   for(let i=0;i<2;i++){const center=[0,0,0],seg=9+i*2;for(let j=0;j<6;j++)for(let k=0;k<3;k++)center[k]+=positions.array[(seg*12+6+j)*3+k]/6;near(center,rows.arms[i][2]);}
   if(pose.strike){const c=contacts.receipts.find(c=>c.id===pose.strike.receiptId);assert.ok(c&&c.actorId===id&&c.hpDamage>0);assert.equal(byId.get(c.impactId).target,-1);strikes++;}
   if(pose.reaction){assert.equal(byId.get(pose.reaction.impactId).target,id);reactions++;}
   if(player.reaction){assert.equal(byId.get(player.reaction.impactId).target,-1);playerReactions++;}
   if(pose.strike||pose.reaction)assert.notDeepEqual(positions.array,control.mesh.geometry.attributes.position.array);
   else assert.deepEqual(positions.array,control.mesh.geometry.attributes.position.array);
   assert.deepEqual(sample(s,id,true),{strike:null,reaction:null});assert.deepEqual(sample(s,-1,true),{strike:null,reaction:null});
   assert.equal(JSON.stringify([s.hp,enemy.hp,s.position,s.impactReceiptWindow(),s.enemyContactReceiptWindow()]),before);
  }
  assert.ok(strikes>0&&reactions>0&&playerReactions>0&&outgoing>0,JSON.stringify({strikes,reactions,playerReactions,outgoing}));
  console.log('G14_CONTACT_GEOMETRY '+JSON.stringify({starter,strikes,reactions,playerReactions,outgoing,frames:120}));
 }finally{v.dispose();control.dispose();mat.dispose();}
});
