import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {bridgeboundStoneLayout} from './bridgebound-stone-bridge.mjs';
import {grandCrossingLayout,createGrandCrossing} from './bridgebound-grand-crossing.mjs';
import {PROPOSED_GRAND_BOUNDS as bounds,PROPOSED_GRAND_ANCHORS as anchors} from './g16-grand-crossing-review-layout.mjs';
test('G16 proposed deck covers exact rectangular area with flush lane/edge tessellation; authoritative anchors unchanged',()=>{
 const old=BRIDGEBOUND_V1.bounds,base=(old.maxX-old.minX)*(old.maxZ-old.minZ);assert.equal(base,64400);
 for(const [b,a] of [[bounds,anchors],[old,BRIDGEBOUND_ANCHORS]])for(const quality of ['high','low']){
 const l=grandCrossingLayout(b,a,{quality}),w=b.maxX-b.minX,d=b.maxZ-b.minZ;
 assert.equal(l.area,w*d);assert.equal(l.entries.length,a.length);assert.deepEqual(l.entries.map(e=>[e.index,e.side,e.landing,e.edgeZ]),a.map(e=>[e.index,e.side,e.landing,e.edgeZ]));
 assert.deepEqual(l.entries,bridgeboundStoneLayout(b,a,{quality}).entries);
 const area=l.cells.reduce((n,c)=>n+(c.x1-c.x0)*(c.z1-c.z0),0);assert.ok(Math.abs(area-l.area)<1e-7);
 for(const c of l.cells){assert.ok(c.x0>=b.minX&&c.x1<=b.maxX&&c.z0>=b.minZ&&c.z1<=b.maxZ&&c.x0<c.x1&&c.z0<c.z1);}
 for(let i=0;i<l.cells.length;i++)for(let j=i+1;j<l.cells.length;j++){const x=l.cells[i],y=l.cells[j];assert.ok(Math.min(x.x1,y.x1)<=Math.max(x.x0,y.x0)||Math.min(x.z1,y.z1)<=Math.max(x.z0,y.z0));}
 for(const g of Object.values(l.groups))for(const r of g)assert.ok(r.y+r.sy/2<0);
 assert.ok(l.cells.some(c=>c.kind==='edge')&&l.cells.some(c=>c.kind==='lane'));assert.equal(l.drawBudget,5);assert.ok(l.triangleBudget<1800);
 const scene=new THREE.Scene(),m=createGrandCrossing(THREE,scene,b,a,{quality});assert.equal(m.group.children.length,5);
 const surface=m.group.getObjectByName('grand-crossing-surface'),p=surface.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.equal(p.getY(i),0);
 assert.deepEqual(surface.geometry.boundingBox.min.toArray(),[b.minX,0,b.minZ]);assert.deepEqual(surface.geometry.boundingBox.max.toArray(),[b.maxX,0,b.maxZ]);
 let disposals=0;surface.geometry.addEventListener('dispose',()=>disposals++);m.dispose();m.dispose();assert.equal(disposals,1);assert.equal(scene.children.length,0);
 }
 assert.equal(grandCrossingLayout(bounds,anchors).area,96000);
 assert.throws(()=>grandCrossingLayout(bounds,BRIDGEBOUND_ANCHORS),RangeError);
 console.log('G16_C_GRAND_CROSSING '+JSON.stringify({oldArea:base,newArea:96000,ratio:96000/base,high:grandCrossingLayout(bounds,anchors).triangleBudget,low:grandCrossingLayout(bounds,anchors,{quality:'low'}).triangleBudget}));
});
