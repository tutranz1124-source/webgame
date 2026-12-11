import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {heroHornPoint,organPoint,createOrganGeometryBank} from './organ-shapes.mjs';
import {acceptedHornGrowth,createCreatureController} from './controller.mjs';
import {createShapeMorph} from './shape-morph.mjs';
const shapes=['horn-tapered','horn-ribbed','horn-crowned'];
const cue=(rank,surface)=>{const x=1-.018*surface,y=1+.04*surface;return {rank,surface,scale:[x,y,1/(x*y)]};};
test('hero conductor contracts within existing clearance sphere and retains axial poles',()=>{
 let delta=0;
 for(const shape of shapes)for(let i=0;i<=80;i++)for(let j=0;j<160;j++){
  const y=i/40-1,t=j*Math.PI/80,r=Math.sqrt(Math.max(0,1-y*y)),p=[r*Math.cos(t),y,r*Math.sin(t)],q=heroHornPoint(shape,...p),b=organPoint(shape,...p);
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1+1e-9);assert.equal(q[1],b[1]);
  assert.ok(Math.abs(q[0])<=Math.abs(b[0])+1e-9&&Math.abs(q[2])<=Math.abs(b[2])+1e-9);
  if(Math.abs(y)===1)assert.deepEqual(q,b);
  delta=Math.max(delta,Math.hypot(...q.map((v,k)=>v-b[k])));
 }
 assert.ok(delta>.04);assert.deepEqual(heroHornPoint('gland',.6,0,.8),organPoint('gland',.6,0,.8));
});
test('rank-matched growth validates exact envelope and suppresses stale or quiet cues',()=>{
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=100;i++){
  const a=cue(rank,i/100),s=acceptedHornGrowth(rank,a);assert.deepEqual(s,a.scale);
  assert.ok(Math.abs(s.reduce((a,b)=>a*b,1)-1)<1e-8);
  for(const q of [acceptedHornGrowth(rank,a,{quiet:true}),acceptedHornGrowth(rank,a,{reduced:true}),acceptedHornGrowth(rank,{...a,rank:0}),acceptedHornGrowth(rank,{...a,scale:[1,1,2]})])assert.deepEqual(q,[1,1,1]);
 }
});
test('controller applies growth before clearance, invalidates cache and prioritizes cast spring',()=>{
 const c=createCreatureController({heroDetail:true}),coreScale=[12,15,10],localGrowth={bioelectricHorn:cue(5,1)};
 c.sync({bioelectricHorn:5,acidTrail:5,parasiteSeeds:5,toxicGlands:5},0);
 const get=p=>p.organs.find(o=>o.id==='bioelectricHorn'),pose=extra=>c.pose({elapsed:0,coreScale,...extra});
 const a=pose({}),b=pose({localGrowth});
 assert.notEqual(b.clearance,a.clearance);assert.deepEqual(get(b).scale,get(a).scale.map((v,i)=>v*localGrowth.bioelectricHorn.scale[i]));
 assert.deepEqual(get(a).frame,get(b).frame);assert.deepEqual(get(a).materialCues,get(b).materialCues);
 assert.equal(pose({localGrowth}).clearance,b.clearance);
 const x=1.02,y=.968,organMotion={bioelectricHorn:{strain:1,scale:[x,y,1/(x*y)]}};
 assert.deepEqual(get(pose({localGrowth,organMotion})).scale,get(a).scale.map((v,i)=>v*organMotion.bioelectricHorn.scale[i]));
 assert.deepEqual(get(pose({localGrowth,quiet:true})).scale,get(a).scale);
 assert.deepEqual(get(pose({localGrowth,reduced:true})).scale,get(a).scale);
 const plain=createCreatureController();plain.sync({bioelectricHorn:5},0);
 assert.deepEqual(get(plain.pose({elapsed:0,coreScale,localGrowth})).scale,get(plain.pose({elapsed:0,coreScale})).scale);
 for(const q of b.clearance.layouts)assert.ok(q.factor>=.72&&q.factor<=1);
});
test('native Horn geometry morph retains common topology and unit envelope',()=>{
 const unit=new THREE.SphereGeometry(1,32,24),bank=createOrganGeometryBank(unit,{sculpt:heroHornPoint}),m=createShapeMorph(unit,bank);
 try{
  for(let i=0;i<2;i++)for(const t of [0,.25,.5,.75,1]){
   const g=m.sample(shapes[i],shapes[i+1],t);assert.equal(g.attributes.position.count,825);
   for(const n of ['position','normal','uv'])assert.ok(g.attributes[n].array.every(Number.isFinite));
   const p=g.attributes.position;for(let j=0;j<p.count;j++)assert.ok(Math.hypot(p.getX(j),p.getY(j),p.getZ(j))<=1+1e-6);
  }
  assert.equal(bank.size,3);
 }finally{m.dispose();bank.dispose();unit.dispose();}
});
