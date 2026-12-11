import {resolutionConfig} from './adaptive-resolution.mjs';
// DPR-only tiers; never change geometry, materials, effects or gameplay.
export const QUALITY_PRESETS=Object.freeze(['default','low','medium','high','adaptive30','adaptive60','custom']);
export function qualityPresetConfig(value,devicePixelRatio,originalParams){
 const preset=QUALITY_PRESETS.includes(value)?value:'default',q=new Map();
 if(preset==='custom'){const raw=originalParams?.get('dpr');if(typeof raw==='string')q.set('dpr',raw);}
 else if(preset==='low')q.set('dpr','.75');
 else if(preset==='medium')q.set('dpr','1');
 else if(preset==='high')q.set('dpr','1.5');
 else if(preset==='adaptive30'||preset==='adaptive60'){q.set('adaptive','1');q.set('targetfps',preset.slice(8));}
 return resolutionConfig({get:key=>q.get(key)??null},devicePixelRatio);
}
export function initialQualityPreset(config){
 return config.mode==='manual'?'custom':config.mode==='adaptive'?'adaptive'+config.targetFps:'default';
}
