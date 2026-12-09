import test from 'node:test';
import assert from 'node:assert/strict';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
test('fixture gallery covers all species and all weapon ranks',()=>{const f=previewFixtures();assert.equal(new Set(f.map(x=>x.id)).size,f.length);for(const k of ['player','enemy','biter','intern','reject','professor'])assert.ok(f.some(x=>x.kind===k));for(const w of ['spit','slappy','bubble','wiring','shock','slobber'])for(let r=1;r<=5;r++)assert.ok(f.some(x=>x.id===w+'-'+r));});
test('every fixture deterministic at a fixed seek time',()=>{for(const f of previewFixtures())assert.deepEqual(seekFixture(f,1.1),seekFixture(f,1.1));});
test('fusion seek actually passes through a morph',()=>{const f=previewFixtures().find(x=>x.id==='fusion-morph'),a=seekFixture(f,.7),b=seekFixture(f,2);assert.ok(a.visual.fusion.progress>0&&a.visual.fusion.progress<1);assert.ok(a.visual.attachment.progress<1);assert.equal(b.visual.attachment.progress,1);});
test('terminal fixture uses independent render time',()=>{for(const id of ['defeat','victory']){const f=previewFixtures().find(x=>x.id===id),p=seekFixture(f,3);assert.ok(id==='defeat'?p.visual.death.done:p.visual.terminal.done);}});
test('reduced preview settles terminal and fusion',()=>{const f=previewFixtures().find(x=>x.id==='fusion-morph');assert.equal(seekFixture(f,.7,true).visual.attachment.progress,1);});

test('reactor fixture exposes off-center locked warning',()=>{const p=seekFixture(previewFixtures().find(x=>x.id==='professor-reactor'),1);assert.equal(p.warning.attackKind,'reactor');assert.equal(p.warning.x,76);assert.equal(p.warning.z,30);assert.equal(p.warning.radius,62);});
