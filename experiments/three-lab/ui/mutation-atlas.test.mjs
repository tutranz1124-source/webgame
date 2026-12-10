import test from 'node:test';
import assert from 'node:assert/strict';
import {mutationAtlas,atlasText} from './mutation-atlas.mjs';
const catalog=[{inputs:['bubble','wiring'],result:'shock',name:'Shock Bubbles',experimental:false},{inputs:['spit','slappy'],result:'slobber',name:'Slobber Slapper',experimental:true}];
test('atlas shows accepted rank, consumed sources, and experimental gating without granting availability',()=>{
 const rows=mutationAtlas({shock:3,health:3,spit:2},catalog,false),by=Object.fromEntries(rows.map(x=>[x.id,x]));
 assert.equal(by.bubble.status,'Consumed by Shock Bubbles');assert.equal(by.wiring.status,'Consumed by Shock Bubbles');assert.equal(by.health.status,'Max rank');assert.equal(by.slobber.status,'Practice only');assert.equal(by.spit.rank,2);assert.equal(by.shock.status,'Equipped');assert.ok(atlasText(rows).includes('Thick Skin'));assert.equal(rows.length,9);
});
test('only catalog entries are displayed; preview-only recipes are not presented as gameplay',()=>{
 const rows=mutationAtlas({},catalog,true);assert.equal(rows.find(x=>x.id==='slobber').status,'Not equipped');assert.ok(!rows.some(x=>x.id==='acid'||x.id==='neural'));
});

test('G08 catalog remains integration pending in legacy practice',()=>{const r={inputs:['slappy','speed'],result:'kinetic',name:'Kinetic Slam',experimental:true,g08:true};assert.equal(mutationAtlas({},[r],true).find(x=>x.id==='kinetic').status,'Integration pending');assert.equal(mutationAtlas({},[r],true,true).find(x=>x.id==='kinetic').status,'Not equipped');});
