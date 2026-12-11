import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {forgedPistonArtPoint,siegePistonArtPoint,createStarterArtGeometry} from './starter-weapon-art.mjs';
import {createPistonHandArt} from './piston-hand-art.mjs';
import {humanoidSiegePistonGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('siege sculpt widens striking silhouette within the existing forged wrist and radius contract',()=>{
 const mean=[];
 for(let rank=1;rank<=5;rank++){
  let gain=0,n=0;
  for(let i=0;i<=64;i++)for(let j=0;j<96;j++){
   const y=i/32-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/48,p=[r*Math.cos(a),y,r*Math.sin(a)],f=forgedPistonArtPoint(...p,rank),s=siegePistonArtPoint(...p,rank);
   assert.ok(s.every(Number.isFinite));assert.ok(Math.hypot(...s)<=1.6);assert.equal(s[1],f[1]);
   if(y>=.55)assert.deepEqual(s,f);
   else{gain+=Math.hypot(s[0],s[2])-Math.hypot(f[0],f[2]);n++;}
  }
  mean.push(gain/n);
 }
 assert.ok(mean.every(x=>x>.04));assert.ok(mean[4]>mean[0]*1.8);
});
test('siege retains native topology, finite pigments, Spine opt-out and reversible host clearance',()=>{
 for(let rank=1;rank<=5;rank++){
  const f=createStarterArtGeometry(THREE,'pistonFist',rank,{pistonStyle:'forged'}),s=createStarterArtGeometry(THREE,'pistonFist',rank,{pistonStyle:'siege'}),a=createStarterArtGeometry(THREE,'returningSpine',rank),b=createStarterArtGeometry(THREE,'returningSpine',rank,{pistonStyle:'siege'});
  try{
   assert.deepEqual(f.index.array,s.index.array);assert.equal(s.index.count/3,720);
   assert.equal(f.attributes.position.count,s.attributes.position.count);
   assert.notDeepEqual(f.attributes.position.array,s.attributes.position.array);assert.notDeepEqual(f.attributes.color.array,s.attributes.color.array);
   assert.deepEqual(a.attributes.position.array,b.attributes.position.array);assert.deepEqual(a.attributes.color.array,b.attributes.color.array);
   for(const attr of ['position','normal','color','uv'])assert.ok(s.attributes[attr].array.every(Number.isFinite));
   assert.ok(s.attributes.color.array.every(x=>x>=0&&x<=1));
   const p=s.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=1.600001);
  }finally{for(const g of [f,s,a,b])g.dispose();}
 }
 const geometry=new THREE.SphereGeometry(1),material=new THREE.MeshStandardMaterial(),hand=new THREE.Mesh(geometry,material),art=createPistonHandArt({THREE,hand,pistonStyle:'siege'}),opts={enabled:true,progression:{pistonFist:5},ordinaryGeometries:[geometry]};
 try{
  assert.equal(art.apply({...opts,acceptGeometry:()=>false}).mode,'clearance-rejected');assert.equal(hand.geometry,geometry);
  assert.equal(art.apply({...opts,acceptGeometry:()=>true}).triangles,720);
  const expected=createStarterArtGeometry(THREE,'pistonFist',5,{pistonStyle:'siege'});
  try{assert.deepEqual(hand.geometry.attributes.position.array,expected.attributes.position.array);}finally{expected.dispose();}
  art.prepare();assert.equal(hand.geometry,geometry);assert.equal(hand.material,material);
 }finally{art.dispose();geometry.dispose();material.dispose();}
});
test('matched gallery switches only the Piston geometry and pigment at equal world transforms',()=>{
 const rows=humanoidSiegePistonGalleryFixtures(),all=previewFixtures();
 assert.equal(rows.length,8);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const scene=new THREE.Scene(),inspect=rig=>{const a=[];rig.root.traverseVisible(o=>{if(o.isMesh)a.push(o)});return a;};
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1],r=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(a)}),s=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(b)});
  try{for(const t of [0,.5,1]){
   const x=seekFixture(a,t,true),y=seekFixture(b,t,true);assert.deepEqual({...y,id:x.id},x);
   r.update(x,{reduced:true,accents:true});s.update(y,{reduced:true,accents:true});
   r.root.updateMatrixWorld(true);s.root.updateMatrixWorld(true);
   const p=inspect(r),q=inspect(s);assert.equal(p.length,q.length);let changed=0;
   for(let j=0;j<p.length;j++){
    const g=p[j].geometry,h=q[j].geometry;assert.deepEqual(p[j].matrixWorld.elements,q[j].matrixWorld.elements);
    assert.equal(g.index?.count,h.index?.count);assert.equal(g.attributes.position.count,h.attributes.position.count);
    const diff=g.attributes.position.array.some((v,k)=>v!==h.attributes.position.array[k]);
    if(diff){changed++;assert.equal(h.index.count,2160);assert.notDeepEqual(g.attributes.color.array,h.attributes.color.array);}
   }
   assert.equal(changed,1);
  }}finally{r.dispose();s.dispose();}
 }
 assert.equal(scene.children.length,0);
});
