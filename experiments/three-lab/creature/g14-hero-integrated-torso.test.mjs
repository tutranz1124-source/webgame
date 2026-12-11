import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidTorsoEnabled,humanoidTorsoPoint,humanoidVentralWeight} from './hero-humanoid-study.mjs';
import {createBodySurface,blendBodySurfaces} from './asymmetry.mjs';
import {createSocketSampler,SOCKET_NAMES} from './sockets.mjs';
import {createCreatureController} from './controller.mjs';
import {humanoidTorsoGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('continuous torso study gate and smooth bounded art controls',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated'};
 assert.ok(humanoidTorsoEnabled(opts));for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline',heroHumanoidTorso:'baseline'}))assert.equal(humanoidTorsoEnabled({...opts,[k]:v}),false);
 for(let i=0;i<=48;i++)for(let j=0;j<64;j++){const y=i/24-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/32,p=[r*Math.cos(a),y,r*Math.sin(a)],q=humanoidTorsoPoint(p,...p),w=humanoidVentralWeight(...p);assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.3&&w>=0&&w<=1);assert.equal(q[1],p[1]);}
 assert.ok(humanoidVentralWeight(0,.4,Math.sqrt(.84))>.9);assert.equal(humanoidVentralWeight(0,0,-1),0);
});
test('same integrated surface is retained during rank blends and actual controller socket sampling',()=>{
 const opt={heroDetail:true,heroForm:'athletic',heroTorsoStudy:'integrated'},old=createBodySurface({},opt),end=createBodySurface({bioelectricHorn:5},opt),legacy=createBodySurface({}, {heroDetail:true,heroForm:'athletic'});
 assert.notEqual(old.key,legacy.key);assert.throws(()=>blendBodySurfaces(old,legacy,.5));assert.equal(blendBodySurfaces(old,end,.5).heroTorsoStudy,'integrated');
 const c=createCreatureController({...opt,bodyDuration:.45});
 c.sync({},0);c.sync({bioelectricHorn:5},1);
 for(const t of [1,1.15,1.3,1.45,2]){
  const {surface}=c.sync({bioelectricHorn:5},t);assert.equal(surface.heroTorsoStudy,'integrated');
  const scale=[12,15,10],center=[0,24,0],p=c.pose({elapsed:t,coreScale:scale,center});
  const horn=p.organs.find(o=>o.id==='bioelectricHorn'),expected=createSocketSampler('player',horn.descriptor.socket,surface.sculpt)(scale,{center,inset:.75});
  assert.deepEqual(horn.frame,expected);
  for(const name of SOCKET_NAMES){const q=createSocketSampler('player',name,surface.sculpt)(scale,{center});assert.ok(q.position.every(Number.isFinite));}
 }
});
test('integrated gallery removes exactly one plate and retains all other triangle budgets and finite pigment',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),rows=humanoidTorsoGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 const inspect=root=>{let meshes=0,tri=0;root.traverseVisible(o=>{if(o.isMesh){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});return {meshes,tri};};
 for(const f of rows){const base=all.find(x=>x.id===f.id.replace('g14-hero-integrated-','g14-hero-carapace-'));assert.ok(base);
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(base),b=make(f);
  try{for(const t of [0,1,2]){
   const x=seekFixture(base,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);a.update(x,{reduced:true,accents:true});b.update(y,{reduced:true,accents:true});
   const aa=inspect(a.root),bb=inspect(b.root);assert.equal(aa.meshes-bb.meshes,1);assert.equal(aa.tri-bb.tri,352);
   const core=b.root.children[0].children[0],legacy=a.root.children[0].children[0];assert.equal(core.material.color.getHex(),0xffffff);
   assert.notDeepEqual(core.geometry.attributes.position.array,legacy.geometry.attributes.position.array);
   const colors=core.geometry.attributes.color.array;assert.ok(colors.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(Math.max(...colors)-Math.min(...colors)>.2);
  }}finally{a.dispose();b.dispose();}assert.equal(scene.children.length,0);
 }
});
