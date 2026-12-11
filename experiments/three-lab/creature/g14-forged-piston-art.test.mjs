import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {pistonArtPoint,forgedPistonArtPoint,createStarterArtGeometry} from './starter-weapon-art.mjs';
import {createPistonHandArt} from './piston-hand-art.mjs';
test('forged Piston preserves wrist and Y extent, stays in existing host radius across every rank',()=>{
 let changed=0;
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=64;i++)for(let j=0;j<96;j++){
  const y=i/32-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/48,p=[r*Math.cos(a),y,r*Math.sin(a)],base=pistonArtPoint(...p,rank),q=forgedPistonArtPoint(...p,rank);
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1.6);assert.equal(q[1],base[1]);
  if(y>=.55)assert.deepEqual(q,base);else if(Math.hypot(q[0]-base[0],q[2]-base[2])>.05)changed++;
 }
 assert.ok(changed>1000);
});
test('native forged geometry preserves baseline opt-out and Spine, same indices and finite pigments',()=>{
 for(let rank=1;rank<=5;rank++){
  const a=createStarterArtGeometry(THREE,'pistonFist',rank),b=createStarterArtGeometry(THREE,'pistonFist',rank,{pistonStyle:'baseline'}),c=createStarterArtGeometry(THREE,'pistonFist',rank,{pistonStyle:'forged'}),d=createStarterArtGeometry(THREE,'returningSpine',rank),e=createStarterArtGeometry(THREE,'returningSpine',rank,{pistonStyle:'forged'});
  try{
   assert.deepEqual(a.attributes.position.array,b.attributes.position.array);assert.deepEqual(a.attributes.color.array,b.attributes.color.array);
   assert.deepEqual(d.attributes.position.array,e.attributes.position.array);assert.deepEqual(d.attributes.color.array,e.attributes.color.array);
   assert.deepEqual(a.index.array,c.index.array);assert.equal(c.index.count/3,720);assert.notDeepEqual(a.attributes.position.array,c.attributes.position.array);assert.notDeepEqual(a.attributes.color.array,c.attributes.color.array);
   for(const attr of ['position','normal','color','uv'])assert.ok(c.attributes[attr].array.every(Number.isFinite));
   assert.ok(c.attributes.color.array.every(x=>x>=0&&x<=1));assert.ok(c.boundingSphere.radius>0);
   const p=c.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=1.600001);
  }finally{for(const g of [a,b,c,d,e])g.dispose();}
 }
 const g=new THREE.SphereGeometry(1),m=new THREE.MeshStandardMaterial(),hand=new THREE.Mesh(g,m),art=createPistonHandArt({THREE,hand,pistonStyle:'forged'});
 try{assert.equal(art.apply({enabled:true,progression:{pistonFist:5},ordinaryGeometries:[g],acceptGeometry:()=>true}).triangles,720);const expected=createStarterArtGeometry(THREE,'pistonFist',5,{pistonStyle:'forged'});try{assert.deepEqual(hand.geometry.attributes.position.array,expected.attributes.position.array);}finally{expected.dispose();}art.reset();assert.equal(hand.geometry,g);assert.equal(hand.material,m);}finally{art.dispose();g.dispose();m.dispose();}
});
