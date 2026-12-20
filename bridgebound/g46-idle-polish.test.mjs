import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDamageReadout} from './g19-damage-readout.mjs';
import {normalizeLootRarity,createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';
import {recordIdleContact,readIdleTelemetry,resetIdleTelemetry} from './g45-idle-telemetry.mjs';
import {IDLE_LOADOUT_PRESETS} from './g23-idle-view.mjs';
import {resolveKnightMaterialFinish} from '../experiments/three-lab/creature/knight-material-finish.mjs';

const p={x:600,y:600};

test('G46 tiered floating damage numbers classify normal, fatal, burst and ultimate hits',()=>{
 const m=createDamageReadout();
 m.reset({runId:'r',tick:0,status:'running'});
 const c=(id,extra)=>({runId:'r',tick:1,eventId:id,kind:'contact',result:'hit',sourceId:0,targetId:2,hpDamage:12,targetPosition:p,...extra});
 m.consume({runId:'r',tick:1,status:'running'},[
  c(1),
  c(2,{result:'fatal',hpDamage:18}),
  c(3,{chainBonus:8,hpDamage:24}),
  c(4,{g23Ultimate:true,g23DamageBonus:30,hpDamage:55})
 ]);
 assert.deepEqual(m.read().rows.map(r=>[r.tier,r.burst]),[
  ['normal',false],['fatal',false],['burst',true],['ultimate',true]
 ]);
});

test('G46 loot beam rarity normalization handles numeric core rarities (3/4/5) and string names',()=>{
 assert.equal(normalizeLootRarity(2),'rare');
 assert.equal(normalizeLootRarity(3),'epic');
 assert.equal(normalizeLootRarity(4),'legendary');
 assert.equal(normalizeLootRarity(5),'mythic');
 assert.equal(normalizeLootRarity('legendary'),'legendary');
 const scene=new THREE.Scene(),markers=createCombatIdentityMarkers(THREE,scene);
 const snap=(tick,items)=>({runId:'num-loot',status:'running',tick,player:{position:p},creatures:[],bossMechanics:[],idle:{endless:true,loot:{items}}});
 markers.update(snap(1,[]));
 markers.update(snap(5,[{id:1,rarity:4,name:'Sunblade'}]));
 const beam0=scene.getObjectByName('g45-loot-beam-0');
 assert.equal(beam0.visible,true);
 assert.equal(beam0.material.color.getHex(),0xffc857);
 markers.dispose();assert.equal(scene.children.length,0);
});

test('G46 idle telemetry computes burst share and normal vs burst damage breakdown',()=>{
 resetIdleTelemetry();
 recordIdleContact({runId:'bd',tick:60,status:'running'},[
  {kind:'contact',runId:'bd',tick:60,eventId:1,sourceId:0,targetId:2,result:'hit',hpDamage:40},
  {kind:'contact',runId:'bd',tick:60,eventId:2,sourceId:0,targetId:3,result:'hit',hpDamage:60,chainBonus:15}
 ]);
 const r=readIdleTelemetry('bd',60,1);
 assert.equal(r.normalDamage,40);assert.equal(r.burstDamage,60);assert.equal(r.burstShare,60);
});

test('G46 idle loadout presets and Knight forged armor material family',()=>{
 assert.equal(IDLE_LOADOUT_PRESETS.speedFarm.push,false);
 assert.equal(IDLE_LOADOUT_PRESETS.speedFarm.skillPolicy,'economy');
 assert.equal(IDLE_LOADOUT_PRESETS.bossMelt.push,true);
 assert.equal(IDLE_LOADOUT_PRESETS.bossMelt.skillPolicy,'combat');
 assert.equal(resolveKnightMaterialFinish('Forged Pauldron').family,'metal');
 assert.equal(resolveKnightMaterialFinish('Steel Gauntlet').family,'metal');
});
