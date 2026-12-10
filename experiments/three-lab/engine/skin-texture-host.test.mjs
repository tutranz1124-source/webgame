import test from 'node:test';
import assert from 'node:assert/strict';
import {skinTextureSize,validTorsoUV,createSkinTextureHost} from './skin-texture-host.mjs';
const geo=(x=.5)=>({attributes:{position:{count:3},uv:{count:3,itemSize:2,getX:()=>x,getY:()=>.5}}});
test('explicit G08 unsaved texture tier, no accidental default or persistence',()=>{
 for(const [q,g,n] of [['practice=1&skinTexture=256',true,256],['practice=1&skinTexture=512&benchmark=1',true,512],['skinTexture=512',true,0],['practice=1&skinTexture=512',false,0],['practice=1&skinTexture=1024',true,0],['practice=1',true,0]])assert.equal(skinTextureSize(new URLSearchParams(q),g),n);
});
test('torso UV validation avoids unsupported geometry and allows sphere pole seam offsets',()=>{
 assert.ok(validTorsoUV(geo()));assert.ok(validTorsoUV(geo(-.03)));assert.equal(validTorsoUV(geo(NaN)),false);assert.equal(validTorsoUV(geo(1.1)),false);assert.equal(validTorsoUV({attributes:{position:{count:3}}}),false);
});
test('one map bank shared by original and hit materials, ownership exactly once',()=>{
 const map={},normalMap={},roughnessMap={},maps={map,normalMap,roughnessMap};let created=0,disposed=0;
 const host=createSkinTextureHost({size:256,geometries:[geo(),geo()],factory:(_,size)=>{created++;return {size,textureCount:3,baseLevelBytes:3*size*size*4,materialParams:()=>maps,dispose:()=>disposed++};}});
 const material=()=>({vertexColors:true,color:{},normalScale:{set(x,y){this.x=x;this.y=y;}}});
 const a=material(),b=material(),color=a.color;host.apply(a);host.apply(b);host.apply(a);
 assert.equal(created,1);assert.equal(a.map,b.map);assert.equal(a.color,color);assert.equal(a.vertexColors,true);assert.equal(a.normalScale.x,.45);
 assert.deepEqual(host.snapshot(a,geo(),{info:{memory:{textures:3}}}),{size:256,textureCount:3,baseLevelBytes:786432,baseMaterials:2,mapped:true,rendererTextures:3});
 assert.equal(host.snapshot({...a,map:{}},geo()).mapped,false);
 host.dispose();host.dispose();assert.equal(disposed,1);assert.equal(host.snapshot(a,geo()).textureCount,0);
});
test('missing UV and disabled tier preserve original material without allocation',()=>{
 let n=0;for(const [size,geometries] of [[256,[geo(),{}]],[0,[geo()]]]){const h=createSkinTextureHost({size,geometries,factory:()=>{n++;}});const m={};assert.equal(h.apply(m),m);assert.equal(h.snapshot(m,geo()).mapped,false);h.dispose();}assert.equal(n,0);
});

test('read-only borrowing facade shares map identities without exposing disposal or mutable map descriptor',()=>{
 const maps={map:{},normalMap:{},roughnessMap:{}};let disposed=0;
 const h=createSkinTextureHost({size:256,geometries:[geo()],factory:()=>({size:256,materialParams:()=>maps,dispose:()=>disposed++})});
 const borrow=h.borrowMaps();assert.ok(Object.isFrozen(borrow));assert.equal(borrow.dispose,undefined);assert.equal(borrow.materialParams().map,maps.map);
 const copy=borrow.materialParams();copy.map={};assert.equal(borrow.materialParams().map,maps.map);
 h.dispose();h.dispose();assert.equal(disposed,1);assert.equal(h.borrowMaps(),null);
 assert.equal(createSkinTextureHost({size:0,geometries:[geo()]}).borrowMaps(),null);
});
