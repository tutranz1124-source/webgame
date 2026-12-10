import test from 'node:test';
import assert from 'node:assert/strict';
import {GALLERY_WEAPONS,GALLERY_RANKS,evolutionGalleryFixtures,galleryArtCues} from './gallery-catalog.mjs';
test('gallery covers eleven weapon families at ranks 1, 3 and 5 without duplicate IDs',()=>{const rows=evolutionGalleryFixtures();assert.equal(rows.length,35);assert.equal(new Set(rows.map(f=>f.id)).size,35);for(const w of GALLERY_WEAPONS)for(const r of GALLERY_RANKS)assert.ok(rows.some(f=>f.id==='g08-'+w+'-'+r&&f.progression[w]===r&&f.art));});
test('preview samples are bounded, deterministic and neutral in reduced motion',()=>{for(let i=0;i<100;i++){const a=galleryArtCues(i/60);assert.deepEqual(a,galleryArtCues(i/60));assert.ok(Object.values(a).every(n=>n>=0&&n<=1));}assert.ok(Object.values(galleryArtCues(1,true)).every(n=>n===0));assert.ok(Object.values(galleryArtCues(NaN)).every(Number.isFinite));});
