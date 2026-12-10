import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraFraming,sampleCamera} from './camera-framing.mjs';
test('tactical mode retains legacy camera; portrait widens view',()=>{
 assert.deepEqual(cameraFraming(390,844,'tactical'),{mode:'tactical',distance:1,fov:43,targetY:0});
 const a=cameraFraming(1280,720),b=cameraFraming(390,844);
 assert.ok(a.distance<b.distance&&a.distance<1&&b.distance<=1);assert.ok(b.fov>a.fov&&b.fov<=55);
 assert.equal(cameraFraming(0,NaN,'bad').mode,'adaptive');
});
test('close mode is bounded and reduced motion snaps framing',()=>{
 const a=cameraFraming(1000,600,'close'),b=cameraFraming(400,900,'close');
 assert.ok(a.distance>=.68&&b.distance<=.81);const m=sampleCamera(a,b,.016);
 assert.ok(m.distance>a.distance&&m.distance<b.distance);assert.deepEqual(sampleCamera(a,b,.016,true),b);
 assert.deepEqual(sampleCamera(a,cameraFraming(400,900,'tactical'),0),cameraFraming(400,900,'tactical'));
});
