import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewRig} from './preview-rig.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
// Scene graph/resource mock: validates adapter wiring and lifetime, not actual Three.js rendering.
function mockThree(){
 const allocated=[],vertices=[1,0,0,0,1,0,0,0,1,-1,0,0];
 class Vec{
  constructor(x=0,y=0,z=0){this.set(x,y,z);}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  setScalar(s){return this.set(s,s,s);}
  multiplyScalar(s){return this.set(this.x*s,this.y*s,this.z*s);}
  copy(v){return this.set(v.x,v.y,v.z);}
  addScaledVector(v,s){return this.set(this.x+v.x*s,this.y+v.y*s,this.z+v.z*s);}
  subVectors(a,b){return this.set(a.x-b.x,a.y-b.y,a.z-b.z);}
  length(){return Math.hypot(this.x,this.y,this.z);}
  normalize(){const n=this.length();return n?this.multiplyScalar(1/n):this;}
  applyMatrix4(m){const {position:p,rotation:r,scale:s}=m;const x=this.x*s.x,y=this.y*s.y,z=this.z*s.z,c=Math.cos(r.z),d=Math.sin(r.z),u=x*c-y*d,v=x*d+y*c;return this.set(u+p.x,v*Math.cos(r.x)-z*Math.sin(r.x)+p.y,v*Math.sin(r.x)+z*Math.cos(r.x)+p.z);}
 }
 class Node{
  constructor(){this.children=[];this.position=new Vec();this.rotation=new Vec();this.scale=new Vec(1,1,1);this.quaternion={setFromUnitVectors(){}};this.visible=true;}
  add(n){this.children.push(n);}
  remove(n){const i=this.children.indexOf(n);if(i>=0)this.children.splice(i,1);}
  updateMatrix(){this.matrix=this;}
 }
 class Resource{constructor(){this.disposals=0;allocated.push(this);}dispose(){this.disposals++;}}
 class Attr{constructor(a,size){this.array=a;this.count=a.length/size;}setUsage(){return this;}getX(i){return this.array[i*3];}getY(i){return this.array[i*3+1];}getZ(i){return this.array[i*3+2];}setXYZ(i,x,y,z){this.array.set([x,y,z],i*3);}}
 class Geometry extends Resource{constructor(){super();this.attributes={position:new Attr(new Float32Array(vertices),3)};}clone(){const g=new Geometry();for(const [k,a] of Object.entries(this.attributes))g.setAttribute(k,new Attr(a.array.slice(),a.array.length/a.count));if(this.index)g.setIndex(new Attr(this.index.array.slice(),1));return g;}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeVertexNormals(){}computeBoundingSphere(){}rotateZ(){}translate(){}}
 class Mesh extends Node{constructor(g,m){super();this.geometry=g;this.material=m;}}
 const THREE={Group:Node,Vector3:Vec,Mesh,MeshStandardMaterial:Resource,SphereGeometry:Geometry,CylinderGeometry:Geometry,ConeGeometry:Geometry,BufferGeometry:Geometry,BufferAttribute:Attr,DynamicDrawUsage:1};
 return {THREE,allocated,scene:new Node(),merge:()=>new Geometry()};
}
function inspect(node){
 assert.ok([node.position.x,node.position.y,node.position.z,node.scale.x,node.scale.y,node.scale.z].every(Number.isFinite));
 if(node.geometry)assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
 for(const n of node.children)inspect(n);
}
test('every preview fixture updates finite transforms without geometry allocation and tears down resources',()=>{
 for(const fixture of previewFixtures()){
  const {THREE,allocated,scene,merge}=mockThree(),rig=createPreviewRig(THREE,merge,scene,fixture.kind,{adaptive:true,bossMetamorph:!!fixture.bossArt});
  const before=allocated.length;
  for(const time of [0,.7,1.3,3]){
   rig.update(seekFixture(fixture,time),{projectedPixels:40,allowLow:true,accents:true});
   inspect(rig.root);
   assert.equal(allocated.length,before);
  }
  rig.dispose();rig.dispose();
  assert.equal(scene.children.length,0);assert.ok(allocated.every(r=>r.disposals===1));
 }
});
test('preview rejects a mismatched actor kind',()=>{
 const {THREE,scene,merge}=mockThree(),rig=createPreviewRig(THREE,merge,scene,'enemy');
 try{assert.throws(()=>rig.update(seekFixture(previewFixtures()[0],0)));}finally{rig.dispose();}
});

test('failed tooth merge rolls back partially constructed preview resources',()=>{const {THREE,allocated,scene}=mockThree();assert.throws(()=>createPreviewRig(THREE,()=>{throw Error('merge failed');},scene,'player'));assert.equal(scene.children.length,0);assert.ok(allocated.every(r=>r.disposals===1));});
