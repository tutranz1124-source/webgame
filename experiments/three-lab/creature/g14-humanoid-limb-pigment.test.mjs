import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {limbTopology,createOrganicLimb} from './organic-limb.mjs';
import {HUMANOID_PALETTES} from './hero-palette-study.mjs';
import {humanoidLimbPigmentWeights,createHumanoidLimbPigment} from './humanoid-limb-pigment.mjs';
test('humanoid limb pigment is bounded, palette-specific, seam-stable and separates joint from armor',()=>{
 for(const role of ['arm','leg']){
  const joint=humanoidLimbPigmentWeights(role,role==='arm'?.45:.50),plate=humanoidLimbPigmentWeights(role,.73);assert.ok(joint.shadow>plate.shadow&&plate.armor>joint.armor);
  for(let i=0;i<=100;i++)assert.ok(Object.values(humanoidLimbPigmentWeights(role,i/100)).every(v=>v>=0&&v<=1));
 }
 const signatures=new Set();
 for(const [id,palette] of Object.entries(HUMANOID_PALETTES)){
  const t=limbTopology(4,8),a=createHumanoidLimbPigment(THREE,t,{role:'arm',palette}),b=createHumanoidLimbPigment(THREE,t,{role:'arm',palette,uv:true});
  assert.equal(a.count,t.rings*t.sides);assert.equal(b.count,t.rings*(t.sides+1));assert.ok(a.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  for(let i=0;i<t.rings;i++){const k=i*(t.sides+1),q=k+t.sides;assert.deepEqual([b.getX(k),b.getY(k),b.getZ(k)],[b.getX(q),b.getY(q),b.getZ(q)]);}
  signatures.add(Array.from(a.array).join(','));
 }
 assert.equal(signatures.size,4);assert.throws(()=>createHumanoidLimbPigment(THREE,limbTopology(4),{role:'unknown',palette:HUMANOID_PALETTES.bioelectric}));
});
test('native organic limbs preserve exact animated geometry and cache while pigment remains static',()=>{
 const scene=new THREE.Group(),baseMaterial=new THREE.MeshStandardMaterial(),pigmentMaterial=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true});
 for(const uv of [false,true])for(const role of ['arm','leg']){
  const count=role==='arm'?4:3,a=createOrganicLimb(THREE,scene,baseMaterial,count,8,{uv}),b=createOrganicLimb(THREE,scene,pigmentMaterial,count,8,{uv,humanoidPigment:{role,palette:HUMANOID_PALETTES.chitin}});
  try{
   const colors=b.mesh.geometry.attributes.color,initial=colors.array.slice(),version=colors.version;
   assert.equal(a.mesh.geometry.attributes.color,undefined);
   for(let frame=0;frame<12;frame++){
    const points=Array.from({length:count},(_,i)=>[i*3+Math.sin(frame*.2)*i,24-i*6,Math.cos(frame*.3)*i]);
    const opt={type:role,kind:'player',preserveJointCenters:true,...(role==='leg'?{floor:0}:{})};
    a.update(points,opt);b.update(points,opt);
    for(const attr of ['position','normal'])assert.deepEqual(a.mesh.geometry.attributes[attr].array,b.mesh.geometry.attributes[attr].array);
    assert.deepEqual(a.mesh.geometry.index.array,b.mesh.geometry.index.array);assert.equal(b.mesh.geometry.attributes.color,colors);assert.deepEqual(colors.array,initial);assert.equal(colors.version,version);
   }
  }finally{a.dispose();b.dispose();}
 }
 assert.equal(scene.children.length,0);baseMaterial.dispose();pigmentMaterial.dispose();
});
