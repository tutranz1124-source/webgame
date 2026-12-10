import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewStaticGeometryBank,STATIC_PREVIEW_KINDS} from './preview-static-geometry.mjs';
test('static bank lazily owns bounded shared geometry, rejects dynamic actor kinds and disposes once',()=>{
 const made=[];
 class Attr{constructor(){this.count=1;this.array=new Float32Array([0,1,0]);}getX(){return this.array[0];}getY(){return this.array[1];}getZ(){return this.array[2];}setXYZ(i,x,y,z){this.array.set([x,y,z],i*3);}}
 class Geometry{constructor(){this.attributes={position:new Attr()};this.disposals=0;made.push(this);}setAttribute(k,v){this.attributes[k]=v;}computeVertexNormals(){}computeBoundingSphere(){}rotateZ(){}translate(){}dispose(){this.disposals++;}}
 const bank=createPreviewStaticGeometryBank({SphereGeometry:Geometry,CylinderGeometry:Geometry,ConeGeometry:Geometry,BufferAttribute:class{constructor(array,itemSize){this.array=array;this.itemSize=itemSize;}}},()=>new Geometry());
 assert.equal(bank.size,0);const used=new Set();
 for(const kind of STATIC_PREVIEW_KINDS)for(const part of ['ball','rod','core','teeth','socket','eye','pupil','lip']){
  const a=bank.get(kind,part);assert.equal(a,bank.get(kind,part));used.add(a);
 }
 assert.equal(bank.size,22);assert.equal(used.size,22);assert.equal(bank.get('enemy','ball'),bank.get('reject','ball'));assert.equal(bank.get('biter','eye'),bank.get('reject','eye'));assert.ok(bank.get('biter','core')!==bank.get('reject','core'));
 assert.throws(()=>bank.get('player','core'));assert.throws(()=>bank.get('enemy','constructor'));
 for(const g of used)assert.equal(g.disposals,0);bank.dispose();bank.dispose();assert.equal(bank.size,0);for(const g of made)assert.equal(g.disposals,1);assert.throws(()=>bank.get('enemy','core'));
});
