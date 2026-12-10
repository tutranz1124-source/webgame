import test from 'node:test';
import assert from 'node:assert/strict';
import {livingSkinTint,skinTone,createTorsoMaterialBank,applyLivingSkin} from './living-skin.mjs';
import {blendVertices,createShapeMorph} from './shape-morph.mjs';
class Attr{constructor(array,size){this.array=array;this.count=array.length/size;}getX(i){return this.array[3*i];}getY(i){return this.array[3*i+1];}getZ(i){return this.array[3*i+2];}}
class Geo{constructor(a){this.attributes={position:new Attr(new Float32Array(a),3)};this.disposals=0;this.updates=0;}clone(){return new Geo(this.attributes.position.array);}setAttribute(k,v){this.attributes[k]=v;}computeVertexNormals(){this.updates++;}computeBoundingSphere(){}dispose(){this.disposals++;}}
class Mat{constructor(){this.vertexColors=false;this.tone=1;this.color={multiplyScalar:v=>{this.tone*=v;}};this.disposals=0;}clone(){return new Mat();}dispose(){this.disposals++;}}
test('skin colors are bounded, deterministic, rank-sensitive and object-space',()=>{
 for(const kind of ['player','enemy','biter','intern','reject','professor'])for(let i=0;i<256;i++){
  const y=1-2*i/255,r=Math.sqrt(1-y*y),a=i*2.399963,p=[r*Math.cos(a),y,r*Math.sin(a)];
  const v=livingSkinTint(...p,kind,5);assert.ok(v.every(n=>Number.isFinite(n)&&n>=.70&&n<=1));assert.deepEqual(v,livingSkinTint(...p,kind,5));
 }
 assert.notEqual(JSON.stringify(livingSkinTint(0,0,1,'player',0)),JSON.stringify(livingSkinTint(0,0,1,'player',5)));
 const a=new Geo([1,0,0,0,1,0]),b=a.clone();applyLivingSkin({BufferAttribute:Attr},b,a,'player',3);
 assert.equal(b.attributes.color.count,2);assert.equal(a.attributes.color,undefined);assert.throws(()=>applyLivingSkin({BufferAttribute:Attr},new Geo([1,0,0]),a,'player'));
});
test('quantized torso material bank is bounded, does not mutate base, disposes owned clones',()=>{
 const bank=createTorsoMaterialBank(),base=new Mat(),values=new Set();
 for(let i=0;i<1000;i++){assert.ok([.94,1,1.06].includes(skinTone('enemy',i)));values.add(bank.get(base,'enemy',i));}
 assert.equal(bank.size,3);assert.equal(base.vertexColors,false);assert.equal(base.tone,1);
 bank.dispose();bank.dispose();assert.ok([...values].every(v=>v.disposals===1));assert.equal(base.disposals,0);assert.throws(()=>bank.get(base,'enemy',1));
});
test('vertex morph preserves endpoints, bounds and borrowed buffers',()=>{
 const a=new Float32Array([1,0,0]),b=new Float32Array([0,1,0]),out=new Float32Array(3);
 assert.equal(blendVertices(a,b,out,0),out);assert.deepEqual([...out],[1,0,0]);blendVertices(a,b,out,.5);assert.deepEqual([...out],[.5,.5,0]);blendVertices(a,b,out,1);assert.deepEqual([...out],[0,1,0]);assert.deepEqual([...a],[1,0,0]);assert.throws(()=>blendVertices(a,b,out,NaN));
});
test('shape morph reuses owned geometry and returns shared target on completion',()=>{
 const a=new Geo([1,0,0]),b=new Geo([0,1,0]),bank={get:k=>k==='a'?a:b},m=createShapeMorph(a,bank);
 const g=m.sample('a','b',.2);assert.notEqual(g,a);assert.notEqual(g,b);assert.equal(m.sample('a','b',.2),g);assert.equal(g.updates,1);
 assert.equal(m.sample('a','b',.5),g);assert.equal(g.updates,2);assert.equal(m.sample('a','b',1),b);assert.equal(g.disposals,1);m.dispose();assert.equal(b.disposals,0);
});
