import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
for(const weaponId of ['warGauntlets','dualBlades','claws'])test('actual G17 readable armor, unchanged core and matched fatal palette '+weaponId,()=>{
 for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing']){
  const feel=profile==='g17OpenCrossing',scene=new THREE.Scene(),opts={weaponId,profile,runId:'quality-'+weaponId+'-'+profile,policy:'manual'},h=createThreeStarterReview(THREE,scene,opts),c=createG16Run(opts);
  try{
   const warrior=scene.getObjectByName('bridgebound-warrior'),chest=warrior?.getObjectByName('g15-chest');assert.ok(chest?.isMesh);assert.equal(chest.material.metalness,feel?.28:.43);assert.equal(chest.material.roughness,feel?.67:.48);assert.equal(h.diagnostics().visual.warrior.palette,feel?'feelForged':'classic');
   for(let i=0;i<4500&&h.snapshot().status==='running';i++){const input={autoEngage:true,...earnedStarterIntent(h.snapshot())};assert.deepEqual(h.step(input),c.step(input));assert.deepEqual(h.snapshot(),c.snapshot());}
   assert.ok(h.snapshot().xp>0);
   console.log('G17_D_PALETTE '+JSON.stringify({weaponId,profile,palette:h.diagnostics().visual.warrior.palette,metalness:chest.material.metalness,roughness:chest.material.roughness,tick:h.snapshot().tick}));
  }finally{h.dispose();}assert.equal(scene.children.length,0);
 }
 const scene=new THREE.Scene(),h=createThreeStarterReview(THREE,scene,{weaponId,profile:'g17OpenCrossing',runId:'quality-fatal-'+weaponId,policy:'manual'});
 try{for(let i=0;i<18000&&h.snapshot().status==='running';i++)h.step({autoEngage:false});const frozen=h.snapshot();assert.equal(frozen.status,'defeat');const row=h.diagnostics().visual.fatal.rows.find(r=>r.actorId===0);assert.equal(row.palette,'feelForged');assert.equal(row.artProfile,{warGauntlets:'boxer',dualBlades:'bladed',claws:'rake'}[weaponId]);const chest=scene.getObjectByName('bridgebound-fallen-warrior')?.getObjectByName('g15-chest');assert.equal(chest?.material.metalness,.28);for(let i=0;i<20;i++){h.advanceTerminal(.1);assert.deepEqual(h.snapshot(),frozen);}assert.equal(h.diagnostics().visual.fatal.rows.find(r=>r.actorId===0).finished,true);}finally{h.dispose();}assert.equal(scene.children.length,0);
});
