import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {heroFormPoint,heroTorsoPoint,heroFormSampler,HERO_FORM_STUDIES,normalizeHeroForm} from '../anatomy.mjs';
import {createBodySurface,blendBodySurfaces} from './asymmetry.mjs';
import {createCreatureController} from './controller.mjs';
import {socketFrame} from './sockets.mjs';
import {createPreviewCoreGeometry} from './preview-static-geometry.mjs';
test('three hero studies preserve face plane, axial poles and bounded continuous topology',()=>{
 for(const form of HERO_FORM_STUDIES)for(let i=0;i<=80;i++)for(let j=0;j<128;j++){
  const y=i/40-1,r=Math.sqrt(Math.max(0,1-y*y)),t=j*Math.PI/64,d=[r*Math.cos(t),y,r*Math.sin(t)],q=heroFormPoint(...d,'player',form),b=heroTorsoPoint(...d,'player');
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.58+1e-9);assert.equal(q[1],b[1]);
  if(d[2]>=.45||Math.abs(y)>=1)assert.deepEqual(q,b);
  if(i>0&&i<80){const n=heroFormPoint(r*Math.cos(t+.001),y,r*Math.sin(t+.001),'player',form);assert.ok(Math.hypot(...n.map((v,k)=>v-q[k]))>1e-6);}
  for(const kind of ['enemy','biter','intern','reject','professor','swarm','armored','toxic','support'])assert.deepEqual(heroFormPoint(...d,kind,form),heroTorsoPoint(...d,kind));
 }
 assert.equal(normalizeHeroForm('unknown'),'classic');assert.equal(normalizeHeroForm(null),'classic');
 const width=(form,y)=>{const r=Math.sqrt(1-y*y);return heroFormPoint(r,y,0,'player',form)[0]-heroFormPoint(-r,y,0,'player',form)[0];};
 assert.ok(width('athletic',.4)/width('athletic',0)>1.15*width('classic',.4)/width('classic',0));
 assert.ok(width('armored',-.5)>width('athletic',-.5));
 assert.notDeepEqual(heroFormPoint(.8,.6,0,'player','asymmetric'),heroFormPoint(.8,.6,0,'player','athletic'));
});
test('hero study is fixed for a rig lifetime and rank morphs share the socket surface',()=>{
 for(const form of HERO_FORM_STUDIES){
  const c=createCreatureController({heroDetail:true,heroForm:form,bodyDuration:1});
  assert.equal(c.sync({bioelectricHorn:1},0).surface.heroForm,form);
  c.sync({bioelectricHorn:5,health:3},1);
  for(const t of [1,1.25,1.5,1.75,2]){
   const s=c.sync({bioelectricHorn:5,health:3},t).surface,p=c.pose({elapsed:t,coreScale:[12,15,10],protectedBounds:[]});
   assert.equal(s.heroForm,form);assert.deepEqual(p.organs[0].frame,socketFrame('player','hornShoulder',[12,15,10],{sculpt:s.sculpt}));
  }
  c.reset();assert.equal(c.sync({},0).surface.heroForm,form);
 }
 const a=createBodySurface({},{heroDetail:true,heroForm:'athletic'}),b=createBodySurface({},{heroDetail:true,heroForm:'armored'}),plain=createBodySurface({});
 assert.throws(()=>blendBodySurfaces(a,b,.5));assert.equal(createBodySurface({},{heroForm:'athletic'}).key,plain.key);
 assert.deepEqual(createBodySurface({},{heroDetail:true,heroForm:'unknown'}).sculpt(.8,.6,0,'player'),heroFormSampler('classic')(.8,.6,0,'player'));
});
test('native shape studies retain premium index, color and UV buffers at unchanged mesh cost',()=>{
 const a=createPreviewCoreGeometry(THREE,'player',null,{heroDetail:true});
 try{for(const form of HERO_FORM_STUDIES){const b=createPreviewCoreGeometry(THREE,'player',null,{heroDetail:true,heroForm:form});
  try{assert.equal(b.attributes.position.count,1617);assert.equal(b.index.count/3,2976);
   for(const name of ['color','uv'])assert.deepEqual(a.attributes[name].array,b.attributes[name].array);
   assert.deepEqual(a.index.array,b.index.array);assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);assert.ok(b.attributes.normal.array.every(Number.isFinite));
  }finally{b.dispose();}
 }}finally{a.dispose();}
});

test('asymmetric study has a continuous sagittal seam even with base lean',()=>{
 for(let i=1;i<80;i++)for(const sign of [-1,1])for(const eps of [1e-6,1e-5,1e-4]){
  const y=i/40-1,z=sign*Math.sqrt(1-y*y-eps*eps);
  const a=heroFormPoint(-eps,y,z,'player','asymmetric'),b=heroFormPoint(eps,y,z,'player','asymmetric');
  assert.ok(Math.hypot(...a.map((v,k)=>v-b[k]))<=eps*8,'sagittal seam '+y+' '+sign);
 }
});
