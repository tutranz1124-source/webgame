import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {arenaContrastEnabled,createArenaContrast} from './arena-contrast-host.mjs';
test('arena contrast is practice opt-in only',()=>{
 for(const [q,g,e] of [['practice=1&arenaContrast=1',true,true],['arenaContrast=1',true,false],['practice=1&arenaContrast=1',false,false],['practice=1&arenaContrast=0',true,false]])assert.equal(arenaContrastEnabled(new URLSearchParams(q),g),e);
});
function fixture(){
 return {THREE,floor:{material:{color:new THREE.Color(0x40534e),roughness:.95}},grid:{material:{color:new THREE.Color(0x52675e)},visible:true},background:new THREE.Color(0x263934),fog:new THREE.FogExp2(0x263934,.00045)};
}
test('disabled contrast preserves environment',()=>{
 const s=createArenaContrast({...fixture(),enabled:false}).snapshot();
 assert.deepEqual(s.before,s.after);assert.equal(s.fogDensity,.00045);assert.equal(s.gridVisible,true);
});
test('enabled contrast lowers linear luminance and preserves fog density, grid visibility and roughness',()=>{
 const f=fixture(),colors=[f.floor.material.color,f.grid.material.color,f.background],original=colors.map(c=>c.clone()),host=createArenaContrast({...f,enabled:true}),s=host.snapshot();
 const lum=c=>.2126*c.r+.7152*c.g+.0722*c.b;
 for(let i=0;i<colors.length;i++)assert.ok(lum(colors[i])<lum(original[i]));
 assert.equal(f.background.getHex(),f.fog.color.getHex());assert.equal(f.fog.density,.00045);assert.equal(f.floor.material.roughness,.95);assert.equal(f.grid.visible,true);
 assert.notDeepEqual(s.before,s.after);s.after[0]=0;assert.notEqual(host.snapshot().after[0],0);
});
