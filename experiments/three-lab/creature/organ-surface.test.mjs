import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrganSurfaceParams} from './skin-textures.mjs';
import {createOrganicMaterialBank,organicMaterialSpec,MATERIAL_TAGS} from './materials.mjs';
class Vec2{constructor(x,y){this.x=x;this.y=y;}}
class Material{constructor(p){this.params=p;this.disposals=0;}dispose(){this.disposals++;}}
const maps=Object.freeze({map:{},normalMap:{},roughnessMap:{}}),bank={materialParams:()=>maps};
test('regional treatment borrows one map set with bounded distinct strengths',()=>{
 const get=createOrganSurfaceParams({Vector2:Vec2},bank),values={gland:.18,bubble:.08,acid:.22,toxic:.24,adaptive:.12,charged:.28,electric:.32,ivory:.55,plate:.72};
 for(const [tag,strength] of Object.entries(values)){const p=get(tag);for(const k of Object.keys(maps))assert.equal(p[k],maps[k]);assert.equal(p.normalScale.x,strength);assert.equal(p.normalScale.y,strength);}
 for(const tag of ['skin','mouth','pupil','constructor','unknown'])assert.deepEqual(get(tag),{});
 assert.equal(createOrganSurfaceParams({Vector2:Vec2},null),null);
});
test('organic bank preserves cue values, cache cardinality and excluded materials',()=>{
 const surface=createOrganSurfaceParams({Vector2:Vec2},bank),base=createOrganicMaterialBank(Material),regional=createOrganicMaterialBank(Material,{organSurfaceParams:surface});
 const seen=new Set();
 for(const tag of MATERIAL_TAGS)for(const cues of [{},{charge:.4},{charge:1},{hit:1},{reduced:true,charge:1}]){
  const a=base.get('player',tag,cues),b=regional.get('player',tag,cues);seen.add(b);assert.equal(b,regional.get('player',tag,cues));
  for(const key of Object.keys(a.params))assert.equal(a.params[key],b.params[key]);
  assert.equal(!!b.params.map,!['skin','mouth','pupil'].includes(tag));
 }
 assert.equal(base.size,regional.size);regional.dispose();regional.dispose();for(const m of seen)assert.equal(m.disposals,1);base.dispose();
});
test('extension cannot replace color, emission or roughness and cannot texture eye/skin tags',()=>{
 const b=createOrganicMaterialBank(Material,{organSurfaceParams:()=>({...maps,color:0,roughness:1,emissiveIntensity:100})});
 for(const tag of MATERIAL_TAGS){const a=b.get('player',tag,{charge:1}).params,expected=organicMaterialSpec('player',tag,{charge:1}).params;for(const key of Object.keys(expected))assert.equal(a[key],expected[key]);if(['skin','mouth','pupil'].includes(tag))assert.equal(a.map,undefined);}
 b.dispose();
});
