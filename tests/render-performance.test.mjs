import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleRect,textureSize,TEXTURE_BUDGET} from '../src/render/performance.ts';
test('camera culling retains boundary overlap and label margin',()=>{assert.equal(visibleRect(400,100,0,200,100,400,200),true);assert.equal(visibleRect(490,100,90,200,100,400,200),true);assert.equal(visibleRect(491,100,90,200,100,400,200),false);assert.equal(visibleRect(200,-100,100,200,100,400,200),true);});
test('raster allocation caps dimensions and budget',()=>{const floor=textureSize(1800,1800,TEXTURE_BUDGET);assert.deepEqual(floor,{width:3072,height:3072,bytes:3072*3072*4});const sprite=textureSize(144,144,100000);assert.ok(sprite.bytes<=100000&&sprite.width>=144);assert.equal(textureSize(1800,1800,1000),null);assert.equal(textureSize(0,100,100000),null);});
test('cumulative budget never exceeded',()=>{let remaining=TEXTURE_BUDGET;for(const n of [1800,...Array(1000).fill(144)]){const size=textureSize(n,n,remaining);if(size){assert.ok(size.bytes<=remaining);remaining-=size.bytes;}}assert.ok(remaining>=0);});
