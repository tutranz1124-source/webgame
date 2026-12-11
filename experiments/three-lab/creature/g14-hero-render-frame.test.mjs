import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {prepareHumanoidRenderFrame} from './hero-render-frame.mjs';
import {limbTopology,sampleOrganicLimb} from './organic-limb.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {heroStudyRigOptions} from './gallery-catalog.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const makeRow=(root,joint,end)=>({root,joint,end,target:end.slice(),stretch:1,clamped:false});
const sample=()=>({body:{y:16,pitch:.12,roll:-.07,scale:[1.1,.9,1.05]},legs:[makeRow([6,24,0],[8,12,4],[8,2.4,2.5]),makeRow([-6,24,0],[-8,12,4],[-8,4.4,2.5])],arms:[makeRow([11,46,1],[17,36,3],[15,27,5]),makeRow([-11,46,1],[-17,36,3],[-15,27,5])]});
test('render adapter preserves solved endpoints, side order and unsupported attachment gate',()=>{
 const x=sample(),before=JSON.stringify(x),f=prepareHumanoidRenderFrame(x,{bodyOffset:[2,-3]});
 assert.equal(f.status,'ready');assert.deepEqual(f.body.position,[2,16,-3]);assert.deepEqual(f.legs[0].points,[x.legs[0].root,x.legs[0].joint,x.legs[0].end]);assert.deepEqual(f.legs[1].bootCenter,[-8,4.4,3.9]);assert.ok(Math.abs(f.floorBottoms[1]-2)<1e-8);assert.equal(JSON.stringify(x),before);
 assert.deepEqual(prepareHumanoidRenderFrame(x,{dominantHandAttached:true}),{status:'blocked',reason:'dominant-hand-attachment'});
 assert.throws(()=>prepareHumanoidRenderFrame({...x,arms:[x.arms[0]]}));assert.throws(()=>prepareHumanoidRenderFrame(x,{bodyOffset:[NaN,0]}));
 const p=x.body,forward=v=>{const [a,b,z]=v.map((v,i)=>v*p.scale[i]),c=Math.cos(p.roll),s=Math.sin(p.roll),u=c*a-s*b,w=s*a+c*b;return [u+2,Math.cos(p.pitch)*w-Math.sin(p.pitch)*z+p.y,Math.sin(p.pitch)*w+Math.cos(p.pitch)*z-3];};
 for(let i=0;i<2;i++)for(const [name,key] of [['start','root'],['middle','joint'],['end','end']])assert.ok(Math.hypot(...forward(f.arms[i][name]).map((v,k)=>v-x.arms[1-i][key][k]))<1e-8);
});
test('articulated tube retains exact joint centers and legacy default',()=>{
 const points=[[1,10,0],[4,5,3],[2,2,6],[1,0,9]],top=limbTopology(4),legacy=sampleOrganicLimb(top,points,{type:'arm',kind:'player'}),same=sampleOrganicLimb(top,points,{type:'arm',kind:'player',preserveJointCenters:false}),q=sampleOrganicLimb(top,points,{type:'arm',kind:'player',preserveJointCenters:true});
 assert.deepEqual(legacy.positions,same.positions);assert.equal(q.positions.length,legacy.positions.length);
 for(const [ring,target] of [[0,points[0]],[2,points[1]],[5,points[2]],[7,points[3]]]){const center=[0,0,0];for(let j=0;j<top.sides;j++)for(let k=0;k<3;k++)center[k]+=q.positions[(ring*top.sides+j)*3+k]/top.sides;assert.ok(Math.hypot(...center.map((v,k)=>v-target[k]))<1e-6);}
 assert.notDeepEqual(q.positions,legacy.positions);
});
test('native preview consumes solved limbs and body transform without changing visible topology',()=>{
 const f=previewFixtures().find(x=>x.id==='g14-hero-mask-base'),scene=new THREE.Scene(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(f)}),x=sample(),s=seekFixture(f,1,true);
 const inspect=root=>{let meshes=0,tri=0;root.traverseVisible(o=>{if(o.isMesh){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});return {meshes,tri};};
 try{rig.update(s,{reduced:true,accents:true});const base=inspect(rig.root);
  rig.update(s,{reduced:true,accents:true,solvedHumanoidFrame:x,humanoidBodyOffset:[2,-3]});assert.deepEqual(inspect(rig.root),base);
  const body=rig.root.children[0];assert.deepEqual(body.position.toArray(),[2,16,-3]);assert.deepEqual(body.scale.toArray(),x.body.scale);
  const hands=body.children.filter(o=>o.isMesh&&o.geometry.index?.count===840*3);assert.equal(hands.length,2);
  for(let i=0;i<2;i++){const end=hands[i].position.clone().applyMatrix4(body.matrix).toArray();assert.ok(Math.hypot(...end.map((v,k)=>v-x.arms[1-i].end[k]))<1e-8);}
  const feet=rig.root.children.filter(o=>o.isMesh&&o.geometry.index?.count===672*3);assert.equal(feet.length,2);assert.deepEqual(feet.map(o=>o.position.toArray()),[[8,2.4,3.9],[-8,4.4,3.9]]);
  assert.throws(()=>rig.update({...s,progression:{slobber:1}},{solvedHumanoidFrame:x}));assert.deepEqual(inspect(rig.root),base);
  rig.update(s,{reduced:true,accents:true});assert.notDeepEqual(body.position.toArray(),[2,16,-3]);assert.deepEqual(inspect(rig.root),base);
 }finally{rig.dispose();}assert.equal(scene.children.length,0);
});
