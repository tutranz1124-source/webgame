import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HUMANOID_PALETTE,HUMANOID_JOINTS,humanoidStudyEnabled,humanoidLimbAnchors,humanoidFaceLayout} from './hero-humanoid-study.mjs';
import {humanoidGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {createSkinTextureBank} from './skin-textures.mjs';
test('upright study is explicitly gated, with symmetric planted targets and distinct palette zones',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright'};
 assert.ok(humanoidStudyEnabled(opts));for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'unknown'}))assert.equal(humanoidStudyEnabled({...opts,[k]:v}),false);
 const l=humanoidLimbAnchors(-1),r=humanoidLimbAnchors(1);
 for(const [a,b] of [[l.hip,r.hip],[l.foot,r.foot],[l.arm.start,r.arm.start],[l.arm.middle,r.arm.middle],[l.arm.end,r.arm.end]])assert.deepEqual(a.map((v,i)=>i===0?-v:v),b);
 assert.ok(HUMANOID_JOINTS.head[1]>HUMANOID_JOINTS.shoulderY&&l.hip[1]<l.arm.end[1]);
 assert.equal(new Set(Object.values(HUMANOID_PALETTE)).size,5);assert.ok(Object.isFrozen(HUMANOID_JOINTS.head));
 assert.equal(humanoidFaceLayout().eyes.length,2);assert.throws(()=>humanoidLimbAnchors(0));
});
test('four humanoid gallery rows preserve installed ranks and underlying synthetic samples',()=>{
 const all=previewFixtures(),rows=humanoidGalleryFixtures();assert.equal(rows.length,4);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 for(const f of rows){const b=all.find(x=>x.id===f.id.replace('g14-hero-humanoid-','g13-hero-athletic-limbs-'));assert.ok(b);assert.equal(heroStudyRigOptions(f).heroHumanoidStudy,'upright');
  for(const t of [0,1,2]){const x=seekFixture(b,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);}
 }
});
test('actual humanoid preview has two support feet, separated head, palette zones and bounded extra meshes',()=>{
 const scene=new THREE.Scene(),bank=createSkinTextureBank(THREE,256),all=previewFixtures();
 try{for(const f of humanoidGalleryFixtures()){
  const b=all.find(x=>x.id===f.id.replace('g14-hero-humanoid-','g13-hero-athletic-limbs-'));
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt,skinTextures:bank,regionalTextures:true,limbTextures:true});
  const a=make(b),c=make(f);
  try{for(const t of [0,1,2]){
   a.update(seekFixture(b,t,true),{reduced:true,accents:true});c.update(seekFixture(f,t,true),{reduced:true,accents:true});
   const inspect=root=>{let meshes=0,triangles=0;const colors=new Set();root.traverseVisible(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;colors.add(o.material.color.getHex());assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));assert.ok(o.position.toArray().every(Number.isFinite));}});return {meshes,triangles,colors};};
   const x=inspect(a.root),y=inspect(c.root);
   assert.ok(y.meshes-x.meshes>=4&&y.meshes-x.meshes<=10);
   assert.ok(y.triangles-x.triangles<=4000);
   for(const color of Object.values(HUMANOID_PALETTE))assert.ok(y.colors.has(color),'missing '+color.toString(16));
   const body=c.root.children[0],head=body.children.find(n=>n.isGroup&&n.position.y===HUMANOID_JOINTS.head[1]);
   assert.ok(head&&head.children.filter(o=>o.isGroup).length===2);
   const feet=c.root.children.filter(o=>o.isMesh&&o.material.color.getHex()===HUMANOID_PALETTE.shadow&&o.scale.y===2.4);
   assert.equal(feet.length,2);assert.ok(feet.every(o=>o.position.y>=2.4));
   assert.ok(body.position.y>=HUMANOID_JOINTS.bodyLift-5);
  }}finally{a.dispose();c.dispose();}assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});
