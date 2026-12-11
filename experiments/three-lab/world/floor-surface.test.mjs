import test from 'node:test';
import assert from 'node:assert/strict';
import {floorSample,generateFloorMaps,createFloorSurface} from './floor-surface.mjs';
test('floor fields are periodic across both axes and muted grayscale',()=>{
 for(let i=0;i<=64;i++){const t=i/64;for(const [a,b] of [[floorSample(0,t),floorSample(1,t)],[floorSample(t,0),floorSample(t,1)]]){assert.ok(Math.abs(a.height-b.height)<1e-12);assert.equal(a.shade,b.shade);assert.equal(a.roughness,b.roughness);}}
 const a=floorSample(0,.125),b=floorSample(.125,.125);assert.ok(a.height<b.height);assert.ok(a.shade<b.shade);
});
test('maps are deterministic, opaque, bounded and tangent normals normalized',()=>{
 const a=generateFloorMaps(),b=generateFloorMaps();let lo=255,hi=0,roughLo=255,roughHi=0;
 for(const key of Object.keys(a)){assert.equal(a[key].length,256*256*4);for(let i=0;i<a[key].length;i++)assert.equal(a[key][i],b[key][i]);}
 for(let i=0;i<a.base.length;i+=4){for(const key of Object.keys(a))assert.equal(a[key][i+3],255);
  assert.equal(a.base[i],a.base[i+1]);assert.equal(a.base[i],a.base[i+2]);assert.ok(a.base[i]>=195&&a.base[i]<=249);
  const len=Math.hypot(...[0,1,2].map(k=>a.normal[i+k]/127.5-1));assert.ok(Math.abs(len-1)<.015);
  lo=Math.min(lo,a.base[i]);hi=Math.max(hi,a.base[i]);roughLo=Math.min(roughLo,a.roughness[i]);roughHi=Math.max(roughHi,a.roughness[i]);
 }assert.ok(hi-lo>20);assert.ok(roughHi-roughLo>50);
});
test('one floor bank owns three maps, world scale and idempotent disposal',()=>{
 const made=[];class Vec2{constructor(x,y){this.set(x,y);}set(x,y){this.x=x;this.y=y;}}class Texture{constructor(){this.repeat=new Vec2(1,1);this.disposals=0;made.push(this);}dispose(){this.disposals++;}}
 const T={DataTexture:Texture,Vector2:Vec2,RGBAFormat:1,UnsignedByteType:2,RepeatWrapping:3,LinearFilter:4,LinearMipmapLinearFilter:5,SRGBColorSpace:'srgb',NoColorSpace:''};
 assert.throws(()=>createFloorSurface(T,0));const bank=createFloorSurface(T,2000,800),p=bank.materialParams();assert.equal(made.length,3);assert.equal(bank.baseLevelBytes,786432);
 assert.equal(p.map.colorSpace,'srgb');assert.equal(p.normalMap.colorSpace,'');assert.equal(p.roughnessMap.colorSpace,'');
 for(const tex of made){assert.equal(tex.repeat.x,12.5);assert.equal(tex.repeat.y,5);assert.equal(tex.wrapS,3);assert.equal(tex.wrapT,3);assert.equal(tex.generateMipmaps,true);}
 assert.equal(p.normalScale.x,.32);bank.dispose();bank.dispose();for(const tex of made)assert.equal(tex.disposals,1);assert.throws(()=>bank.materialParams());
});
