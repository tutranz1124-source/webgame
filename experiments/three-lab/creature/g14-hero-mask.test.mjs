import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidMaskEnabled,HUMANOID_MASK,humanoidMaskPoint,humanoidMaskPigment,createHumanoidMaskGeometry} from './hero-mask-study.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from './hero-humanoid-study.mjs';
import {humanoidMaskGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('compact face gate, bounded sculpt, pigment, and neutral arm length agreement',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons',heroHumanoidMask:'predator'};
 assert.ok(humanoidMaskEnabled(opts));for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline',heroHumanoidTorso:'baseline',heroHumanoidExtremities:'baseline',heroHumanoidMask:'baseline'}))assert.equal(humanoidMaskEnabled({...opts,[k]:v}),false);
 for(let i=0;i<=48;i++)for(let j=0;j<64;j++){const y=i/24-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/32,p=[r*Math.cos(a),y,r*Math.sin(a)],q=humanoidMaskPoint(...p),w=humanoidMaskPigment(...p);assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.2);assert.ok(Object.values(w).every(v=>v>=0&&v<=1));}
 for(const side of [-1,1]){const a=humanoidLimbAnchors(side).arm,dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));assert.ok(Math.abs(dist(a.start,a.middle)-12.020815280171309)<1e-12);assert.ok(Math.abs(dist(a.middle,a.end)-11.456439237389601)<1e-12);}
 assert.ok(Object.isFrozen(HUMANOID_MASK.eyes[0]));
});
test('mask geometry preserves native topology and bounded linear pigment',()=>{
 const unit=new THREE.SphereGeometry(1,16,12),g=createHumanoidMaskGeometry(THREE,unit);
 try{assert.deepEqual(g.index.array,unit.index.array);assert.deepEqual(g.attributes.uv.array,unit.attributes.uv.array);assert.notDeepEqual(g.attributes.position.array,unit.attributes.position.array);assert.ok(g.attributes.normal.array.every(Number.isFinite));assert.ok(g.attributes.color.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1));}
 finally{g.dispose();unit.dispose();}
});
test('matched face gallery preserves non-head geometry, joint transforms, mesh and triangle budgets',()=>{
 const all=previewFixtures(),rows=humanoidMaskGalleryFixtures(),scene=new THREE.Scene();assert.equal(rows.length,4);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const inspect=root=>{const out=[];root.traverseVisible(o=>{if(o.isMesh)out.push({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),tri:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,vertices:o.geometry.attributes.position.array.slice()});});return out;};
 for(const f of rows){const base=all.find(x=>x.id===f.id.replace('g14-hero-mask-','g14-hero-talons-'));assert.ok(base);const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(base),b=make(f);
  try{for(const t of [0,1,2]){
   const x=seekFixture(base,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);a.update(x,{reduced:true,accents:true});b.update(y,{reduced:true,accents:true});
   const ah=a.root.children[0].children.find(o=>o.isGroup&&o.position.y===HUMANOID_JOINTS.head[1]),bh=b.root.children[0].children.find(o=>o.isGroup&&o.position.y===HUMANOID_JOINTS.head[1]);assert.ok(ah&&bh);assert.deepEqual(ah.position.toArray(),bh.position.toArray());
   const aa=inspect(a.root),bb=inspect(b.root);assert.equal(aa.length,bb.length);assert.equal(aa.reduce((n,m)=>n+m.tri,0),bb.reduce((n,m)=>n+m.tri,0));
   ah.visible=false;bh.visible=false;assert.deepEqual(inspect(a.root),inspect(b.root));ah.visible=true;bh.visible=true;
   assert.notDeepEqual(inspect(ah),inspect(bh));
   const eyes=bh.children.filter(o=>o.isGroup);assert.equal(eyes.length,2);assert.ok(eyes.every(o=>o.scale.y<=HUMANOID_MASK.eyeScale[1]&&o.scale.y>0));
  }}finally{a.dispose();b.dispose();}assert.equal(scene.children.length,0);
 }
});
