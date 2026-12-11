import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CARAPACE_LAYOUTS} from './carapace-layout-study.mjs';
import {carapaceArtSample,carapacePlateCount} from './carapace-weapon-art.mjs';
import {inspectTriangleCrossings,readPosedTriangles} from './carapace-clearance-diagnostic.mjs';
import {readMutationArtPart} from './mutation-art-identity.mjs';
import {humanoidCarapaceArtGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {sampleFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('fixed modular layouts stay posterior, bounded and preserve every plate',()=>{
 for(let r=1;r<=5;r++)for(let p=0;p<carapacePlateCount(r);p++)for(let i=0;i<=12;i++)for(let j=0;j<=6;j++){
  const a=carapaceArtSample(r,p,i/12,j/6);assert.deepEqual(a,carapaceArtSample(r,p,i/12,j/6,'baseline'));
  for(const layout of CARAPACE_LAYOUTS){const q=carapaceArtSample(r,p,i/12,j/6,layout);assert.ok(Math.abs(Math.hypot(...q.direction)-1)<1e-12&&q.direction[2]<-.4);assert.equal(q.lift,a.lift);assert.equal(q.edge,a.edge);}
 }
 assert.throws(()=>carapaceArtSample(1,0,0,0,'unknown'));
});
const area=triangles=>triangles.reduce((n,[a,b,c])=>{const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);return n+.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);},0);
test('native matched modular layouts compare actual surface area and semantic crossings',()=>{
 const scene=new THREE.Scene(),rows=humanoidCarapaceArtGalleryFixtures().filter(f=>[1,5].includes(f.starterWeaponArt.rank));
 const builds=[['base',{}],['direct',{bioelectricHorn:5,acidTrail:5,parasiteSeeds:5,toxicGlands:5}],['appendage',{tendril:5,bone:5,fortress:3,membrane:3}]];
 const evidence=[];
 for(const f of rows)for(const [build,progression] of builds){
  const fixture={...f,id:f.id+'-'+build,progression},rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(fixture)});
  try{let sample=null;for(let i=0;i<=60;i++){
   sample=sampleFixture(sample,fixture,i/60,false);rig.update(sample,{reduced:false,accents:true});if(![0,15,30,45,60].includes(i))continue;
   const root=rig.root,shell=root.getObjectByName('g14-carapace-study');root.updateMatrixWorld(true);
   const inv=root.matrixWorld.clone().invert(),original=Array.from(shell.geometry.index.array),reference=readPosedTriangles(THREE,shell,inv),others=[];
   root.traverseVisible(o=>{if(o.isMesh&&o!==shell)others.push({o,key:readMutationArtPart(o)?.key??null,tri:readPosedTriangles(THREE,o,inv)});});
   for(const layout of CARAPACE_LAYOUTS){
    rig.update(sample,{reduced:false,accents:true,carapaceLayoutStudy:layout});root.updateMatrixWorld(true);
    const a=readPosedTriangles(THREE,shell,inv);assert.deepEqual(Array.from(shell.geometry.index.array),original);assert.equal(a.length,reference.length);
    // Repeated same-time updates must not move any other mesh.
    for(const {o,tri} of others)assert.deepEqual(readPosedTriangles(THREE,o,inv),tri);
    const hits=others.flatMap(({key,tri})=>{const q=inspectTriangleCrossings(a,tri);return q.crossingPairs?[{key,pairs:q.crossingPairs}]:[];});
    const ratio=area(a)/area(reference);assert.ok(Number.isFinite(ratio)&&ratio>0);
    evidence.push({rank:f.starterWeaponArt.rank,build,frame:i,layout,areaRatio:ratio,pairs:hits.reduce((n,x)=>n+x.pairs,0),hits});
   }
   rig.update(sample,{reduced:false,accents:true});root.updateMatrixWorld(true);assert.deepEqual(readPosedTriangles(THREE,shell,inv),reference);
  }}finally{rig.dispose();}
 }
 assert.equal(scene.children.length,0);assert.equal(evidence.length,150);
 // Selection requires actual evidence, >=65% mesh surface area and no strict crossings.
 console.log('G14C17_LAYOUT_STUDY '+JSON.stringify(evidence));
});
