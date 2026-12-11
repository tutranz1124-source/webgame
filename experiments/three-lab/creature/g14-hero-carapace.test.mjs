import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HUMANOID_PARTS,HUMANOID_JOINTS,humanoidRefinementEnabled,humanoidPartPoint,createHumanoidPartGeometry,humanoidRootJointInputs} from './hero-humanoid-study.mjs';
import {humanoidRefinedGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('provisional B bridge has explicit right-left ordering, root transform and sole/ankle separation',()=>{
 const q=humanoidRootJointInputs(v=>[v[0],v[1]+16,v[2]],{hipDeltas:[[1,2,3],[-1,2,3]],shoulderDeltas:[[1,0,0],[-1,0,0]]});
 assert.deepEqual(q.hips.map(v=>v.map(n=>Number(n.toFixed(3)))),[[5.85,24.7,1.05],[-5.85,24.7,1.05]]);
 assert.deepEqual(q.shoulders,[[10.95,48,0],[-10.95,48,0]]);
 assert.deepEqual(q.handTargets,[[15,27,4],[-15,27,4]]);
 assert.deepEqual(q.soleTargets,[[8,0,2.5],[-8,0,2.5]]);assert.equal(q.ankleOffset,2.4);
 assert.equal(q.profile.thigh,15);assert.equal(q.profile.shin,16);assert.equal(q.profile.halfWidth,8);
 assert.throws(()=>humanoidRootJointInputs(()=>[NaN,0,0]));
});
test('carapace sculpt is gated, finite, bounded and preserves each part topology',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace'};
 assert.ok(humanoidRefinementEnabled(opts));for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline'}))assert.equal(humanoidRefinementEnabled({...opts,[k]:v}),false);
 for(const part of HUMANOID_PARTS)for(let i=0;i<=24;i++)for(let j=0;j<32;j++){const y=i/12-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/16,p=[r*Math.cos(a),y,r*Math.sin(a)],q=humanoidPartPoint(part,...p);assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.25);}
 const unit=new THREE.SphereGeometry(1,16,12);
 try{for(const part of HUMANOID_PARTS){const geo=createHumanoidPartGeometry(unit,part);try{assert.deepEqual(geo.index.array,unit.index.array);assert.deepEqual(geo.attributes.uv.array,unit.attributes.uv.array);assert.notDeepEqual(geo.attributes.position.array,unit.attributes.position.array);assert.ok(geo.attributes.normal.array.every(Number.isFinite));}finally{geo.dispose();}}}finally{unit.dispose();}
});
test('matched carapace gallery preserves all visible transforms, mesh and triangle budgets',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),rows=humanoidRefinedGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 const inspect=root=>{const parts=[];root.traverseVisible(o=>{if(o.isMesh){const g=o.geometry;parts.push({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),tri:(g.index?.count??g.attributes.position.count)/3,color:o.material.color.getHex(),vertices:g.attributes.position.array.slice()});}});return parts;};
 for(const f of rows){const base=all.find(x=>x.id===f.id.replace('g14-hero-carapace-','g14-hero-humanoid-'));assert.ok(base);
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(base),b=make(f);
  try{for(const t of [0,1,2]){
   const x=seekFixture(base,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);a.update(x,{reduced:true,accents:true});b.update(y,{reduced:true,accents:true});
   const aa=inspect(a.root),bb=inspect(b.root);assert.equal(aa.length,bb.length);let changed=0;
   for(let i=0;i<aa.length;i++){const {vertices:av,...at}=aa[i],{vertices:bv,...bt}=bb[i];assert.deepEqual(at,bt);assert.equal(av.length,bv.length);assert.ok(bv.every(Number.isFinite));if(av.some((v,k)=>v!==bv[k]))changed++;}
   assert.equal(changed,10); // 2 legs, 2 palms, chest, skull, 2 shoulders, 2 boots
  }}finally{a.dispose();b.dispose();}assert.equal(scene.children.length,0);
 }
});
