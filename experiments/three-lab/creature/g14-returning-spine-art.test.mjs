import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createReturningSpineArt} from './returning-spine-art.mjs';
const shot=Object.freeze({id:1,attackId:2,rank:3,born:1,x:18,y:-7,angle:.5,phase:'outbound',hitCount:0});
test('native Spine art uses actual snapshot transform and launch rank; no predicted movement',()=>{
 const scene=new THREE.Scene(),art=createReturningSpineArt({THREE,parent:scene}),input={enabled:true,runId:'run-a',time:1,snapshot:shot};
 try{
  assert.equal(scene.children.length,0);assert.equal(art.update({...input,enabled:false}).mode,'disabled');assert.equal(scene.children.length,0);
  const a=art.update(input),mesh=scene.children[0],g=mesh.geometry;
  assert.deepEqual(mesh.position.toArray(),[18,12,-7]);assert.equal(mesh.rotation.y,-.5);assert.deepEqual(mesh.scale.toArray(),[16,16,16]);assert.equal(a.rank,3);assert.equal(a.triangles,720);
  art.update({...input,time:1.25});assert.deepEqual(mesh.position.toArray(),[18,12,-7]);assert.equal(mesh.geometry,g);
  const b=art.update({...input,time:1.5,snapshot:{...shot,x:-3,y:20,angle:-1,phase:'returning',hitCount:2}});assert.equal(b.returning,true);assert.deepEqual(mesh.position.toArray(),[-3,12,20]);assert.equal(mesh.rotation.y,1);assert.equal(mesh.geometry,g);assert.equal(scene.children.length,1);
  assert.equal(art.update({...input,time:1.6,snapshot:null}).mode,'inactive');assert.equal(mesh.visible,false);
  assert.equal(art.update({...input,time:2,snapshot:{...shot,rank:5,born:2,id:3,attackId:4}}).rank,5);assert.notEqual(mesh.geometry,g);
  art.update({...input,time:3,snapshot:{...shot,born:3,id:5,attackId:6}});assert.equal(mesh.geometry,g);
 }finally{art.dispose();}
 assert.equal(scene.children.length,0);
});
test('native Spine art lifecycle hides invalid/terminal frames and releases only owned resources',()=>{
 const scene=new THREE.Scene(),borrowed=new THREE.Group();scene.add(borrowed);const art=createReturningSpineArt({THREE,parent:scene,height:10}),input={enabled:true,runId:'one',time:1,snapshot:shot};
 try{
  assert.equal(art.update({...input,snapshot:{...shot,born:2}}).mode,'inactive');
  art.update(input);const mesh=scene.children[1],g=mesh.geometry,m=mesh.material;let gd=0,md=0;g.addEventListener('dispose',()=>gd++);m.addEventListener('dispose',()=>md++);
  assert.equal(art.update({...input,time:2,terminal:true}).mode,'terminal');assert.equal(mesh.visible,false);assert.equal(art.update({...input,time:3}).mode,'terminal');
  assert.equal(art.update({...input,runId:'two'}).mode,'spine');assert.equal(mesh.position.y,10);assert.equal(mesh.geometry,g);
  assert.equal(art.update({...input,runId:'two',time:.5}).mode,'clock-rollback');assert.equal(mesh.visible,false);assert.equal(art.update({...input,runId:'two',time:2}).mode,'terminal');
  assert.equal(art.update({...input,runId:'three',snapshot:{...shot,phase:'catch'}}).mode,'inactive');assert.equal(art.update({...input,runId:'three'}).mode,'spine');
  assert.equal(art.update({...input,runId:''}).mode,'invalid-frame');assert.equal(mesh.visible,false);
  art.reset();assert.equal(mesh.visible,false);art.dispose();art.dispose();assert.deepEqual(scene.children,[borrowed]);assert.equal(gd,1);assert.equal(md,1);assert.throws(()=>art.update(input));
 }finally{art.dispose();}
});
