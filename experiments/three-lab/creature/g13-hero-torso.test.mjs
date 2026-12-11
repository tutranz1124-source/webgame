import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {heroTorsoPoint,sculptPoint} from '../anatomy.mjs';
import {createBodySurface,blendBodySurfaces} from './asymmetry.mjs';
import {createCreatureController} from './controller.mjs';
import {createSocketSampler,SOCKET_NAMES,socketFrame} from './sockets.mjs';
import {createPreviewCoreGeometry} from './preview-static-geometry.mjs';

test('hero torso preserves facial plane, poles, enemies and smooth bounded silhouette',()=>{
 let delta=0;
 for(let i=0;i<=80;i++)for(let j=0;j<96;j++){
  const y=i/40-1,r=Math.sqrt(Math.max(0,1-y*y)),t=j*Math.PI/48,p=[r*Math.cos(t),y,r*Math.sin(t)];
  const q=heroTorsoPoint(...p),b=sculptPoint(...p,'player'),d=Math.hypot(...q.map((v,k)=>v-b[k]));
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<1.6&&d<.15);assert.equal(q[1],b[1]);
  if(p[2]>=.45||Math.abs(y)>=1)assert.deepEqual(q,b);
  if(i>0&&i<80){const n=heroTorsoPoint(r*Math.cos(t+.001),y,r*Math.sin(t+.001));assert.ok(Math.hypot(...n.map((v,k)=>v-q[k]))>1e-6);}
  for(const k of ['enemy','biter','intern','reject','professor','swarm','armored','toxic','support'])assert.deepEqual(heroTorsoPoint(...p,k),sculptPoint(...p,k));
  delta=Math.max(delta,d);
 }
 assert.ok(delta>.04);
});
test('hero surface persists across rank transitions with exact socket sampling',()=>{
 const c=createCreatureController({heroDetail:true,bodyDuration:1});
 let s=c.sync({bioelectricHorn:1},0).surface;
 assert.equal(s.heroDetail,true);
 c.sync({bioelectricHorn:5,health:3},1);
 for(const t of [1,1.25,1.5,1.75,2]){
  s=c.sync({bioelectricHorn:5,health:3},t).surface;assert.equal(s.heroDetail,true);
  const pose=c.pose({elapsed:t,coreScale:[12,15,10],protectedBounds:[]});
  assert.deepEqual(pose.organs[0].frame,socketFrame('player','hornShoulder',[12,15,10],{sculpt:s.sculpt}));
  for(const name of SOCKET_NAMES){
   const f=createSocketSampler('player',name,s.sculpt)([12,15,10]);
   assert.ok(Math.abs(Math.hypot(...f.surfacePosition.map((v,i)=>v-f.position[i]))-.75)<1e-7);
  }
 }
 c.reset();assert.equal(c.sync({},0).surface.heroDetail,true);
 const plain=createBodySurface({}),hero=createBodySurface({},{heroDetail:true});
 assert.notEqual(plain.key,hero.key);
 assert.throws(()=>blendBodySurfaces(plain,hero,.5));
 assert.equal(blendBodySurfaces(hero,hero,0),hero);
});
test('native hero preview torso uses dense indexed geometry without changing enemy buffers',()=>{
 const a=createPreviewCoreGeometry(THREE,'player'),b=createPreviewCoreGeometry(THREE,'player',null,{heroDetail:true}),e=createPreviewCoreGeometry(THREE,'enemy'),f=createPreviewCoreGeometry(THREE,'enemy',null,{heroDetail:true});
 try{
  assert.equal(a.attributes.position.count,609);assert.equal(b.attributes.position.count,1617);
  assert.equal(b.index.count/3,2976);
  for(const name of ['position','normal','uv','color']){
   assert.ok(b.attributes[name].array.every(Number.isFinite));assert.deepEqual(e.attributes[name].array,f.attributes[name].array);
  }
  assert.deepEqual(e.index.array,f.index.array);assert.ok(b.boundingSphere.radius<1.6);
 }finally{for(const g of [a,b,e,f])g.dispose();}
});
