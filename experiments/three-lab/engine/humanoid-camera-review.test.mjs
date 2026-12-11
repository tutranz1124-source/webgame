import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cameraFraming} from './camera-framing.mjs';
import {heroFramingTarget,projectedHeroBounds} from './hero-framing-host.mjs';
import {visibleMeshEnvelope,fitReviewCamera} from './humanoid-camera-review.mjs';
import {createPreviewRig} from '../creature/preview-rig.mjs';
import {humanoidGalleryFixtures,heroStudyRigOptions} from '../creature/gallery-catalog.mjs';
import {seekFixture} from '../creature/preview-fixtures.mjs';
test('review fit rejects invalid inputs and never defeats threat zoom',()=>{
 const base={distance:1,fov:43,targetY:24},env={min:[-10,0,-10],max:[10,75,10]};
 assert.equal(fitReviewCamera(THREE,base,env,0,800),null);assert.equal(fitReviewCamera(THREE,base,{min:[0,1,0],max:[0,0,0]},800,800),null);
 const small=fitReviewCamera(THREE,base,env,1280,535);assert.ok(small.fit&&small.distance>=1);
 const impossible=fitReviewCamera(THREE,base,{min:[-1e6,0,-1e6],max:[1e6,1e6,1e6]},390,480);assert.equal(impossible.fit,false);assert.equal(impossible.distance,1.6);
});
test('real upright preview ranks and headings fit bounded review camera in both stage sizes',()=>{
 const scene=new THREE.Scene(),rows=[];
 for(const f of humanoidGalleryFixtures()){
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f),chitinArt:!!f.chitinArt});
  try{
   rig.update(seekFixture(f,1,true),{reduced:true,accents:true});
   for(const yaw of [0,Math.PI/2,Math.PI]){rig.root.rotation.y=yaw;const envelope=visibleMeshEnvelope(THREE,rig.root);assert.ok(envelope&&envelope.vertices>0&&envelope.max[1]>45);
    for(const [w,h] of [[1280,535],[390,480]])for(const danger of [false,true]){
     const target=heroFramingTarget(cameraFraming(w,h,'hero'),w,h,{danger}),fit=fitReviewCamera(THREE,target,envelope,w,h);
     assert.ok(fit&&fit.fit&&fit.distance>=target.distance&&fit.distance<=1.6,JSON.stringify({id:f.id,yaw,w,h,target,fit,envelope}));
     const camera=new THREE.PerspectiveCamera(fit.fov,w/h,.1,5000);camera.position.set(0,410*fit.distance,385*fit.distance);camera.lookAt(0,fit.targetY,0);
     const bounds=projectedHeroBounds(THREE,{root:rig.root},camera,w,h);assert.ok(bounds&&!bounds.clipped&&bounds.left>=w*.08-1e-6&&bounds.right<=w*.92+1e-6&&bounds.top>=h*.08-1e-6&&bounds.bottom<=h*.92+1e-6);
     rows.push({fixture:f.id,yaw,w,h,danger,base:target.distance,fit:fit.distance,projectedHeight:bounds.height});
    }
   }
  }finally{rig.dispose();}
 }
 assert.equal(rows.length,48);assert.equal(scene.children.length,0);
 console.log('G14_CAMERA_REVIEW '+JSON.stringify(rows));
});
