import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HUMANOID_PALETTES,humanoidPaletteFor} from './hero-palette-study.mjs';
import {HUMANOID_PALETTE} from './hero-humanoid-study.mjs';
import {humanoidPaletteGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const options={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons',heroHumanoidMask:'predator'};
test('four immutable five-zone palettes are opt-in and invalid IDs retain Bioelectric',()=>{
 assert.equal(HUMANOID_PALETTES.bioelectric,HUMANOID_PALETTE);
 assert.equal(Object.keys(HUMANOID_PALETTES).length,4);
 for(const [id,p] of Object.entries(HUMANOID_PALETTES)){
  assert.ok(Object.isFrozen(p));assert.equal(new Set(Object.values(p)).size,5);assert.ok(Object.values(p).every(v=>Number.isInteger(v)&&v>=0&&v<=0xffffff));
  assert.equal(humanoidPaletteFor({...options,heroHumanoidPalette:id}),p);
  for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline',heroHumanoidTorso:'baseline',heroHumanoidExtremities:'baseline',heroHumanoidMask:'baseline'}))assert.equal(humanoidPaletteFor({...options,heroHumanoidPalette:id,[k]:v}),HUMANOID_PALETTE);
 }
 for(const id of [null,undefined,'missing','constructor','__proto__'])assert.equal(humanoidPaletteFor({...options,heroHumanoidPalette:id}),HUMANOID_PALETTE);
});
test('all twelve palette fixtures retain exact matched geometry and rank samples; only color varies',()=>{
 const all=previewFixtures(),rows=humanoidPaletteGalleryFixtures(),scene=new THREE.Scene();assert.equal(rows.length,12);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const inspect=root=>{const out=[];root.traverseVisible(o=>{if(o.isMesh){const g=o.geometry;out.push({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),tri:(g.index?.count??g.attributes.position.count)/3,vertices:g.attributes.position.array.slice(),color:o.material.color.getHex(),pigment:g.attributes.color?.array.slice()});}});return out;};
 const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
 for(const f of rows){const base=all.find(x=>x.id===f.id.replace('g14-hero-'+f.heroHumanoidPalette+'-','g14-hero-mask-'));assert.ok(base);const a=make(base),b=make(f);
  try{for(const t of [0,1,2]){
   const x=seekFixture(base,t,true),y=seekFixture(f,t,true);assert.deepEqual({...y,id:x.id},x);a.update(x,{reduced:true,accents:true});b.update(y,{reduced:true,accents:true});
   const aa=inspect(a.root),bb=inspect(b.root);assert.equal(aa.length,bb.length);let changed=0,pigmented=0;
   for(let i=0;i<aa.length;i++){const {color:ac,pigment:ap,...ag}=aa[i],{color:bc,pigment:bp,...bg}=bb[i];assert.deepEqual(ag,bg);assert.equal(ap?.length,bp?.length);if(ac!==bc)changed++;if(bp){assert.ok(bp.every(v=>Number.isFinite(v)&&v>=0&&v<=1));if(ap.some((v,k)=>v!==bp[k]))pigmented++;}}
   assert.ok(changed>=5);assert.ok(pigmented>=6); // torso, skull, two hands and two feet
  }}finally{a.dispose();b.dispose();}assert.equal(scene.children.length,0);
 }
});
