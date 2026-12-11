import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SHADOW_SIZE,contactShadowPixels,visualPilotMode,createVisualQualityPilot} from './visual-quality-pilot.mjs';
function fixture(query){
 const ambient=new THREE.HemisphereLight(0xe4f8df,0x55464c,2.1),sun=new THREE.DirectionalLight(0xffe5bc,2.8),rim=new THREE.DirectionalLight(0x83c9c2,1.4),fog=new THREE.FogExp2(0x263934,.00045);
 const shadowMaterial=new THREE.MeshBasicMaterial({color:0x101b19,transparent:true,opacity:.35,depthWrite:false});
 const pilot=createVisualQualityPilot({THREE,params:new URLSearchParams(query),ambient,sun,rim,fog,shadowMaterial});return {ambient,sun,rim,fog,shadowMaterial,pilot};
}
test('visual pilot is practice only and unknown or absent mode is baseline',()=>{
 for(const query of ['','visualPilot=combined','practice=0&visualPilot=lighting','practice=1&visualPilot=unknown'])assert.equal(visualPilotMode(new URLSearchParams(query)),'baseline');
 for(const mode of ['lighting','shadow','combined'])assert.equal(visualPilotMode(new URLSearchParams('practice=1&visualPilot='+mode)),mode);
});
test('disabled path preserves exact light and material configuration',()=>{
 const f=fixture('visualPilot=combined');assert.deepEqual(f.pilot.snapshot(),{mode:'baseline',lighting:false,shadow:false,textureCount:0,textureSize:0,hemisphere:2.1,key:2.8,rim:1.4,fogDensity:.00045});
 assert.equal(f.shadowMaterial.alphaMap,null);assert.equal(f.shadowMaterial.opacity,.35);assert.equal(f.shadowMaterial.depthWrite,false);f.pilot.dispose();
});
test('radial alpha map is deterministic symmetric bounded and fades to zero',()=>{
 const n=SHADOW_SIZE,a=contactShadowPixels(),b=contactShadowPixels();assert.deepEqual(a,b);assert.equal(a.length,n*n*4);
 const at=(x,y)=>a[(y*n+x)*4+1];assert.equal(at(n/2,n/2),255);assert.equal(at(0,0),0);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){assert.equal(at(x,y),at(n-1-x,y));assert.equal(at(x,y),at(x,n-1-y));assert.equal(a[(y*n+x)*4+3],255);}
 for(let x=1;x<n/2;x++)assert.ok(at(x,n/2)>=at(x-1,n/2));assert.throws(()=>contactShadowPixels(512),RangeError);
});
test('lighting experiment preserves colors and creates no shadow map',()=>{
 const f=fixture('practice=1&visualPilot=lighting');assert.equal(f.ambient.intensity,1.5);assert.equal(f.sun.intensity,3.1);assert.equal(f.rim.intensity,1.8);assert.equal(f.fog.density,.00056);
 assert.equal(f.ambient.color.getHex(),0xe4f8df);assert.equal(f.sun.color.getHex(),0xffe5bc);assert.equal(f.rim.color.getHex(),0x83c9c2);assert.equal(f.fog.color.getHex(),0x263934);assert.equal(f.shadowMaterial.alphaMap,null);
});
test('shadow and combined modes allocate exactly one shared linear data map and dispose once',()=>{
 for(const mode of ['shadow','combined']){
  const f=fixture('practice=1&visualPilot='+mode),t=f.shadowMaterial.alphaMap;assert.ok(t.isDataTexture);assert.equal(t.image.width,SHADOW_SIZE);assert.equal(t.image.height,SHADOW_SIZE);
  assert.equal(t.colorSpace,THREE.NoColorSpace);assert.equal(t.minFilter,THREE.LinearFilter);assert.equal(t.generateMipmaps,false);assert.equal(f.shadowMaterial.opacity,.55);assert.equal(f.shadowMaterial.depthWrite,false);
  assert.equal(f.pilot.snapshot().textureCount,1);assert.equal(f.ambient.intensity,mode==='shadow'?2.1:1.5);let disposals=0;t.addEventListener('dispose',()=>disposals++);f.pilot.dispose();f.pilot.dispose();assert.equal(disposals,1);assert.equal(f.shadowMaterial.alphaMap,null);assert.equal(f.pilot.snapshot().textureCount,0);
 }
});
