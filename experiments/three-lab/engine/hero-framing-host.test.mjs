import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {heroFramingEnabled,heroThreatContext,heroFramingTarget,sampleHeroFraming,projectedHeroBounds} from './hero-framing-host.mjs';
test('framing pilot gates and widens immediately for actual threats',()=>{
 const p=new URLSearchParams('practice=1&heroFraming=1');
 assert.equal(heroFramingEnabled(p,true,true),true);assert.equal(heroFramingEnabled(p,true,false),false);
 assert.equal(heroFramingEnabled(new URLSearchParams('heroFraming=1'),true,true),false);
 const sim={position:{x:0,y:0},enemies:[{hp:1,x:299,y:0},{hp:0,x:1,y:1},{hp:2,x:301,y:0,boss:true}]};
 assert.deepEqual(heroThreatContext(sim),{nearby:1,boss:true});
 const base={mode:'hero',distance:.59,fov:43,targetY:23},close=heroFramingTarget(base,1280,800),crowd=heroFramingTarget(base,1280,800,{nearby:24}),boss=heroFramingTarget(base,1280,800,{boss:true});
 assert.equal(close.distance,.43);assert.equal(crowd.distance,.78);assert.equal(boss.distance,1);
 assert.deepEqual(sampleHeroFraming(close,boss,.016),boss);
 const returning=sampleHeroFraming(boss,close,.016);assert.ok(returning.distance<1&&returning.distance>.43);
 assert.deepEqual(sampleHeroFraming(boss,close,.016,true),close);
 assert.equal(heroFramingTarget({...base,mode:'tactical'},1280,800).distance,.59);
 assert.ok(heroFramingTarget(base,390,844).distance>close.distance);
});
test('projected vertex bounds scale with camera distance and ignore hidden meshes and shadow',()=>{
 const root=new THREE.Group(),geometry=new THREE.BoxGeometry(2,4,2),material=new THREE.MeshBasicMaterial(),core=new THREE.Mesh(geometry,material),shadow=new THREE.Mesh(geometry,material),hidden=new THREE.Mesh(geometry,material);
 shadow.position.x=100;hidden.position.y=100;hidden.visible=false;root.add(core,shadow,hidden);
 const camera=new THREE.PerspectiveCamera(43,1,1,100);camera.position.z=20;camera.lookAt(0,0,0);
 try{
  const a=projectedHeroBounds(THREE,{root,shadow},camera,800,800);assert.equal(a.vertices,geometry.attributes.position.count);assert.equal(a.clipped,false);assert.ok(a.heightFraction>0);
  camera.position.z=10;const b=projectedHeroBounds(THREE,{root,shadow},camera,800,800);assert.ok(b.height>a.height&&b.width>a.width);assert.equal(b.heightFraction,b.height/800);
 }finally{geometry.dispose();material.dispose();}
});
