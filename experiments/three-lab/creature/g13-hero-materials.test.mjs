import test from 'node:test';
import assert from 'node:assert/strict';
import {heroMaterialSpec,organicMaterialSpec,hornDetailRevealStep,createOrganicMaterialBank,MATERIAL_TAGS,CREATURE_KINDS} from './materials.mjs';
import {createHeroOrganSurfaceParams} from './skin-textures.mjs';
class Material{constructor(params){this.params=params;this.disposals=0;}dispose(){this.disposals++;}}
class Vec2{constructor(x,y){this.x=x;this.y=y;}}
const names=['insulator','conductor-rib','root-collar','conductor-rib-rear','distal-collar'];
test('premium material vocabulary preserves enemy, palette and accepted combat emission',()=>{
 for(const kind of CREATURE_KINDS)for(const tag of MATERIAL_TAGS)for(const cue of [{},{charge:.4},{charge:1},{hit:1},{charge:1,reduced:true}]){
  const a=organicMaterialSpec(kind,tag,cue,0x9859b8),b=heroMaterialSpec(kind,tag,cue,0x9859b8);
  if(kind!=='player')assert.deepEqual(a,b);
  for(const k of ['color','emissive','emissiveIntensity','metalness'])assert.equal(a.params[k],b.params[k]);
 }
 assert.ok(heroMaterialSpec('player','bubble').params.roughness<heroMaterialSpec('player','plate').params.roughness);
 assert.equal(heroMaterialSpec('player','skin',{},0).params.color,0);
 assert.deepEqual(heroMaterialSpec('player','charged',{charge:1,hit:1,detailRevealStep:0}),heroMaterialSpec('player','charged',{charge:1,hit:1}));
});
test('Horn rank reveal affects only ornament pigment and validates full rank vector',()=>{
 for(let rank=1;rank<=5;rank++)for(let i=0;i<=100;i++){
  const weights=Array.from({length:5},(_,j)=>j<rank?i/100:0),cue={rank,reveal:{rank,weights,active:true}};
  for(let j=0;j<rank;j++){
   assert.equal(hornDetailRevealStep(rank,names[j],cue),Math.round(i/25));
   assert.equal(hornDetailRevealStep(rank,names[j],cue,{quiet:true}),4);
   assert.equal(hornDetailRevealStep(rank,names[j],cue,{reduced:true}),4);
  }
 }
 const invalid=[null,{rank:3,reveal:{rank:3,active:true,weights:[0,1,1,0,0]}},{rank:3,reveal:{rank:3,active:true,weights:[1,1,1,1,0]}},{rank:3,reveal:{rank:3,active:true,weights:[1,1,NaN,0,0]}}];
 for(const c of invalid)assert.equal(hornDetailRevealStep(3,'root-collar',c),4);
 for(const tag of ['ivory','plate','charged']){
  const a=heroMaterialSpec('player',tag,{charge:1}),b=heroMaterialSpec('player',tag,{charge:1,detailRevealStep:0});
  assert.notEqual(a.params.color,b.params.color);assert.equal(a.params.emissiveIntensity,b.params.emissiveIntensity);assert.equal(a.params.roughness,b.params.roughness);
  assert.deepEqual(heroMaterialSpec('player',tag,{detailRevealStep:0,reduced:true}),heroMaterialSpec('player',tag,{reduced:true}));
 }
});
test('premium bank borrows maps, bounds cache, and disposes only owned materials',()=>{
 const maps={map:{},normalMap:{},roughnessMap:{}},surface=createHeroOrganSurfaceParams({Vector2:Vec2},{materialParams:()=>maps});
 const bank=createOrganicMaterialBank(Material,{heroMaterials:true,organSurfaceParams:surface,playerSkinColor:0x9859b8}),seen=new Set();
 for(const tag of ['ivory','plate','charged'])for(let i=0;i<=100;i++)for(let j=0;j<5;j++){
  const a=bank.get('player',tag,{charge:i/100,detailRevealStep:j});seen.add(a);assert.equal(a.params.map,maps.map);assert.equal(a.params.normalMap,maps.normalMap);assert.equal(a.params.roughnessMap,maps.roughnessMap);
 }
 assert.equal(bank.size,30);assert.equal(seen.size,30);assert.deepEqual(surface('skin'),{});assert.deepEqual(surface('pupil'),{});
 for(const tag of MATERIAL_TAGS){const a=surface(tag);if(a.normalScale)assert.ok([a.normalScale.x,a.normalScale.y].every(v=>v>=.06&&v<=.76));}
 bank.dispose();bank.dispose();assert.ok([...seen].every(x=>x.disposals===1));assert.throws(()=>bank.get('player','skin'));
});
