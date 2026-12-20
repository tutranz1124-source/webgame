import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {recordIdleContact,readIdleTelemetry,resetIdleTelemetry,formatCompactNumber} from './g45-idle-telemetry.mjs';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';

const p={x:600,y:600};

test('G45 rolling idle telemetry tracks DPS, peak hit, bursts and resets cleanly per run',()=>{
 resetIdleTelemetry();
 const snap=(runId,tick)=>({runId,tick,status:'running'});
 const hit=(runId,tick,eventId,hpDamage,extra={})=>({kind:'contact',runId,tick,eventId,sourceId:0,targetId:2,result:'hit',hpDamage,...extra});
 recordIdleContact(snap('run-a',60),[hit('run-a',60,1,20),hit('run-a',60,2,55,{chainBonus:15})]);
 const a=readIdleTelemetry('run-a',60,2);
 assert.equal(a.peakHit,55);assert.equal(a.bursts,1);assert.equal(a.dps,75);
 assert.equal(formatCompactNumber(1450),'1.4K');
 // Old hits expire after the 10-second rolling window.
 recordIdleContact(snap('run-a',720),[hit('run-a',720,3,30,{result:'fatal'})]);
 const later=readIdleTelemetry('run-a',720,3);
 assert.equal(later.dps,3);assert.equal(later.bursts,2);assert.equal(later.peakHit,55);
 // New run resets state.
 recordIdleContact(snap('run-b',10),[]);
 assert.equal(readIdleTelemetry('run-b',10,0).totalDamage,0);
});

test('G45 shockwave rings burst on fatal kills and finishers while preserving pooled VFX invariants',()=>{
 const scene=new THREE.Scene(),fx=createReforgedImpacts(THREE,scene);
 const root=scene.getObjectByName('g18-d-receipt-vfx');
 const sparks=root.children.find(o=>o.isInstancedMesh);
 assert.ok(root.children.filter(o=>o!==sparks).every(o=>o.material.forceSinglePass));
 const base={runId:'g45-fx',tick:0,status:'running',combatEvolution:{profile:'g20'}};
 fx.update(base,[]);
 fx.update({...base,tick:1},[{kind:'contact',runId:'g45-fx',eventId:1,tick:1,attackId:1,windowId:0,definitionId:'gauntletStraight',result:'fatal',hpDamage:40,sourceId:0,targetId:2,direction:{x:1,y:0},targetPosition:p}]);
 assert.equal(fx.diagnostics().rows[0].burst,true);
 const visibleMeshes=root.children.filter(o=>o!==sparks&&o.visible);
 assert.equal(visibleMeshes.length,2,'fatal hit displays both arc ring and ground shockwave');
 fx.dispose();assert.equal(scene.children.length,0);
});

test('G45 pooled loot beams activate on legendary/mythic drops without per-tick allocation',()=>{
 const scene=new THREE.Scene(),markers=createCombatIdentityMarkers(THREE,scene);
 const snap=(tick,items)=>({runId:'loot-run',status:'running',tick,player:{position:p},creatures:[],bossMechanics:[],idle:{endless:true,loot:{items}}});
 markers.update(snap(1,[{id:'old',rarity:'legendary'}]));
 const beam0=scene.getObjectByName('g45-loot-beam-0');
 assert.equal(beam0.visible,false,'initial inventory does not trigger false drop beams');
 let before=0;scene.traverse(()=>before++);
 markers.update(snap(10,[{id:'old',rarity:'legendary'},{id:'new-myth',rarity:'mythic'}]));
 assert.equal(beam0.visible,true);assert.equal(beam0.material.color.getHex(),0xf26bff);
 let after=0;scene.traverse(()=>after++);assert.equal(before,after);
 markers.update(snap(230,[{id:'old',rarity:'legendary'},{id:'new-myth',rarity:'mythic'}]));
 assert.equal(beam0.visible,false);
 markers.dispose();assert.equal(scene.children.length,0);
});
