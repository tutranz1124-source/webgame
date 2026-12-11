import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {combatContrastEnabled,combatPalette,sweepOpacity,combatMaterialEvidence} from './combat-contrast-host.mjs';
test('combat contrast requires explicit G08 practice opt-in',()=>{
 for(const [q,g,e] of [['practice=1&combatContrast=1',true,true],['combatContrast=1',true,false],['practice=1&combatContrast=1',false,false],['practice=1&combatContrast=0',true,false]])assert.equal(combatContrastEnabled(new URLSearchParams(q),g),e);
});
test('palette distinguishes hostile warnings from friendly sweeps without hiding reduced-motion warnings',()=>{
 const base=combatPalette(false),pilot=combatPalette(true);
 assert.equal(base.warning,0xf2aa77);assert.equal(base.sweep,0xeeb47b);
 assert.ok(pilot.warningOpacity>base.warningOpacity);assert.ok(pilot.controlOpacity>base.controlOpacity);
 assert.ok(pilot.spawnOpacity<base.spawnOpacity);assert.ok(pilot.sweepOpacity<base.sweepOpacity);
 assert.notEqual(pilot.warning,pilot.sweep);assert.notEqual(pilot.warning,pilot.control);assert.ok(Object.isFrozen(pilot));
 for(const p of [base,pilot]){
  assert.equal(sweepOpacity(p,0,0,true,48),p.sweepOpacity);
  assert.equal(sweepOpacity(p,0,0,false,0),p.sweepOpacity);
  assert.equal(sweepOpacity(p,1,0,false,48),p.sweepOpacity);
  assert.equal(sweepOpacity(p,-1,0,false,48),p.sweepOpacity+p.sweepPeak);
  assert.equal(sweepOpacity(p,0,0,false,48),p.sweepOpacity+p.sweepPeak);
  assert.equal(sweepOpacity(p,NaN,0,false,48),p.sweepOpacity);
 }
});
test('actual Three material evidence reports color and depth properties without mutation',()=>{
 const p=combatPalette(true),materials=Object.fromEntries(['warning','spawn','control','sweep','hostile'].map(k=>[k,new THREE.MeshBasicMaterial({color:p[k],opacity:p[k+'Opacity']??1,transparent:k!=='hostile',depthWrite:k==='hostile'})]));
 try{const e=combatMaterialEvidence(true,materials);for(const k of Object.keys(materials)){assert.equal(e[k].color,p[k]);assert.equal(e[k].opacity,materials[k].opacity);assert.equal(e[k].depthWrite,materials[k].depthWrite);}assert.equal(e.enabled,true);}
 finally{for(const m of Object.values(materials))m.dispose();}
});
