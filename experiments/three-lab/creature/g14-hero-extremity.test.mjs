import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidExtremitiesEnabled,extremityParts,extremityPoint,createHumanoidExtremityGeometry} from './hero-extremity-study.mjs';
import {humanoidExtremityGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('anatomical talons are opt-in, mirrored and retain bounded foot soles',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons'};
 assert.ok(humanoidExtremitiesEnabled(opts));for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline',heroHumanoidTorso:'baseline',heroHumanoidExtremities:'baseline'}))assert.equal(humanoidExtremitiesEnabled({...opts,[k]:v}),false);
 const l=extremityParts('hand',-1),r=extremityParts('hand',1);assert.equal(l.length,5);assert.equal(l.at(-1).center[0],-r.at(-1).center[0]);assert.equal(l.at(-1).tilt,-r.at(-1).tilt);
 for(const part of ['hand','foot'])for(const row of extremityParts(part))for(let i=0;i<=32;i++)for(let j=0;j<48;j++){const y=i/16-1,s=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/24,q=extremityPoint(row,s*Math.cos(a),y,s*Math.sin(a));assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.35);if(part==='foot')assert.ok(q[1]>=-1-1e-8);}
});
test('merged anatomical geometry has finite pigment and bounded triangle count',()=>{
 for(const [part,count] of [['hand',5],['foot',4]]){
  const g=createHumanoidExtremityGeometry(THREE,mergeGeometries,part);
  try{assert.equal(g.index.count/3,168*count);assert.equal(g.attributes.color.count,g.attributes.position.count);for(const key of ['position','normal','color','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite));if(part==='foot')assert.ok(g.boundingSphere.radius>0);}
  finally{g.dispose();}
 }
});
test('talon gallery retains all joint transforms and visible mesh count at each installed rank',()=>{
 const all=previewFixtures(),rows=humanoidExtremityGalleryFixtures(),scene=new THREE.Scene();
 assert.equal(rows.length,4);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const inspect=root=>{const out=[];root.traverseVisible(o=>{if(o.isMesh)out.push({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),tri:o.geometry.index.count/3,vertices:o.geometry.attributes.position.array});});return out;};
 for(const f of rows){
  const base=all.find(x=>x.id===f.id.replace('g14-hero-talons-','g14-hero-integrated-'));assert.ok(base);
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(base),b=make(f);
  try{for(const t of [0,1,2]){
   const x=seekFixture(base,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);a.update(x,{reduced:true,accents:true});b.update(y,{reduced:true,accents:true});
   const aa=inspect(a.root),bb=inspect(b.root);assert.equal(aa.length,bb.length);let extra=0,changed=0;
   for(let i=0;i<aa.length;i++){const {tri:at,vertices:av,...ap}=aa[i],{tri:bt,vertices:bv,...bp}=bb[i];assert.deepEqual(ap,bp);extra+=bt-at;if(av.length!==bv.length)changed++;}
   assert.equal(changed,4);assert.equal(extra,1616);
  }}finally{a.dispose();b.dispose();}assert.equal(scene.children.length,0);
 }
});
test('installed Slappy fist retains mutation-specific geometry after talon selection',()=>{
 const scene=new THREE.Scene(),base=humanoidExtremityGalleryFixtures()[0],f={...base,progression:{slappy:5}};
 const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
 try{rig.update(seekFixture(f,1,true),{reduced:true,accents:true});
  const hands=[];rig.root.traverseVisible(o=>{if(o.isMesh&&o.geometry.index?.count===840*3)hands.push(o);});
  assert.equal(hands.length,1);assert.ok(hands[0].position.x<0);
 }finally{rig.dispose();}assert.equal(scene.children.length,0);
});
