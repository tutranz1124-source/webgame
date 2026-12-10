import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewStaticMaterialBank,PREVIEW_COMMON_COLORS,PREVIEW_PALETTE} from './preview-static-material.mjs';
class Vec2{constructor(x,y){this.x=x;this.y=y;}}
class Material{constructor(params){this.params=params;this.disposals=0;}dispose(){this.disposals++;}}
const THREE={MeshStandardMaterial:Material,Vector2:Vec2},kinds=['enemy','biter','intern','reject'];
test('shared material cache bounded by role and species; only fixed texture identity accepted',()=>{
 const maps={map:{},normalMap:{},roughnessMap:{}},texture={materialParams:()=>maps},bank=createPreviewStaticMaterialBank(THREE,texture,true),seen=new Set();
 assert.ok(bank.matches(texture,true));assert.ok(!bank.matches(texture,false));assert.ok(!bank.matches({materialParams:()=>maps},true));
 for(const kind of kinds)for(const role of ['skin','core','limb',...Object.keys(PREVIEW_COMMON_COLORS)]){
  const m=bank.get(kind,role);seen.add(m);assert.equal(m,bank.get(kind,role));assert.equal(m.params.color,PREVIEW_COMMON_COLORS[role]??PREVIEW_PALETTE[kind]);assert.equal(m.params.roughness,.55);
  assert.equal(m.params.map,['core','limb'].includes(role)?maps.map:undefined);
 }
 assert.equal(seen.size,20);assert.equal(bank.size,20);assert.equal(bank.get('enemy','core').params.normalScale.x,.45);assert.equal(bank.get('enemy','limb').params.normalScale.x,.20);
 assert.equal(bank.get('enemy','ivory'),bank.get('reject','ivory'));assert.ok(bank.get('enemy','skin')!==bank.get('reject','skin'));
 assert.throws(()=>bank.get('player','skin'));assert.throws(()=>bank.get('enemy','constructor'));bank.dispose();bank.dispose();for(const m of seen)assert.equal(m.disposals,1);assert.equal(bank.size,0);assert.ok(!bank.matches(texture,true));assert.throws(()=>bank.get('enemy','skin'));
});
test('untextured or limb-disabled bank aliases ordinary skin and does not own textures',()=>{
 const map={disposals:0,dispose(){this.disposals++;}},texture={materialParams:()=>({map})};
 for(const source of [null,texture]){const bank=createPreviewStaticMaterialBank(THREE,source,false),seen=new Set();for(const k of kinds)for(const role of ['skin','core','limb',...Object.keys(PREVIEW_COMMON_COLORS)])seen.add(bank.get(k,role));
  assert.equal(seen.size,16);assert.equal(bank.get('enemy','limb'),bank.get('enemy','skin'));assert.equal(bank.get('enemy','core').params.map,source?map:undefined);assert.ok(bank.matches(source,false));bank.dispose();assert.equal(map.disposals,0);
 }
});
