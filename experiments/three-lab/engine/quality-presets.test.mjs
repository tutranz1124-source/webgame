import test from 'node:test';
import assert from 'node:assert/strict';
import {resolutionConfig,createAdaptiveResolution} from './adaptive-resolution.mjs';
import {QUALITY_PRESETS,qualityPresetConfig,initialQualityPreset} from './quality-presets.mjs';
const params=(entries=[])=>({get:key=>new Map(entries).get(key)??null});
test('fixed tiers never upscale native DPR or adapt unexpectedly',()=>{
 for(const [tier,expected] of [['low',.75],['medium',1],['high',1.5]]){
  const cfg=qualityPresetConfig(tier,2);assert.equal(cfg.initial,expected);assert.equal(cfg.mode,'manual');
  assert.equal(qualityPresetConfig(tier,.5).initial,.5);assert.equal(qualityPresetConfig(tier,1).initial,Math.min(expected,1));
  const c=createAdaptiveResolution(cfg);for(let i=0;i<100;i++)assert.equal(c.sample(50),null);assert.equal(c.ratio,expected);
 }
});
test('default and invalid selection preserve baseline resolution policy',()=>{
 for(const dpr of [NaN,.5,1,1.25,2,Infinity])for(const name of ['default','unknown',null])assert.deepEqual(qualityPresetConfig(name,dpr),resolutionConfig(params(),dpr));
 assert.equal(Object.isFrozen(QUALITY_PRESETS),true);
});
test('adaptive options reuse original controller and target hysteresis',()=>{
 for(const target of [30,60]){const cfg=qualityPresetConfig('adaptive'+target,2);assert.equal(cfg.targetFps,target);assert.equal(cfg.mode,'adaptive');const c=createAdaptiveResolution(cfg);for(let i=0;i<80;i++)c.sample(50);assert.ok(c.ratio<cfg.initial);}
});
test('custom URL overrides and initial selector preserve previous behavior',()=>{
 const original=params([['dpr','1.2'],['adaptive','1']]);assert.equal(qualityPresetConfig('custom',2,original).initial,1.2);assert.equal(qualityPresetConfig('medium',2,original).initial,1);
 assert.equal(initialQualityPreset(resolutionConfig(original,2)),'custom');assert.equal(initialQualityPreset(qualityPresetConfig('adaptive30',2)),'adaptive30');assert.equal(initialQualityPreset(qualityPresetConfig('default',2)),'default');assert.equal(qualityPresetConfig('custom',2,params([['dpr','bad']])).mode,'fixed');
});
