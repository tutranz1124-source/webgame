import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {carapaceArtDescriptor,carapacePlateCount,carapaceArtSample,carapaceArtResponse,createCarapaceArtGeometry,updateCarapaceArtGeometry} from './carapace-weapon-art.mjs';
import {humanoidCarapaceArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('Carapace dorsal patches remain bounded and rank-dependent',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroHumanoidStudy:'upright',heroHumanoidRefinement:'carapace',heroHumanoidTorso:'integrated',heroHumanoidExtremities:'talons',starterWeaponArt:{weapon:'reactiveCarapace',rank:3}};
 assert.deepEqual(carapaceArtDescriptor(opts),opts.starterWeaponArt);assert.equal(carapaceArtDescriptor({...opts,kind:'enemy'}),null);assert.equal(carapaceArtDescriptor({...opts,heroHumanoidExtremities:'baseline'}),null);
 assert.deepEqual([1,2,3,4,5].map(carapacePlateCount),[2,2,3,3,4]);
 for(let rank=1;rank<=5;rank++)for(let p=0;p<carapacePlateCount(rank);p++)for(let i=0;i<=12;i++)for(let j=0;j<=6;j++){
  const q=carapaceArtSample(rank,p,i/12,j/6);assert.ok(Math.abs(Math.hypot(...q.direction)-1)<1e-12);assert.ok(q.direction[2]<-.55&&Math.abs(q.direction[0])<.65&&q.lift>=.18&&q.lift<=2.1);
 }
});
test('Carapace visual response consumes only supplied valid B clip shape',()=>{
 const clip={id:5,weight:.6,dx:1,dz:0};assert.deepEqual(carapaceArtResponse(clip),{weight:.6,dx:1,dz:0});assert.equal(carapaceArtResponse(clip,true),null);
 for(const bad of [null,{...clip,id:0},{...clip,weight:2},{...clip,dx:2},{...clip,dz:NaN}])assert.equal(carapaceArtResponse(bad),null);
});
test('native Carapace mesh tracks supplied torso and keeps stable topology',()=>{
 for(const rank of [1,3,5]){const g=createCarapaceArtGeometry(THREE,rank);try{
  const sample=d=>d.map((v,i)=>v*[12,15,10][i]+[0,24,0][i]);updateCarapaceArtGeometry(THREE,g,rank,sample);
  const p=g.attributes.position,initial=Array.from(p.array),color=Array.from(g.attributes.color.array);assert.equal(g.index.count/3,144*carapacePlateCount(rank));assert.ok(g.attributes.normal.array.every(Number.isFinite));assert.ok(color.every(v=>v>=0&&v<=1));
  updateCarapaceArtGeometry(THREE,g,rank,sample,{clip:{id:2,weight:1,dx:0,dz:-1}});assert.deepEqual(Array.from(p.array),initial);assert.notDeepEqual(Array.from(g.attributes.color.array),color);
  updateCarapaceArtGeometry(THREE,g,rank,d=>sample(d).map((v,i)=>v+(i===1?2:0)),{reduced:true});assert.deepEqual(Array.from(g.attributes.color.array),color);
  for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getY(i)-initial[i*3+1]-2)<1e-5);assert.equal(p.getX(i),initial[i*3]);}
 }finally{g.dispose();}}
});
test('three Carapace gallery concepts add one owned mesh, no other rig changes',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),base=all.find(x=>x.id==='g14-hero-mask-base'),rows=humanoidCarapaceArtGalleryFixtures();assert.equal(rows.length,3);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const make=f=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)});
 const inspect=root=>{let meshes=0,tri=0;root.traverseVisible(o=>{if(o.isMesh){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});return {meshes,tri};};
 const a=make(base);try{a.update(seekFixture(base,1,true),{reduced:true,accents:true});const old=inspect(a.root);
  for(const f of rows){const b=make(f);try{const x=seekFixture(base,1,true),y=seekFixture(f,1,true);assert.deepEqual({...y,id:x.id},x);b.update(y,{reduced:true,accents:true});const q=inspect(b.root);assert.equal(q.meshes,old.meshes+1);assert.equal(q.tri,old.tri+144*carapacePlateCount(f.starterWeaponArt.rank));const shell=b.root.getObjectByName('g14-carapace-study');assert.ok(shell.visible&&shell.geometry.attributes.position.array.every(Number.isFinite));b.update(y,{reduced:true,accents:false});assert.equal(shell.visible,false);}finally{b.dispose();}}
 }finally{a.dispose();}assert.equal(scene.children.length,0);
});
