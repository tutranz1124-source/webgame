import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSkinMaps,skinHeight,createSkinTextureBank} from './skin-textures.mjs';
test('original map is periodic in longitude, has flat poles and bounded height',()=>{
 for(let i=0;i<=64;i++){const v=i/64;assert.ok(Math.abs(skinHeight(0,v)-skinHeight(1,v))<1e-12);assert.ok(Math.abs(skinHeight(.4,0))<1e-12);assert.ok(Math.abs(skinHeight(.7,1))<1e-12);}
});
test('both tiers generate deterministic opaque maps with normalized tangent normals',()=>{
 for(const size of [256,512]){
  const a=generateSkinMaps(size),b=generateSkinMaps(size);for(const map of Object.values(a))assert.equal(map.length,size*size*4);
  let varied=0;
  for(let i=0;i<a.base.length;i+=4){
   for(const key of ['base','normal','roughness']){for(let k=0;k<4;k++)assert.equal(a[key][i+k],b[key][i+k]);assert.equal(a[key][i+3],255);}
   const len=Math.hypot(...[0,1,2].map(k=>a.normal[i+k]/127.5-1));assert.ok(Math.abs(len-1)<.015);
   assert.ok(a.base[i]>=231&&a.base[i]<=255);assert.ok(a.roughness[i]>=183&&a.roughness[i]<=227);
   if(a.base[i]!==243)varied++;
  }assert.ok(varied>size*size/4);
 }assert.throws(()=>generateSkinMaps(1024));
});
test('bank shares three maps, configures sampling/color space and disposes once',()=>{
 const made=[];class Texture{constructor(data,width,height){Object.assign(this,{data,width,height,disposals:0});made.push(this);}dispose(){this.disposals++;}}
 const T={DataTexture:Texture,RGBAFormat:1,UnsignedByteType:2,RepeatWrapping:3,ClampToEdgeWrapping:4,LinearFilter:5,LinearMipmapLinearFilter:6,SRGBColorSpace:'srgb',NoColorSpace:''};
 const bank=createSkinTextureBank(T,256),p=bank.materialParams();
 assert.equal(bank.baseLevelBytes,786432);assert.equal(bank.textureCount,3);assert.equal(p,bank.materialParams());assert.equal(made.length,3);
 assert.equal(p.map.colorSpace,'srgb');assert.equal(p.normalMap.colorSpace,'');assert.equal(p.roughnessMap.colorSpace,'');
 for(const x of made){assert.equal(x.wrapS,3);assert.equal(x.wrapT,4);assert.equal(x.generateMipmaps,true);assert.equal(x.minFilter,6);assert.equal(x.needsUpdate,true);}
 bank.dispose();bank.dispose();for(const x of made)assert.equal(x.disposals,1);assert.throws(()=>bank.materialParams());
});
