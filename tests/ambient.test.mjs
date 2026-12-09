import test from 'node:test';
import assert from 'node:assert/strict';
import {ambientSprites,ambientGlow,conduitLights} from '../src/render/ambient.ts';
const prop=key=>({key,x:900,y:325,w:174,h:174});
test('distinct machinery has bounded, deterministic moving parts',()=>{for(const key of ['reactor','incubator','archive']){const p=prop(key),a=ambientSprites(p,1,false),b=ambientSprites(p,2,false);assert.ok(a.length>=2&&a.length<=3);assert.notDeepEqual(a,b);assert.deepEqual(a,ambientSprites(p,1,false));assert.ok(a.every(s=>[s.x,s.y,s.w,s.h,s.angle,s.alpha].every(Number.isFinite)&&s.alpha>=0&&s.alpha<=1&&s.w>0&&s.h>0));assert.ok(ambientGlow(p));}assert.deepEqual(ambientSprites(prop('tank'),1,false),[]);assert.equal(ambientGlow(prop('tank')),null);});
test('reduced effects freeze machinery and disable conduit lights',()=>{for(const key of ['reactor','incubator','archive'])assert.deepEqual(ambientSprites(prop(key),1,true),ambientSprites(prop(key),12,true));assert.deepEqual(conduitLights(1,true),[]);});
test('conduit lights remain bounded and inside laboratory',()=>{for(let t=0;t<20;t+=.1){const a=conduitLights(t,false);assert.ok(a.length<=48&&a.length>0);assert.ok(a.every(s=>s.x>=0&&s.x<=1800&&s.y>=0&&s.y<=1800));}assert.notDeepEqual(conduitLights(0,false),conduitLights(1,false));});
