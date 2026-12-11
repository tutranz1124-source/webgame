import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {heroFramingEnabled,heroDangerEnabled,heroDangerContext,incomingShot,heroThreatContext,heroFramingTarget,sampleHeroFraming,projectedHeroBounds} from './hero-framing-host.mjs';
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

test('danger pilot gates separately and recognises isolated authoritative attack states',()=>{
 assert.equal(heroDangerEnabled(new URLSearchParams('heroDanger=1'),true),true);
 assert.equal(heroDangerEnabled(new URLSearchParams('heroDanger=1'),false),false);
 const sim={position:{x:0,y:0},elapsed:2,enemies:[],hostileShots:[],controlZones:[]};
 for(const [kind,extra] of [['charger',{charger:{phase:'charge'}}],['shooter',{shooter:{phase:'windup'}}],['elite',{elite:{phase:'windup'}}],['exploder',{exploder:{phase:'windup'}}],['toxic',{variant:'toxic',variantState:{phase:'windup'}}]]){
  sim.enemies=[{x:180,y:0,hp:10,...extra}];assert.deepEqual(heroDangerContext(sim),{active:true,kinds:[kind],incoming:0});
  sim.enemies[0].emergesAt=3;assert.equal(heroDangerContext(sim).active,false);
  sim.enemies[0].emergesAt=0;sim.enemies[0].hp=0;assert.equal(heroDangerContext(sim).active,false);
 }
 sim.enemies=[{x:180,y:0,hp:10,shooter:{phase:'recovery'}},{x:500,y:0,hp:10,charger:{phase:'charge'}}];assert.equal(heroDangerContext(sim).active,false);
 sim.controlZones=[{x:0,y:0,radius:72,startsAt:3,endsAt:5}];assert.deepEqual(heroDangerContext(sim).kinds,['controller']);
 sim.elapsed=5;assert.equal(heroDangerContext(sim).active,false);
});
test('projectile attention uses finite forward lifetime and ignores outgoing and missed trajectories',()=>{
 const p={x:0,y:0},shot={x:260,y:0,vx:-190,vy:0,life:1.6};
 assert.equal(incomingShot(shot,p),true);
 for(const bad of [{vx:190},{y:100},{life:.1},{life:0},{vx:0},{x:NaN},{x:500}])assert.equal(incomingShot({...shot,...bad},p),false);
 const sim={position:p,elapsed:0,enemies:[],hostileShots:[shot,{...shot,vx:190}]};
 assert.deepEqual(heroDangerContext(sim),{active:true,kinds:['projectile'],incoming:1});
 sim.defeated=true;assert.equal(heroDangerContext(sim).active,false);
});
test('danger widens immediately on desktop and portrait while safe return remains smoothed',()=>{
 const base={mode:'hero',distance:.59,fov:43,targetY:23};
 for(const [w,h] of [[1280,800],[390,844]]){
  const close=heroFramingTarget(base,w,h),wide=heroFramingTarget(base,w,h,{danger:true});
  assert.ok(wide.distance>=1&&wide.distance<=1.12);assert.deepEqual(sampleHeroFraming(close,wide,.016),wide);
  assert.ok(sampleHeroFraming(wide,close,.016).distance>close.distance);
  assert.deepEqual(sampleHeroFraming(wide,close,.016,true),close);
 }
});
