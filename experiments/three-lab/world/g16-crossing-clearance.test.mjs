import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {grandCrossingSnapshotInput,createGrandCrossingFromSnapshot} from './bridgebound-grand-crossing-snapshot.mjs';
import {grandCrossingLayout} from './bridgebound-grand-crossing.mjs';
import {triangleInteriorArea,crossingArtSolids,measureCrossingSurfaceIntrusions} from './bridgebound-crossing-clearance.mjs';
// Schema-shaped candidate fixture, not an actual A run or an owner-approved runtime pin.
const fixture=()=>({bounds:{minX:360,maxX:840,minZ:500,maxZ:700},g16:{contractVersion:1,flags:{arena:true},anchors:[480,600,720,480,600,720].map((x,index)=>({index,side:index<3?'north':'south',landing:{x,y:index<3?518:682},edgeZ:index<3?500:700,normal:{x:0,y:index<3?1:-1},tangent:{x:1,y:0},floorY:0}))}});
test('v1 snapshot geometry copies exact authoritative entries and fails closed',()=>{
 const s=fixture(),p=grandCrossingSnapshotInput(s);assert.deepEqual(p.anchors,s.g16.anchors);assert.deepEqual(p.bounds,s.bounds);
 s.g16.anchors[0].landing.y=519;assert.equal(p.anchors[0].landing.y,518);
 const scene=new THREE.Scene(),world=createGrandCrossingFromSnapshot(THREE,scene,fixture());assert.equal(world.layout.area,96000);assert.equal(world.layout.entries[0].landing.y,518);world.dispose();assert.equal(scene.children.length,0);
 for(const mutate of [s=>s.g16.contractVersion=2,s=>s.g16.flags.arena=false,s=>s.g16.anchors[0].floorY=1,s=>s.g16.anchors[0].normal.y=-1,s=>s.g16.anchors[0].edgeZ=530,s=>s.g16.anchors[1].index=0,s=>s.g16.anchors.pop()]){
  const bad=fixture();mutate(bad);assert.throws(()=>createGrandCrossingFromSnapshot(THREE,scene,bad),RangeError);assert.equal(scene.children.length,0);
 }
});
test('triangle clipping detects crossing without inside vertices, ignores touching and degenerate triangles',()=>{
 const lo=[0,0,0],hi=[1,1,1],a=[[-1,.5,.5],[2,.5,.5],[.5,2,.5]];
 assert.ok(triangleInteriorArea(a,lo,hi)>.4);
 assert.equal(triangleInteriorArea(a.map(([x,y])=>[x,y,0]),lo,hi),0);
 assert.equal(triangleInteriorArea([[.2,.2,.2],[.3,.3,.3],[.4,.4,.4]],lo,hi),0);
 assert.ok(Math.abs(triangleInteriorArea([[.2,.2,.2],[.8,.2,.2],[.2,.8,.2]],lo,hi)-.18)<1e-12);
 assert.throws(()=>triangleInteriorArea(a,lo,lo),RangeError);
});
test('actual crossing art solids: rigid test mesh transformed into wall, clear above deck and hidden mesh excluded',()=>{
 const p=grandCrossingSnapshotInput(fixture()),layout=grandCrossingLayout(p.bounds,p.anchors),solids=crossingArtSolids(layout),root=new THREE.Group(),geo=new THREE.BoxGeometry(2,2,2),mat=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(geo,mat);root.add(mesh);
 try{
  mesh.position.set(600,2,600);assert.deepEqual(measureCrossingSurfaceIntrusions(THREE,root,solids).solidHits,[]);
  root.position.set(600,-24,504);mesh.position.set(0,0,0);mesh.rotation.y=.4;
  const r=measureCrossingSurfaceIntrusions(THREE,root,solids);assert.equal(r.triangles,12);assert.ok(r.solidHits.some(h=>h.group==='wall'&&h.area>0));
  mesh.visible=false;assert.equal(measureCrossingSurfaceIntrusions(THREE,root,solids).triangles,0);
  console.log('G16_C_CROSSING_CLEARANCE_FIXTURE '+JSON.stringify(r));
 }finally{geo.dispose();mat.dispose();}
});
