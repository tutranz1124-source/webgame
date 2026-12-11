import test from 'node:test';
import assert from 'node:assert/strict';
import {heroAnimationConfig,createHeroAnimationEvidence} from './hero-animation-host.mjs';
test('independent hero animation flags require G08 practice and director, rank reveal also requires raw growth route',()=>{
 const all='heroWeightTransfer=1&heroLocomotion=1&anatomicalTransition=1',p=new URLSearchParams('practice=1&'+all),on={g08:true,director:true,localGrowth:true},off={heroWeightTransfer:false,heroLocomotion:false,anatomicalTransition:false};
 assert.deepEqual(heroAnimationConfig(p,on),{heroWeightTransfer:true,heroLocomotion:true,anatomicalTransition:true});
 assert.deepEqual(heroAnimationConfig(new URLSearchParams(all),on),off);
 assert.deepEqual(heroAnimationConfig(p,{...on,g08:false}),off);
 assert.deepEqual(heroAnimationConfig(p,{...on,director:false}),off);
 assert.deepEqual(heroAnimationConfig(p,{...on,localGrowth:false}),{heroWeightTransfer:true,heroLocomotion:true,anatomicalTransition:false});
 assert.deepEqual(heroAnimationConfig(new URLSearchParams('practice=1&heroLocomotion=1'),on),{...off,heroLocomotion:true});
});
test('observed pose evidence accumulates actual peaks and clears on restart',()=>{
 const h=createHeroAnimationEvidence(),reveal={rank:1,weights:[.2,0,0,0,0],active:true},v={heroWeightTransfer:{load:.6},animation:{heroLocomotion:{move:.4}},localGrowth:{bioelectricHorn:{reveal}},body:{y:1}};
 h.sample(v);assert.equal(h.snapshot().peak,.6);assert.equal(h.snapshot().movePeak,.4);assert.equal(h.snapshot().latest.reveal.bioelectricHorn,reveal);
 h.sample({heroWeightTransfer:{load:0},animation:{heroLocomotion:{move:0}},body:{y:0}},true);
 assert.equal(h.snapshot().latest.quiet,true);assert.equal(h.snapshot().peak,.6);
 h.reset();assert.deepEqual(h.snapshot(),{peak:0,movePeak:0,latest:null});
});
