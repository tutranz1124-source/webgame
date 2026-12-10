import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerSkinPattern} from './skin-pattern.mjs';
test('absent or invalid art coefficients preserve the original skin',()=>{
 for(const value of [undefined,null,{}, {bands:'1',mottle:Infinity},{bands:NaN,mottle:-2}])assert.equal(createPlayerSkinPattern(value),null);
});
test('pattern is deterministic, bounded, face-safe, and independent of caller mutation',()=>{
 const input={bands:1,mottle:1},p=createPlayerSkinPattern(input);input.bands=0;input.mottle=0;
 let varied=0,min=1,max=0;
 for(let i=0;i<=36;i++)for(let j=0;j<=72;j++){
  const theta=i*Math.PI/36,phi=j*Math.PI/36,x=Math.sin(theta)*Math.cos(phi),y=Math.cos(theta),z=Math.sin(theta)*Math.sin(phi);
  const f=p(x,y,z);assert.ok(f>=.8&&f<=1);assert.equal(f,p(x,y,z));assert.equal(f,createPlayerSkinPattern({bands:9,mottle:2})(x,y,z));
  if(z>=.25)assert.equal(f,1);if(f<.99)varied++;
  min=Math.min(min,f);max=Math.max(max,f);
 }
 assert.ok(varied>300);assert.ok(min<.9);assert.equal(max,1);assert.equal(p(NaN,0,0),1);
});
test('two continuous layers are distinguishable and seam-safe',()=>{
 const a=createPlayerSkinPattern({bands:1}),b=createPlayerSkinPattern({mottle:1}),both=createPlayerSkinPattern({bands:1,mottle:1});
 let difference=0;
 for(let i=0;i<100;i++){const x=Math.sin(i),y=Math.cos(i)*.4,z=-Math.sqrt(Math.max(0,1-x*x-y*y));const aa=a(x,y,z),bb=b(x,y,z);
  if(Math.abs(aa-bb)>.01)difference++;assert.ok(Math.abs(both(x,y,z)-(aa+bb-1))<1e-12);
 }
 assert.ok(difference>10);
 const seamA=both(1,0,1e-9),seamB=both(1,0,-1e-9);assert.ok(Math.abs(seamA-seamB)<1e-7);
});
