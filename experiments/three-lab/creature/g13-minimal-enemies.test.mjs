import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {minimalEnemyPoint,MINIMAL_ENEMY_KINDS,sculptPoint,anatomyProfile} from '../anatomy.mjs';
import {faceLayout} from './species-face.mjs';
import {ornamentLayout,createOrnamentBank} from './species-ornaments.mjs';
import {createPreviewStaticGeometryBank,createPreviewCoreGeometry} from './preview-static-geometry.mjs';
test('minimal silhouettes remain within legacy envelope and preserve player, boss and face anchors',()=>{
 for(const k of [...MINIMAL_ENEMY_KINDS,'player','professor','unknown']){
  for(let i=0;i<=64;i++)for(let j=0;j<96;j++){
   const y=i/32-1,r=Math.sqrt(Math.max(0,1-y*y)),t=j*Math.PI/48,d=[r*Math.cos(t),y,r*Math.sin(t)],q=minimalEnemyPoint(...d,k),b=sculptPoint(...d,k);
   assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=Math.hypot(...b)+1e-10);
   assert.equal(q[1],b[1]);assert.ok(Math.abs(q[0])<=Math.abs(b[0])+1e-10&&Math.abs(q[2])<=Math.abs(b[2])+1e-10);
   if(d[2]>=.45||Math.abs(y)===1||!MINIMAL_ENEMY_KINDS.includes(k))assert.deepEqual(q,b);
  }
  for(const [x,y] of [...faceLayout(k).eyes,faceLayout(k).mouth]){
   const z=Math.sqrt(1-x*x-y*y);assert.deepEqual(minimalEnemyPoint(x,y,z,k),sculptPoint(x,y,z,k));
  }
 }
});
test('all eight normalized silhouettes have distinct three-band signatures',()=>{
 const sig=MINIMAL_ENEMY_KINDS.map(k=>{
  const a=[];for(const y of [-.5,0,.5]){const r=Math.sqrt(1-y*y);for(const t of [0,Math.PI,Math.PI*1.5])a.push(...minimalEnemyPoint(r*Math.cos(t),y,r*Math.sin(t),k).filter((_,i)=>i!==1));}return a;
 });
 for(let i=0;i<sig.length;i++)for(let j=i+1;j<sig.length;j++)assert.ok(Math.hypot(...sig[i].map((v,k)=>v-sig[j][k]))/Math.sqrt(sig[i].length)>.04);
});
test('native preview bank caches separate minimal cores without additional vertices or enemy face variants',()=>{
 const bank=createPreviewStaticGeometryBank(THREE,mergeGeometries);
 try{
  for(const kind of ['enemy','biter','intern','reject']){
   const a=bank.get(kind,'core'),b=bank.get(kind,'core',{enemyMinimal:true});
   assert.notEqual(a,b);assert.equal(b,bank.get(kind,'core',{enemyMinimal:true}));
   assert.equal(a.attributes.position.count,b.attributes.position.count);assert.deepEqual(a.index.array,b.index.array);
   assert.deepEqual(a.attributes.color.array,b.attributes.color.array);
   assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);
   assert.equal(bank.get(kind,'eye'),bank.get(kind,'eye',{enemyMinimal:true}));
  }
 }finally{bank.dispose();}
});
test('minimal ornaments sample the same torso while keeping their counts and scales',()=>{
 for(const kind of ['swarm','armored','toxic','support','professor']){
  const old=ornamentLayout(kind),next=ornamentLayout(kind,anatomyProfile(kind).core,[0,24,0],{}, {enemyMinimal:true});
  assert.equal(old.length,next.length);for(let i=0;i<old.length;i++){assert.deepEqual(old[i].scale,next[i].scale);assert.ok(next[i].center.every(Number.isFinite));}
  if(kind==='professor')assert.deepEqual(old,next);else assert.notDeepEqual(old,next);
 }
 const unit=new THREE.SphereGeometry(1,16,12),a=createOrnamentBank(unit,mergeGeometries),b=createOrnamentBank(unit,mergeGeometries,{enemyMinimal:true});
 try{for(const k of ['swarm','armored','toxic','support'])assert.equal(a.get(k).attributes.position.count,b.get(k).attributes.position.count);}finally{a.dispose();b.dispose();unit.dispose();}
});
