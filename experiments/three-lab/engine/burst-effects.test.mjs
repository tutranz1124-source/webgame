import test from 'node:test';
import assert from 'node:assert/strict';
import {createBurstEffects} from './burst-effects.mjs';
function fixture(){
 const meshes=[],active=new Set(),assets=[];
 class Asset{constructor(){assets.push(this);this.disposed=0;}dispose(){this.disposed++;}rotateX(v){this.angle=v;}}
 class Matrix4{makeScale(...scale){this.scale=scale;}setPosition(...position){this.position=position;}}
 class InstancedMesh extends Asset{constructor(g,m,cap){super();this.geometry=g;this.material=m;this.cap=cap;this.matrices=[];this.instanceMatrix={setUsage(){}};meshes.push(this);}setMatrixAt(i,v){assert.ok(i<this.cap);this.matrices[i]={scale:[...v.scale],position:[...v.position]};}}
 const scene={add:m=>active.add(m),remove:m=>active.delete(m)};
 const effect=createBurstEffects({THREE:{RingGeometry:Asset,MeshBasicMaterial:Asset,Matrix4,InstancedMesh},scene});
 return {effect,meshes,active,assets};
}
test('burst rings show actual core radius and separate charged effects',()=>{const f=fixture();f.effect.sync([{x:2,y:3,radius:62,born:1},{x:7,y:8,radius:66,born:1,chain:[]}],1.1);assert.deepEqual(f.meshes.map(m=>m.count),[1,1,0]);assert.deepEqual(f.meshes[0].matrices[0],{scale:[62,1,62],position:[2,.8,3]});assert.deepEqual(f.meshes[1].matrices[0].scale,[66,1,66]);});
test('expired, invalid and reduced-motion bursts are hidden; capacity remains bounded',()=>{const f=fixture(),b={x:1,y:1,radius:62,born:1};f.effect.sync(Array(30).fill(b),1.1);assert.equal(f.meshes[0].count,24);f.effect.sync([b,{...b,radius:NaN}],1.3);assert.equal(f.meshes[0].visible,false);f.effect.sync([b],1.1,true);assert.equal(f.meshes[0].count,0);});
test('clear and idempotent disposal release owned meshes and shared effect resources once',()=>{const f=fixture();f.effect.sync([{x:1,y:1,radius:62,born:1}],1.1);f.effect.clear();assert.equal(f.meshes[0].count,0);f.effect.dispose();f.effect.dispose();assert.equal(f.active.size,0);assert.ok(f.assets.every(a=>a.disposed===1));});

test('Fortress pulse has restrained separate material and shares ordinary ring budget',()=>{const f=fixture(),base={x:2,y:3,radius:72,born:1},pulse={...base,radius:96,pulse:true};const result=f.effect.sync([...Array(20).fill(base),...Array(30).fill(pulse),{...base,chain:[]}],1.1);assert.deepEqual(result,{ordinary:20,charged:1,pulse:4});assert.deepEqual(f.meshes[2].matrices[0],{scale:[96,1,96],position:[2,.8,3]});assert.ok(f.meshes[2].material!==f.meshes[0].material);assert.deepEqual(f.effect.sync([pulse],1.1,true),{ordinary:0,charged:0,pulse:0});});
