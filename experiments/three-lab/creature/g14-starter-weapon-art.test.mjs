import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {starterArtDescriptor,pistonArtPoint,spineArtPoint,createStarterArtGeometry,returningSpineArtTransform} from './starter-weapon-art.mjs';
import {humanoidStarterArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('ranked starter art stays bounded and explicitly gated',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons',starterWeaponArt:{weapon:'pistonFist',rank:5}};
 assert.deepEqual(starterArtDescriptor(opts),opts.starterWeaponArt);
 for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroHumanoidStudy:'baseline',heroHumanoidRefinement:'baseline',heroHumanoidTorso:'baseline',heroHumanoidExtremities:'baseline',starterWeaponArt:{weapon:'unknown',rank:5}}))assert.equal(starterArtDescriptor({...opts,[k]:v}),null);
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=32;i++)for(let j=0;j<64;j++){const y=i/16-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/32,p=[r*Math.cos(a),y,r*Math.sin(a)];
  const f=pistonArtPoint(...p,rank),s=spineArtPoint(...p,rank);assert.ok(f.every(Number.isFinite)&&Math.hypot(...f)<=1.6);assert.ok(s.every(Number.isFinite)&&Math.hypot(...s)<=1);
 }
 assert.ok(pistonArtPoint(0,-1,0,5)[1]<pistonArtPoint(0,-1,0,1)[1]);
});
test('Spine art mapping preserves actual snapshot coordinates and direction without extrapolation',()=>{
 const s={id:7,attackId:11,rank:3,born:2,x:123,y:456,angle:Math.PI/2,phase:'returning',hitCount:3};
 const before=JSON.stringify(s),q=returningSpineArtTransform(s);assert.deepEqual(q,{id:7,attackId:11,rank:3,position:[123,12,456],yaw:-Math.PI/2,scale:16,returning:true});assert.equal(JSON.stringify(s),before);
 for(const bad of [null,{...s,rank:0},{...s,hitCount:4},{...s,x:NaN},{...s,phase:'caught'},{...s,id:0}])assert.equal(returningSpineArtTransform(bad),null);
 assert.equal(returningSpineArtTransform(s,{height:-1}),null);
});
test('native starter art geometry contains finite colors and stable topology',()=>{
 for(const weapon of ['pistonFist','returningSpine']){
  const a=createStarterArtGeometry(THREE,weapon,1),b=createStarterArtGeometry(THREE,weapon,5);
  try{assert.deepEqual(a.index.array,b.index.array);assert.equal(a.index.count/3,720);assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);
   for(const g of [a,b])for(const attr of ['position','normal','color','uv'])assert.ok(g.attributes[attr].array.every(Number.isFinite));
   if(weapon==='returningSpine')assert.ok(b.attributes.position.array.every(Number.isFinite));
  }finally{a.dispose();b.dispose();}
 }
});
test('six static weapon art fixtures preserve samples and Piston replacement respects Slappy',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),rows=humanoidStarterArtGalleryFixtures(),base=all.find(x=>x.id==='g14-hero-talons-base');
 assert.equal(rows.length,6);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const make=f=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
 const baseline=make(base);
 const inspect=root=>{const out=[];root.traverseVisible(o=>{if(o.isMesh)out.push(o);});return out;};
 try{baseline.update(seekFixture(base,1,true),{reduced:true,accents:true});const old=inspect(baseline.root);
  for(const f of rows){const rig=make(f);try{
   const x=seekFixture(base,1,true),y=seekFixture(f,1,true);assert.deepEqual({...y,id:x.id},x);
   rig.update(y,{reduced:true,accents:true});const parts=inspect(rig.root),weapon=parts.filter(o=>o.geometry.index?.count===2160);
   assert.equal(weapon.length,1);assert.equal(parts.length,old.length+(f.starterWeaponArt.weapon==='returningSpine'?1:0));
   if(f.starterWeaponArt.weapon==='pistonFist')assert.ok(weapon[0].position.x>0);else assert.deepEqual(weapon[0].position.toArray(),[38,12,9]);
   if(f.starterWeaponArt.weapon==='pistonFist'){const slappy={...f,progression:{slappy:5}};rig.update(seekFixture(slappy,2,true),{reduced:true,accents:true});assert.equal(inspect(rig.root).filter(o=>o.geometry.index?.count===2160).length,0);}
  }finally{rig.dispose();}}
 }finally{baseline.dispose();}assert.equal(scene.children.length,0);
});
