import test from 'node:test';
import assert from 'node:assert/strict';
import {organicMaterialSpec,createOrganicMaterialBank,MATERIAL_TAGS,CREATURE_KINDS} from './creature/materials.mjs';
class FakeMaterial { constructor(params){this.params=params;this.disposals=0;} dispose(){this.disposals++;} }

test('all creature/tag combinations use bounded opaque non-metallic parameters',()=>{
  for(const k of CREATURE_KINDS)for(const t of MATERIAL_TAGS)for(const cues of [{},{charge:1},{hit:1},{charge:1,reduced:true}]){
    const {params:p}=organicMaterialSpec(k,t,cues);
    for(const c of [p.color,p.emissive])assert.ok(Number.isInteger(c)&&c>=0&&c<=0xffffff);
    assert.ok(p.roughness>=0&&p.roughness<=1);assert.equal(p.metalness,0);assert.ok(p.emissiveIntensity>=0&&p.emissiveIntensity<=1);
    assert.equal(p.transparent,undefined);assert.equal(p.transmission,undefined);
  }
});
test('glow is quantized, reduced mode is static, and hit overrides charge',()=>{
  const spec=c=>organicMaterialSpec('player','electric',c);
  assert.equal(spec({charge:.1}).key,spec({charge:0}).key);
  assert.ok(spec({charge:1}).params.emissiveIntensity>spec({}).params.emissiveIntensity);
  assert.deepEqual(spec({charge:1,reduced:true}),spec({}));
  assert.deepEqual(spec({charge:1,hit:1}),spec({charge:0,hit:1}));
  assert.notEqual(spec({hit:1}).params.color,spec({}).params.color);
});
test('species skin identity and common organs share only appropriate variants',()=>{
  const bank=createOrganicMaterialBank(FakeMaterial);
  assert.notEqual(bank.get('player','skin'),bank.get('biter','skin'));
  assert.equal(bank.get('player','gland'),bank.get('biter','gland'));
  const idle=bank.get('player','electric'),active=bank.get('player','electric',{charge:1});
  assert.notEqual(idle,active);assert.equal(idle.params.emissiveIntensity,.18);
  assert.equal(bank.get('player','electric'),idle);
});
test('cache has a strict upper bound regardless of number of actors or frames',()=>{
  const bank=createOrganicMaterialBank(FakeMaterial);
  for(const k of CREATURE_KINDS)for(const t of MATERIAL_TAGS)for(let i=0;i<=100;i++){
    bank.get(k,t,{charge:i/100});bank.get(k,t,{charge:i/100,hit:1});bank.get(k,t,{charge:i/100,reduced:true});
  }
  assert.equal(bank.size,50); // adaptive: neutral and existing hit tint only
});
test('bank disposal is idempotent and disposed banks cannot allocate',()=>{
  const bank=createOrganicMaterialBank(FakeMaterial),a=bank.get('player','skin'),b=bank.get('player','gland');
  bank.dispose();bank.dispose();assert.equal(a.disposals,1);assert.equal(b.disposals,1);assert.equal(bank.size,0);
  assert.throws(()=>bank.get('player','skin'));
});
test('invalid identity rejected; nonfinite cosmetic cues are sanitized',()=>{
  assert.throws(()=>organicMaterialSpec('constructor','skin'),RangeError);assert.throws(()=>organicMaterialSpec('player','missing'),RangeError);
  assert.throws(()=>createOrganicMaterialBank(null),TypeError);
  assert.deepEqual(organicMaterialSpec('player','charged',{charge:NaN,hit:Infinity}),organicMaterialSpec('player','charged'));
});
