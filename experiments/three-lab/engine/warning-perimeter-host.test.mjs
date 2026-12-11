import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {warningPerimeterEnabled,warningAlpha,warningAlphaPixels,createWarningPerimeter} from './warning-perimeter-host.mjs';
test('warning perimeter requires explicit practice and contrast opt-in',()=>{
 const p=new URLSearchParams('practice=1&warningPerimeter=1');
 assert.equal(warningPerimeterEnabled(p,true,true),true);assert.equal(warningPerimeterEnabled(p,true,false),false);assert.equal(warningPerimeterEnabled(p,false,true),false);assert.equal(warningPerimeterEnabled(new URLSearchParams('warningPerimeter=1'),true,true),false);
});
test('radial alpha preserves visible interior and full-strength edge with smooth monotonic transition',()=>{
 assert.equal(warningAlpha(0),.30);assert.equal(warningAlpha(1),1);
 let last=0;for(let i=0;i<=1000;i++){const a=warningAlpha(i/1000);assert.ok(a>=last&&a<=1);last=a;}
 const data=warningAlphaPixels();assert.equal(data.length,64*64*4);const at=(x,y)=>data[(y*64+x)*4+1];
 assert.equal(at(32,32),77);assert.equal(at(63,32),255);assert.equal(at(0,32),at(63,32));assert.equal(at(32,0),at(32,63));assert.throws(()=>warningAlphaPixels(1));
});
test('actual Three circle material borrows unchanged color and depth flags with one owned mask',()=>{
 const warning=new THREE.MeshBasicMaterial({color:0xff764d,opacity:.48,transparent:true,depthWrite:false}),other=warning.clone();
 const off=createWarningPerimeter({THREE,enabled:false,warning});assert.equal(off.circle(warning),warning);assert.equal(off.snapshot().textureCount,0);
 const h=createWarningPerimeter({THREE,enabled:true,warning}),m=h.circle(warning);let td=0,md=0,wd=0;
 m.alphaMap.addEventListener('dispose',()=>td++);m.addEventListener('dispose',()=>md++);warning.addEventListener('dispose',()=>wd++);
 try{assert.notEqual(m,warning);assert.equal(h.circle(warning),m);assert.equal(h.circle(other),other);assert.equal(h.owns(m),true);assert.equal(h.snapshot().textureCount,1);assert.equal(warning.alphaMap,null);assert.equal(m.opacity,warning.opacity);assert.equal(m.color.getHex(),warning.color.getHex());assert.equal(m.depthWrite,warning.depthWrite);assert.equal(m.transparent,warning.transparent);}
 finally{h.dispose();h.dispose();off.dispose();assert.deepEqual([td,md,wd],[1,1,0]);warning.dispose();other.dispose();}
});
