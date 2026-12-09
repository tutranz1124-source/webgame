import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCreatureWarning} from './renderer-contract.mjs';
import {createWarningFootprint,WARNING_POINTS} from './warning-footprint.mjs';
function fixture(){
 const owned=[],children=[];
 class Geometry{constructor(){owned.push(this);this.disposals=0;}setAttribute(k,v){this[k]=v;}setIndex(v){this.index=v;}computeBoundingSphere(){}dispose(){this.disposals++;}}
 class Attribute{constructor(array){this.array=array;}setUsage(){return this;}}
 class Material{constructor(options){this.opacity=options.opacity;this.color={hex:options.color,setHex(v){this.hex=v;}};owned.push(this);this.disposals=0;}dispose(){this.disposals++;}}
 class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material;}}
 const THREE={BufferGeometry:Geometry,BufferAttribute:Attribute,MeshBasicMaterial:Material,Mesh,DynamicDrawUsage:1,DoubleSide:2};
 const parent={add(m){children.push(m);},remove(m){children.splice(children.indexOf(m),1);}};
 return {rig:createWarningFootprint(THREE,parent),owned,children};
}
test('warning mesh reuses buffers and distinguishes spawn from attacks',()=>{
 const {rig,owned}=fixture(),a={x:10,y:20};
 rig.update(normalizeCreatureWarning(a,{kind:'spawn',radius:26,progress:.4}));
 assert.ok(rig.mesh.visible);assert.equal(rig.mesh.material.color.hex,0xd5ddb4);
 const arr=rig.mesh.geometry.position.array;
 rig.update(normalizeCreatureWarning(a,{kind:'lane',radius:8,length:100,heading:Math.PI/2,progress:.5}));
 assert.equal(rig.mesh.material.color.hex,0xf2aa77);assert.equal(rig.mesh.geometry.position.array,arr);assert.equal(arr.length,WARNING_POINTS*3);assert.ok(arr.every(Number.isFinite));assert.equal(owned.length,2);
 rig.update(null);assert.equal(rig.mesh.visible,false);
 rig.reset();rig.dispose();
});
test('warning reset and dispose are idempotent and retain no owned resources',()=>{
 const {rig,owned,children}=fixture();rig.update({kind:'circle',x:0,z:0,radius:5,progress:1});
 assert.equal(rig.reset(),true);assert.equal(rig.mesh.visible,false);rig.dispose();rig.dispose();assert.equal(rig.reset(),false);assert.equal(children.length,0);assert.ok(owned.every(x=>x.disposals===1));assert.throws(()=>rig.update(null));
});
