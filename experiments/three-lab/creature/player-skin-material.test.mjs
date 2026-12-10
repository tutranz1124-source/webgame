import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrganicMaterialBank,organicMaterialSpec,normalizePlayerSkinColor,MATERIAL_TAGS,CREATURE_KINDS} from './materials.mjs';
class Material {constructor(params){this.params=params;this.disposals=0;}dispose(){this.disposals++;}}
test('explicit art palette recolors only player skin and preserves hit feedback',()=>{
 const color=0x9859b8,base=organicMaterialSpec('player','skin'),custom=organicMaterialSpec('player','skin',{},color);
 assert.equal(base.key,'player:skin:0');assert.equal(base.params.color,0x687d5d);assert.equal(custom.params.color,color);assert.notEqual(custom.key,base.key);
 assert.deepEqual({...custom.params,color:base.params.color},base.params);
 const hit=organicMaterialSpec('player','skin',{hit:1},color);
 assert.notEqual(hit.params.color,color);assert.equal(hit.params.emissiveIntensity,0);
 for(const kind of CREATURE_KINDS)for(const tag of MATERIAL_TAGS)if(kind!=='player'||tag!=='skin')for(const cues of [{},{charge:1},{hit:1},{charge:1,reduced:true}])assert.deepEqual(organicMaterialSpec(kind,tag,cues,color),organicMaterialSpec(kind,tag,cues));
});
test('bank fixes palette per lifetime; cue input cannot introduce arbitrary materials',()=>{
 const options={playerSkinColor:0x9859b8},a=createOrganicMaterialBank(Material,options),b=createOrganicMaterialBank(Material),seen=new Set();
 options.playerSkinColor=0xff0000;
 for(let i=0;i<100;i++){seen.add(a.get('player','skin',{charge:i/99,hit:i%2,playerSkinColor:i}));}
 assert.equal(a.size,2);assert.equal(seen.size,2);
 assert.equal(a.get('player','skin').params.color,0x9859b8);assert.equal(b.get('player','skin').params.color,0x687d5d);
 assert.notEqual(a.get('player','skin'),b.get('player','skin'));
 a.dispose();a.dispose();assert.equal(a.size,0);for(const m of seen)assert.equal(m.disposals,1);
 assert.throws(()=>a.get('player','skin'));assert.equal(b.get('player','skin').disposals,0);b.dispose();
});
test('unknown or invalid palette input falls back, black and white are valid',()=>{
 for(const v of [undefined,null,-1,0x1000000,NaN,Infinity,3.5,'#123456',{},true])assert.equal(normalizePlayerSkinColor(v),0x687d5d);
 assert.equal(normalizePlayerSkinColor(0),0);assert.equal(normalizePlayerSkinColor(0xffffff),0xffffff);
});
