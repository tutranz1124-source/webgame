import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mortarArtDescriptor,mortarArtFrame,mortarArtPoint,createMortarArtGeometry} from './mortar-weapon-art.mjs';
import {humanoidMortarArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const snap={id:3,attackId:7,rank:5,born:2,impactAt:2.65,origin:{x:100,y:200},x:180,y:250,angle:Math.atan2(50,80),progress:0,radius:60,damage:52};
test('Mortar visual frame follows only received progress and fixed impact footprint',()=>{
 const before=JSON.stringify(snap);
 for(let i=0;i<=100;i++){const t=i/100,q=mortarArtFrame({...snap,progress:t});assert.equal(q.id,3);assert.equal(q.attackId,7);assert.deepEqual(q.warning,{center:[180,.12,250],radius:60});assert.ok(Math.abs(q.position[0]-(100+80*t))<1e-9);assert.ok(Math.abs(q.position[2]-(200+50*t))<1e-9);assert.ok(q.position[1]>=0);}
 assert.deepEqual(mortarArtFrame(snap).position,[100,24,200]);assert.deepEqual(mortarArtFrame({...snap,progress:1}).position,[180,0,250]);assert.equal(JSON.stringify(snap),before);
 for(const bad of [null,{...snap,origin:null},{...snap,rank:6},{...snap,progress:1.01},{...snap,impactAt:2},{...snap,radius:0},{...snap,damage:NaN}])assert.equal(mortarArtFrame(bad),null);
});
test('Mortar art is opt-in with bounded lobed geometry across ranks',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons',starterWeaponArt:{weapon:'sporeMortar',rank:3}};
 assert.deepEqual(mortarArtDescriptor(opts),opts.starterWeaponArt);assert.equal(mortarArtDescriptor({...opts,kind:'enemy'}),null);assert.equal(mortarArtDescriptor({...opts,heroHumanoidExtremities:'baseline'}),null);assert.equal(mortarArtDescriptor({...opts,starterWeaponArt:{weapon:'sporeMortar',rank:0}}),null);
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=32;i++)for(let j=0;j<64;j++){const y=i/16-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/32,q=mortarArtPoint(r*Math.cos(a),y,r*Math.sin(a),rank);assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.2);}
});
test('native Mortar art uses stable topology and bounded vertex pigment',()=>{
 for(const rank of [1,3,5]){const g=createMortarArtGeometry(THREE,rank);try{assert.equal(g.index.count/3,720);assert.equal(g.attributes.color.count,g.attributes.position.count);assert.ok(g.attributes.color.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(g.attributes.normal.array.every(Number.isFinite));}finally{g.dispose();}}
});
test('three Mortar gallery concepts add only projectile and exact-radius marker',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),base=all.find(x=>x.id==='g14-hero-mask-base'),rows=humanoidMortarArtGalleryFixtures();assert.equal(rows.length,3);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const make=f=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
 const a=make(base),inspect=root=>{let meshes=0,tri=0;root.traverseVisible(o=>{if(o.isMesh){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});return {meshes,tri};};
 try{a.update(seekFixture(base,1,true),{reduced:true,accents:true});const old=inspect(a.root);
  for(const f of rows){const b=make(f);try{const x=seekFixture(base,1,true),y=seekFixture(f,1,true);assert.deepEqual({...y,id:x.id},x);b.update(y,{reduced:true,accents:true});const q=inspect(b.root);assert.equal(q.meshes,old.meshes+2);assert.equal(q.tri,old.tri+848);
   const ring=b.root.children.find(o=>o.isMesh&&o.geometry.type==='RingGeometry');assert.ok(ring?.visible);assert.deepEqual(ring.position.toArray(),[55,.12,25]);assert.equal(ring.scale.x,48+3*(f.starterWeaponArt.rank-1));
   b.update(y,{reduced:true,accents:false});assert.equal(ring.visible,false);
  }finally{b.dispose();}}
 }finally{a.dispose();}assert.equal(scene.children.length,0);
});
