import test from 'node:test';
import assert from 'node:assert/strict';
import {acidPoolSample,generateAcidPoolArt,createAcidPoolArt} from './acid-pool-art.mjs';
test('pool artwork is deterministic, neutral and quiet at and beyond the exact edge',()=>{
 const a=generateAcidPoolArt(),b=generateAcidPoolArt();assert.equal(a.length,128*128*4);assert.deepEqual(a,b);
 let min=255,max=0;
 for(let i=0;i<a.length;i+=4){assert.equal(a[i],a[i+1]);assert.equal(a[i],a[i+2]);assert.equal(a[i+3],255);assert.ok(a[i]>=191&&a[i]<=255);min=Math.min(min,a[i]);max=Math.max(max,a[i]);}
 assert.ok(max-min>20);
 for(let i=0;i<100;i++){const t=i*Math.PI/50;assert.deepEqual(acidPoolSample(Math.cos(t),Math.sin(t)),[232,232,232,255]);assert.deepEqual(acidPoolSample(2*Math.cos(t),2*Math.sin(t)),[232,232,232,255]);}
});
test('one borrowed cosmetic map has bounded memory and idempotent disposal',()=>{
 class Texture{constructor(data,width,height){Object.assign(this,{data,width,height,disposals:0});}dispose(){this.disposals++;}}
 const T={DataTexture:Texture,RGBAFormat:1,UnsignedByteType:2,SRGBColorSpace:'srgb',ClampToEdgeWrapping:3,LinearFilter:4,LinearMipmapLinearFilter:5};
 const bank=createAcidPoolArt(T);assert.equal(bank.textureCount,1);assert.equal(bank.baseLevelBytes,65536);assert.equal(bank.map.colorSpace,'srgb');assert.equal(bank.map.wrapS,3);assert.equal(bank.map.wrapT,3);assert.equal(bank.map.generateMipmaps,true);bank.dispose();bank.dispose();assert.equal(bank.map.disposals,1);
});
