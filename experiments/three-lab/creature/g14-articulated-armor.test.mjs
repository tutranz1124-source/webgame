// G14C27: synthetic solved-pose geometry acceptance, not a combat receipt.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {humanoidCoherentArmorGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const row=(root,joint,end)=>({root,joint,end,target:end.slice(),stretch:1,clamped:false});
const frame=(phase)=>{
 // Intentionally bounded representative geometry inputs. B owns the actual animation.
 const k=phase===1?1:phase===2?-1:0;
 return {body:{y:16+k,pitch:k*.14,roll:k*.09,scale:[1,1-k*.04,1+k*.04]},
 legs:[row([6,24,0],[8,12,4+k*2],[8,2.4,2.5+k*5]),row([-6,24,0],[-8,12,4-k*2],[-8,2.4+(phase===3?3:0),2.5-k*5])],
 arms:[row([11,46,1],[17,36,3+k*8],[15,27+k*9,5+k*17]),row([-11,46,1],[-17,36,3-k*3],[-15,27+k*3,5-k*3])]};
};
const meshes=rig=>{const out=[];rig.root.traverseVisible(o=>{if(o.isMesh)out.push(o)});return out;};
const near=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-6,JSON.stringify({a,b}));
test('coherent armor preserves four pigment buffers, hand anchors and topology across articulated poses',()=>{
 const rows=humanoidCoherentArmorGalleryFixtures(),scene=new THREE.Scene();
 for(let i=0;i<rows.length;i+=2){
  const a=rows[i],b=rows[i+1],control=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(a)}),pilot=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(b)});
  try{
   let prior=null,original=null;
   for(const reduced of [false,true])for(const [phase,time] of [[0,0],[1,.2],[2,.4],[3,.6],[0,.1]]){
    const x=frame(phase),before=JSON.stringify(x),opts={reduced,accents:true,solvedHumanoidFrame:x,humanoidBodyOffset:[phase*2,-phase]};
    control.update(seekFixture(a,time,reduced),opts);pilot.update(seekFixture(b,time,reduced),opts);
    assert.equal(JSON.stringify(x),before);
    control.root.updateMatrixWorld(true);pilot.root.updateMatrixWorld(true);
    const p=meshes(control),q=meshes(pilot);assert.equal(q.length,p.length);
    const colored=q.filter((o,j)=>o.geometry.attributes.color&&!p[j].geometry.attributes.color);
    assert.equal(colored.length,4);
    if(!original)original=colored.map(o=>({mesh:o,geometry:o.geometry,color:o.geometry.attributes.color,values:o.geometry.attributes.color.array.slice(),material:o.material}));
    for(let j=0;j<4;j++){
     const o=colored[j],r=original[j];assert.equal(o,r.mesh);assert.equal(o.geometry,r.geometry);
     assert.equal(o.geometry.attributes.color,r.color);assert.deepEqual(r.color.array,r.values);
     assert.equal(o.material,r.material);assert.equal(o.material.vertexColors,true);
    }
    for(let j=0;j<p.length;j++){
     const g=p[j].geometry,h=q[j].geometry;assert.equal(g.index?.count,h.index?.count);assert.equal(g.attributes.position.count,h.attributes.position.count);
     near(p[j].matrixWorld.elements,q[j].matrixWorld.elements);
     assert.ok(h.attributes.position.array.every(Number.isFinite));
     assert.ok(h.attributes.normal?.array.every(Number.isFinite));
    }
    const body=pilot.root.children[0],hand=body.children.find(o=>o.isMesh&&o.geometry.index?.count===2160);
    assert.ok(hand,'forged Piston hand remains installed');
    near(hand.getWorldPosition(new THREE.Vector3()).toArray(),x.arms[0].end);
    const feet=pilot.root.children.filter(o=>o.isMesh&&o.geometry.index?.count===672*3);
    assert.equal(feet.length,2);
    for(let j=0;j<2;j++){const end=x.legs[j].end;near(feet[j].position.toArray(),[end[0],end[1],end[2]+1.4]);}
    const shape=colored.map(o=>Array.from(o.geometry.attributes.position.array));
    if(prior&&phase===1)assert.ok(shape.some((v,j)=>v.some((n,k)=>n!==prior[j][k])),'articulated tubes must deform');
    prior=shape;
   }
  }finally{control.dispose();pilot.dispose();}
 }
 assert.equal(scene.children.length,0);
});
