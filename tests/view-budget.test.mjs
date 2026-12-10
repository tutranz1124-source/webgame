import test from 'node:test';
import assert from 'node:assert/strict';
import {VIEW_SPAN,viewZoom,labelFont,warningVisible} from '../src/render/view-budget.ts';
test('12.5 percent lower zoom with same short-side framing across aspect ratios',()=>{assert.equal(VIEW_SPAN,480);for(const [w,h] of [[1280,800],[390,844],[844,390]])assert.ok(Math.abs(viewZoom(w,h)/(Math.min(w,h)/420)-.875)<1e-9);});
test('health text stays at least original base CSS font size',()=>{for(const z of [.1,.5,1,2])for(const base of [10,12])assert.ok(labelFont(base,z)*z>=base-1e-9);});
test('offscreen attacker ray crossing visible bounds remains visible',()=>{assert.ok(warningVisible(-500,0,500,0,18,0,0,400,400));assert.ok(warningVisible(300,0,210,0,26,0,0,400,400));assert.equal(warningVisible(300,0,230,0,26,0,0,400,400),false);assert.ok(warningVisible(0,500,0,-500,18,0,0,400,400));});
test('warning stroke grazing edge is retained; distant geometry skipped',()=>{assert.ok(warningVisible(230,220,230,220,30,0,0,400,400));assert.equal(warningVisible(231,220,231,220,30,0,0,400,400),false);assert.ok(warningVisible(50,50,-50,-50,0,0,0,400,400));});
