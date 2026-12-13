import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {bridgeboundCameraFrame} from './combat-camera.mjs';
test('combat camera follows actual hero at constant local scale across desktop and portrait',()=>{
 const run=new BridgeboundRun('camera',0),aspects=[.7,.9,1.4,2.2],cameras=aspects.map(a=>new THREE.PerspectiveCamera(40,a,1,3000));
 let samples=0,close=0,previous=null;
 for(let i=0;i<3600;i++){
  const events=run.step(),s=run.snapshot();if(i%10&&!events.some(e=>e.kind==='contact'))continue;
  for(let j=0;j<aspects.length;j++){
   const a=aspects[j],cam=cameras[j],f=bridgeboundCameraFrame(s,R.bounds,a);
   assert.deepEqual(f,bridgeboundCameraFrame(s,R.bounds,a));
   cam.position.set(...f.position);cam.lookAt(...f.target);cam.updateMatrixWorld(true);
   const p=s.player.position,foot=new THREE.Vector3(p.x,0,p.y).project(cam),head=new THREE.Vector3(p.x,44,p.y).project(cam);
   assert.ok(Math.abs(foot.x)<.01&&Math.abs(head.x)<.01);
   assert.ok(Math.abs(foot.y)<.8&&Math.abs(head.y)<.8);
   assert.ok(head.y-foot.y>.22,'combat hero should occupy a meaningful fraction of viewport');
   for(const enemy of s.creatures.filter(e=>e.state==='active'&&Math.hypot(e.position.x-p.x,e.position.y-p.y)<=35)){
    const v=new THREE.Vector3(enemy.position.x,10,enemy.position.y).project(cam);
    assert.ok(Math.abs(v.x)<.95&&Math.abs(v.y)<.95);close++;
   }
   assert.ok(f.distance<Math.hypot(150,100)/Math.sin(Math.min(Math.PI/9,Math.atan(Math.tan(Math.PI/9)*a))));
   if(previous)assert.equal(f.distance,previous[j]);
  }
  previous=aspects.map(a=>bridgeboundCameraFrame(s,R.bounds,a).distance);samples++;
 }
 assert.ok(samples>300&&close>0);
 const idle=bridgeboundCameraFrame(null,R.bounds,1);assert.ok(idle.distance>previous[1]);
 assert.throws(()=>bridgeboundCameraFrame(null,R.bounds,0),RangeError);
 console.log('G15_D11_CAMERA',{samples,close});
});
