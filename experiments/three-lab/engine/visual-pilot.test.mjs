import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {visualPilotConfig,contactPixels,createVisualPilot} from './visual-pilot.mjs';
test('visual pilot is practice-only and independent of public query parameters',()=>{
 for(const query of ['visualLighting=1&visualContact=1','practice=1&visualLighting=0&visualContact=0','practice=1&visualLighting=true&visualContact=true'])assert.deepEqual(visualPilotConfig(new URLSearchParams(query),true),{lighting:false,contact:false});
 assert.deepEqual(visualPilotConfig(new URLSearchParams('practice=1&visualLighting=1&visualContact=1'),false),{lighting:false,contact:false});
 assert.deepEqual(visualPilotConfig(new URLSearchParams('practice=1&visualLighting=1'),true),{lighting:true,contact:false});
 assert.deepEqual(visualPilotConfig(new URLSearchParams('practice=1&visualContact=1'),true),{lighting:false,contact:true});
});
test('contact texture is symmetric with bounded smooth falloff',()=>{
 const n=64,d=contactPixels(n),at=(x,y)=>d[(y*n+x)*4+1];assert.equal(d.length,n*n*4);assert.equal(at(0,0),0);assert.equal(at(32,32),255);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){assert.equal(at(x,y),at(n-1-x,y));assert.equal(at(x,y),at(x,n-1-y));}
 for(let x=0;x<31;x++)assert.ok(at(x,32)<=at(x+1,32));assert.throws(()=>contactPixels(129),RangeError);
});
function fixture(config){
 const ambient=new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1),sun=new THREE.DirectionalLight(0xffe5bc,2.8),rim=new THREE.DirectionalLight(0x83c9c2,1.4),fog=new THREE.FogExp2(0x263934,.00045),shadowMaterial=new THREE.MeshBasicMaterial({opacity:.35,transparent:true,depthWrite:false});
 const host=createVisualPilot({THREE,config,ambient,sun,rim,fog,shadowMaterial});return {host,ambient,sun,rim,fog,shadowMaterial};
}
test('disabled path preserves baseline and allocates no texture',()=>{
 const f=fixture({lighting:false,contact:false});assert.deepEqual(f.host.snapshot(),{lighting:false,contact:false,ambient:2.1,key:2.8,rim:1.4,fogDensity:.00045,shadowOpacity:.35,sharedContactTexture:false,disposed:false});assert.equal(f.shadowMaterial.alphaMap,null);f.host.dispose();f.host.dispose();
});
test('lighting only retains biome hues and shadow state',()=>{
 const f=fixture({lighting:true,contact:false});assert.equal(f.ambient.color.getHex(),0xe4f8df);assert.equal(f.sun.color.getHex(),0xffe5bc);assert.equal(f.rim.color.getHex(),0x83c9c2);assert.equal(f.fog.color.getHex(),0x263934);assert.equal(f.ambient.intensity,1.45);assert.equal(f.sun.intensity,3.15);assert.equal(f.rim.intensity,1.85);assert.equal(f.shadowMaterial.opacity,.35);assert.equal(f.shadowMaterial.alphaMap,null);f.host.dispose();
});
test('one shared linear alpha map disposes exactly once',()=>{
 const f=fixture({lighting:false,contact:true}),texture=f.shadowMaterial.alphaMap;let disposals=0;texture.addEventListener('dispose',()=>disposals++);
 assert.equal(texture.image.width,64);assert.equal(texture.colorSpace,THREE.NoColorSpace);assert.equal(texture.minFilter,THREE.LinearFilter);assert.equal(texture.generateMipmaps,false);assert.equal(f.shadowMaterial.depthWrite,false);assert.equal(f.shadowMaterial.opacity,.52);assert.equal(f.ambient.intensity,2.1);assert.equal(f.host.snapshot().sharedContactTexture,true);
 f.host.dispose();f.host.dispose();assert.equal(disposals,1);assert.equal(f.shadowMaterial.alphaMap,null);
});
